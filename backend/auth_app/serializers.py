from decimal import Decimal, InvalidOperation
from rest_framework import serializers
from .models import CustomerAddress


class CustomerAddressSerializer(serializers.ModelSerializer):
    formatted_address = serializers.SerializerMethodField()

    class Meta:
        model = CustomerAddress
        fields = [
            'id',
            'label',
            'full_name',
            'phone',
            'house_number',
            'street',
            'area',
            'city',
            'state',
            'postal_code',
            'landmark',
            'latitude',
            'longitude',
            'is_default',
            'formatted_address',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'formatted_address']

    def get_formatted_address(self, obj):
        return obj.formatted_line()

    def validate(self, attrs):
        required_fields = ['full_name', 'phone', 'house_number', 'street', 'area', 'city', 'state', 'postal_code']
        if self.instance is None:
            for field in required_fields:
                val = (attrs.get(field) or '').strip()
                if not val:
                    raise serializers.ValidationError({field: f'{field.replace("_", " ").title()} is required.'})
                attrs[field] = val
        else:
            for field in required_fields:
                if field in attrs:
                    val = (attrs.get(field) or '').strip()
                    if not val:
                        raise serializers.ValidationError({field: f'{field.replace("_", " ").title()} cannot be empty.'})
                    attrs[field] = val

        for coord, lo, hi in (('latitude', -90, 90), ('longitude', -180, 180)):
            if coord in attrs and attrs[coord] is not None and attrs[coord] != '':
                try:
                    val = Decimal(str(attrs[coord]))
                except (InvalidOperation, ValueError):
                    raise serializers.ValidationError({coord: f'Invalid {coord}.'})
                if val < lo or val > hi:
                    raise serializers.ValidationError({coord: f'{coord} out of range.'})
                attrs[coord] = val
        return attrs
