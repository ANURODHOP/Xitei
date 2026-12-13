from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import Category, Product, StockMovement


class ProductAndInventoryAPITest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user('adminuser', 'admin@test.com', 'pass1234', is_staff=True)
        self.customer = User.objects.create_user('custuser', 'cust@test.com', 'pass1234', is_staff=False)
        self.cat = Category.objects.create(name='Electronics')
        self.product = Product.objects.create(
            name='Wireless Mouse',
            description='Ergonomic wireless mouse',
            price=Decimal('25.00'),
            stocks=10,
            low_stock_threshold=5,
            category=self.cat,
            created_by=self.admin,
        )

    def test_public_product_list_and_detail(self):
        res = self.client.get('/api/products/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]['sku'], f'XIT-{self.product.pk:04d}')
        self.assertEqual(res.data[0]['stock_status'], 'in_stock')
        self.assertNotIn('reserved_stock', res.data[0])

        detail = self.client.get(f'/api/products/{self.product.pk}/')
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertEqual(detail.data['name'], 'Wireless Mouse')

    def test_non_admin_cannot_access_inventory_or_adjust_stock(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.get('/api/products/admin/inventory/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        res2 = self.client.post(f'/api/products/{self.product.pk}/stock/', {'mode': 'add', 'quantity': 5})
        self.assertEqual(res2.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_stock_add_reduce_and_negative_prevention(self):
        self.client.force_authenticate(user=self.admin)

        res = self.client.post(
            f'/api/products/{self.product.pk}/stock/',
            {'mode': 'add', 'quantity': 5, 'note': 'New shipment'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['stocks'], 15)

        res2 = self.client.post(
            f'/api/products/{self.product.pk}/stock/',
            {'mode': 'reduce', 'quantity': 12, 'note': 'Damaged units'},
            format='json',
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertEqual(res2.data['stocks'], 3)
        self.assertEqual(res2.data['stock_status'], 'low_stock')

        res3 = self.client.post(
            f'/api/products/{self.product.pk}/stock/',
            {'mode': 'reduce', 'quantity': 10},
            format='json',
        )
        self.assertEqual(res3.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stocks, 3)

        self.assertEqual(StockMovement.objects.filter(product=self.product).count(), 2)

    def test_price_filter_and_wishlist_toggle(self):
        res_range = self.client.get('/api/products/?min_price=20&max_price=30')
        self.assertEqual(res_range.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_range.data), 1)

        res_empty = self.client.get('/api/products/?min_price=100')
        self.assertEqual(res_empty.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_empty.data), 0)

        self.client.force_authenticate(user=self.customer)
        tog1 = self.client.post('/api/products/wishlist/toggle/', {'product_id': self.product.pk}, format='json')
        self.assertEqual(tog1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(tog1.data['wishlisted'])

        wl = self.client.get('/api/products/wishlist/')
        self.assertEqual(wl.status_code, status.HTTP_200_OK)
        self.assertEqual(len(wl.data), 1)

        tog2 = self.client.post('/api/products/wishlist/toggle/', {'product_id': self.product.pk}, format='json')
        self.assertEqual(tog2.status_code, status.HTTP_200_OK)
        self.assertFalse(tog2.data['wishlisted'])
