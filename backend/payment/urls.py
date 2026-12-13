from django.urls import path
from .views import (
    AdminDashboardView,
    AdminOrderListView,
    AdminOrderStatusUpdateView,
    CancelOrderView,
    ConfirmPaymentView,
    CreatePaymentIntentView,
    UserOrderListView,
)

urlpatterns = [
    path('create-payment-intent/', CreatePaymentIntentView.as_view(), name='create-payment-intent'),
    path('confirm-payment/', ConfirmPaymentView.as_view(), name='confirm-payment'),
    path('orders/', UserOrderListView.as_view(), name='user-orders'),
    path('orders/<int:pk>/cancel/', CancelOrderView.as_view(), name='cancel-order'),
    path('admin/dashboard/', AdminDashboardView.as_view(), name='admin-dashboard'),
    path('admin/orders/', AdminOrderListView.as_view(), name='admin-orders'),
    path('admin/orders/<int:pk>/status/', AdminOrderStatusUpdateView.as_view(), name='admin-order-status'),
]
