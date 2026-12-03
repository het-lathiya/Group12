"""CORS on the protected API prefix (IMP-702 step 4; TC-351; NFR-015, CHK-05; §6.1 CORS).

Only an origin listed in ALLOWED_ORIGINS gets Access-Control-Allow-Origin, on a preflight and on a
simple request; credentials are never allowed (bearer token). tests/api/test_health.py covers
/health; this file covers /api/v1, where the token travels. No database is reached: the token is
checked first and a preflight never reaches a route.

Security response headers (TC-352): §6 and Amendment A1 §11 name no header list (PD-RUN-081-1).
The list asserted below is the one in ``app.core.security_headers`` (OWASP ASVS 14.4): every
response, including errors and preflights, carries it; /api/v1 responses are also not cached.
"""

from collections.abc import Mapping

import pytest
from fastapi.testclient import TestClient
from fixtures.auth import auth_test_settings

from app.core.security_headers import API_CSP, SECURITY_HEADERS
from app.main import create_app

ALLOWED = "https://web.example.test"
OTHERS = ["https://evil.example", "https://web.example.test.evil.example", "null"]
ROUTE = "/api/v1/trips"


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(auth_test_settings(allowed_origins=ALLOWED)))


def preflight(client: TestClient, origin: str) -> dict[str, str]:
    response = client.options(
        ROUTE,
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    return dict(response.headers)


def test_tc_351_allowed_origin_gets_the_allow_headers(client: TestClient) -> None:
    headers = preflight(client, ALLOWED)
    assert headers["access-control-allow-origin"] == ALLOWED
    assert {"authorization", "content-type"} <= {
        h.strip().lower() for h in headers["access-control-allow-headers"].split(",")
    }
    assert "access-control-allow-credentials" not in headers

    simple = client.get(ROUTE, headers={"Origin": ALLOWED})  # no token: 401, still tagged
    assert simple.status_code == 401
    assert simple.headers["access-control-allow-origin"] == ALLOWED


@pytest.mark.parametrize("origin", OTHERS)
def test_tc_351_unknown_origin_gets_no_allow_header(client: TestClient, origin: str) -> None:
    assert "access-control-allow-origin" not in preflight(client, origin)
    simple = client.get(ROUTE, headers={"Origin": origin})
    assert simple.status_code == 401
    assert "access-control-allow-origin" not in simple.headers


def test_tc_351_a_method_outside_the_list_is_not_allowed(client: TestClient) -> None:
    response = client.options(
        ROUTE, headers={"Origin": ALLOWED, "Access-Control-Request-Method": "TRACE"}
    )
    assert response.status_code == 400
    assert "TRACE" not in response.headers.get("access-control-allow-methods", "")


def assert_security_headers(headers: Mapping[str, str]) -> None:
    for name, value in SECURITY_HEADERS.items():
        assert headers[name] == value, name


def test_tc_352_a_protected_route_answers_with_the_security_headers(client: TestClient) -> None:
    response = client.get(ROUTE)  # no token: the 401 error envelope
    assert response.status_code == 401
    assert_security_headers(response.headers)
    assert response.headers["content-security-policy"] == API_CSP
    assert response.headers["cache-control"] == "no-store"


def test_tc_352_preflights_and_unknown_routes_carry_the_headers(client: TestClient) -> None:
    preflight_response = client.options(
        ROUTE, headers={"Origin": ALLOWED, "Access-Control-Request-Method": "GET"}
    )
    assert_security_headers(preflight_response.headers)
    missing = client.get("/api/v1/no-such-route", headers={"Authorization": "Bearer x"})
    assert missing.status_code in (401, 404)
    assert_security_headers(missing.headers)
    assert missing.headers["content-security-policy"] == API_CSP


def test_tc_352_health_is_framed_by_nothing_but_may_be_cached(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert_security_headers(response.headers)
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
    assert "cache-control" not in response.headers


def test_tc_352_the_docs_page_keeps_working_without_the_json_csp(client: TestClient) -> None:
    # /docs exists outside production only; its Swagger UI loads scripts from a CDN.
    response = client.get("/docs")
    assert response.status_code == 200
    assert "content-security-policy" not in response.headers
    assert response.headers["x-frame-options"] == "DENY"
