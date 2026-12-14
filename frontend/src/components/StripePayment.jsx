import React, { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useCart } from '../context/CartContext';
import { API_URL } from '../utils/api';

const STRIPE_PK =
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ||
  'pk_test_51S7eH5GuIRFurbVKeLxLiJoCX0OZEG8cnkQTxr6FVilojmgAXAisYHiOjMrsjejxEb8oWzh68DdiIq28j61Xh0Y400Q6jh5dcf';

const stripePromise = loadStripe(STRIPE_PK);

const PaymentForm = ({ onPaymentSuccess, onCloseCart, shipping, addressId = null }) => {
  const { cart, setCart, refreshCart } = useCart();
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setErrorMsg('');

    const token = localStorage.getItem('access_token') || localStorage.getItem('token');

    try {
      const { data } = await axios.post(
        `${API_URL}/api/payment/create-payment-intent/`,
        { cart: cart.items },
        {
          headers: { Authorization: `Bearer ${token}` },
          withCredentials: true,
        }
      );

      const clientSecret = data.clientSecret;

      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement),
          billing_details: shipping?.name
            ? {
                name: shipping.name,
                email: shipping.email || undefined,
              }
            : undefined,
        },
      });

      if (result.error) {
        setErrorMsg(result.error.message || 'Card payment failed.');
        toast.error(result.error.message || 'Card payment failed.');
        setProcessing(false);
        return;
      }

      if (result.paymentIntent.status === 'succeeded') {
        const confirmRes = await axios.post(
          `${API_URL}/api/payment/confirm-payment/`,
          {
            payment_intent_id: result.paymentIntent.id,
            address_id: addressId || undefined,
            shipping: shipping || {},
          },
          {
            headers: { Authorization: `Bearer ${token}` },
            withCredentials: true,
          }
        );
        toast.success('Order confirmed! Thank you for shopping with Xitei.', { autoClose: 4500 });
        setCart({ items: [], total: 0, has_stock_issues: false });
        if (onPaymentSuccess) onPaymentSuccess(confirmRes.data?.order);
        if (onCloseCart) onCloseCart();
        setProcessing(false);
      }
    } catch (error) {
      const serverErr = error.response?.data?.error || 'Payment failed. Please verify your cart and try again.';
      setErrorMsg(serverErr);
      toast.error(serverErr);
      await refreshCart();
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
          Card Details
        </label>
        <div className="p-3.5 border border-gray-300 rounded-md bg-white focus-within:ring-2 focus-within:ring-gray-900">
          <CardElement
            options={{
              hidePostalCode: false,
              style: {
                base: {
                  fontSize: '14px',
                  color: '#111827',
                  '::placeholder': { color: '#9ca3af' },
                },
                invalid: { color: '#dc2626' },
              },
            }}
          />
        </div>
      </div>

      <button
        disabled={!stripe || processing}
        type="submit"
        className="w-full py-3 rounded text-sm font-bold bg-orange-500 hover:bg-orange-600 text-white disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
      >
        {processing ? 'Processing Payment...' : 'Pay & Place Order'}
      </button>
    </form>
  );
};

const StripePayment = ({ onPaymentSuccess, onCloseCart, shipping, addressId = null }) => (
  <Elements stripe={stripePromise}>
    <PaymentForm
      onPaymentSuccess={onPaymentSuccess}
      onCloseCart={onCloseCart}
      shipping={shipping}
      addressId={addressId}
    />
  </Elements>
);

export default StripePayment;
