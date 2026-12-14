from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch
from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from auth_app.models import CustomerAddress
from cart.models import Cart, CartItem
from products.models import Category, Product, StockMovement
from .models import DeliveryPerson, Order


class PaymentAndOrderLifecycleTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user('adm', 'adm@test.com', 'pass1234', is_staff=True)
        self.user = User.objects.create_user('buyer', 'buyer@test.com', 'pass1234', first_name='Buyer')
        self.other_user = User.objects.create_user('other', 'other@test.com', 'pass1234')
        self.driver_user1 = User.objects.create_user('rider1', 'r1@test.com', 'pass1234')
        self.driver_user2 = User.objects.create_user('rider2', 'r2@test.com', 'pass1234')
        self.cat = Category.objects.create(name='Snacks & Chips', slug='snacks-chips')
        self.product = Product.objects.create(
            name='Spicy Kettle Chips',
            description='Crispy spiced potato crisps',
            price=Decimal('2.50'),
            stocks=5,
            prep_time_minutes=3,
            category=self.cat,
            created_by=self.admin,
        )
        self.address = CustomerAddress.objects.create(
            user=self.user,
            label='Home',
            full_name='Buyer One',
            phone='9801112222',
            house_number='21A',
            street='New Baneshwor',
            area='Shankhamul',
            city='Kathmandu',
            state='Bagmati',
            postal_code='44600',
            latitude=27.6915,
            longitude=85.3420,
            is_default=True,
        )
        self.cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(cart=self.cart, product=self.product, quantity=2)

    def test_create_payment_intent_blocks_insufficient_stock(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            '/api/payment/create-payment-intent/',
            {'cart': [{'product': {'id': self.product.id, 'price': '2.50'}, 'quantity': 6}]},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Insufficient stock', res.data['error'])

    @patch('payment.views.stripe.PaymentIntent.retrieve')
    def test_confirm_payment_saves_address_snapshot_and_cancel_restores_stock(self, mock_retrieve):
        mock_retrieve.return_value = SimpleNamespace(status='succeeded')
        self.client.force_authenticate(user=self.user)

        res = self.client.post(
            '/api/payment/confirm-payment/',
            {'payment_intent_id': 'pi_test_12345', 'address_id': self.address.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        order_id = res.data['order']['id']
        order = Order.objects.get(pk=order_id)
        self.assertEqual(order.delivery_address_snapshot['street'], 'New Baneshwor')
        self.assertAlmostEqual(float(order.delivery_lat), 27.6915, places=4)

        # Editing saved address later must NOT mutate the order's address snapshot
        self.address.street = 'Changed Street'
        self.address.save()
        order.refresh_from_db()
        self.assertEqual(order.delivery_address_snapshot['street'], 'New Baneshwor')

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
        self.assertEqual(StockMovement.objects.filter(product=self.product).count(), 2)

    def test_delivery_assignment_workflow_role_isolation_and_live_tracking(self):
        driver1 = DeliveryPerson.objects.create(
            user=self.driver_user1,
            full_name='Suman Rai',
            phone='9800001001',
            vehicle_type='scooter',
            vehicle_number='BA-90-1122',
            availability_status='available',
            is_active=True,
        )
        driver2 = DeliveryPerson.objects.create(
            user=self.driver_user2,
            full_name='Inactive Rider',
            phone='9800001002',
            vehicle_type='bicycle',
            availability_status='inactive',
            is_active=False,
        )
        order = Order.objects.create(
            user=self.user,
            total_amount=Decimal('5.00'),
            status='processing',
            shipping_address='New Baneshwor, Kathmandu',
            delivery_lat=27.6915,
            delivery_lng=85.3420,
            delivery_address_snapshot=self.address.to_snapshot(),
        )

        # Delivery person cannot access admin endpoints
        self.client.force_authenticate(user=self.driver_user1)
        res_adm_block = self.client.get('/api/payment/admin/dashboard/')
        self.assertEqual(res_adm_block.status_code, status.HTTP_403_FORBIDDEN)

        # Admin cannot assign inactive driver
        self.client.force_authenticate(user=self.admin)
        res_bad_assign = self.client.post(
            f'/api/payment/admin/orders/{order.id}/assign-delivery/',
            {'delivery_person_id': driver2.id},
            format='json',
        )
        self.assertEqual(res_bad_assign.status_code, status.HTTP_400_BAD_REQUEST)

        # Admin assigns available driver1
        res_assign = self.client.post(
            f'/api/payment/admin/orders/{order.id}/assign-delivery/',
            {'delivery_person_id': driver1.id},
            format='json',
        )
        self.assertEqual(res_assign.status_code, status.HTTP_200_OK)
        driver1.refresh_from_db()
        order.refresh_from_db()
        self.assertEqual(driver1.availability_status, 'assigned')
        self.assertEqual(order.delivery_person_id, driver1.id)
        self.assertEqual(order.delivery_status, 'assigned')

        # Driver1 updates live location & status transitions
        self.client.force_authenticate(user=self.driver_user1)
        dash = self.client.get('/api/payment/delivery/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(len(dash.data['orders']), 1)

        loc_res = self.client.post(
            '/api/payment/delivery/location/',
            {'latitude': 27.7050, 'longitude': 85.3300},
            format='json',
        )
        self.assertEqual(loc_res.status_code, status.HTTP_200_OK)

        st_res = self.client.patch(
            f'/api/payment/delivery/orders/{order.id}/status/',
            {'delivery_status': 'on_the_way'},
            format='json',
        )
        self.assertEqual(st_res.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        driver1.refresh_from_db()
        self.assertEqual(order.status, 'shipped')
        self.assertEqual(driver1.availability_status, 'on_delivery')

        # Unrelated user cannot view tracking
        self.client.force_authenticate(user=self.other_user)
        trk_forbidden = self.client.get(f'/api/payment/orders/{order.id}/tracking/')
        self.assertEqual(trk_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Order owner sees live driver coords and real ETA range
        self.client.force_authenticate(user=self.user)
        trk = self.client.get(f'/api/payment/orders/{order.id}/tracking/')
        self.assertEqual(trk.status_code, status.HTTP_200_OK)
        self.assertTrue(trk.data['tracking_active'])
        self.assertIsNotNone(trk.data['delivery_person']['current_lat'])
        self.assertGreater(trk.data['eta']['max_minutes'], 0)

        # Another driver cannot update driver1's order (403 for inactive, 404 if active)
        self.client.force_authenticate(user=self.driver_user2)
        other_drv_res = self.client.patch(
            f'/api/payment/delivery/orders/{order.id}/status/',
            {'delivery_status': 'delivered'},
            format='json',
        )
        self.assertIn(other_drv_res.status_code, [status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND])

        # Driver1 completes delivery -> releases availability & stops live tracking
        self.client.force_authenticate(user=self.driver_user1)
        done_res = self.client.patch(
            f'/api/payment/delivery/orders/{order.id}/status/',
            {'delivery_status': 'delivered'},
            format='json',
        )
        self.assertEqual(done_res.status_code, status.HTTP_200_OK)
        driver1.refresh_from_db()
        order.refresh_from_db()
        self.assertEqual(driver1.availability_status, 'available')
        self.assertEqual(order.status, 'delivered')

        self.client.force_authenticate(user=self.user)
        trk_done = self.client.get(f'/api/payment/orders/{order.id}/tracking/')
        self.assertEqual(trk_done.status_code, status.HTTP_200_OK)
        self.assertFalse(trk_done.data['tracking_active'])
        self.assertIsNone(trk_done.data['delivery_person']['current_lat'])
