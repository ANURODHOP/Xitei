import re
from urllib.parse import urlencode
from django.conf import settings
from rest_framework_simplejwt.tokens import RefreshToken


def _is_allowed_frontend_origin(origin):
    if not origin or not isinstance(origin, str):
        return False
    origin = origin.rstrip('/')
    if origin == settings.FRONTEND_URL.rstrip('/'):
        return True
    if origin in ('http://localhost:5173', 'http://127.0.0.1:5173'):
        return True
    if re.match(r'^https://[a-zA-Z0-9-]+\.vercel\.app$', origin):
        return True
    return False


def generate_jwt_token(backend, user, response, *args, **kwargs):
    if not user:
        return None

    refresh = RefreshToken.for_user(user)
    access_token = str(refresh.access_token)
    refresh_token = str(refresh)

    session_origin = backend.strategy.session_get('frontend_origin')
    if _is_allowed_frontend_origin(session_origin):
        base_redirect = f"{session_origin.rstrip('/')}/oauth-success"
    else:
        base_redirect = backend.strategy.setting('LOGIN_REDIRECT_URL')

    query = urlencode({'access': access_token, 'refresh': refresh_token})
    return backend.strategy.redirect(f'{base_redirect}?{query}')
