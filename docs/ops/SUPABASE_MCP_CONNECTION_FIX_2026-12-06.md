# Supabase MCP / Management API connection fix — 2026-12-06

## What was broken

1. **Runtime DB (anon + service_role)** to project `vthfrxehrursfloevnlp` — **OK** (Auth health 200, service_role REST works).
2. **`SUPABASE_ACCESS_TOKEN` (sbp_)** in `.env.local` / Keychain — **401 Invalid access token** (expired/revoked). Blocks Management API + migration history export.
3. **Cursor MCP OAuth** opens `api.supabase.com/v1/oauth/authorize?...client_id=46f02500-...` and returns raw JSON `{"message":"Unrecognized client_id"}`. This is a **stale Dynamic Client Registration** cached by Cursor, not a wrong project password.
4. Global `~/.cursor/mcp.json` previously pointed at **wrong** `project_ref=ktedymyoqzsfrzwvbgeu` (not AISTROYKA). Corrected to `vthfrxehrursfloevnlp`.

## What was fixed locally (no secrets committed)

- Corrected MCP `project_ref` to live AISTROYKA.
- Cleared Cursor Supabase OAuth client/token secret keys + oauth attempts from `state.vscdb` (backup: `state.vscdb.bak-supabase-oauth-*`).
- Linked `.env.local` into `AISTROYKA-pr607` worktree.
- Added installer: `scripts/ops/install_supabase_access_token.sh`.

## Resolution (2026-12-06)

Root cause of stuck JSON page: Cursor MCP OAuth reused a dead Dynamic Client Registration `client_id` (`46f02500-…`) → `{"message":"Unrecognized client_id"}`. Local OAuth cache was purged (incl. `mcpOAuth.secret.*` / `mcpOAuth.global.*` for user-supabase + plugin-supabase).

Root cause of Management API 401: every account Access Token on the dashboard was **Expired** (LEGACY list).

Fix applied locally (secrets not committed):
- Generated a new legacy PAT in Dashboard → Account → Access Tokens.
- Installed into `.env.local` worktrees + Keychain `Supabase CLI` + `~/.cursor/mcp.json` Bearer header for `project_ref=vthfrxehrursfloevnlp`.
- Verified Management API: `GET /v1/projects` 200 (AISTROYKA visible) and `GET .../database/migrations` 200 (220 rows).

**Do not use the Cursor “Authenticate” OAuth button for Supabase** while DCR is broken — Bearer PAT is the working path. Token expires in 7 days; renew via Dashboard + `scripts/ops/install_supabase_access_token.sh`.

Optional later: update GitHub secret `SUPABASE_ACCESS_TOKEN` if CI Management API jobs need it (owner-gated).

## Verify

```bash
# Management API
source .env.local
curl -sS -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" https://api.supabase.com/v1/projects/vthfrxehrursfloevnlp | head
# Runtime still OK
curl -sS -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" "$NEXT_PUBLIC_SUPABASE_URL/auth/v1/health"
```
