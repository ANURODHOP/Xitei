from rest_framework import serializers
from .models import Cart, CartItem
from products.serializers import ProductSerializer


class CartItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)
    subtotal = serializers.SerializerMethodField()
    stock_issue = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ['id', 'product', 'quantity', 'subtotal', 'stock_issue']

    def get_subtotal(self, obj):
        return obj.get_subtotal()

    def get_stock_issue(self, obj):
        avail = obj.product.available_stock
        if avail <= 0:
            return f'{obj.product.name} is currently out of stock.'
        if obj.quantity > avail:
            return f'Only {avail} units are currently available.'
        return None


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total = serializers.SerializerMethodField()
    has_stock_issues = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ['id', 'items', 'total', 'has_stock_issues']

    def get_total(self, obj):
        return obj.get_total()

    def get_has_stock_issues(self, obj):
        for item in obj.items.select_related('product').all():
            avail = item.product.available_stock
            if avail <= 0 or item.quantity > avail:
                return True
        return False
