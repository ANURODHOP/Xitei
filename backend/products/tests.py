from decimal import Decimal
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from payment.models import Order, OrderItem
from .models import Category, Product, StockMovement


class ProductAndInventoryAPITest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user('adminuser', 'admin@test.com', 'pass1234', is_staff=True)
        self.customer = User.objects.create_user('custuser', 'cust@test.com', 'pass1234', is_staff=False)
        self.cat = Category.objects.create(name='Snacks & Chips', slug='snacks-chips')
        self.fashion_cat = Category.objects.create(name='Fashion', slug='fashion', is_active=False)
        self.product = Product.objects.create(
            name='Classic Salted Chips',
            description='Crisp kettle-cooked salted chips',
            price=Decimal('1.50'),
            original_price=Decimal('2.00'),
            stocks=10,
            low_stock_threshold=5,
            category=self.cat,
            created_by=self.admin,
        )
        self.archived_fashion = Product.objects.create(
            name='Zara Jeans',
            description='Legacy denim',
            price=Decimal('25.00'),
            stocks=5,
            is_archived=True,
            category=self.fashion_cat,
            created_by=self.admin,
        )

    def test_public_product_list_excludes_archived_and_fashion(self):
        res = self.client.get('/api/products/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]['name'], 'Classic Salted Chips')
        self.assertEqual(res.data[0]['sku'], f'XIT-{self.product.pk:04d}')
        self.assertEqual(res.data[0]['stock_status'], 'in_stock')
        self.assertNotIn('reserved_stock', res.data[0])

        cats = self.client.get('/api/products/categories/')
        self.assertEqual(cats.status_code, status.HTTP_200_OK)
        self.assertEqual([c['name'] for c in cats.data], ['Snacks & Chips'])

        detail_arch = self.client.get(f'/api/products/{self.archived_fashion.pk}/')
        self.assertEqual(detail_arch.status_code, status.HTTP_404_NOT_FOUND)

    def test_admin_cannot_create_obsolete_fashion_category_or_product(self):
        self.client.force_authenticate(user=self.admin)
        cat_res = self.client.post('/api/products/admin/categories/', {'name': 'Footwear'}, format='json')
        self.assertEqual(cat_res.status_code, status.HTTP_400_BAD_REQUEST)

        prod_res = self.client.post(
            '/api/products/create/',
            {
                'name': 'Running Sneakers',
                'description': 'Shoes',
                'price': '30.00',
                'stocks': 10,
                'category': self.cat.pk,
            },
            format='json',
        )
        self.assertEqual(prod_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_delete_product_with_orders_soft_archives(self):
        order = Order.objects.create(user=self.customer, total_amount=Decimal('1.50'), status='delivered')
        OrderItem.objects.create(
            order=order,
            product=self.product,
            product_name=self.product.name,
            quantity=1,
            unit_price=Decimal('1.50'),
        )
        self.client.force_authenticate(user=self.admin)
        res = self.client.delete(f'/api/products/{self.product.pk}/delete/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['archived'])
        self.product.refresh_from_db()
        self.assertTrue(self.product.is_archived)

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

    def test_price_filter_discounted_and_wishlist_toggle(self):
        res_range = self.client.get('/api/products/?min_price=1&max_price=3&discounted=true')
        self.assertEqual(res_range.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_range.data), 1)

        res_empty = self.client.get('/api/products/?min_price=100')
        self.assertEqual(res_empty.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_empty.data), 0)

        self.client.force_authenticate(user=self.customer)
        tog1 = self.client.post('/api/products/wishlist/toggle/', {'product_id': self.product.pk}, format='json')
        self.assertEqual(tog1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(tog1.data['wishlisted'])
