import os
import sys

# Ensure the backend directory is on the Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')

from django.core.wsgi import get_wsgi_application

app = get_wsgi_application()

# Auto-run migrations and quick-commerce catalog sync on PostgreSQL using an advisory lock
if os.getenv('DATABASE_URL'):
    try:
        from django.core.management import call_command
        from django.db import connection
        from products.seed import sync_quick_commerce_catalog

        with connection.cursor() as cursor:
            if connection.vendor == 'postgresql':
                cursor.execute('SELECT pg_advisory_lock(88442211)')
            try:
                existing_tables = connection.introspection.table_names()
                needs_migrate = (
                    'products_wishlistitem' not in existing_tables
                    or 'payment_order' not in existing_tables
                    or 'products_stockmovement' not in existing_tables
                    or 'auth_app_customeraddress' not in existing_tables
                    or 'payment_deliveryperson' not in existing_tables
                )
                if not needs_migrate:
                    prod_cols = [
                        c.name
                        for c in connection.introspection.get_table_description(cursor, 'products_product')
                    ]
                    if 'is_archived' not in prod_cols:
                        needs_migrate = True

                if needs_migrate:
                    call_command('migrate', interactive=False)

                sync_quick_commerce_catalog(create_missing_products=True)
            finally:
                if connection.vendor == 'postgresql':
                    cursor.execute('SELECT pg_advisory_unlock(88442211)')
    except Exception as e:
        print(f'Auto-init warning: {e}')
