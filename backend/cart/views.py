from rest_framework import status
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework.views import APIView

from products.models import Product
from .models import Cart, CartItem
from .serializers import CartItemSerializer, CartSerializer


def get_canonical_cart(request):
    """Return a single stable Cart for an authenticated user (or session for guests)."""
    if request.user and request.user.is_authenticated:
        user_carts = list(Cart.objects.filter(user=request.user).prefetch_related('items').order_by('-updated_at', '-id'))
        if user_carts:
            # Prefer a cart that actually has items if multiple legacy carts exist
            for c in user_carts:
                if c.items.exists():
                    return c
            return user_carts[0]
        session_id = request.session.session_key
        if not session_id:
            request.session.create()
            session_id = request.session.session_key
        return Cart.objects.create(user=request.user, session_id=session_id)

    session_id = request.session.session_key
    if not session_id:
        request.session.create()
        session_id = request.session.session_key
    cart, _ = Cart.objects.get_or_create(user=None, session_id=session_id)
    return cart


def _user_owns_item(request, item):
    if request.user and request.user.is_authenticated:
        return item.cart.user_id == request.user.id
    session_id = request.session.session_key
    return item.cart.user_id is None and session_id and item.cart.session_id == session_id


class CartDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart = get_canonical_cart(request)
        serializer = CartSerializer(cart)
        return Response(serializer.data)


class AddToCartView(APIView):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def post(self, request):
        product_id = request.data.get('product_id')
        try:
            quantity = int(request.data.get('quantity', 1))
        except (TypeError, ValueError):
            return Response({'error': 'Invalid quantity'}, status=status.HTTP_400_BAD_REQUEST)

        if quantity < 1:
            return Response({'error': 'Quantity must be at least 1'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            product = Product.objects.get(id=product_id)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found'}, status=status.HTTP_404_NOT_FOUND)

        available = product.available_stock
        if available <= 0:
            return Response({'error': 'This product is out of stock.'}, status=status.HTTP_400_BAD_REQUEST)

        cart = get_canonical_cart(request)
        item, created = CartItem.objects.get_or_create(cart=cart, product=product)
        new_quantity = item.quantity + quantity if not created else quantity
        if new_quantity > available:
            return Response(
                {'error': f'Only {available} units are available.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item.quantity = new_quantity
        item.save()
        cart.save()  # touch updated_at

        return Response({'message': 'Item added/updated'}, status=status.HTTP_201_CREATED)


class UpdateCartItemView(APIView):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def patch(self, request, pk):
        try:
            item = CartItem.objects.select_related('cart', 'product').get(pk=pk)
        except CartItem.DoesNotExist:
            return Response({'error': 'Item not found'}, status=status.HTTP_404_NOT_FOUND)

        if not _user_owns_item(request, item):
            return Response({'error': 'Not authorized to modify this cart item.'}, status=status.HTTP_403_FORBIDDEN)

        try:
            quantity = int(request.data.get('quantity', item.quantity))
        except (TypeError, ValueError):
            return Response({'error': 'Invalid quantity'}, status=status.HTTP_400_BAD_REQUEST)

        if quantity < 1:
            return Response({'error': 'Invalid quantity'}, status=status.HTTP_400_BAD_REQUEST)

        available = item.product.available_stock
        if available <= 0:
            return Response({'error': 'This product is out of stock.'}, status=status.HTTP_400_BAD_REQUEST)

        if quantity > available:
            return Response(
                {'error': f'Only {available} units are available.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item.quantity = quantity
        item.save()
        item.cart.save()
        serializer = CartItemSerializer(item)
        return Response(serializer.data)


class RemoveFromCartView(APIView):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def delete(self, request, pk):
        try:
            item = CartItem.objects.select_related('cart').get(pk=pk)
        except CartItem.DoesNotExist:
            return Response({'error': 'Item not found'}, status=status.HTTP_404_NOT_FOUND)

        if not _user_owns_item(request, item):
            return Response({'error': 'Not authorized to remove this cart item.'}, status=status.HTTP_403_FORBIDDEN)

        cart = item.cart
        item.delete()
        cart.save()
        return Response({'message': 'Item removed'}, status=status.HTTP_204_NO_CONTENT)
