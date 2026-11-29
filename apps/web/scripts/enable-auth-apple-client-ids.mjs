#!/usr/bin/env node
/**
 * Ensure Supabase Auth Apple client IDs include web Services ID + all iOS bundle IDs.
 * Does not rotate the Apple client secret (avoids needing the .p8 in CI).
 *
 * Requires: SUPABASE_ACCESS_TOKEN
 * Optional: APPLE_SERVICES_ID, APPLE_ADDITIONAL_CLIENT_IDS
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=xxx node apps/web/scripts/enable-auth-apple-client-ids.mjs
 */

const PROJECT_REF = "vthfrxehrursfloevnlp";
const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
const servicesId = process.env.APPLE_SERVICES_ID?.trim() || "ai.aistroyka.web";
const additional = process.env.APPLE_ADDITIONAL_CLIENT_IDS?.trim()
  || "ai.aistroyka.worker,ai.aistroyka.manager,ai.aistroyka.customer";

if (!token) {
  console.error(
    "Set SUPABASE_ACCESS_TOKEN (Personal Access Token from https://supabase.com/dashboard/account/tokens)",
  );
  process.exit(1);
}

const clientIds = Array.from(
  new Set(
    [servicesId, ...additional.split(",")]
      .map((s) => s.trim())
      .filter(Boolean),
  ),
).join(",");

const url = `https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth`;
const res = await fetch(url, {
  method: "PATCH",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  body: JSON.stringify({
    external_apple_enabled: true,
    external_apple_client_id: clientIds,
  }),
});

if (!res.ok) {
  console.error("Supabase API error:", res.status, await res.text());
  process.exit(1);
}

const data = await res.json().catch(() => ({}));
const applied = String(data?.external_apple_client_id || "");
console.log("Auth Apple client IDs updated:");
console.log("  external_apple_enabled:", data?.external_apple_enabled);
console.log("  client_ids:", applied);
for (const id of ["ai.aistroyka.web", "ai.aistroyka.worker", "ai.aistroyka.manager", "ai.aistroyka.customer"]) {
  console.log(`  has_${id}:`, applied.includes(id));
}
if (data?.external_apple_enabled !== true || !applied.includes("ai.aistroyka.customer")) {
  console.error("Apple client ID update incomplete.");
  process.exit(1);
}
