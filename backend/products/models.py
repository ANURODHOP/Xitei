from django.db import models
from django.contrib.auth.models import User


OBSOLETE_FASHION_KEYWORDS = (
    'fashion',
    'shoe',
    'shoes',
    'footwear',
    'apparel',
    'clothing',
    'pant',
    'pants',
    'trouser',
    'trousers',
    'shirt',
    'shirts',
    't-shirt',
    't-shirts',
    'jeans',
    'sneaker',
    'sneakers',
    'dress',
    'jacket',
)


def is_obsolete_fashion_name(name: str) -> bool:
    lower = (name or '').strip().lower()
    if not lower:
        return False
    return any(kw in lower for kw in OBSOLETE_FASHION_KEYWORDS)


class Category(models.Model):
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)
    slug = models.SlugField(max_length=120, blank=True, default='')

    class Meta:
        verbose_name_plural = 'Categories'

    def __str__(self):
        return self.name


class Product(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    original_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    stocks = models.PositiveIntegerField(default=0)
    reserved_stock = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    sku = models.CharField(max_length=64, unique=True, null=True, blank=True)
    is_featured = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False)
    prep_time_minutes = models.PositiveIntegerField(default=5)
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name='products')
    image = models.ImageField(upload_to='products/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)

    @property
    def available_stock(self):
        return max(0, int(self.stocks) - int(self.reserved_stock))

    @property
    def stock_status(self):
        avail = self.available_stock
        if avail <= 0:
            return 'out_of_stock'
        if avail <= self.low_stock_threshold:
            return 'low_stock'
        return 'in_stock'

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.sku:
            generated_sku = f'XIT-{self.pk:04d}'
            Product.objects.filter(pk=self.pk).update(sku=generated_sku)
            self.sku = generated_sku

    def __str__(self):
        return self.name


class StockMovement(models.Model):
    REASON_CHOICES = [
        ('initial', 'Initial Stock'),
        ('restock', 'Restock'),
        ('adjustment', 'Manual Adjustment'),
        ('order_placed', 'Order Placed'),
        ('order_cancelled', 'Order Cancelled'),
    ]

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='stock_movements')
    change = models.IntegerField()
    previous_stock = models.PositiveIntegerField()
    new_stock = models.PositiveIntegerField()
    reason = models.CharField(max_length=32, choices=REASON_CHOICES, default='adjustment')
    note = models.CharField(max_length=255, blank=True, default='')
    created_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']

    def __str__(self):
        sign = '+' if self.change >= 0 else ''
        return f'{self.product.name} ({sign}{self.change}) -> {self.new_stock}'


class WishlistItem(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='wishlist_items')
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='wishlisted_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'product')
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.username} -> {self.product.name}'
