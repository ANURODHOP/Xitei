from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient


class AuthAndProfileAPITest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('testuser', 'u@test.com', 'pass1234', first_name='Test')
        self.admin = User.objects.create_user('staffuser', 's@test.com', 'pass1234', is_staff=True)

    def test_validate_token_includes_staff_flag(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get('/api/auth/validate-token/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['is_staff'])

        self.client.force_authenticate(user=self.admin)
        res_adm = self.client.get('/api/auth/validate-token/')
        self.assertEqual(res_adm.status_code, status.HTTP_200_OK)
        self.assertTrue(res_adm.data['is_staff'])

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
