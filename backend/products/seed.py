import os
from decimal import Decimal
from django.contrib.auth.models import User

from .models import Category, Product, is_obsolete_fashion_name


QUICK_COMMERCE_CATEGORIES = [
    ('Snacks & Chips', 'snacks-chips'),
    ('Chocolates & Sweets', 'chocolates-sweets'),
    ('Beverages & Drinks', 'beverages-drinks'),
    ('Instant Food & Noodles', 'instant-food-noodles'),
    ('Dairy & Bakery', 'dairy-bakery'),
    ('Stationery & Supplies', 'stationery-supplies'),
    ('Daily Utilities', 'daily-utilities'),
]

# (category_name, name, legacy_names, desc, price, orig_price, stocks, featured, img, prep_mins)
QUICK_COMMERCE_PRODUCTS = [
    # Snacks & Chips
    (
        'Snacks & Chips',
        'Hide & Seek Chocolate Chip',
        ['Hide & Seek'],
        'Crisp chocolate-chip biscuits baked with rich cocoa chunks for tea-time cravings.',
        Decimal('0.80'),
        Decimal('1.00'),
        64,
        True,
        'products/hideseek.webp',
        3,
    ),
    (
        'Snacks & Chips',
        'Hide & Seek Value Twin Pack',
        [],
        'Double family pack of classic chocolate-chip biscuits for sharing.',
        Decimal('1.45'),
        Decimal('2.00'),
        42,
        False,
        'products/hideseek-family-pack.webp',
        3,
    ),
    (
        'Snacks & Chips',
        'Kurkure Masala Munch',
        ['Kurkure'],
        'Crunchy spiced corn puffs bursting with tangy Indian masala seasoning.',
        Decimal('0.50'),
        Decimal('0.65'),
        88,
        True,
        'products/kurkure.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Kurkure Masala 3-Pack Combo',
        [],
        'Three crunchy masala puff packs bundled for movie nights and study breaks.',
        Decimal('1.35'),
        Decimal('1.95'),
        54,
        True,
        'products/kurkure-combo.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Classic Salted Kettle Chips',
        [],
        'Small-batch kettle-cooked potato crisps lightly tossed in sea salt.',
        Decimal('1.25'),
        Decimal('1.60'),
        52,
        True,
        'products/potato-chips.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Kettle Chips Party Duo',
        [],
        'Twin party-size pack of crispy sea-salted kettle potato chips.',
        Decimal('2.25'),
        Decimal('3.20'),
        38,
        False,
        'products/chips-party-pack.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Salted Roasted Cashews 200g',
        [],
        'Premium whole crunchy cashews dry-roasted with a light pinch of sea salt.',
        Decimal('3.90'),
        Decimal('4.80'),
        46,
        True,
        'products/roasted-cashews.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Spicy Nacho Tortilla Chips',
        [],
        'Stone-ground corn tortilla triangles seasoned with fiery nacho spice.',
        Decimal('1.80'),
        Decimal('2.25'),
        60,
        True,
        'products/nacho-chips.webp',
        2,
    ),
    (
        'Snacks & Chips',
        'Butter Popcorn Family Pack',
        [],
        'Fluffy golden ready-to-eat popcorn tossed in rich savory butter seasoning.',
        Decimal('1.10'),
        Decimal('1.40'),
        74,
        True,
        'products/butter-popcorn.webp',
        2,
    ),
    # Chocolates & Sweets
    (
        'Chocolates & Sweets',
        '70% Dark Cocoa Bar',
        [],
        'Velvety single-origin dark chocolate bar crafted for quick sweet cravings.',
        Decimal('2.40'),
        Decimal('2.99'),
        48,
        True,
        'products/dark-chocolate.webp',
        2,
    ),
    (
        'Chocolates & Sweets',
        '70% Dark Cocoa Twin Pack',
        [],
        'Two smooth 70% dark chocolate bars bundled at extra value savings.',
        Decimal('4.35'),
        Decimal('5.98'),
        34,
        False,
        'products/dark-choc-2pack.webp',
        2,
    ),
    # Beverages & Drinks
    (
        'Beverages & Drinks',
        'Chilled Sparkling Cola 330ml',
        [],
        'Ice-cold fizzy cola can delivered crisp and ready to drink.',
        Decimal('0.99'),
        Decimal('1.25'),
        92,
        True,
        'products/cold-cola.webp',
        2,
    ),
    (
        'Beverages & Drinks',
        'Sparkling Cola 6-Pack',
        [],
        'Value 6-can chilled cola bundle perfect for house gatherings.',
        Decimal('5.20'),
        Decimal('7.50'),
        32,
        False,
        'products/cola-6pack.webp',
        3,
    ),
    (
        'Beverages & Drinks',
        'Fresh Orange Juice 1L',
        [],
        'Refreshing 100% squeezed orange juice carton chilled for breakfast or brunch.',
        Decimal('2.60'),
        Decimal('3.10'),
        40,
        True,
        'products/orange-juice.webp',
        2,
    ),
    (
        'Beverages & Drinks',
        'Iced Cold Coffee Can 250ml',
        [],
        'Smooth chilled espresso blended with creamy milk for an instant energy boost.',
        Decimal('1.45'),
        Decimal('1.80'),
        66,
        True,
        'products/iced-coffee.webp',
        2,
    ),
    (
        'Beverages & Drinks',
        'Sparkling Lemon Lime Soda 500ml',
        [],
        'Zesty crisp citrus sparkling bottle to beat afternoon heat in minutes.',
        Decimal('1.15'),
        Decimal('1.40'),
        72,
        False,
        'products/lemon-soda.webp',
        2,
    ),
    # Instant Food & Noodles
    (
        'Instant Food & Noodles',
        'Hot Masala Cup Noodles',
        [],
        'Steaming aromatic instant noodles ready in 3 minutes for quick meals.',
        Decimal('1.50'),
        Decimal('1.85'),
        58,
        True,
        'products/instant-noodles.webp',
        3,
    ),
    (
        'Instant Food & Noodles',
        'Masala Cup Noodles 3-Pack',
        [],
        'Quick pantry bundle of three hot masala instant noodle cups.',
        Decimal('4.10'),
        Decimal('5.55'),
        36,
        False,
        'products/noodles-3pack.webp',
        3,
    ),
    # Dairy & Bakery
    (
        'Dairy & Bakery',
        'Classic White Sandwich Bread',
        [],
        'Soft freshly baked sliced white bread loaf ideal for toast and sandwiches.',
        Decimal('1.40'),
        Decimal('1.70'),
        36,
        True,
        'products/sandwich-bread.webp',
        2,
    ),
    (
        'Dairy & Bakery',
        'Salted Creamery Butter 200g',
        [],
        'Rich golden salted dairy butter block for breakfast toast and cooking.',
        Decimal('2.30'),
        Decimal('2.75'),
        5,
        False,
        'products/creamery-butter.webp',
        2,
    ),
    # Stationery & Supplies
    (
        'Stationery & Supplies',
        'Ruled Spiral Notebook',
        ['Notebook'],
        'Thick 180-page A5 spiral-bound notebook with smooth bleed-resistant paper.',
        Decimal('2.50'),
        Decimal('3.20'),
        62,
        False,
        'products/notebook.webp',
        3,
    ),
    (
        'Stationery & Supplies',
        'Spiral Notebook Set of 2',
        [],
        'Twin pack of durable A5 ruled spiral notebooks for classes or office.',
        Decimal('4.50'),
        Decimal('6.40'),
        35,
        False,
        'products/notebook-twin-pack.webp',
        3,
    ),
    (
        'Stationery & Supplies',
        'Smooth Gel Pen 5-Pack',
        [],
        'Quick-dry 0.5mm black and royal blue gel pens for everyday notes.',
        Decimal('3.20'),
        Decimal('3.99'),
        48,
        False,
        'products/gel-pens.webp',
        3,
    ),
    (
        'Stationery & Supplies',
        'Smooth Gel Pen 10-Pack Box',
        [],
        'Value 10-pen desk box featuring smudge-free matte black & blue ink.',
        Decimal('5.80'),
        Decimal('7.98'),
        28,
        False,
        'products/gel-pens-10pack.webp',
        3,
    ),
    # Daily Utilities
    (
        'Daily Utilities',
        'Alkaline AA Batteries 4-Pack',
        [],
        'Long-lasting everyday AA power cells for remotes, mice, and home gadgets.',
        Decimal('3.75'),
        Decimal('4.50'),
        44,
        True,
        'products/aa-batteries.webp',
        3,
    ),
    (
        'Daily Utilities',
        'Alkaline AA Batteries 8-Pack',
        [],
        'Extended 8-cell household value pack for clocks, toys, and controllers.',
        Decimal('6.80'),
        Decimal('9.00'),
        26,
        False,
        'products/batteries-8pack.webp',
        3,
    ),
]

