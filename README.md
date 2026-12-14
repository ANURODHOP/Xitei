# Xitei — Quick-Commerce Delivery & Storefront Platform

Xitei is a full-stack quick-commerce platform built with **Django / Django REST Framework**, **React 19 + Vite + Tailwind CSS**, **Stripe Checkout**, and **OpenStreetMap + Leaflet** live delivery tracking.

It focuses exclusively on everyday rapid-delivery aisles:
- **Snacks & Chips**
- **Chocolates & Sweets**
- **Beverages & Drinks**
- **Instant Food & Noodles**
- **Stationery & Supplies**
- **Daily Utilities**

---

## Core Capabilities

### 1. Customer Quick-Commerce Experience
- **Unified Storefront (`/`) & Filterable Aisles (`/home`)**: Location/area selector in the header, search across active quick-commerce aisles, sorting (featured, best sellers, newest, price), special offers filter, and mobile-safe horizontal swipe carousels.
- **On-Demand 3D Fast-Food Platter Showcase**: Loads a lightweight preview image immediately and downloads the 3D WebGL scene (`PlateCanvasInner` + `.glb` asset) only when clicked, with a 10-second fallback timer and `prefers-reduced-motion` support.
- **Address Management (`/addresses` & Checkout)**: Multiple saved addresses (`CustomerAddress`), default address toggle, coordinate persistence, interactive OpenStreetMap pin-drop + Nominatim search, and graceful manual address entry fallback.
- **Immutable Order Address Snapshots & Stripe Checkout (`/checkout`)**: Atomic backend stock validation (`select_for_update()`), idempotent Stripe payment confirmation, automatic stock deduction & movement ledger, and immutable `Order.delivery_address_snapshot`.
- **Real Order Tracking Map (`/orders/:id/track`)**: OpenStreetMap + Leaflet map displaying the store dispatch hub, customer pin, real rider GPS coordinates when active (stops immediately on delivery/cancellation), road route polyline via OSRM, and honest backend-computed ETA ranges.

### 2. Delivery Personnel Portal (`/delivery`)
- Strict role-based isolation (`IsDeliveryPerson`; riders cannot access `/admin`, and customers/other riders cannot read or modify unassigned orders).
- Assigned delivery queue with customer details, itemized pack list, drop pin map, and OpenStreetMap turn-by-turn navigation link.
- Real workflow transitions (`assigned` -> `picked_up` -> `on_the_way` -> `delivered` / `failed`), automatically releasing rider availability upon completion/failure.
- Optional device GPS sharing (`navigator.geolocation`) syncing real coordinates to `POST /api/payment/delivery/location/`.

### 3. Admin Operations Console (`/admin`)
- Real database KPIs: Revenue, Orders, Pending/Processing/Out-for-Delivery/Completed counts, Available Fleet, Low-Stock & Out-of-Stock SKU alerts.
- **Delivery Management**: Create/edit delivery personnel accounts, manage vehicle details, activate/deactivate riders, filter availability (`available`, `assigned`, `on_delivery`, `inactive`), and assign/reassign riders to orders inside database transactions.
- **Live Delivery Tracking Overview**: View active dispatches and inspect live rider + customer pin locations on the map.
- **Inventory, Categories & Customers**: Stock adjustments (`add`, `reduce`, `set`), movement audit trail, quick-commerce category management (obsolete fashion/footwear items and categories are blocked on creation and safely soft-archived to preserve historical orders), and customer spend overview.

---

## Project Architecture

```text
Xitei/
├── backend/
│   ├── api/index.py          # Vercel serverless WSGI entry + Postgres advisory-lock migrate & catalog sync
│   ├── backend/              # Django settings & URL routing
│   ├── auth_app/             # JWT, Google OAuth, OTP, Profile & CustomerAddress APIs
│   ├── products/             # Categories, Quick-Commerce Products, Wishlist, StockMovement, seed sync
│   ├── cart/                 # Cart & CartItem validation against live stock
│   └── payment/              # Stripe intents, atomic Checkout, Orders, DeliveryPerson, Dispatch & Tracking APIs
└── frontend/
    └── src/
        ├── context/          # AuthContext (admin + rider flags), AddressContext, CartContext, WishlistContext
        ├── components/       # Navbar, Landing, Products, ProductCarousel, LeafletMap, AddressManager, PlateViewer3D
        └── pages/            # ProductDetail, CartPage, CheckoutPage, AccountOrdersPage, OrderTrackingPage, DeliveryDashboard, AdminDashboard
```

---

## Environment Variables

### Backend (`backend/.env`)
- `DJANGO_SECRET_KEY` — Django secret key
- `DEBUG` — `True` for local dev, `False` in production
- `DATABASE_URL` — PostgreSQL connection string (falls back to local `backend/db.sqlite3` when omitted)
- `STRIPE_SECRET_KEY` — Stripe secret key (`sk_test_...`)
- `FRONTEND_URL` — Frontend origin for CORS & OAuth redirects
- `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` — Google Sign-In credentials (optional in local test mode)
- `STORE_HUB_NAME`, `STORE_HUB_LAT`, `STORE_HUB_LNG` — Optional hub coordinates for order tracking & distance-based ETA (defaults to Central Hub Kathmandu `27.7172, 85.3240`)

### Frontend (`frontend/.env`)
- `VITE_API_URL` — Backend base URL (defaults to `http://localhost:8000`)
- `VITE_STRIPE_PUBLISHABLE_KEY` — Stripe publishable key (`pk_test_...`)

### Maps & Routing Configuration
- Xitei currently uses **OpenStreetMap + Leaflet** tiles, **Nominatim** geocoding, and **OSRM** public routing with zero paid API keys required and graceful fallback to manual address entry when offline.
- If you later wish to switch map rendering to Google Maps, obtain a Google Maps JavaScript + Geocoding + Directions API key with billing enabled and set `VITE_GOOGLE_MAPS_API_KEY`.

---

## Local Development & Verification

### Backend
```bash
cd backend
python manage.py makemigrations
python manage.py migrate
python manage.py test auth_app products cart payment
python manage.py runserver 8000
```

### Frontend
```bash
cd frontend
npm install
npm run lint
npm run build
npm run dev
```

---

## Workflows Summary
1. **Customer**: Choose delivery area in header -> browse aisles -> add stocked items to cart -> pin or pick saved address at `/checkout` -> pay via Stripe -> track live rider progress & ETA at `/orders/:id/track`.
2. **Admin**: Sign in with a staff account -> open `/admin` -> manage aisles, products & inventory -> create riders under **Delivery Management** -> assign available riders to paid orders under **Orders & Dispatch** -> monitor active drops in **Live Delivery Tracking**.
3. **Delivery Partner**: Sign in with rider credentials at `/login` -> automatically directed to `/delivery` -> optionally toggle **Share Live GPS Location** -> tap **Picked Up** -> **On the Way** -> **Delivered** (or **Delivery Failed** with reason).
