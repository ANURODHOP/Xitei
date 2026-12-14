import json
import random
import re
import urllib.error
import urllib.parse
import urllib.request
from django.core.mail import send_mail
from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ObjectDoesNotExist
from django.contrib.auth import login
from django.contrib.auth.models import User
from django.db import transaction
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from social_django.models import UserSocialAuth

from .models import CustomerAddress
from .serializers import CustomerAddressSerializer


def _user_role_payload(user):
    dp = getattr(user, 'delivery_profile', None)
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'is_staff': user.is_staff,
        'is_superuser': user.is_superuser,
        'is_delivery_person': bool(dp and dp.is_active),
        'delivery_profile': (
            {
                'id': dp.id,
                'full_name': dp.full_name,
                'phone': dp.phone,
                'vehicle_type': dp.vehicle_type,
                'vehicle_number': dp.vehicle_number,
                'availability_status': dp.availability_status,
                'is_active': dp.is_active,
            }
            if dp
            else None
        ),
        'date_joined': user.date_joined,
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        email = request.data.get('email')

        if not all([username, password, email]):
            return Response({'error': 'All fields are required'}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(username=username).exists():
            return Response({'error': 'Username already exists'}, status=status.HTTP_400_BAD_REQUEST)

        otp = str(random.randint(1000, 9999))
        pending_data = {'username': username, 'password': password, 'email': email}
        cache.set(f'otp_{email}', {'otp': otp, 'data': pending_data}, timeout=300)

        try:
            send_mail(
                'Your OTP for Registration',
                f'Your OTP is {otp}. It expires in 5 minutes.',
                settings.EMAIL_HOST_USER,
                [email],
                fail_silently=False,
            )
        except Exception as e:
            return Response(
                {'error': f'Unable to send OTP email: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response({'message': 'OTP sent to your email. Please verify.'}, status=status.HTTP_200_OK)


class VerifyOTPView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email')
        otp = request.data.get('otp')

        cached_data = cache.get(f'otp_{email}')
        if not cached_data or cached_data['otp'] != otp:
            return Response({'error': 'Invalid or expired OTP'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            username=cached_data['data']['username'],
            password=cached_data['data']['password'],
            email=cached_data['data']['email']
        )
        user.save()
        cache.delete(f'otp_{email}')

        try:
            send_mail(
                'Registration Successful',
                'Your account has been successfully created on Xitei.',
                settings.EMAIL_HOST_USER,
                [email],
                fail_silently=True,
            )
        except Exception:
            pass

        refresh = RefreshToken.for_user(user)
        return Response({
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'message': 'Registration successful'
        }, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email_or_username = request.data.get('emailOrUsername')
        password = request.data.get('password')

        if not email_or_username or not password:
            return Response({'error': 'Email/Username and password are required'}, status=status.HTTP_400_BAD_REQUEST)

        user = None
        try:
            user = User.objects.get(username=email_or_username)
        except ObjectDoesNotExist:
            user = User.objects.filter(email=email_or_username).first()

        if user and user.check_password(password):
            login(request, user, backend='django.contrib.auth.backends.ModelBackend')
            refresh = RefreshToken.for_user(user)
            return Response({
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'user': _user_role_payload(user),
            }, status=status.HTTP_200_OK)

        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)


def _unique_username_from_email(email):
    base = re.sub(r'[^a-zA-Z0-9_]', '', (email.split('@')[0] or 'user'))[:24] or 'user'
    candidate = base
    suffix = 1
    while User.objects.filter(username=candidate).exists():
        candidate = f'{base[:20]}_{suffix}'
        suffix += 1
    return candidate


class GoogleTokenLoginView(APIView):
    """Verify a Google ID token from Google Identity Services and issue Xitei JWT tokens."""

    permission_classes = [AllowAny]

    def post(self, request):
        id_token = (request.data.get('credential') or request.data.get('id_token') or '').strip()
        if not id_token:
            return Response({'error': 'Google credential token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        verify_url = f'https://oauth2.googleapis.com/tokeninfo?id_token={urllib.parse.quote(id_token)}'
        try:
            with urllib.request.urlopen(verify_url, timeout=8) as resp:
                token_data = json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError:
            return Response({'error': 'Invalid or expired Google credential.'}, status=status.HTTP_401_UNAUTHORIZED)
        except Exception:
            return Response({'error': 'Unable to verify Google login right now. Please try again.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        expected_client_id = (getattr(settings, 'SOCIAL_AUTH_GOOGLE_OAUTH2_KEY', '') or '').strip()
        aud = (token_data.get('aud') or '').strip()
        iss = (token_data.get('iss') or '').strip()
        email = (token_data.get('email') or '').strip().lower()
        email_verified = str(token_data.get('email_verified', '')).lower() == 'true'
        sub = (token_data.get('sub') or '').strip()

        if iss not in ('accounts.google.com', 'https://accounts.google.com'):
            return Response({'error': 'Untrusted Google token issuer.'}, status=status.HTTP_401_UNAUTHORIZED)
        if expected_client_id and aud != expected_client_id:
            return Response({'error': 'Google client ID mismatch.'}, status=status.HTTP_401_UNAUTHORIZED)
        if not email or not email_verified:
            return Response({'error': 'Verified Google email address is required.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            social = UserSocialAuth.objects.select_related('user').filter(provider='google-oauth2', uid=sub).first() if sub else None
            if social and social.user:
                user = social.user
            else:
                user = User.objects.filter(email__iexact=email).first()
                if not user:
                    user = User.objects.create_user(
                        username=_unique_username_from_email(email),
                        email=email,
                        first_name=(token_data.get('given_name') or '')[:30],
                        last_name=(token_data.get('family_name') or '')[:150],
                    )
                    user.set_unusable_password()
                    user.save()
                if sub and not UserSocialAuth.objects.filter(user=user, provider='google-oauth2').exists():
                    UserSocialAuth.objects.create(user=user, provider='google-oauth2', uid=sub, extra_data={})

            updated_fields = []
            if not user.first_name and token_data.get('given_name'):
                user.first_name = token_data['given_name'][:30]
                updated_fields.append('first_name')
            if not user.last_name and token_data.get('family_name'):
                user.last_name = token_data['family_name'][:150]
                updated_fields.append('last_name')
            if updated_fields:
                user.save(update_fields=updated_fields)

        login(request, user, backend='social_core.backends.google.GoogleOAuth2')
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'user': _user_role_payload(user),
                'message': 'Google sign-in successful',
            },
            status=status.HTTP_200_OK,
        )


class ValidateTokenView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = _user_role_payload(request.user)
        data['valid'] = True
        return Response(data)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(_user_role_payload(request.user))

    def patch(self, request):
        user = request.user
        if 'first_name' in request.data:
            user.first_name = (request.data.get('first_name') or '').strip()
        if 'last_name' in request.data:
            user.last_name = (request.data.get('last_name') or '').strip()
        if 'email' in request.data:
            email = (request.data.get('email') or '').strip()
            if email:
                user.email = email
        user.save()
        return Response(_user_role_payload(user))


class AddressListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        addresses = CustomerAddress.objects.filter(user=request.user)
        return Response(CustomerAddressSerializer(addresses, many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = CustomerAddressSerializer(data=request.data)
        if serializer.is_valid():
            address = serializer.save(user=request.user)
            return Response(CustomerAddressSerializer(address).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AddressDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            address = CustomerAddress.objects.get(pk=pk, user=request.user)
        except CustomerAddress.DoesNotExist:
            return Response({'error': 'Address not found'}, status=status.HTTP_404_NOT_FOUND)

        serializer = CustomerAddressSerializer(address, data=request.data, partial=True)
        if serializer.is_valid():
            updated = serializer.save()
            return Response(CustomerAddressSerializer(updated).data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        try:
            address = CustomerAddress.objects.get(pk=pk, user=request.user)
        except CustomerAddress.DoesNotExist:
            return Response({'error': 'Address not found'}, status=status.HTTP_404_NOT_FOUND)

        was_default = address.is_default
        address.delete()
        if was_default:
            next_addr = CustomerAddress.objects.filter(user=request.user).first()
            if next_addr:
                next_addr.is_default = True
                next_addr.save()
        return Response({'message': 'Address deleted'}, status=status.HTTP_200_OK)


class SetDefaultAddressView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            with transaction.atomic():
                address = CustomerAddress.objects.select_for_update().get(pk=pk, user=request.user)
                CustomerAddress.objects.filter(user=request.user, is_default=True).update(is_default=False)
                address.is_default = True
                address.save()
            return Response(CustomerAddressSerializer(address).data, status=status.HTTP_200_OK)
        except CustomerAddress.DoesNotExist:
            return Response({'error': 'Address not found'}, status=status.HTTP_404_NOT_FOUND)
