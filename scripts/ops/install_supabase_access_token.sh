#!/usr/bin/env bash
# Install a fresh Supabase Management API access token (sbp_...) into local env files
# and configure Cursor MCP to use Authorization: Bearer (bypasses broken OAuth client_id).
set -euo pipefail
TOKEN="${1:-}"
if [[ -z "$TOKEN" ]]; then
  echo "Usage: $0 sbp_xxx" >&2
  exit 2
fi
if [[ "$TOKEN" != sbp_* ]]; then
  echo "Token must start with sbp_" >&2
  exit 2
fi
HTTP=$(curl -sS -o /tmp/sb-projects.json -w "%{http_code}" -H "Authorization: Bearer $TOKEN" https://api.supabase.com/v1/projects)
if [[ "$HTTP" != "200" ]]; then
  echo "Token rejected by Management API HTTP=$HTTP" >&2
  head -c 200 /tmp/sb-projects.json; echo >&2
  exit 1
fi
if ! /usr/bin/python3 - <<'PY'
import json
refs={p.get('id') for p in json.load(open('/tmp/sb-projects.json'))}
raise SystemExit(0 if 'vthfrxehrursfloevnlp' in refs else 1)
PY
then
  echo "Token valid but project vthfrxehrursfloevnlp not visible" >&2
  exit 1
fi
update_env() {
  local file="$1"
  [[ -f "$file" ]] || return 0
  if rg -q '^SUPABASE_ACCESS_TOKEN=' "$file"; then
    perl -i -pe "s|^SUPABASE_ACCESS_TOKEN=.*|SUPABASE_ACCESS_TOKEN=$TOKEN|" "$file"
  else
    printf '\nSUPABASE_ACCESS_TOKEN=%s\n' "$TOKEN" >> "$file"
  fi
  if ! rg -q '^SUPABASE_PROJECT_REF=' "$file"; then
    printf 'SUPABASE_PROJECT_REF=vthfrxehrursfloevnlp\n' >> "$file"
  fi
  echo "updated $file"
}
update_env /Users/alex/Projects/AISTROYKA/.env.local
update_env /Users/alex/Projects/AISTROYKA/apps/web/.env.local
update_env /Users/alex/Projects/AISTROYKA-main-clean/.env.local
update_env /Users/alex/Projects/AISTROYKA-main-clean/apps/web/.env.local
# Write MCP with Bearer header (no secrets committed if under gitignore .cursor)
/usr/bin/python3 - <<PY
import json, pathlib
token="$TOKEN"
cfg={
  "mcpServers":{
    "supabase":{
      "type":"http",
      "url":"https://mcp.supabase.com/mcp?project_ref=vthfrxehrursfloevnlp&features=docs,database,debugging,development,functions,branching,feedback,notebooks",
      "headers":{"Authorization": f"Bearer {token}"}
    }
  }
}
for p in [
  pathlib.Path('/Users/alex/.cursor/mcp.json'),
  pathlib.Path('/Users/alex/Projects/AISTROYKA-pr607/.cursor/mcp.json'),
  pathlib.Path('/Users/alex/Projects/AISTROYKA/.cursor/mcp.json'),
  pathlib.Path('/Users/alex/Projects/AISTROYKA-main-clean/.cursor/mcp.json'),
]:
  existing={}
  if p.exists():
    try: existing=json.loads(p.read_text())
    except Exception: existing={"mcpServers":{}}
  servers=existing.setdefault('mcpServers',{})
  # preserve other servers
  other={k:v for k,v in servers.items() if k!='supabase'}
  # merge data-agent-kit if present in global
  servers.clear(); servers.update(other); servers['supabase']=cfg['mcpServers']['supabase']
  p.parent.mkdir(parents=True, exist_ok=True)
  p.write_text(json.dumps(existing, indent=2)+'\n')
  print('wrote', p)
PY
security add-generic-password -U -s "Supabase CLI" -a "supabase" -w "$TOKEN" 2>/dev/null || \
  security add-generic-password -s "Supabase CLI" -a "supabase" -w "$TOKEN"
echo "OK: token installed. Reload Cursor MCP / restart agent window."
