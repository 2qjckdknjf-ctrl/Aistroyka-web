import json
import unittest
from qa_auth_preflight import CUSTOMER, QA_USERS, SUPABASE, TENANT, Blocked, NoRedirect, checked_url, persona, run

USER = "24d91946-8910-414d-8321-b750ca59e6b1"
ENV = {"SUPABASE_URL": SUPABASE, "SUPABASE_ANON_KEY": "secret-key-marker",
       "PILOT_EMAIL": "secret-email-marker", "PILOT_PASSWORD": "secret-password-marker"}


class Fake:
    def __init__(self, user=USER, tenant=TENANT, owned=None, role="admin"):
        self.user, self.tenant, self.role = user, tenant, role
        self.owned, self.calls = owned or [], []

    def __call__(self, path, key, **kwargs):
        self.calls.append(path)
        if path == "auth": return {"user": {"id": self.user, "email": "raw-email"}, "access_token": "secret-token-marker"}
        if path == "memberships": return [{"tenant_id": self.tenant, "role": self.role}]
        if path == "owned": return self.owned
        return {"data": {"user_id": self.user, "tenant_id": self.tenant, "role": self.role, "tenant_name": "raw-name"}}


class Guards(unittest.TestCase):
    def probe(self, fake, env=None):
        return persona("pilot", env or ENV, "PILOT_EMAIL", "PILOT_PASSWORD", fake)

    def test_wrong_host_does_not_authenticate(self):
        for host in ("https://evil.test", SUPABASE + ".evil.test", "http://vthfrxehrursfloevnlp.supabase.co", SUPABASE + "/path"):
            f = Fake(); self.assertEqual(self.probe(f, {**ENV, "SUPABASE_URL": host})["status"], "HOST_MISMATCH"); self.assertEqual(f.calls, [])

    def test_unknown_identity_reads_no_memberships(self):
        f = Fake(user="00000000-0000-4000-8000-000000000001")
        self.assertEqual(self.probe(f)["status"], "IDENTITY_NOT_QA"); self.assertEqual(f.calls, ["auth"])

    def test_wrong_tenant_never_reads_app(self):
        f = Fake(tenant="other"); self.assertEqual(self.probe(f)["status"], "TENANT_MISMATCH"); self.assertNotIn("me", f.calls)

    def test_other_owned_tenant_never_reads_app(self):
        f = Fake(owned=[{"id": "other"}]); self.assertEqual(self.probe(f)["status"], "OWNED_TENANT_MISMATCH"); self.assertNotIn("me", f.calls)

    def test_valid_context_has_no_secret_fields(self):
        f = Fake(); result = self.probe(f); self.assertEqual(result["status"], "PASS")
        self.assertEqual(f.calls, ["auth", "memberships", "owned", "me"])
        serialized = json.dumps(result)
        for value in ("secret-key-marker", "secret-email-marker", "secret-password-marker", "secret-token-marker", "raw-email", "raw-name"):
            self.assertNotIn(value, serialized)

    def test_unknown_stakeholder_is_skipped(self):
        f = Fake(); result = persona("stakeholder", {**ENV, "S_EMAIL": "s", "S_PASS": "p"}, "S_EMAIL", "S_PASS", f)
        self.assertEqual(result["status"], "SKIPPED_IDENTITY_NOT_QA"); self.assertEqual(f.calls, ["auth"])

    def test_known_stakeholder_context_passes(self):
        f = Fake(user=CUSTOMER, role="stakeholder")
        self.assertEqual(persona("stakeholder", {**ENV, "S_EMAIL": "s", "S_PASS": "p"}, "S_EMAIL", "S_PASS", f)["status"], "PASS")

    def test_redirect_is_denied(self):
        with self.assertRaises(Blocked): NoRedirect().redirect_request(None)

    def test_business_routes_denied(self):
        for route in ("projects", "worker/day/start", "worker/report/create", "logout", "cron-tick", "https://evil.test"):
            with self.assertRaises(Blocked): checked_url(route, USER)

    def test_unconfigured_never_networks(self):
        f = Fake(); self.probe(f, {"SUPABASE_URL": SUPABASE}); self.assertEqual(f.calls, [])

    def test_unexpected_error_is_sanitized(self):
        def fail(*args, **kwargs): raise ValueError("secret-password-marker")
        self.assertEqual(self.probe(fail)["status"], "INVALID_RESPONSE")

    def test_membership_path_rejects_unknown_user(self):
        with self.assertRaises(Blocked): checked_url("memberships", "not-qa")


if __name__ == "__main__": unittest.main()
