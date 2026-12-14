from django.contrib import admin
from .models import DeliveryPerson, Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ('product', 'product_name', 'unit_price', 'quantity')


class OrderAdmin(admin.ModelAdmin):
    list_display = ('order_number', 'user', 'status', 'delivery_status', 'delivery_person', 'total_amount', 'created_at')
    list_filter = ('status', 'delivery_status', 'created_at')
    search_fields = ('order_number', 'user__username', 'user__email', 'payment_intent_id')
    inlines = [OrderItemInline]


class DeliveryPersonAdmin(admin.ModelAdmin):
    list_display = ('full_name', 'phone', 'vehicle_type', 'vehicle_number', 'availability_status', 'is_active')
    list_filter = ('availability_status', 'is_active', 'vehicle_type')
    search_fields = ('full_name', 'phone', 'vehicle_number')


admin.site.register(Order, OrderAdmin)
admin.site.register(DeliveryPerson, DeliveryPersonAdmin)