QUICK_COMMERCE_RIDERS = [
    ('rider_aarav', 'Aarav Shrestha', '9801100101', 'aarav.rider@xitei.app', 'scooter', 'BA-21-PA-1042'),
    ('rider_bikash', 'Bikash Gurung', '9801100102', 'bikash.rider@xitei.app', 'bike', 'BA-34-PA-2218'),
    ('rider_sujan', 'Sujan Maharjan', '9801100103', 'sujan.rider@xitei.app', 'scooter', 'BA-19-PA-3305'),
    ('rider_prakash', 'Prakash Tamang', '9801100104', 'prakash.rider@xitei.app', 'bike', 'BA-45-PA-4190'),
    ('rider_roshan', 'Roshan Magar', '9801100105', 'roshan.rider@xitei.app', 'ev', 'BA-01-CHA-5512'),
    ('rider_dipesh', 'Dipesh Karki', '9801100106', 'dipesh.rider@xitei.app', 'scooter', 'BA-27-PA-6084'),
    ('rider_manish', 'Manish Rai', '9801100107', 'manish.rider@xitei.app', 'bicycle', 'EB-KTM-071'),
    ('rider_sagar', 'Sagar Thapa', '9801100108', 'sagar.rider@xitei.app', 'bike', 'BA-52-PA-8144'),
    ('rider_nabin', 'Nabin Adhikari', '9801100109', 'nabin.rider@xitei.app', 'van', 'BA-09-JHA-9021'),
    ('rider_kusal', 'Kusal Bhandari', '9801100110', 'kusal.rider@xitei.app', 'scooter', 'BA-31-PA-9916'),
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

    if create_missing_products:
        seed_owner = User.objects.filter(is_superuser=True).first() or User.objects.first()

        for cat_name, name, legacy_names, desc, price, orig_price, stocks, featured, img, prep_mins in QUICK_COMMERCE_PRODUCTS:
            cat = cat_map[cat_name]
            existing = Product.objects.filter(name__iexact=name).first()
            if not existing and legacy_names:
                existing = Product.objects.filter(name__in=legacy_names).first()

            if existing:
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


def sync_quick_commerce_delivery_fleet():
    """Idempotently ensure the 10 quick-commerce delivery riders exist."""
    from payment.models import DeliveryPerson

    default_pw = os.getenv('SEED_RIDER_PASSWORD', 'XiteiRider@2026')
    for username, full_name, phone, email, vehicle_type, vehicle_number in QUICK_COMMERCE_RIDERS:
        user, user_created = User.objects.get_or_create(
            username=username,
            defaults={
                'email': email,
                'first_name': full_name.split(' ')[0][:30],
                'last_name': ' '.join(full_name.split(' ')[1:])[:150],
            },
        )
        if user_created:
            user.set_password(default_pw)
            user.save(update_fields=['password'])

        if not DeliveryPerson.objects.filter(user=user).exists():
            DeliveryPerson.objects.create(
                user=user,
                full_name=full_name,
                phone=phone,
                email=email,
                vehicle_type=vehicle_type,
                vehicle_number=vehicle_number,
                availability_status='available',
                is_active=True,
            )
