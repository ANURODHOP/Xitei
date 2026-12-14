from django.conf import settings
from django.db import models
from products.models import Product


class DeliveryPerson(models.Model):
    VEHICLE_CHOICES = [
        ('scooter', 'Scooter'),
        ('bike', 'Motorbike'),
        ('bicycle', 'Bicycle / E-Bike'),
        ('ev', 'EV Van'),
        ('van', 'Delivery Van'),
    ]

    AVAILABILITY_CHOICES = [
        ('available', 'Available'),
        ('assigned', 'Assigned'),
        ('on_delivery', 'On Delivery'),
        ('inactive', 'Inactive'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='delivery_profile',
    )
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=40)
    email = models.EmailField(blank=True, default='')
    profile_photo = models.ImageField(upload_to='delivery/', null=True, blank=True)
    vehicle_type = models.CharField(max_length=32, choices=VEHICLE_CHOICES, default='scooter')
    vehicle_number = models.CharField(max_length=50, blank=True, default='')
    availability_status = models.CharField(max_length=24, choices=AVAILABILITY_CHOICES, default='available')
    is_active = models.BooleanField(default=True)
    current_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    current_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    location_updated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['full_name', 'id']

    def __str__(self):
        return f'{self.full_name} ({self.availability_status})'


class Order(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('shipped', 'Shipped'),
        ('delivered', 'Delivered'),
        ('cancelled', 'Cancelled'),
    ]

    DELIVERY_STATUS_CHOICES = [
        ('unassigned', 'Unassigned'),
        ('assigned', 'Assigned'),
        ('picked_up', 'Picked Up'),
        ('on_the_way', 'On the Way'),
        ('delivered', 'Delivered'),
        ('failed', 'Delivery Failed'),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='orders')
    order_number = models.CharField(max_length=32, unique=True, blank=True)
    payment_intent_id = models.CharField(max_length=255, unique=True, null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='processing')
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    shipping_name = models.CharField(max_length=150, blank=True, default='')
    shipping_email = models.EmailField(blank=True, default='')
    shipping_phone = models.CharField(max_length=40, blank=True, default='')
    shipping_address = models.CharField(max_length=255, blank=True, default='')
    shipping_city = models.CharField(max_length=100, blank=True, default='')
    shipping_postal_code = models.CharField(max_length=30, blank=True, default='')
    shipping_country = models.CharField(max_length=100, blank=True, default='')

    delivery_address_snapshot = models.JSONField(default=dict, blank=True)
    delivery_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    delivery_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    delivery_person = models.ForeignKey(
        DeliveryPerson,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='assigned_orders',
    )
    delivery_status = models.CharField(max_length=24, choices=DELIVERY_STATUS_CHOICES, default='unassigned')
    assigned_at = models.DateTimeField(null=True, blank=True)
    picked_up_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    delivery_failure_reason = models.CharField(max_length=255, blank=True, default='')

    stock_deducted = models.BooleanField(default=True)
    stock_restored = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', '-id']

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.order_number:
            generated = f'ORD-{self.pk:05d}'
            Order.objects.filter(pk=self.pk).update(order_number=generated)
            self.order_number = generated

    def __str__(self):
        return f'{self.order_number or self.pk} - {self.user.username}'


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, null=True, blank=True, on_delete=models.SET_NULL, related_name='order_items')
    product_name = models.CharField(max_length=200)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(default=1)

    @property
    def subtotal(self):
        return self.unit_price * self.quantity

    def __str__(self):
        return f'{self.quantity} x {self.product_name}'
