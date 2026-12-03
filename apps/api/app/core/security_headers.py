"""Security response headers (TC-352; NFR-015; OWASP ASVS 14.4).

Every response gets the headers below, including errors and CORS preflights. The API serves JSON
only, so its Content-Security-Policy allows nothing to load and forbids framing. The interactive
docs pages (/docs, /redoc; never mounted in production, §6.1) load Swagger UI and ReDoc from a
CDN, so they keep the other headers but no CSP. /api/v1 responses carry user data and are not
cached (ASVS 8.2.1).
"""

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

API_PREFIX = "/api/v1"
DOCS_PATHS = ("/docs", "/redoc")

SECURITY_HEADERS: dict[str, str] = {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}
API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"


def headers_for(path: str) -> dict[str, str]:
    """The security headers for one request path."""
    headers = dict(SECURITY_HEADERS)
    if not path.startswith(DOCS_PATHS):
        headers["Content-Security-Policy"] = API_CSP
    if path.startswith(API_PREFIX):
        headers["Cache-Control"] = "no-store"
    return headers


class SecurityHeadersMiddleware:
    """Pure ASGI middleware, so it also covers responses produced by inner exception handlers."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        extra = headers_for(scope["path"])

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in extra.items():
                    headers[name] = value  # replaces any value set further in
            await send(message)

        await self.app(scope, receive, send_with_headers)
