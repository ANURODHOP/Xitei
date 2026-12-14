import math
import os


STORE_HUB_NAME = os.getenv('STORE_HUB_NAME', 'Xitei Express Dark Store — Central Hub')
STORE_HUB_LAT = float(os.getenv('STORE_HUB_LAT', '27.7172'))
STORE_HUB_LNG = float(os.getenv('STORE_HUB_LNG', '85.3240'))


def haversine_km(lat1, lng1, lat2, lng2):
    r = 6371.0
    p1 = math.radians(float(lat1))
    p2 = math.radians(float(lat2))
    dp = math.radians(float(lat2) - float(lat1))
    dl = math.radians(float(lng2) - float(lng1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_order_eta(order):
    """Calculate honest ETA range from live driver GPS, hub distance, or order stage."""
    if order.status == 'cancelled':
        return {
            'min_minutes': 0,
            'max_minutes': 0,
            'distance_km': None,
            'source': 'cancelled',
            'note': 'Order was cancelled.',
        }
    if order.delivery_status == 'delivered' or order.status == 'delivered':
        return {
            'min_minutes': 0,
            'max_minutes': 0,
            'distance_km': 0.0,
            'source': 'completed',
            'note': 'Order has been delivered.',
        }
    if order.delivery_status == 'failed':
        return {
            'min_minutes': None,
            'max_minutes': None,
            'distance_km': None,
            'source': 'failed',
            'note': order.delivery_failure_reason or 'Delivery attempt failed; pending admin reassignment.',
        }

    dest_lat = order.delivery_lat
    dest_lng = order.delivery_lng
    dp = order.delivery_person

    if (
        dp
        and dp.current_lat is not None
        and dp.current_lng is not None
        and dest_lat is not None
        and dest_lng is not None
        and order.delivery_status in ('assigned', 'picked_up', 'on_the_way')
    ):
        straight_km = haversine_km(dp.current_lat, dp.current_lng, dest_lat, dest_lng)
        road_km = round(straight_km * 1.3, 2)
        travel_mins = (road_km / 22.0) * 60.0
        prep_mins = 5.0 if order.delivery_status == 'assigned' else 0.0
        est = travel_mins + prep_mins
        min_m = max(3, int(round(est - 2)))
        max_m = max(min_m + 4, int(round(est + 4)))
        return {
            'min_minutes': min_m,
            'max_minutes': max_m,
            'distance_km': road_km,
            'source': 'live_gps',
            'note': 'Estimated from delivery partner last reported location and urban travel speed.',
        }

    if dest_lat is not None and dest_lng is not None:
        straight_km = haversine_km(STORE_HUB_LAT, STORE_HUB_LNG, dest_lat, dest_lng)
        road_km = round(straight_km * 1.3, 2)
        travel_mins = (road_km / 22.0) * 60.0
        prep_mins = 8.0 if order.delivery_status in ('unassigned', 'assigned') else 2.0
        est = travel_mins + prep_mins
        min_m = max(8, int(round(est - 3)))
        max_m = max(min_m + 6, int(round(est + 6)))
        return {
            'min_minutes': min_m,
            'max_minutes': max_m,
            'distance_km': road_km,
            'source': 'hub_distance',
            'note': 'Estimated from store hub distance and preparation stage (live driver GPS not yet active).',
        }

    if order.delivery_status in ('picked_up', 'on_the_way'):
        return {
            'min_minutes': 10,
            'max_minutes': 20,
            'distance_km': None,
            'source': 'status_estimate',
            'note': 'Approximate delivery estimate based on active transit status (no map coordinates on address).',
        }

    return {
        'min_minutes': 20,
        'max_minutes': 30,
        'distance_km': None,
        'source': 'status_estimate',
        'note': 'Approximate quick-commerce dispatch window (add map coordinates for distance-based ETA).',
    }
