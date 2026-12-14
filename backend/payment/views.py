from decimal import Decimal, InvalidOperation
import stripe
from django.conf import settings
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from auth_app.models import CustomerAddress
from cart.views import get_canonical_cart
from products.models import Product, StockMovement
from products.serializers import AdminProductSerializer
from .models import DeliveryPerson, Order, OrderItem
from .permissions import IsDeliveryPerson
from .serializers import DeliveryPersonSerializer, OrderSerializer
from .utils import STORE_HUB_LAT, STORE_HUB_LNG, STORE_HUB_NAME, compute_order_eta

stripe.api_key = settings.STRIPE_SECRET_KEY


def _release_driver_if_idle(driver):
    if not driver:
        return
    if not driver.is_active:
        driver.availability_status = 'inactive'
        driver.save()
        return
    has_other_active = driver.assigned_orders.filter(
        delivery_status__in=['assigned', 'picked_up', 'on_the_way']
    ).exists()
    if not has_other_active:
        driver.availability_status = 'available'
        driver.save()


def _cancel_order_atomic(order_id, actor, note='Order cancelled'):
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order_id)
        if order.status == 'cancelled':
            raise ValueError('Order is already cancelled.')
        if order.status == 'delivered' or order.delivery_status == 'delivered':
            raise ValueError('Delivered orders cannot be cancelled.')

        if order.stock_deducted and not order.stock_restored:
            for item in order.items.select_related('product').all():
                if item.product_id:
                    product = Product.objects.select_for_update().get(pk=item.product_id)
                    previous_stock = product.stocks
                    product.stocks = previous_stock + item.quantity
                    product.save()
                    StockMovement.objects.create(
                        product=product,
                        change=item.quantity,
                        previous_stock=previous_stock,
                        new_stock=product.stocks,
                        reason='order_cancelled',
                        note=f'{note} ({order.order_number})',
                        created_by=actor,
                    )
            order.stock_restored = True

        assigned_dp = None
        if order.delivery_person_id:
            assigned_dp = DeliveryPerson.objects.select_for_update().get(pk=order.delivery_person_id)

        order.status = 'cancelled'
        if order.delivery_status not in ('delivered',):
            order.delivery_status = 'unassigned'
        order.save()

        if assigned_dp:
            _release_driver_if_idle(assigned_dp)

        return order


class CreatePaymentIntentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        cart_data = request.data.get('cart')
        if not cart_data or not isinstance(cart_data, list) or len(cart_data) == 0:
            return Response({'error': 'Cart is empty'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            total_amount = Decimal('0.00')
            for item in cart_data:
                prod_info = item.get('product') or {}
                prod_id = prod_info.get('id') or item.get('product_id')
                try:
                    quantity = int(item.get('quantity', 0))
                except (TypeError, ValueError):
                    return Response({'error': 'Invalid quantity in cart'}, status=status.HTTP_400_BAD_REQUEST)

                if quantity <= 0:
                    return Response({'error': 'Invalid quantity in cart'}, status=status.HTTP_400_BAD_REQUEST)

                if prod_id:
                    try:
                        product = Product.objects.select_related('category').get(pk=prod_id)
                    except Product.DoesNotExist:
                        return Response({'error': 'Product in cart no longer exists.'}, status=status.HTTP_404_NOT_FOUND)
                    if product.is_archived or not product.category.is_active:
                        return Response(
                            {'error': f'{product.name} is no longer available in the catalog.'},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    if product.available_stock < quantity:
                        return Response(
                            {
                                'error': f'Insufficient stock for {product.name}. Only {product.available_stock} units are available.'
                            },
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    price = product.price
                else:
                    price = Decimal(str(prod_info.get('price', 0)))
                    if price < 0:
                        return Response({'error': 'Invalid price in cart'}, status=status.HTTP_400_BAD_REQUEST)

                total_amount += price * quantity

            amount_cents = int(total_amount * 100)
            if amount_cents < 50:
                return Response(
                    {'error': 'Minimum order amount is $0.50.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            intent = stripe.PaymentIntent.create(
                amount=amount_cents,
                currency='usd',
                automatic_payment_methods={'enabled': True},
            )
            return Response({'clientSecret': intent.client_secret})
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)


class ConfirmPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        payment_intent_id = request.data.get('payment_intent_id')
        if not payment_intent_id:
            return Response({'error': 'Payment intent ID is required'}, status=status.HTTP_400_BAD_REQUEST)

        existing_order = Order.objects.filter(payment_intent_id=payment_intent_id).first()
        if existing_order:
            return Response(
                {
                    'message': 'Payment already confirmed',
                    'order': OrderSerializer(existing_order).data,
                },
                status=status.HTTP_200_OK,
            )

        try:
            intent = stripe.PaymentIntent.retrieve(payment_intent_id)
            if intent.status != 'succeeded':
                return Response({'error': 'Payment not successful'}, status=status.HTTP_400_BAD_REQUEST)

            cart = get_canonical_cart(request)
            shipping = request.data.get('shipping') or {}
            address_id = request.data.get('address_id')
            selected_address = None
            if address_id:
                selected_address = CustomerAddress.objects.filter(pk=address_id, user=request.user).first()
                if not selected_address:
                    return Response({'error': 'Selected delivery address was not found.'}, status=status.HTTP_400_BAD_REQUEST)

            product_list_str = ''
            try:
                with transaction.atomic():
                    existing = Order.objects.select_for_update().filter(payment_intent_id=payment_intent_id).first()
                    if existing:
                        return Response(
                            {
                                'message': 'Payment already confirmed',
                                'order': OrderSerializer(existing).data,
                            },
                            status=status.HTTP_200_OK,
                        )

                    cart_items = list(cart.items.select_related('product__category').all())
                    if not cart_items:
                        return Response({'error': 'Cart is empty'}, status=status.HTTP_400_BAD_REQUEST)

                    order_total = Decimal('0.00')
                    locked_items = []

                    for item in cart_items:
                        product = Product.objects.select_for_update().get(id=item.product.id)
                        available = product.available_stock
                        if available < item.quantity:
                            raise ValueError(
                                f'Insufficient stock for {product.name}. Only {available} units are available.'
                            )
                        previous_stock = product.stocks
                        product.stocks = previous_stock - item.quantity
                        product.save()

                        order_total += product.price * item.quantity
                        locked_items.append((product, item.quantity, previous_stock))
                        product_list_str += f'{product.name} x{item.quantity}\n'

                    if selected_address:
                        snapshot = selected_address.to_snapshot()
                        ship_name = selected_address.full_name
                        ship_email = shipping.get('email', request.user.email or '')
                        ship_phone = selected_address.phone
                        ship_addr = selected_address.formatted_line()
                        ship_city = selected_address.city
                        ship_postal = selected_address.postal_code
                        ship_country = shipping.get('country', '')
                        deliv_lat = selected_address.latitude
                        deliv_lng = selected_address.longitude
                    else:
                        ship_name = shipping.get('name', request.user.get_full_name() or request.user.username)
                        ship_email = shipping.get('email', request.user.email or '')
                        ship_phone = shipping.get('phone', '')
                        ship_addr = shipping.get('address', '')
                        ship_city = shipping.get('city', '')
                        ship_postal = shipping.get('postal_code', '')
                        ship_country = shipping.get('country', '')
                        deliv_lat = shipping.get('latitude')
                        deliv_lng = shipping.get('longitude')
                        snapshot = {
                            'full_name': ship_name,
                            'phone': ship_phone,
                            'street': ship_addr,
                            'city': ship_city,
                            'postal_code': ship_postal,
                            'country': ship_country,
                            'latitude': float(deliv_lat) if deliv_lat is not None else None,
                            'longitude': float(deliv_lng) if deliv_lng is not None else None,
                        }

                    order = Order.objects.create(
                        user=request.user,
                        payment_intent_id=payment_intent_id,
                        status='processing',
                        delivery_status='unassigned',
                        total_amount=order_total,
                        shipping_name=ship_name,
                        shipping_email=ship_email,
                        shipping_phone=ship_phone,
                        shipping_address=ship_addr,
                        shipping_city=ship_city,
                        shipping_postal_code=ship_postal,
                        shipping_country=ship_country,
                        delivery_address_snapshot=snapshot,
                        delivery_lat=deliv_lat if deliv_lat != '' else None,
                        delivery_lng=deliv_lng if deliv_lng != '' else None,
                        stock_deducted=True,
                        stock_restored=False,
                    )

                    for product, qty, prev_stock in locked_items:
                        OrderItem.objects.create(
                            order=order,
                            product=product,
                            product_name=product.name,
                            unit_price=product.price,
                            quantity=qty,
                        )
                        StockMovement.objects.create(
                            product=product,
                            change=-qty,
                            previous_stock=prev_stock,
                            new_stock=product.stocks,
                            reason='order_placed',
                            note=f'Order {order.order_number}',
                            created_by=request.user,
                        )

                    cart.items.all().delete()
            except ValueError as ve:
                return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)

            if request.user.email and settings.EMAIL_HOST_USER:
                try:
                    send_mail(
                        f'Order Confirmation {order.order_number} - Xitei',
                        f'Thank you for your order!\n\nOrder Number: {order.order_number}\nOrder Details:\n{product_list_str}\nTotal: ${order.total_amount}',
                        settings.EMAIL_HOST_USER,
                        [request.user.email],
                        fail_silently=True,
                    )
                except Exception:
                    pass

            return Response(
                {
                    'message': 'Payment confirmed and cart cleared',
                    'order': OrderSerializer(order).data,
                },
                status=status.HTTP_200_OK,
            )
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)


class UserOrderListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(user=request.user).select_related('delivery_person').prefetch_related('items__product')
        serializer = OrderSerializer(orders, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class CancelOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            order = Order.objects.get(pk=pk)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found'}, status=status.HTTP_404_NOT_FOUND)

        if order.user_id != request.user.id and not request.user.is_staff:
            return Response({'error': 'Not authorized to cancel this order.'}, status=status.HTTP_403_FORBIDDEN)

        if not request.user.is_staff and (order.status not in ('pending', 'processing') or order.delivery_status in ('picked_up', 'on_the_way', 'delivered')):
            return Response(
                {'error': 'Orders already out for delivery or delivered cannot be cancelled.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            cancelled = _cancel_order_atomic(order.pk, request.user, note='Customer/admin cancellation')
            return Response(OrderSerializer(cancelled).data, status=status.HTTP_200_OK)
        except ValueError as ve:
            return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)


class OrderTrackingView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            order = Order.objects.select_related('delivery_person__user', 'user').prefetch_related('items').get(pk=pk)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found'}, status=status.HTTP_404_NOT_FOUND)

        is_owner = order.user_id == request.user.id
        is_assigned_driver = bool(order.delivery_person and order.delivery_person.user_id == request.user.id)
        if not (is_owner or is_assigned_driver or request.user.is_staff):
            return Response({'error': 'Not authorized to view tracking for this order.'}, status=status.HTTP_403_FORBIDDEN)

        dp = order.delivery_person
        is_tracking_active = (
            dp is not None
            and order.status != 'cancelled'
            and order.delivery_status in ('assigned', 'picked_up', 'on_the_way')
        )

        dp_payload = None
        if dp:
            dp_payload = {
                'id': dp.id,
                'full_name': dp.full_name,
                'phone': dp.phone,
                'vehicle_type': dp.vehicle_type,
                'vehicle_number': dp.vehicle_number,
                'availability_status': dp.availability_status,
                'current_lat': float(dp.current_lat) if (is_tracking_active and dp.current_lat is not None) else None,
                'current_lng': float(dp.current_lng) if (is_tracking_active and dp.current_lng is not None) else None,
                'location_updated_at': dp.location_updated_at if is_tracking_active else None,
            }

        snap = order.delivery_address_snapshot or {}
        dest_summary = order.shipping_address or ', '.join(
            p for p in [snap.get('house_number'), snap.get('street'), snap.get('area'), snap.get('city'), snap.get('postal_code')] if p
        )

        return Response(
            {
                'order_id': order.id,
                'order_number': order.order_number,
                'status': order.status,
                'delivery_status': order.delivery_status,
                'total_amount': str(order.total_amount),
                'created_at': order.created_at,
                'assigned_at': order.assigned_at,
                'picked_up_at': order.picked_up_at,
                'delivered_at': order.delivered_at,
                'delivery_failure_reason': order.delivery_failure_reason,
                'tracking_active': is_tracking_active,
                'store_hub': {
                    'name': STORE_HUB_NAME,
                    'lat': STORE_HUB_LAT,
                    'lng': STORE_HUB_LNG,
                },
                'destination': {
                    'name': order.shipping_name or snap.get('full_name') or order.user.username,
                    'phone': order.shipping_phone or snap.get('phone') or '',
                    'address_summary': dest_summary,
                    'snapshot': snap,
                    'lat': float(order.delivery_lat) if order.delivery_lat is not None else None,
                    'lng': float(order.delivery_lng) if order.delivery_lng is not None else None,
                },
                'delivery_person': dp_payload,
                'eta': compute_order_eta(order),
                'items': [
                    {
                        'id': it.id,
                        'product_name': it.product_name,
                        'quantity': it.quantity,
                        'unit_price': str(it.unit_price),
                        'subtotal': str(it.subtotal),
                    }
                    for it in order.items.all()
                ],
            },
            status=status.HTTP_200_OK,
        )


class AdminDashboardView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        all_products = list(
            Product.objects.select_related('category', 'created_by').filter(
                is_archived=False, category__is_active=True
            )
        )
        low_stock_products = [p for p in all_products if p.stock_status == 'low_stock']
        out_of_stock_products = [p for p in all_products if p.stock_status == 'out_of_stock']

        orders_qs = Order.objects.select_related('user', 'delivery_person').prefetch_related('items__product')
        total_orders = orders_qs.count()
        revenue_agg = orders_qs.exclude(status='cancelled').aggregate(total=Sum('total_amount'))
        total_revenue = revenue_agg['total'] or Decimal('0.00')

        status_counts_raw = orders_qs.values('status').annotate(count=Count('id'))
        status_map = {row['status']: row['count'] for row in status_counts_raw}
        order_status_distribution = [
            {'status': s, 'label': label, 'count': status_map.get(s, 0)}
            for s, label in Order.STATUS_CHOICES
        ]

        out_for_delivery_count = orders_qs.filter(
            delivery_status__in=['assigned', 'picked_up', 'on_the_way']
        ).exclude(status='cancelled').count()

        drivers_qs = DeliveryPerson.objects.all()
        active_drivers = drivers_qs.filter(is_active=True)

        total_customers = User.objects.filter(is_staff=False, delivery_profile__isnull=True).count()
        recent_orders = orders_qs[:10]
        active_deliveries = orders_qs.filter(
            delivery_status__in=['assigned', 'picked_up', 'on_the_way', 'failed']
        ).exclude(status='cancelled')[:20]

        return Response(
            {
                'stats': {
                    'total_products': len(all_products),
                    'total_orders': total_orders,
                    'pending_orders': status_map.get('pending', 0),
                    'processing_orders': status_map.get('processing', 0),
                    'out_for_delivery_orders': out_for_delivery_count,
                    'completed_orders': status_map.get('delivered', 0),
                    'total_customers': total_customers,
                    'total_revenue': f'{total_revenue:.2f}',
                    'low_stock_count': len(low_stock_products),
                    'out_of_stock_count': len(out_of_stock_products),
                    'total_delivery_personnel': drivers_qs.count(),
                    'active_delivery_personnel': active_drivers.count(),
                    'available_delivery_personnel': active_drivers.filter(availability_status='available').count(),
                },
                'order_status_distribution': order_status_distribution,
                'low_stock_products': AdminProductSerializer(low_stock_products, many=True).data,
                'out_of_stock_products': AdminProductSerializer(out_of_stock_products, many=True).data,
                'recent_orders': OrderSerializer(recent_orders, many=True).data,
                'active_deliveries': OrderSerializer(active_deliveries, many=True).data,
                'store_hub': {
                    'name': STORE_HUB_NAME,
                    'lat': STORE_HUB_LAT,
                    'lng': STORE_HUB_LNG,
                },
            },
            status=status.HTTP_200_OK,
        )


class AdminOrderListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        queryset = Order.objects.select_related('user', 'delivery_person').prefetch_related('items__product').all()
        status_filter = request.query_params.get('status', '').strip().lower()
        if status_filter and status_filter != 'all':
            queryset = queryset.filter(status=status_filter)
        delivery_filter = request.query_params.get('delivery_status', '').strip().lower()
        if delivery_filter and delivery_filter != 'all':
            queryset = queryset.filter(delivery_status=delivery_filter)
        serializer = OrderSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminOrderStatusUpdateView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        new_status = (request.data.get('status') or '').strip().lower()
        valid_statuses = {choice[0] for choice in Order.STATUS_CHOICES}
        if new_status not in valid_statuses:
            return Response({'error': 'Invalid order status.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            order = Order.objects.get(pk=pk)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found'}, status=status.HTTP_404_NOT_FOUND)

        if new_status == 'cancelled':
            try:
                cancelled = _cancel_order_atomic(order.pk, request.user, note='Admin marked order cancelled')
                return Response(OrderSerializer(cancelled).data, status=status.HTTP_200_OK)
            except ValueError as ve:
                return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)

        if order.status == 'cancelled':
            return Response(
                {'error': 'Cancelled orders cannot be moved back to active status.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=pk)
            order.status = new_status
            if new_status == 'delivered':
                order.delivery_status = 'delivered'
                if not order.delivered_at:
                    order.delivered_at = timezone.now()
            order.save()
            if new_status == 'delivered' and order.delivery_person_id:
                dp = DeliveryPerson.objects.select_for_update().get(pk=order.delivery_person_id)
                _release_driver_if_idle(dp)

        return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)


class AdminDeliveryPersonListCreateView(APIView):
    permission_classes = [IsAdminUser]
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request):
        qs = DeliveryPerson.objects.select_related('user').all()
        availability = request.query_params.get('availability', '').strip().lower()
        if availability and availability != 'all':
            qs = qs.filter(availability_status=availability)
        return Response(DeliveryPersonSerializer(qs, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        full_name = (request.data.get('full_name') or '').strip()
        phone = (request.data.get('phone') or '').strip()
        email = (request.data.get('email') or '').strip()
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''
        vehicle_type = (request.data.get('vehicle_type') or 'scooter').strip().lower()
        vehicle_number = (request.data.get('vehicle_number') or '').strip()
        is_active = str(request.data.get('is_active', 'true')).strip().lower() in ('true', '1', 'yes', 'on')

        if not full_name or not phone or not username or not password:
            return Response(
                {'error': 'Full name, phone, username, and password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if User.objects.filter(username=username).exists():
            return Response({'error': 'Username already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        valid_vehicles = {v[0] for v in DeliveryPerson.VEHICLE_CHOICES}
        if vehicle_type not in valid_vehicles:
            vehicle_type = 'scooter'

        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=full_name.split(' ')[0][:30],
            )
            dp = DeliveryPerson.objects.create(
                user=user,
                full_name=full_name,
                phone=phone,
                email=email,
                profile_photo=request.FILES.get('profile_photo'),
                vehicle_type=vehicle_type,
                vehicle_number=vehicle_number,
                is_active=is_active,
                availability_status='available' if is_active else 'inactive',
            )

        return Response(DeliveryPersonSerializer(dp).data, status=status.HTTP_201_CREATED)


class AdminDeliveryPersonDetailView(APIView):
    permission_classes = [IsAdminUser]
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def patch(self, request, pk):
        try:
            with transaction.atomic():
                dp = DeliveryPerson.objects.select_for_update().select_related('user').get(pk=pk)
                if 'full_name' in request.data:
                    val = (request.data.get('full_name') or '').strip()
                    if not val:
                        return Response({'error': 'Full name cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
                    dp.full_name = val
                if 'phone' in request.data:
                    val = (request.data.get('phone') or '').strip()
                    if not val:
                        return Response({'error': 'Phone cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
                    dp.phone = val
                if 'email' in request.data:
                    dp.email = (request.data.get('email') or '').strip()
                if 'vehicle_type' in request.data:
                    vt = (request.data.get('vehicle_type') or '').strip().lower()
                    if vt in {v[0] for v in DeliveryPerson.VEHICLE_CHOICES}:
                        dp.vehicle_type = vt
                if 'vehicle_number' in request.data:
                    dp.vehicle_number = (request.data.get('vehicle_number') or '').strip()
                if 'profile_photo' in request.FILES:
                    dp.profile_photo = request.FILES['profile_photo']

                if 'is_active' in request.data:
                    active = str(request.data.get('is_active')).strip().lower() in ('true', '1', 'yes', 'on')
                    dp.is_active = active
                    if not active:
                        dp.availability_status = 'inactive'
                    elif dp.availability_status == 'inactive':
                        has_active = dp.assigned_orders.filter(
                            delivery_status__in=['assigned', 'picked_up', 'on_the_way']
                        ).exists()
                        dp.availability_status = 'assigned' if has_active else 'available'

                if 'availability_status' in request.data and dp.is_active:
                    req_status = (request.data.get('availability_status') or '').strip().lower()
                    if req_status in {s[0] for s in DeliveryPerson.AVAILABILITY_CHOICES}:
                        dp.availability_status = req_status

                dp.save()
            return Response(DeliveryPersonSerializer(dp).data, status=status.HTTP_200_OK)
        except DeliveryPerson.DoesNotExist:
            return Response({'error': 'Delivery person not found.'}, status=status.HTTP_404_NOT_FOUND)

    def delete(self, request, pk):
        try:
            with transaction.atomic():
                dp = DeliveryPerson.objects.select_for_update().get(pk=pk)
                if dp.assigned_orders.filter(delivery_status__in=['assigned', 'picked_up', 'on_the_way']).exists():
                    return Response(
                        {'error': 'Cannot deactivate or delete a delivery person with active in-progress orders.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                dp.is_active = False
                dp.availability_status = 'inactive'
                dp.save()
            return Response({'message': 'Delivery person deactivated.'}, status=status.HTTP_200_OK)
        except DeliveryPerson.DoesNotExist:
            return Response({'error': 'Delivery person not found.'}, status=status.HTTP_404_NOT_FOUND)


class AdminAssignDeliveryView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        dp_id = request.data.get('delivery_person_id')
        if not dp_id:
            return Response({'error': 'delivery_person_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                order = Order.objects.select_for_update().get(pk=pk)
                if order.status == 'cancelled':
                    return Response({'error': 'Cannot assign delivery to a cancelled order.'}, status=status.HTTP_400_BAD_REQUEST)
                if order.status == 'delivered' or order.delivery_status == 'delivered':
                    return Response({'error': 'Order is already delivered.'}, status=status.HTTP_400_BAD_REQUEST)

                new_dp = DeliveryPerson.objects.select_for_update().get(pk=dp_id)
                if not new_dp.is_active:
                    return Response({'error': f'{new_dp.full_name} is inactive and cannot be assigned.'}, status=status.HTTP_400_BAD_REQUEST)

                is_same_driver = order.delivery_person_id == new_dp.id
                if not is_same_driver and new_dp.availability_status != 'available':
                    return Response(
                        {'error': f'{new_dp.full_name} is currently {new_dp.availability_status} and unavailable for assignment.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                old_dp = None
                if order.delivery_person_id and not is_same_driver:
                    old_dp = DeliveryPerson.objects.select_for_update().get(pk=order.delivery_person_id)

                order.delivery_person = new_dp
                order.delivery_status = 'assigned'
                order.assigned_at = timezone.now()
                order.delivery_failure_reason = ''
                if order.status == 'pending':
                    order.status = 'processing'
                order.save()

                new_dp.availability_status = 'assigned'
                new_dp.save()

                if old_dp:
                    _release_driver_if_idle(old_dp)

            return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)
        except DeliveryPerson.DoesNotExist:
            return Response({'error': 'Delivery person not found.'}, status=status.HTTP_404_NOT_FOUND)


class AdminCustomerListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        customers = (
            User.objects.filter(is_staff=False, delivery_profile__isnull=True)
            .annotate(
                order_count=Count('orders', distinct=True),
                address_count=Count('addresses', distinct=True),
                total_spent=Coalesce(Sum('orders__total_amount', filter=~Q(orders__status='cancelled')), Decimal('0.00')),
            )
            .order_by('-date_joined')
        )
        data = [
            {
                'id': u.id,
                'username': u.username,
                'email': u.email,
                'full_name': u.get_full_name() or u.username,
                'order_count': u.order_count,
                'address_count': u.address_count,
                'total_spent': f'{u.total_spent:.2f}',
                'date_joined': u.date_joined,
            }
            for u in customers
        ]
        return Response(data, status=status.HTTP_200_OK)


class DeliveryDashboardView(APIView):
    permission_classes = [IsDeliveryPerson]

    def get(self, request):
        dp = request.user.delivery_profile
        orders = (
            Order.objects.filter(delivery_person=dp)
            .exclude(status='cancelled')
            .select_related('user', 'delivery_person')
            .prefetch_related('items')
            .order_by('-assigned_at', '-created_at')
        )
        return Response(
            {
                'profile': DeliveryPersonSerializer(dp).data,
                'store_hub': {
                    'name': STORE_HUB_NAME,
                    'lat': STORE_HUB_LAT,
                    'lng': STORE_HUB_LNG,
                },
                'orders': OrderSerializer(orders, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class DeliveryOrderStatusUpdateView(APIView):
    permission_classes = [IsDeliveryPerson]

    def patch(self, request, pk):
        dp = request.user.delivery_profile
        new_delivery_status = (request.data.get('delivery_status') or '').strip().lower()
        reason = (request.data.get('failure_reason') or '').strip()

        allowed = {'assigned', 'picked_up', 'on_the_way', 'delivered', 'failed'}
        if new_delivery_status not in allowed:
            return Response({'error': 'Invalid delivery status.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                order = Order.objects.select_for_update().get(pk=pk)
                if order.delivery_person_id != dp.id:
                    return Response(
                        {'error': 'Not authorized to update an order not assigned to you.'},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                if order.status == 'cancelled':
                    return Response({'error': 'Cancelled orders cannot be updated.'}, status=status.HTTP_400_BAD_REQUEST)

                locked_dp = DeliveryPerson.objects.select_for_update().get(pk=dp.id)
                order.delivery_status = new_delivery_status

                if new_delivery_status == 'picked_up':
                    if not order.picked_up_at:
                        order.picked_up_at = timezone.now()
                    order.status = 'shipped'
                    locked_dp.availability_status = 'on_delivery'
                elif new_delivery_status == 'on_the_way':
                    if not order.picked_up_at:
                        order.picked_up_at = timezone.now()
                    order.status = 'shipped'
                    locked_dp.availability_status = 'on_delivery'
                elif new_delivery_status == 'delivered':
                    order.delivered_at = timezone.now()
                    order.status = 'delivered'
                    order.delivery_failure_reason = ''
                elif new_delivery_status == 'failed':
                    order.delivery_failure_reason = reason or 'Customer unreachable / delivery failed'
                    order.status = 'processing'
                elif new_delivery_status == 'assigned':
                    locked_dp.availability_status = 'assigned'

                order.save()
                locked_dp.save()

                if new_delivery_status in ('delivered', 'failed'):
                    _release_driver_if_idle(locked_dp)

            return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)
        except Order.DoesNotExist:
            return Response({'error': 'Order not found.'}, status=status.HTTP_404_NOT_FOUND)


class DeliveryLocationUpdateView(APIView):
    permission_classes = [IsDeliveryPerson]

    def post(self, request):
        dp = request.user.delivery_profile
        try:
            lat = Decimal(str(request.data.get('latitude')))
            lng = Decimal(str(request.data.get('longitude')))
        except (InvalidOperation, TypeError, ValueError):
            return Response({'error': 'Valid latitude and longitude are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if lat < -90 or lat > 90 or lng < -180 or lng > 180:
            return Response({'error': 'Coordinates out of bounds.'}, status=status.HTTP_400_BAD_REQUEST)

        dp.current_lat = lat
        dp.current_lng = lng
        dp.location_updated_at = timezone.now()
        dp.save(update_fields=['current_lat', 'current_lng', 'location_updated_at', 'updated_at'])
        return Response(
            {
                'latitude': float(dp.current_lat),
                'longitude': float(dp.current_lng),
                'location_updated_at': dp.location_updated_at,
            },
            status=status.HTTP_200_OK,
        )
