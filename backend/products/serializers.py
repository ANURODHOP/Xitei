from rest_framework import serializers
from .models import Product, Category, StockMovement, WishlistItem


class CategorySerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'is_active', 'product_count']


class ProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    available_stock = serializers.IntegerField(read_only=True)
    stock_status = serializers.CharField(read_only=True)

    class Meta:
        model = Product
        fields = [
            'id',
            'name',
            'description',
            'price',
            'original_price',
            'stocks',
            'available_stock',
            'low_stock_threshold',
            'stock_status',
            'sku',
            'is_featured',
            'is_archived',
            'prep_time_minutes',
            'category',
            'image',
            'created_at',
            'updated_at',
        ]


class AdminProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    available_stock = serializers.IntegerField(read_only=True)
    stock_status = serializers.CharField(read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Product
        fields = [
            'id',
            'name',
            'description',
            'price',
            'original_price',
            'stocks',
            'reserved_stock',
            'available_stock',
            'low_stock_threshold',
            'stock_status',
            'sku',
            'is_featured',
            'is_archived',
            'prep_time_minutes',
            'category',
            'image',
            'created_at',
            'updated_at',
            'created_by',
            'created_by_username',
        ]


class StockMovementSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True, default=None)

    class Meta:
        model = StockMovement
        fields = [
            'id',
            'product',
            'product_name',
            'product_sku',
            'change',
            'previous_stock',
            'new_stock',
            'reason',
            'note',
            'created_by',
            'created_by_username',
            'created_at',
        ]


class WishlistItemSerializer(serializers.ModelSerializer):
    product = ProductSerializer(read_only=True)

    class Meta:
        model = WishlistItem
        fields = ['id', 'product', 'created_at']
