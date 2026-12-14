from rest_framework.permissions import BasePermission


class IsDeliveryPerson(BasePermission):
    """Allow access strictly to active delivery personnel accounts."""

    def has_permission(self, request, view):
        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated:
            return False
        dp = getattr(user, 'delivery_profile', None)
        return bool(dp and dp.is_active)
