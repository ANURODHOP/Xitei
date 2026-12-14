from django.contrib import admin
from .models import CustomerAddress


class CustomerAddressAdmin(admin.ModelAdmin):
    list_display = ('user', 'label', 'full_name', 'area', 'city', 'postal_code', 'is_default')
    list_filter = ('city', 'is_default')
    search_fields = ('user__username', 'full_name', 'area', 'city', 'postal_code')


admin.site.register(CustomerAddress, CustomerAddressAdmin)
