from django.conf import settings
from django.db import models, transaction


class CustomerAddress(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='addresses',
    )
    label = models.CharField(max_length=40, default='Home')
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=40)
    house_number = models.CharField(max_length=80)
    street = models.CharField(max_length=200)
    area = models.CharField(max_length=150)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=30)
    landmark = models.CharField(max_length=255, blank=True, default='')
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_default', '-updated_at', '-id']

    def to_snapshot(self):
        return {
            'address_id': self.pk,
            'label': self.label,
            'full_name': self.full_name,
            'phone': self.phone,
            'house_number': self.house_number,
            'street': self.street,
            'area': self.area,
            'city': self.city,
            'state': self.state,
            'postal_code': self.postal_code,
            'landmark': self.landmark,
            'latitude': float(self.latitude) if self.latitude is not None else None,
            'longitude': float(self.longitude) if self.longitude is not None else None,
        }

    def formatted_line(self):
        parts = [
            self.house_number,
            self.street,
            self.area,
            self.city,
            self.state,
            self.postal_code,
        ]
        return ', '.join(p for p in parts if p)

    def save(self, *args, **kwargs):
        with transaction.atomic():
            if not CustomerAddress.objects.filter(user=self.user).exclude(pk=self.pk).exists():
                self.is_default = True
            if self.is_default:
                CustomerAddress.objects.filter(user=self.user, is_default=True).exclude(pk=self.pk).update(is_default=False)
            super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.label} - {self.full_name} ({self.area}, {self.city})'
