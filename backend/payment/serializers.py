from rest_framework import serializers
from .models import DeliveryPerson, Order, OrderItem
from .utils import compute_order_eta


class DeliveryPersonSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    active_orders_count = serializers.SerializerMethodField()

    class Meta:
        model = DeliveryPerson
        fields = [
            'id',
            'user',
            'username',
            'full_name',
            'phone',
            'email',
            'profile_photo',
            'vehicle_type',
            'vehicle_number',
            'availability_status',
            'is_active',
            'current_lat',
            'current_lng',
            'location_updated_at',
            'active_orders_count',
            'created_at',
            'updated_at',
        ]

    def get_active_orders_count(self, obj):
        return obj.assigned_orders.filter(delivery_status__in=['assigned', 'picked_up', 'on_the_way']).count()


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.SerializerMethodField()
    product_image = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ['id', 'product', 'product_name', 'product_image', 'unit_price', 'quantity', 'subtotal']

    def get_subtotal(self, obj):
        return obj.subtotal

    def get_product_image(self, obj):
        if obj.product and obj.product.image:
            return obj.product.image.url
        return None


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    customer_username = serializers.CharField(source='user.username', read_only=True)
    customer_email = serializers.CharField(source='user.email', read_only=True)
    delivery_person_detail = serializers.SerializerMethodField()
    eta = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id',
            'order_number',
            'payment_intent_id',
            'status',
            'delivery_status',
            'total_amount',
            'shipping_name',
            'shipping_email',
            'shipping_phone',
            'shipping_address',
            'shipping_city',
            'shipping_postal_code',
            'shipping_country',
            'delivery_address_snapshot',
            'delivery_lat',
            'delivery_lng',
            'delivery_person',
            'delivery_person_detail',
            'assigned_at',
            'picked_up_at',
            'delivered_at',
            'delivery_failure_reason',
            'eta',
            'stock_deducted',
            'stock_restored',
            'customer_username',
            'customer_email',
            'items',
            'created_at',
            'updated_at',
        ]

    def get_delivery_person_detail(self, obj):
        dp = obj.delivery_person
        if not dp:
            return None
        tracking_active = (
            obj.status != 'cancelled'
            and obj.delivery_status in ('assigned', 'picked_up', 'on_the_way')
        )
        return {
            'id': dp.id,
            'full_name': dp.full_name,
            'phone': dp.phone,
            'vehicle_type': dp.vehicle_type,
            'vehicle_number': dp.vehicle_number,
            'availability_status': dp.availability_status,
            'current_lat': float(dp.current_lat) if (tracking_active and dp.current_lat is not None) else None,
            'current_lng': float(dp.current_lng) if (tracking_active and dp.current_lng is not None) else None,
            'location_updated_at': dp.location_updated_at if tracking_active else None,
        }

    def get_eta(self, obj):
        return compute_order_eta(obj)
