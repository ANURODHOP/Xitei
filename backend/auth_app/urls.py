from django.urls import path, include
from .views import (
    AddressDetailView,
    AddressListCreateView,
    GoogleTokenLoginView,
    LoginView,
    ProfileView,
    RegisterView,
    SetDefaultAddressView,
    ValidateTokenView,
    VerifyOTPView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('verify-otp/', VerifyOTPView.as_view(), name='verify-otp'),
    path('login/', LoginView.as_view(), name='login'),
    path('google/', GoogleTokenLoginView.as_view(), name='google-login'),
    path('social/', include('social_django.urls', namespace='social')),
    path('validate-token/', ValidateTokenView.as_view(), name='validate-token'),
    path('profile/', ProfileView.as_view(), name='profile'),
    path('addresses/', AddressListCreateView.as_view(), name='address-list-create'),
    path('addresses/<int:pk>/', AddressDetailView.as_view(), name='address-detail'),
    path('addresses/<int:pk>/set-default/', SetDefaultAddressView.as_view(), name='address-set-default'),
]
