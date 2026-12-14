from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from payment.models import DeliveryPerson
from .models import CustomerAddress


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
