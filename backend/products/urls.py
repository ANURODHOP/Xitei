from django.urls import path
from .views import (
    AdminCategoryDetailView,
    AdminCategoryListCreateView,
    AdminInventoryView,
    AdminStockAdjustView,
    AdminStockMovementListView,
    CategoryListView,
    ProductCreateView,
    ProductDeleteView,
    ProductDetailView,
    ProductListView,
    ProductUpdateView,
    WishlistToggleView,
    WishlistView,
)

urlpatterns = [
    path('', ProductListView.as_view(), name='product-list'),
    path('categories/', CategoryListView.as_view(), name='category-list'),
    path('wishlist/', WishlistView.as_view(), name='wishlist-list'),
    path('wishlist/toggle/', WishlistToggleView.as_view(), name='wishlist-toggle'),
    path('create/', ProductCreateView.as_view(), name='product-create'),
    path('admin/categories/', AdminCategoryListCreateView.as_view(), name='admin-categories'),
    path('admin/categories/<int:pk>/', AdminCategoryDetailView.as_view(), name='admin-category-detail'),
    path('admin/inventory/', AdminInventoryView.as_view(), name='admin-inventory'),
    path('admin/movements/', AdminStockMovementListView.as_view(), name='admin-stock-movements'),
    path('<int:pk>/', ProductDetailView.as_view(), name='product-detail'),
    path('<int:pk>/update/', ProductUpdateView.as_view(), name='product-update'),
    path('<int:pk>/delete/', ProductDeleteView.as_view(), name='product-delete'),
    path('<int:pk>/stock/', AdminStockAdjustView.as_view(), name='product-stock-adjust'),
]
