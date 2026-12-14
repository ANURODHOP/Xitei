import io
import json
from unittest.mock import patch
from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from payment.models import DeliveryPerson
from .models import CustomerAddress
from .pipeline import _is_allowed_frontend_origin


class AuthAndProfileAPITest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('testuser', 'u@test.com', 'pass1234', first_name='Test')
        self.admin = User.objects.create_user('staffuser', 's@test.com', 'pass1234', is_staff=True)
        self.driver_user = User.objects.create_user('rider1', 'r@test.com', 'pass1234', first_name='Ramesh')
        self.driver = DeliveryPerson.objects.create(
            user=self.driver_user,
            full_name='Ramesh Thapa',
            phone='9800001111',
            vehicle_type='scooter',
            vehicle_number='BA-12-PA-1234',
        )

    def test_validate_token_includes_role_flags(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get('/api/auth/validate-token/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['is_staff'])
        self.assertFalse(res.data['is_delivery_person'])

        self.client.force_authenticate(user=self.admin)
        res_adm = self.client.get('/api/auth/validate-token/')
        self.assertEqual(res_adm.status_code, status.HTTP_200_OK)
        self.assertTrue(res_adm.data['is_staff'])
        self.assertFalse(res_adm.data['is_delivery_person'])

        self.client.force_authenticate(user=self.driver_user)
        res_drv = self.client.get('/api/auth/validate-token/')
        self.assertEqual(res_drv.status_code, status.HTTP_200_OK)
        self.assertFalse(res_drv.data['is_staff'])
        self.assertTrue(res_drv.data['is_delivery_person'])
        self.assertEqual(res_drv.data['delivery_profile']['full_name'], 'Ramesh Thapa')

    def test_profile_update(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.patch(
            '/api/auth/profile/',
            {'first_name': 'Updated', 'last_name': 'Name'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['first_name'], 'Updated')
        self.assertEqual(res.data['last_name'], 'Name')

    def test_customer_address_crud_and_default_switch(self):
        self.client.force_authenticate(user=self.user)
        a1 = self.client.post(
            '/api/auth/addresses/',
            {
                'label': 'Home',
                'full_name': 'Test Buyer',
                'phone': '9811111111',
                'house_number': '12B',
                'street': 'Durbar Marg',
                'area': 'Lazimpat',
                'city': 'Kathmandu',
                'state': 'Bagmati',
                'postal_code': '44600',
                'landmark': 'Near Bluebird Mall',
                'latitude': 27.7172,
                'longitude': 85.3240,
            },
            format='json',
        )
        self.assertEqual(a1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(a1.data['is_default'])

        a2 = self.client.post(
            '/api/auth/addresses/',
            {
                'label': 'Office',
                'full_name': 'Test Buyer',
                'phone': '9811111111',
                'house_number': '5F',
                'street': 'Pulchowk Rd',
                'area': 'Jhamsikhel',
                'city': 'Lalitpur',
                'state': 'Bagmati',
                'postal_code': '44700',
                'is_default': False,
            },
            format='json',
        )
        self.assertEqual(a2.status_code, status.HTTP_201_CREATED)
        self.assertFalse(a2.data['is_default'])

        set_def = self.client.post(f"/api/auth/addresses/{a2.data['id']}/set-default/")
        self.assertEqual(set_def.status_code, status.HTTP_200_OK)
        self.assertTrue(CustomerAddress.objects.get(pk=a2.data['id']).is_default)
        self.assertFalse(CustomerAddress.objects.get(pk=a1.data['id']).is_default)

        bad_coord = self.client.post(
            '/api/auth/addresses/',
            {
                'full_name': 'Bad',
                'phone': '98111',
                'house_number': '1',
                'street': 'Main',
                'area': 'Center',
                'city': 'Kathmandu',
                'state': 'Bagmati',
                'postal_code': '44600',
                'latitude': 120.0,
            },
            format='json',
        )
        self.assertEqual(bad_coord.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(SOCIAL_AUTH_GOOGLE_OAUTH2_KEY='test-client-id.apps.googleusercontent.com')
    @patch('auth_app.views.urllib.request.urlopen')
    def test_google_id_token_login_creates_and_links_user(self, mock_urlopen):
        class FakeResp(io.BytesIO):
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        # 1. Brand new Google user
        payload1 = json.dumps({
            'aud': 'test-client-id.apps.googleusercontent.com',
            'iss': 'https://accounts.google.com',
            'sub': 'google-uid-001',
            'email': 'newgoogle@example.com',
            'email_verified': 'true',
            'given_name': 'Naya',
            'family_name': 'User',
        }).encode('utf-8')
        mock_urlopen.return_value = FakeResp(payload1)

        res = self.client.post('/api/auth/google/', {'credential': 'fake-jwt-1'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)
        self.assertEqual(res.data['user']['email'], 'newgoogle@example.com')

        # 2. Existing customer logs in via Google using same verified email
        payload2 = json.dumps({
            'aud': 'test-client-id.apps.googleusercontent.com',
            'iss': 'accounts.google.com',
            'sub': 'google-uid-002',
            'email': 'u@test.com',
            'email_verified': 'true',
        }).encode('utf-8')
        mock_urlopen.return_value = FakeResp(payload2)

        res2 = self.client.post('/api/auth/google/', {'credential': 'fake-jwt-2'}, format='json')
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data['user']['username'], 'testuser')

        # 3. Mismatched client audience must fail 401
        payload_bad = json.dumps({
            'aud': 'wrong-client-id',
            'iss': 'https://accounts.google.com',
            'sub': 'google-uid-003',
            'email': 'attacker@example.com',
            'email_verified': 'true',
        }).encode('utf-8')
        mock_urlopen.return_value = FakeResp(payload_bad)

        res_bad = self.client.post('/api/auth/google/', {'credential': 'fake-jwt-bad'}, format='json')
        self.assertEqual(res_bad.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_oauth_origin_allowlist(self):
        self.assertTrue(_is_allowed_frontend_origin('https://xitei-frontend.vercel.app'))
        self.assertTrue(_is_allowed_frontend_origin('http://localhost:5173'))
        self.assertFalse(_is_allowed_frontend_origin('https://evil-phishing.example.com'))
