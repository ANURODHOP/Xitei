from decimal import Decimal
from django.contrib.auth.models import User

from .models import Category, Product, is_obsolete_fashion_name


QUICK_COMMERCE_CATEGORIES = [
    ('Snacks & Chips', 'snacks-chips'),
    ('Chocolates & Sweets', 'chocolates-sweets'),
    ('Beverages & Drinks', 'beverages-drinks'),
    ('Instant Food & Noodles', 'instant-food-noodles'),
    ('Stationery & Supplies', 'stationery-supplies'),
    ('Daily Utilities', 'daily-utilities'),
]

# (category_name, name, legacy_names, desc, price, orig_price, stocks, featured, img, prep_mins)
QUICK_COMMERCE_PRODUCTS = [
    (
        'Snacks & Chips',
        'Hide & Seek Chocolate Chip',
        ['Hide & Seek'],
        'Crisp chocolate-chip biscuits baked with rich cocoa chunks for tea-time cravings.',
        Decimal('0.80'),
        Decimal('1.00'),
        36,
        True,
        'products/hideseek.webp',
        3,
    ),
    (
        'Snacks & Chips',
        'Kurkure Masala Munch',
        ['Kurkure'],
        'Crunchy spiced corn puffs bursting with tangy Indian masala seasoning.',
        Decimal('0.50'),
        Decimal('0.65'),
        48,
        True,
        'products/kurkure.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Classic Salted Kettle Chips',
        [],
        'Small-batch kettle-cooked potato crisps lightly tossed in sea salt.',
        Decimal('1.25'),
        Decimal('1.60'),
        28,
        True,
        'products/potato-chips.webp',
        2,
    ),
    (
        'Chocolates & Sweets',
        '70% Dark Cocoa Bar',
        [],
        'Velvety single-origin dark chocolate bar crafted for quick sweet cravings.',
        Decimal('2.40'),
        Decimal('2.99'),
        24,
        True,
        'products/dark-chocolate.webp',
        2,
    ),
    (
        'Beverages & Drinks',
        'Chilled Sparkling Cola 330ml',
        [],
        'Ice-cold fizzy cola can delivered crisp and ready to drink.',
        Decimal('0.99'),
        Decimal('1.25'),
        52,
        True,
        'products/cold-cola.webp',
        2,
    ),
    (
        'Instant Food & Noodles',
        'Hot Masala Cup Noodles',
        [],
        'Steaming aromatic instant noodles ready in 3 minutes for quick meals.',
        Decimal('1.50'),
        Decimal('1.85'),
        32,
        True,
        'products/instant-noodles.webp',
        3,
    ),
    (
        'Stationery & Supplies',
        'Ruled Spiral Notebook',
        ['Notebook'],
        'Thick 180-page A5 spiral-bound notebook with smooth bleed-resistant paper.',
        Decimal('2.50'),
        Decimal('3.20'),
        40,
        False,
        'products/notebook.webp',
        3,
    ),
    (
        'Stationery & Supplies',
        'Smooth Gel Pen 5-Pack',
        [],
        'Quick-dry 0.5mm black and royal blue gel pens for everyday notes.',
        Decimal('3.20'),
        Decimal('3.99'),
        22,
        False,
        'products/gel-pens.webp',
        3,
    ),
    (
        'Daily Utilities',
        'Alkaline AA Batteries 4-Pack',
        [],
        'Long-lasting everyday AA power cells for remotes, mice, and home gadgets.',
        Decimal('3.75'),
        Decimal('4.50'),
        18,
        True,
        'products/aa-batteries.webp',
        3,
    ),
]


def sync_quick_commerce_catalog(create_missing_products=True):
    """Archive legacy fashion items/categories and ensure quick-commerce catalog exists."""
    for category in Category.objects.all():
        if is_obsolete_fashion_name(category.name) and category.is_active:
            category.is_active = False
            category.save(update_fields=['is_active'])

    for product in Product.objects.select_related('category').all():
        cat_name = product.category.name if product.category else ''
        if (is_obsolete_fashion_name(product.name) or is_obsolete_fashion_name(cat_name)) and not product.is_archived:
            product.is_archived = True
            product.is_featured = False
            product.save(update_fields=['is_archived', 'is_featured'])

    cat_map = {}
    for cat_name, slug in QUICK_COMMERCE_CATEGORIES:
        cat, created = Category.objects.get_or_create(
            name=cat_name,
            defaults={'slug': slug, 'is_active': True},
        )
        if not created and (not cat.is_active or cat.slug != slug):
            cat.is_active = True
            if not cat.slug:
                cat.slug = slug
            cat.save(update_fields=['is_active', 'slug'])
        cat_map[cat_name] = cat

    # Deactivate old ungrouped "Snacks" / "Stationary" categories after migrating products out
    if create_missing_products:
        seed_owner = User.objects.filter(is_superuser=True).first() or User.objects.first()

        for cat_name, name, legacy_names, desc, price, orig_price, stocks, featured, img, prep_mins in QUICK_COMMERCE_PRODUCTS:
            cat = cat_map[cat_name]
            existing = Product.objects.filter(name__iexact=name).first()
            if not existing and legacy_names:
                existing = Product.objects.filter(name__in=legacy_names).first()

            if existing:
                # If a legacy duplicate exists alongside canonical name, archive the extra legacy one
                for legacy_name in legacy_names:
                    for extra in Product.objects.filter(name__iexact=legacy_name).exclude(pk=existing.pk):
                        if not extra.is_archived:
                            extra.is_archived = True
                            extra.is_featured = False
                            extra.save(update_fields=['is_archived', 'is_featured'])

                changed = False
                if existing.name != name:
                    existing.name = name
                    changed = True
                if existing.is_archived:
                    existing.is_archived = False
                    changed = True
                if existing.category_id != cat.id:
                    existing.category = cat
                    changed = True
                if not existing.original_price and orig_price:
                    existing.original_price = orig_price
                    changed = True
                if not existing.image:
                    existing.image = img
                    changed = True
                if changed:
                    existing.save()
            else:
                Product.objects.create(
                    name=name,
                    description=desc,
                    price=price,
                    original_price=orig_price,
                    stocks=stocks,
                    is_featured=featured,
                    is_archived=False,
                    prep_time_minutes=prep_mins,
                    category=cat,
                    image=img,
                    created_by=seed_owner,
                )

    for old_cat_name in ('Snacks', 'Stationary'):
        old_cat = Category.objects.filter(name__iexact=old_cat_name).first()
        if old_cat and not old_cat.products.filter(is_archived=False).exists() and old_cat.is_active:
            old_cat.is_active = False
            old_cat.save(update_fields=['is_active'])
