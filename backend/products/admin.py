from django.contrib import admin
from .models import Category, Product, StockMovement, WishlistItem


class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'sku', 'price', 'stocks', 'reserved_stock', 'low_stock_threshold', 'category', 'is_featured', 'is_archived', 'updated_at')
    search_fields = ('name', 'description', 'sku')
    list_filter = ('category', 'is_featured', 'is_archived', 'created_at')
    fieldsets = (
        (None, {
            'fields': ('name', 'sku', 'description', 'price', 'original_price', 'stocks', 'reserved_stock', 'low_stock_threshold', 'prep_time_minutes', 'category', 'image', 'is_featured', 'is_archived')
        }),
        ('Advanced', {
            'fields': ('created_by', 'created_at', 'updated_at'),
            'classes': ('collapse',),
        }),
    )
    readonly_fields = ('created_at', 'updated_at', 'created_by')

    def save_model(self, request, obj, form, change):
        if not change:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)


class StockMovementAdmin(admin.ModelAdmin):
    list_display = ('product', 'change', 'previous_stock', 'new_stock', 'reason', 'created_by', 'created_at')
    list_filter = ('reason', 'created_at')
    search_fields = ('product__name', 'product__sku', 'note')


admin.site.register(Product, ProductAdmin)
admin.site.register(Category)
admin.site.register(StockMovement, StockMovementAdmin)
admin.site.register(WishlistItem)
