from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from products.models import Category, Product
from .models import Cart, CartItem


class CartAPITest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user('adminu', 'a@t.com', 'pass1234', is_staff=True)
        self.user1 = User.objects.create_user('user1', 'u1@t.com', 'pass1234')
        self.user2 = User.objects.create_user('user2', 'u2@t.com', 'pass1234')
        self.cat = Category.objects.create(name='Snacks')
        self.prod = Product.objects.create(
            name='Chips', description='Crispy', price=Decimal('2.00'), stocks=3, category=self.cat, created_by=self.admin
        )
        self.oos_prod = Product.objects.create(
            name='Sold Out Soda', description='Zero stock', price=Decimal('1.50'), stocks=0, category=self.cat, created_by=self.admin
        )

    def test_add_to_cart_respects_stock_and_zero_stock(self):
        self.client.force_authenticate(user=self.user1)

        res_oos = self.client.post('/api/cart/add/', {'product_id': self.oos_prod.id, 'quantity': 1}, format='json')
        self.assertEqual(res_oos.status_code, status.HTTP_400_BAD_REQUEST)

        res_too_much = self.client.post('/api/cart/add/', {'product_id': self.prod.id, 'quantity': 4}, format='json')
        self.assertEqual(res_too_much.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Only 3 units', res_too_much.data['error'])

        res_ok = self.client.post('/api/cart/add/', {'product_id': self.prod.id, 'quantity': 2}, format='json')
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)

        cart_res = self.client.get('/api/cart/')
        self.assertEqual(cart_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(cart_res.data['items']), 1)
        self.assertFalse(cart_res.data['has_stock_issues'])

    def test_user_cannot_modify_another_users_cart_item(self):
        cart = Cart.objects.create(user=self.user1)
        item = CartItem.objects.create(cart=cart, product=self.prod, quantity=1)

        self.client.force_authenticate(user=self.user2)
        res = self.client.patch(f'/api/cart/items/{item.id}/update/', {'quantity': 2}, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        res_del = self.client.delete(f'/api/cart/items/{item.id}/remove/')
        self.assertEqual(res_del.status_code, status.HTTP_403_FORBIDDEN)
