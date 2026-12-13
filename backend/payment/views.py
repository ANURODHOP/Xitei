from decimal import Decimal
import stripe
from django.conf import settings
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Sum
from rest_framework import status
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from cart.views import get_canonical_cart
from products.models import Product, StockMovement
from products.serializers import AdminProductSerializer
from .models import Order, OrderItem
from .serializers import OrderSerializer

stripe.api_key = settings.STRIPE_SECRET_KEY


def _cancel_order_atomic(order_id, actor, note='Order cancelled'):
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order_id)
        if order.status == 'cancelled':
            raise ValueError('Order is already cancelled.')
        if order.status == 'delivered':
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

        order.status = 'cancelled'
        order.save()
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
                        product = Product.objects.get(pk=prod_id)
                    except Product.DoesNotExist:
                        return Response({'error': 'Product in cart no longer exists.'}, status=status.HTTP_404_NOT_FOUND)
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

        # Idempotency: return existing order if already processed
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

            product_list_str = ''
            try:
                with transaction.atomic():
                    # Re-check inside atomic transaction in case of concurrent requests
                    existing = Order.objects.select_for_update().filter(payment_intent_id=payment_intent_id).first()
                    if existing:
                        return Response(
                            {
                                'message': 'Payment already confirmed',
                                'order': OrderSerializer(existing).data,
                            },
                            status=status.HTTP_200_OK,
                        )

                    cart_items = list(cart.items.select_related('product').all())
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

                    order = Order.objects.create(
                        user=request.user,
                        payment_intent_id=payment_intent_id,
                        status='processing',
                        total_amount=order_total,
                        shipping_name=shipping.get('name', request.user.get_full_name() or request.user.username),
                        shipping_email=shipping.get('email', request.user.email or ''),
                        shipping_phone=shipping.get('phone', ''),
                        shipping_address=shipping.get('address', ''),
                        shipping_city=shipping.get('city', ''),
                        shipping_postal_code=shipping.get('postal_code', ''),
                        shipping_country=shipping.get('country', ''),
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

            # Send confirmation email without failing an already-succeeded order
            if request.user.email and settings.EMAIL_HOST_USER:
                try:
                    send_mail(
                        f'Order Confirmation {order.order_number} - Xitei',
                        f'Thank you for your purchase! Your delivery is being processed.\n\nOrder Number: {order.order_number}\nOrder Details:\n{product_list_str}\nTotal: ${order.total_amount}',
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
        orders = Order.objects.filter(user=request.user).prefetch_related('items__product')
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

        if not request.user.is_staff and order.status not in ('pending', 'processing'):
            return Response(
                {'error': f'Orders with status "{order.status}" cannot be cancelled.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            cancelled = _cancel_order_atomic(order.pk, request.user, note='Customer/admin cancellation')
            return Response(OrderSerializer(cancelled).data, status=status.HTTP_200_OK)
        except ValueError as ve:
            return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)


class AdminDashboardView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        all_products = list(Product.objects.select_related('category', 'created_by').all())
        low_stock_products = [p for p in all_products if p.stock_status == 'low_stock']
        out_of_stock_products = [p for p in all_products if p.stock_status == 'out_of_stock']

        orders_qs = Order.objects.select_related('user').prefetch_related('items__product')
        total_orders = orders_qs.count()
        revenue_agg = orders_qs.exclude(status='cancelled').aggregate(total=Sum('total_amount'))
        total_revenue = revenue_agg['total'] or Decimal('0.00')

        status_counts_raw = orders_qs.values('status').annotate(count=Count('id'))
        status_map = {row['status']: row['count'] for row in status_counts_raw}
        order_status_distribution = [
            {'status': s, 'label': label, 'count': status_map.get(s, 0)}
            for s, label in Order.STATUS_CHOICES
        ]

        total_customers = User.objects.filter(is_staff=False).count()
        recent_orders = orders_qs[:10]

        return Response(
            {
                'stats': {
                    'total_products': len(all_products),
                    'total_orders': total_orders,
                    'total_customers': total_customers,
                    'total_revenue': f'{total_revenue:.2f}',
                    'low_stock_count': len(low_stock_products),
                    'out_of_stock_count': len(out_of_stock_products),
                },
                'order_status_distribution': order_status_distribution,
                'low_stock_products': AdminProductSerializer(low_stock_products, many=True).data,
                'out_of_stock_products': AdminProductSerializer(out_of_stock_products, many=True).data,
                'recent_orders': OrderSerializer(recent_orders, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminOrderListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        queryset = Order.objects.select_related('user').prefetch_related('items__product').all()
        status_filter = request.query_params.get('status', '').strip().lower()
        if status_filter and status_filter != 'all':
            queryset = queryset.filter(status=status_filter)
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

        order.status = new_status
        order.save()
        return Response(OrderSerializer(order).data, status=status.HTTP_200_OK)
