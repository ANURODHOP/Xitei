from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from cart.models import Cart, CartItem
from products.models import Category, Product, StockMovement
from .models import Order


class PaymentAndOrderLifecycleTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user('adm', 'adm@test.com', 'pass1234', is_staff=True)
        self.user = User.objects.create_user('buyer', 'buyer@test.com', 'pass1234')
        self.cat = Category.objects.create(name='Shoes')
        self.product = Product.objects.create(
            name='Sneakers', description='Running', price=Decimal('50.00'), stocks=5, category=self.cat, created_by=self.admin
        )
        self.cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(cart=self.cart, product=self.product, quantity=2)

    def test_create_payment_intent_blocks_insufficient_stock(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            '/api/payment/create-payment-intent/',
            {'cart': [{'product': {'id': self.product.id, 'price': '50.00'}, 'quantity': 6}]},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Insufficient stock', res.data['error'])

    @patch('payment.views.stripe.PaymentIntent.retrieve')
    def test_confirm_payment_deducts_stock_is_idempotent_and_cancel_restores(self, mock_retrieve):
        mock_retrieve.return_value = SimpleNamespace(status='succeeded')
        self.client.force_authenticate(user=self.user)

        res = self.client.post(
            '/api/payment/confirm-payment/',
            {'payment_intent_id': 'pi_test_12345', 'shipping': {'name': 'Buyer One', 'city': 'Kathmandu'}},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stocks, 3)
        self.assertEqual(Order.objects.count(), 1)
        order_id = res.data['order']['id']

        # Duplicate confirm call should NOT deduct stock again
        res_dup = self.client.post(
            '/api/payment/confirm-payment/',
            {'payment_intent_id': 'pi_test_12345'},
            format='json',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stocks, 3)

        # Cancel order restores stock once
        res_cancel = self.client.post(f'/api/payment/orders/{order_id}/cancel/')
        self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stocks, 5)

        # Second cancel should not double-restore
        res_cancel2 = self.client.post(f'/api/payment/orders/{order_id}/cancel/')
        self.assertEqual(res_cancel2.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stocks, 5)
        self.assertEqual(StockMovement.objects.filter(product=self.product).count(), 2)

    def test_admin_dashboard_and_order_status_permissions(self):
        self.client.force_authenticate(user=self.user)
        res_forbidden = self.client.get('/api/payment/admin/dashboard/')
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        order = Order.objects.create(user=self.user, total_amount=Decimal('50.00'), status='processing')
        self.client.force_authenticate(user=self.admin)
        res_dash = self.client.get('/api/payment/admin/dashboard/')
        self.assertEqual(res_dash.status_code, status.HTTP_200_OK)
        self.assertEqual(res_dash.data['stats']['total_orders'], 1)
        self.assertEqual(res_dash.data['stats']['total_revenue'], '50.00')

        res_ship = self.client.patch(
            f'/api/payment/admin/orders/{order.id}/status/',
            {'status': 'shipped'},
            format='json',
        )
        self.assertEqual(res_ship.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ship.data['status'], 'shipped')
