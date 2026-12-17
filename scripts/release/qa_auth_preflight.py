#!/usr/bin/env python3
"""One auth-only staging probe. Never print credentials or raw responses."""
import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.request

SUPABASE = "https://vthfrxehrursfloevnlp.supabase.co"
STAGING = "https://staging.aistroyka.ai"
TENANT = "e4a310a8-56c2-4e55-b82d-6c390a40cb09"
QA_USERS = frozenset((
    "24d91946-8910-414d-8321-b750ca59e6b1",
    "53357abb-67ac-43db-ae94-c3ee37daebef",
    "780aea1c-9e6b-4df9-a98e-486a9d4da343",
    "1c6be1d4-9379-42a0-8feb-2ce1f0c01189",
    "ab876626-d38c-4715-84bd-1ab801d94a2f",
    "23aa5088-a282-44ce-8151-309b2e8f7cdd",
    "8e501713-6948-43fe-83a7-065c92f76e57",
))
CUSTOMER = "8e501713-6948-43fe-83a7-065c92f76e57"
ROLES = frozenset(("owner", "admin", "member", "viewer", "stakeholder"))
UUID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\Z")


class Blocked(Exception):
    pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise Blocked("REDIRECT_DENIED")


def checked_url(path, user_id=None):
    allowed = {"auth": SUPABASE + "/auth/v1/token?grant_type=password",
               "me": STAGING + "/api/v1/me"}
    if user_id in QA_USERS:
        allowed["memberships"] = SUPABASE + "/rest/v1/tenant_members?user_id=eq." + user_id + "&select=tenant_id,role&limit=2"
        allowed["owned"] = SUPABASE + "/rest/v1/tenants?user_id=eq." + user_id + "&select=id&limit=2"
    if path not in allowed:
        raise Blocked("ROUTE_DENIED")
    return allowed[path]


def transport(path, key, token=None, body=None, user_id=None):
    # No caller-supplied URL/method: one password-grant POST; all other routes GET.
    url = checked_url(path, user_id)
    if (path == "auth") != (body is not None):
        raise Blocked("METHOD_DENIED")
    headers = {"Accept": "application/json", "apikey": key}
    if token:
        headers["Authorization"] = "Bearer " + token
    if path == "me":
        headers.pop("apikey")
        headers["x-client"] = "web"
    payload = None if body is None else json.dumps(body).encode()
    if payload is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=payload, headers=headers,
                                 method="POST" if path == "auth" else "GET")
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=15) as response:
            if response.status != 200:
                raise Blocked("HTTP_REJECTED")
            raw = response.read(65537)
            if len(raw) > 65536:
                raise Blocked("RESPONSE_TOO_LARGE")
            return json.loads(raw)
    except Blocked:
        raise
    except Exception:
        # Exception strings and HTTP response bodies can contain secrets/PII.
        raise Blocked("REQUEST_FAILED") from None


def persona(label, env, email_key, password_key, send=transport):
    out = {"persona": label, "status": "BLOCKED"}
    prefix = "SKIPPED_" if label == "stakeholder" else ""
    try:
        if env.get("SUPABASE_URL", "").rstrip("/") != SUPABASE:
            raise Blocked("HOST_MISMATCH")
        key, email, password = (env.get(k, "") for k in ("SUPABASE_ANON_KEY", email_key, password_key))
        if not key or not email or not password:
            raise Blocked("MISSING_CONFIGURATION")
        auth = send("auth", key, body={"email": email, "password": password})
        user = auth.get("user", {}).get("id")
        if isinstance(user, str) and UUID.fullmatch(user):
            out["user_id"] = user
        permitted = {CUSTOMER} if label == "stakeholder" else QA_USERS
        if user not in permitted:
            raise Blocked("IDENTITY_NOT_QA")
        token = auth.get("access_token")
        if not isinstance(token, str) or not token:
            raise Blocked("AUTH_TOKEN_MISSING")
        members = send("memberships", key, token=token, user_id=user)
        if not isinstance(members, list) or len(members) != 1 or members[0].get("tenant_id") != TENANT:
            raise Blocked("TENANT_MISMATCH")
        role = members[0].get("role")
        if role not in ROLES or (label == "stakeholder" and role != "stakeholder"):
            raise Blocked("ROLE_MISMATCH")
        owned = send("owned", key, token=token, user_id=user)
        if not isinstance(owned, list) or len(owned) > 1 or any(row.get("id") != TENANT for row in owned):
            raise Blocked("OWNED_TENANT_MISMATCH")
        # Only after exact identity and tenant checks: read application's /me metadata.
        me = send("me", key, token=token).get("data", {})
        if me.get("user_id") != user or me.get("tenant_id") != TENANT or me.get("role") not in ROLES:
            raise Blocked("APP_CONTEXT_MISMATCH")
        if label == "stakeholder" and me["role"] != "stakeholder":
            raise Blocked("APP_ROLE_MISMATCH")
        out.update(status="PASS", tenant_id=TENANT, role=me["role"])
    except Blocked as error:
        out["status"] = prefix + str(error)
    except Exception:
        out["status"] = prefix + "INVALID_RESPONSE"
    return out


def run(env, send=transport):
    return {"scope": "auth_and_own_context_only", "business_reads": False,
            "business_writes": False, "expected_tenant_id": TENANT,
            "results": [persona("pilot", env, "PILOT_EMAIL", "PILOT_PASSWORD", send),
                        persona("stakeholder", env, "STAKEHOLDER_EMAIL", "STAKEHOLDER_PASSWORD", send)]}


if __name__ == "__main__":
    result = run(os.environ)
    safe = json.dumps(result, indent=2)
    Path("qa-auth-preflight-proof.json").write_text(safe + "\n")
    print(safe)
    raise SystemExit(0 if result["results"][0]["status"] == "PASS" else 2)
