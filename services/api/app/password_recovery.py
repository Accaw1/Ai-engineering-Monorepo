"""Single-use password reset tokens and Resend delivery."""

import hashlib
import json
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone
from html import escape
from urllib.error import URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from jose import JWTError, jwt

from . import auth_store
from .auth_models import StoredUser
from .auth_security import auth_settings

logger = logging.getLogger(__name__)
FORGOT_CONFIRMATION = "If that address is registered, you'll receive a link shortly."


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def reset_minutes() -> int:
    try:
        minutes = int(os.environ.get("PASSWORD_RESET_EXPIRE_MINUTES", "30"))
    except ValueError as exc:
        raise RuntimeError("PASSWORD_RESET_EXPIRE_MINUTES must be between 15 and 60") from exc
    if not 15 <= minutes <= 60:
        raise RuntimeError("PASSWORD_RESET_EXPIRE_MINUTES must be between 15 and 60")
    return minutes


def reset_url() -> str:
    value = os.environ.get("PASSWORD_RESET_URL", "")
    url = urlsplit(value)
    local_http = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
    if (not url.netloc or (url.scheme != "https" and not local_http) or url.username or url.password
            or url.path != "/reset-password" or url.query or url.fragment):
        raise RuntimeError("PASSWORD_RESET_URL must be a trusted HTTPS /reset-password URL (HTTP allowed on localhost)")
    return value


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_reset_token(user: StoredUser) -> str | None:
    secret, _ = auth_settings()
    token = jwt.encode({
        "sub": user.id, "purpose": "password_reset", "version": user.password_version,
        "jti": secrets.token_urlsafe(32),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=reset_minutes()),
    }, secret, algorithm="HS256")
    return token if auth_store.store_reset_token(user, token_digest(token)) else None


def consume_reset_token(token: str, password: str) -> bool:
    secret, _ = auth_settings()
    try:
        payload = jwt.decode(token, secret, algorithms=["HS256"], options={
            "require_exp": True, "require_sub": True, "require_jti": True,
        })
        if (payload.get("purpose") != "password_reset" or not isinstance(payload.get("version"), str)
                or not isinstance(payload.get("sub"), str) or not isinstance(payload.get("jti"), str)):
            return False
    except (JWTError, KeyError, TypeError, ValueError, OverflowError):
        return False
    return auth_store.reset_password(payload["sub"], payload["version"], token_digest(token), password)


def send_reset_email(email: str, link: str, minutes: int) -> None:
    key = os.environ.get("RESEND_API_KEY", "")
    if not key:
        raise RuntimeError("RESEND_API_KEY is required for password-reset delivery")
    safe_link = escape(link, quote=True)
    payload = {
        "from": os.environ.get("RESEND_FROM_EMAIL", "Brasaland <onboarding@resend.dev>"),
        "to": [email],
        "subject": "Reset your Brasaland password",
        "text": f"Reset your Brasaland password: {link}\nThis link expires in {minutes} minutes and works once. "
                "If you did not request this, ignore this email.",
        "html": f"""<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:24px;font-family:Arial,sans-serif;color:#25251f;background:#f5f2e9">
<main style="max-width:560px;margin:auto;padding:24px;background:white">
<h1 style="font-size:24px">Reset your Brasaland password</h1>
<p>Use the link below to choose a new password. It expires in {minutes} minutes and works once.</p>
<p><a href="{safe_link}" style="display:inline-block;background:#b43e20;color:white;padding:14px 20px">Reset password</a></p>
<p style="overflow-wrap:anywhere">Or copy this link: <a href="{safe_link}">{safe_link}</a></p>
<p>If you did not request this, ignore this email. Your password has not changed.</p>
</main></body></html>""",
    }
    request = Request("https://api.resend.com/emails", data=json.dumps(payload).encode("utf-8"), headers={
        "Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "Brasaland-API",
    }, method="POST")
    with build_opener(NoRedirects()).open(request, timeout=10) as response:
        result = json.load(response)
        if not isinstance(result, dict) or not isinstance(result.get("id"), str) or not result["id"]:
            raise RuntimeError("Resend did not confirm email acceptance")


def request_password_reset(email: str) -> None:
    try:
        user = auth_store.get_user_by_email(email)
        if user is None or not user.is_active:
            return
        link_base = reset_url()
        minutes = reset_minutes()
        token = issue_reset_token(user)
        if token is not None:
            send_reset_email(user.email, f"{link_base}?{urlencode({'token': token})}", minutes)
    except (RuntimeError, ValueError, URLError, OSError) as exc:
        # Keep delivery failures observable without exposing addresses, credentials or reset links.
        logger.error("Password-reset request failed (%s); check auth storage, email configuration and provider availability.", type(exc).__name__)
