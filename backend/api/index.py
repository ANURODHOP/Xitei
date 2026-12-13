import os
import sys

# Ensure the backend directory is on the Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')

from django.core.wsgi import get_wsgi_application

app = get_wsgi_application()

# Auto-run migrations and seed initial catalog once on PostgreSQL using an advisory lock
if os.getenv('DATABASE_URL'):
    try:
        from decimal import Decimal
        from django.contrib.auth.models import User
        from django.core.management import call_command
        from django.db import connection

        with connection.cursor() as cursor:
            if connection.vendor == 'postgresql':
                cursor.execute('SELECT pg_advisory_lock(88442211)')
            try:
                existing_tables = connection.introspection.table_names()
                if (
                    'products_wishlistitem' not in existing_tables
                    or 'payment_order' not in existing_tables
                    or 'products_stockmovement' not in existing_tables
                ):
                    call_command('migrate', interactive=False)

                from products.models import Category, Product

                if Product.objects.count() == 0:
                    seed_owner = User.objects.filter(is_superuser=True).first() or User.objects.first()
                    if seed_owner is None:
                        seed_owner = User.objects.create_user(
                            username='xitei_catalog',
                            email='catalog@xitei.local',
                            password=None,
                        )
                        seed_owner.set_unusable_password()
                        seed_owner.save()

                    seed_items = [
                        ('Shoes', 'Jordon Shoes', 'High-top sneakers crafted for everyday comfort and bold street style.', Decimal('149.00'), Decimal('179.00'), 6, True, 'products/jordon.webp'),
                        ('Snacks', 'Hide & Seek', 'Classic chocolate chip cookies baked crisp for anytime snacking.', Decimal('1.00'), None, 20, False, 'products/hideseek.webp'),
                        ('Stationary', 'Notebook', 'Clean ruled hardbound notebook ideal for study, work, and daily notes.', Decimal('0.99'), None, 20, False, 'products/notebook.webp'),
                        ('Snacks', 'Kurkure', 'Crunchy masala munch snack pack bursting with bold spice flavor.', Decimal('0.50'), None, 20, True, 'products/kurkure.webp'),
                        ('Fashion', 'Zara Jeans', 'Relaxed-fit washed denim jeans built for versatile everyday wear.', Decimal('2.00'), Decimal('3.00'), 50, True, 'products/jeans.jpg'),
                    ]
                    for cat_name, name, desc, price, orig_price, stocks, featured, img in seed_items:
                        cat, _ = Category.objects.get_or_create(name=cat_name)
                        Product.objects.create(
                            name=name,
                            description=desc,
                            price=price,
                            original_price=orig_price,
                            stocks=stocks,
                            is_featured=featured,
                            category=cat,
                            image=img,
                            created_by=seed_owner,
                        )
            finally:
                if connection.vendor == 'postgresql':
                    cursor.execute('SELECT pg_advisory_unlock(88442211)')
    except Exception as e:
        print(f'Auto-init warning: {e}')
