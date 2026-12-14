from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.db.models import Count, F, Q, Sum
from django.db.models.functions import Coalesce
from django.utils.text import slugify
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Category, Product, StockMovement, WishlistItem, is_obsolete_fashion_name
from .serializers import (
    AdminProductSerializer,
    CategorySerializer,
    ProductSerializer,
    StockMovementSerializer,
    WishlistItemSerializer,
)


def _resolve_category(data):
    category_id = data.get('category_id')
    category_val = data.get('category')

    if category_id:
        cat = Category.objects.filter(pk=category_id).first()
        if not cat:
            return None
        if not cat.is_active or is_obsolete_fashion_name(cat.name):
            raise ValueError(f'Category "{cat.name}" is a disabled fashion category and cannot be used.')
        return cat

    if category_val is not None and str(category_val).strip() != '':
        raw = str(category_val).strip()
        if raw.isdigit():
            cat = Category.objects.filter(pk=int(raw)).first()
            if cat:
                if not cat.is_active or is_obsolete_fashion_name(cat.name):
                    raise ValueError(f'Category "{cat.name}" is a disabled fashion category and cannot be used.')
                return cat
        if is_obsolete_fashion_name(raw):
            raise ValueError(f'Fashion category "{raw}" is not permitted on Xitei Quick-Commerce.')
        existing = Category.objects.filter(name__iexact=raw).first()
        if existing:
            if not existing.is_active:
                raise ValueError(f'Category "{existing.name}" is inactive.')
            return existing
        return Category.objects.create(name=raw, slug=slugify(raw), is_active=True)
    return None


def _parse_bool(val, default=False):
    if val is None or val == '':
        return default
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in ('true', '1', 'yes', 'on')


def _parse_non_negative_int(val, field_name, default=None):
    if val is None or val == '':
        return default
    try:
        parsed = int(val)
    except (TypeError, ValueError):
        raise ValueError(f'{field_name} must be a valid integer.')
    if parsed < 0:
        raise ValueError(f'{field_name} cannot be negative.')
    return parsed


def _parse_decimal(val, field_name, allow_none=False):
    if val is None or str(val).strip() == '':
        if allow_none:
            return None
        raise ValueError(f'{field_name} is required.')
    try:
        parsed = Decimal(str(val))
    except (InvalidOperation, ValueError):
        raise ValueError(f'{field_name} must be a valid decimal number.')
    if parsed < 0:
        raise ValueError(f'{field_name} cannot be negative.')
    return parsed


class ProductListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            queryset = Product.objects.select_related('category').filter(
                is_archived=False,
                category__is_active=True,
            )

            search = request.query_params.get('search', '').strip()
            if search:
                queryset = queryset.filter(
                    Q(name__icontains=search)
                    | Q(description__icontains=search)
                    | Q(category__name__icontains=search)
                    | Q(sku__icontains=search)
                )

            category = request.query_params.get('category', '').strip()
            if category and category.lower() != 'all':
                if category.isdigit():
                    queryset = queryset.filter(category_id=int(category))
                else:
                    queryset = queryset.filter(category__name__iexact=category)

            in_stock = request.query_params.get('in_stock', '').strip().lower()
            if in_stock in ('true', '1'):
                queryset = queryset.filter(stocks__gt=0)

            discounted = request.query_params.get('discounted', '').strip().lower()
            if discounted in ('true', '1'):
                queryset = queryset.filter(original_price__isnull=False, original_price__gt=F('price'))

            min_price = request.query_params.get('min_price', '').strip()
            if min_price != '':
                try:
                    queryset = queryset.filter(price__gte=Decimal(min_price))
                except (InvalidOperation, ValueError):
                    pass

            max_price = request.query_params.get('max_price', '').strip()
            if max_price != '':
                try:
                    queryset = queryset.filter(price__lte=Decimal(max_price))
                except (InvalidOperation, ValueError):
                    pass

            sort = request.query_params.get('sort', '').strip()
            if sort == 'price_asc':
                queryset = queryset.order_by('price', '-created_at')
            elif sort == 'price_desc':
                queryset = queryset.order_by('-price', '-created_at')
            elif sort == 'newest':
                queryset = queryset.order_by('-created_at')
            elif sort == 'popular':
                queryset = queryset.annotate(
                    units_sold=Coalesce(Sum('order_items__quantity'), 0)
                ).order_by('-units_sold', '-is_featured', '-created_at')
            elif sort == 'featured':
                queryset = queryset.order_by('-is_featured', '-created_at')
            else:
                queryset = queryset.order_by('-created_at', 'id')

            serializer = ProductSerializer(queryset, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {'error': f'Failed to load products: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class ProductDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk):
        try:
            product = Product.objects.select_related('category').get(
                pk=pk,
                is_archived=False,
                category__is_active=True,
            )
            serializer = ProductSerializer(product)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found'}, status=status.HTTP_404_NOT_FOUND)


class CategoryListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        categories = (
            Category.objects.filter(is_active=True)
            .annotate(product_count=Count('products', filter=Q(products__is_archived=False)))
            .order_by('name')
        )
        serializer = CategorySerializer(categories, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminCategoryListCreateView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        categories = (
            Category.objects.filter(is_active=True)
            .annotate(product_count=Count('products', filter=Q(products__is_archived=False)))
            .order_by('name')
        )
        serializer = CategorySerializer(categories, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        name = (request.data.get('name') or '').strip()
        if not name:
            return Response({'error': 'Category name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if is_obsolete_fashion_name(name):
            return Response(
                {'error': f'Fashion category "{name}" is not permitted on Xitei Quick-Commerce.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        existing = Category.objects.filter(name__iexact=name).first()
        if existing:
            if not existing.is_active:
                existing.is_active = True
                existing.save()
            return Response(CategorySerializer(existing).data, status=status.HTTP_200_OK)
        cat = Category.objects.create(name=name, slug=slugify(name), is_active=True)
        return Response(CategorySerializer(cat).data, status=status.HTTP_201_CREATED)


class AdminCategoryDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        try:
            cat = Category.objects.get(pk=pk)
        except Category.DoesNotExist:
            return Response({'error': 'Category not found'}, status=status.HTTP_404_NOT_FOUND)

        if 'name' in request.data:
            name = (request.data.get('name') or '').strip()
            if not name:
                return Response({'error': 'Category name cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
            if is_obsolete_fashion_name(name):
                return Response(
                    {'error': f'Fashion category "{name}" is not permitted on Xitei Quick-Commerce.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            cat.name = name
            cat.slug = slugify(name)
        if 'is_active' in request.data:
            cat.is_active = _parse_bool(request.data.get('is_active'), default=cat.is_active)
        cat.save()
        return Response(CategorySerializer(cat).data, status=status.HTTP_200_OK)


class WishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = WishlistItem.objects.filter(
            user=request.user,
            product__is_archived=False,
            product__category__is_active=True,
        ).select_related('product__category')
        serializer = WishlistItemSerializer(items, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class WishlistToggleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        product_id = request.data.get('product_id')
        try:
            product = Product.objects.get(pk=product_id, is_archived=False, category__is_active=True)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found'}, status=status.HTTP_404_NOT_FOUND)

        existing = WishlistItem.objects.filter(user=request.user, product=product).first()
        if existing:
            existing.delete()
            return Response({'wishlisted': False, 'product_id': product.id}, status=status.HTTP_200_OK)

        WishlistItem.objects.create(user=request.user, product=product)
        return Response({'wishlisted': True, 'product_id': product.id}, status=status.HTTP_201_CREATED)


class ProductCreateView(APIView):
    permission_classes = [IsAdminUser]
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def post(self, request):
        try:
            name = (request.data.get('name') or '').strip()
            description = (request.data.get('description') or '').strip()
            if not name or not description:
                return Response(
                    {'error': 'Name and description are required.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if is_obsolete_fashion_name(name):
                return Response(
                    {'error': 'Fashion products are disabled on Xitei Quick-Commerce.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            price = _parse_decimal(request.data.get('price'), 'Price')
            original_price = _parse_decimal(
                request.data.get('original_price'), 'Original price', allow_none=True
            )
            stocks = _parse_non_negative_int(request.data.get('stocks'), 'Stocks', default=0)
            low_stock_threshold = _parse_non_negative_int(
                request.data.get('low_stock_threshold'), 'Low stock threshold', default=5
            )
            prep_time_minutes = _parse_non_negative_int(
                request.data.get('prep_time_minutes'), 'Prep time', default=5
            )
            category = _resolve_category(request.data)
            if not category:
                return Response(
                    {'error': 'Category is required.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            sku = (request.data.get('sku') or '').strip() or None
            if sku and Product.objects.filter(sku=sku).exists():
                return Response(
                    {'error': f'SKU "{sku}" already exists.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            is_featured = _parse_bool(request.data.get('is_featured'), default=False)
            image = request.FILES.get('image')

            with transaction.atomic():
                product = Product.objects.create(
                    name=name,
                    description=description,
                    price=price,
                    original_price=original_price,
                    stocks=stocks,
                    low_stock_threshold=low_stock_threshold,
                    prep_time_minutes=prep_time_minutes,
                    sku=sku,
                    is_featured=is_featured,
                    category=category,
                    image=image,
                    created_by=request.user,
                )
                if stocks > 0:
                    StockMovement.objects.create(
                        product=product,
                        change=stocks,
                        previous_stock=0,
                        new_stock=stocks,
                        reason='initial',
                        note='Initial product stock',
                        created_by=request.user,
                    )

            serializer = AdminProductSerializer(product)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except ValueError as ve:
            return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response(
                {'error': f'Problem creating the product: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class ProductUpdateView(APIView):
    permission_classes = [IsAdminUser]
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def patch(self, request, pk):
        return self._update(request, pk)

    def put(self, request, pk):
        return self._update(request, pk)

    def _update(self, request, pk):
        try:
            with transaction.atomic():
                product = Product.objects.select_for_update().get(pk=pk)
                previous_stock = product.stocks

                if 'name' in request.data:
                    name = (request.data.get('name') or '').strip()
                    if not name:
                        return Response({'error': 'Name cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
                    product.name = name

                if 'description' in request.data:
                    desc = (request.data.get('description') or '').strip()
                    if not desc:
                        return Response({'error': 'Description cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
                    product.description = desc

                if 'price' in request.data:
                    product.price = _parse_decimal(request.data.get('price'), 'Price')

                if 'original_price' in request.data:
                    product.original_price = _parse_decimal(
                        request.data.get('original_price'), 'Original price', allow_none=True
                    )

                if 'low_stock_threshold' in request.data:
                    product.low_stock_threshold = _parse_non_negative_int(
                        request.data.get('low_stock_threshold'), 'Low stock threshold', default=5
                    )

                if 'prep_time_minutes' in request.data:
                    product.prep_time_minutes = _parse_non_negative_int(
                        request.data.get('prep_time_minutes'), 'Prep time', default=5
                    )

                if 'sku' in request.data:
                    sku = (request.data.get('sku') or '').strip() or None
                    if sku and Product.objects.filter(sku=sku).exclude(pk=product.pk).exists():
                        return Response(
                            {'error': f'SKU "{sku}" already exists.'},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    product.sku = sku

                if 'is_featured' in request.data:
                    product.is_featured = _parse_bool(request.data.get('is_featured'), default=product.is_featured)

                if 'is_archived' in request.data:
                    product.is_archived = _parse_bool(request.data.get('is_archived'), default=product.is_archived)

                if 'category' in request.data or 'category_id' in request.data:
                    category = _resolve_category(request.data)
                    if category:
                        product.category = category

                if 'image' in request.FILES:
                    product.image = request.FILES['image']

                if 'stocks' in request.data:
                    new_stocks = _parse_non_negative_int(request.data.get('stocks'), 'Stocks')
                    if new_stocks is not None:
                        if new_stocks < product.reserved_stock:
                            return Response(
                                {'error': f'Stock cannot be below reserved quantity ({product.reserved_stock}).'},
                                status=status.HTTP_400_BAD_REQUEST,
                            )
                        product.stocks = new_stocks

                product.save()

                if product.stocks != previous_stock:
                    diff = product.stocks - previous_stock
                    StockMovement.objects.create(
                        product=product,
                        change=diff,
                        previous_stock=previous_stock,
                        new_stock=product.stocks,
                        reason='restock' if diff > 0 else 'adjustment',
                        note='Updated via product edit',
                        created_by=request.user,
                    )

            serializer = AdminProductSerializer(product)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        except ValueError as ve:
            return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response(
                {'error': f'Problem updating product: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class ProductDeleteView(APIView):
    permission_classes = [IsAdminUser]

    def delete(self, request, pk):
        try:
            product = Product.objects.get(pk=pk)
            if product.order_items.exists():
                product.is_archived = True
                product.save()
                return Response({'message': 'Product archived to preserve historical orders', 'archived': True}, status=status.HTTP_200_OK)
            product.delete()
            return Response({'message': 'Product deleted', 'archived': False}, status=status.HTTP_200_OK)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found'}, status=status.HTTP_404_NOT_FOUND)


class AdminStockAdjustView(APIView):
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        mode = (request.data.get('mode') or 'set').strip().lower()
        note = (request.data.get('note') or '').strip()

        if mode not in ('add', 'reduce', 'set'):
            return Response({'error': 'Mode must be add, reduce, or set.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            quantity = _parse_non_negative_int(request.data.get('quantity'), 'Quantity')
            if quantity is None:
                return Response({'error': 'Quantity is required.'}, status=status.HTTP_400_BAD_REQUEST)

            with transaction.atomic():
                product = Product.objects.select_for_update().get(pk=pk)
                previous_stock = product.stocks

                if mode == 'add':
                    if quantity == 0:
                        return Response({'error': 'Quantity to add must be at least 1.'}, status=status.HTTP_400_BAD_REQUEST)
                    new_stock = previous_stock + quantity
                    reason = 'restock'
                elif mode == 'reduce':
                    if quantity == 0:
                        return Response({'error': 'Quantity to reduce must be at least 1.'}, status=status.HTTP_400_BAD_REQUEST)
                    new_stock = previous_stock - quantity
                    reason = 'adjustment'
                else:
                    new_stock = quantity
                    reason = 'restock' if new_stock > previous_stock else 'adjustment'

                if new_stock < 0:
                    return Response({'error': 'Stock cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)
                if new_stock < product.reserved_stock:
                    return Response(
                        {'error': f'Stock cannot be reduced below reserved stock ({product.reserved_stock}).'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if 'low_stock_threshold' in request.data:
                    threshold = _parse_non_negative_int(
                        request.data.get('low_stock_threshold'), 'Low stock threshold'
                    )
                    if threshold is not None:
                        product.low_stock_threshold = threshold

                product.stocks = new_stock
                product.save()

                diff = new_stock - previous_stock
                if diff != 0:
                    StockMovement.objects.create(
                        product=product,
                        change=diff,
                        previous_stock=previous_stock,
                        new_stock=new_stock,
                        reason=reason,
                        note=note or f'Admin stock {mode}',
                        created_by=request.user,
                    )

            serializer = AdminProductSerializer(product)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Product.DoesNotExist:
            return Response({'error': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        except ValueError as ve:
            return Response({'error': str(ve)}, status=status.HTTP_400_BAD_REQUEST)


class AdminInventoryView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        include_archived = _parse_bool(request.query_params.get('include_archived'), default=False)
        queryset = Product.objects.select_related('category', 'created_by').filter(category__is_active=True)
        if not include_archived:
            queryset = queryset.filter(is_archived=False)

        search = request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(sku__icontains=search)
                | Q(category__name__icontains=search)
            )

        sort = request.query_params.get('sort', '').strip()
        if sort == 'stock_asc':
            queryset = queryset.order_by('stocks', 'name')
        elif sort == 'stock_desc':
            queryset = queryset.order_by('-stocks', 'name')
        elif sort == 'updated':
            queryset = queryset.order_by('-updated_at')
        else:
            queryset = queryset.order_by('stocks', '-updated_at')

        products_list = list(queryset)
        status_filter = request.query_params.get('status', '').strip().lower()
        if status_filter in ('in_stock', 'low_stock', 'out_of_stock'):
            products_list = [p for p in products_list if p.stock_status == status_filter]

        all_active = list(Product.objects.filter(is_archived=False, category__is_active=True))
        summary = {
            'total_products': len(all_active),
            'total_units': sum(p.stocks for p in all_active),
            'in_stock_count': sum(1 for p in all_active if p.stock_status == 'in_stock'),
            'low_stock_count': sum(1 for p in all_active if p.stock_status == 'low_stock'),
            'out_of_stock_count': sum(1 for p in all_active if p.stock_status == 'out_of_stock'),
        }

        recent_movements = StockMovement.objects.select_related('product', 'created_by')[:25]

        return Response(
            {
                'summary': summary,
                'products': AdminProductSerializer(products_list, many=True).data,
                'recent_movements': StockMovementSerializer(recent_movements, many=True).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminStockMovementListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        queryset = StockMovement.objects.select_related('product', 'created_by').all()
        product_id = request.query_params.get('product_id')
        if product_id and str(product_id).isdigit():
            queryset = queryset.filter(product_id=int(product_id))
        reason = request.query_params.get('reason', '').strip()
        if reason:
            queryset = queryset.filter(reason=reason)
        serializer = StockMovementSerializer(queryset[:100], many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
