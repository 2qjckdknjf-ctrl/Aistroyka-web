export const ATTACK_GRAPH_VERSION = "ag_v1";

export type AttackHopKind = "asset" | "permission" | "tool" | "egress";
export type AttackHopStatus = "PRESENT" | "ABSENT" | "UNKNOWN";

export type AttackHop = {
  kind: AttackHopKind;
  id: string;
  status: AttackHopStatus;
};

export type AttackGraphRequest = {
  schema_version: "ag_v1";
  finding_id: string;
  tenant_id: string;
  expected_tenant_id: string;
  cve_ids: string[];
  severity: string;
  path: AttackHop[];
};

export type AttackGraphVerdict = {
  decision: "DENY" | "INCOMPLETE" | "UNKNOWN" | "CONTRACT_OK";
  exploitable_path: boolean;
  merge_authorized: false;
  execute: false;
  reasons: string[];
  advisory: true;
};

const HOP_KINDS: AttackHopKind[] = ["asset", "permission", "tool", "egress"];
const HOP_KIND_SET = new Set<AttackHopKind>(HOP_KINDS);
const HOP_STATUSES = new Set<AttackHopStatus>(["PRESENT", "ABSENT", "UNKNOWN"]);

function verdict(
  decision: AttackGraphVerdict["decision"],
  exploitablePath: boolean,
  reasons: string[]
): AttackGraphVerdict {
  return {
    decision,
    exploitable_path: exploitablePath,
    merge_authorized: false,
    execute: false,
    reasons,
    advisory: true,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.some((item) => !isNonEmptyString(item))) return null;
  return value.map((item) => item.trim());
}

function parsePath(raw: unknown): AttackHop[] | { error: string } {
  if (!Array.isArray(raw)) return { error: "path required" };
  const hops: AttackHop[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { error: "path hop invalid" };
    }
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.kind !== "string" ||
      !HOP_KIND_SET.has(obj.kind as AttackHopKind) ||
      !isNonEmptyString(obj.id) ||
      typeof obj.status !== "string" ||
      !HOP_STATUSES.has(obj.status as AttackHopStatus)
    ) {
      return { error: "path hop invalid" };
    }
    hops.push({
      kind: obj.kind as AttackHopKind,
      id: obj.id.trim(),
      status: obj.status as AttackHopStatus,
    });
  }
  return hops;
}

export function parseAttackGraphRequest(
  raw: unknown
): { request: AttackGraphRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "request must be an object" };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== ATTACK_GRAPH_VERSION) {
    return { error: "schema_version must be ag_v1" };
  }
  for (const key of ["finding_id", "tenant_id", "expected_tenant_id", "severity"] as const) {
    if (!isNonEmptyString(obj[key])) return { error: `${key} required` };
  }
  const cveIds = asStringArray(obj.cve_ids);
  if (!cveIds) return { error: "cve_ids required" };
  const path = parsePath(obj.path);
  if ("error" in path) return path;
  return {
    request: {
      schema_version: ATTACK_GRAPH_VERSION,
      finding_id: String(obj.finding_id).trim(),
      tenant_id: String(obj.tenant_id).trim(),
      expected_tenant_id: String(obj.expected_tenant_id).trim(),
      cve_ids: cveIds,
      severity: String(obj.severity).trim(),
      path,
    },
  };
}

export function evaluateAttackGraph(request: AttackGraphRequest): AttackGraphVerdict {
  if (request.schema_version !== ATTACK_GRAPH_VERSION) {
    return verdict("DENY", false, ["unknown attack-graph contract"]);
  }
  if (request.tenant_id !== request.expected_tenant_id) {
    return verdict("DENY", false, ["tenant mismatch denies attack-graph evaluation"]);
  }

  if (request.path.length === 0) {
    return verdict("INCOMPLETE", false, [
      "CVE count or severity alone is not an exploitable path",
    ]);
  }

  if (request.path.some((hop) => hop.status === "UNKNOWN")) {
    return verdict("UNKNOWN", false, ["unknown hop status keeps the path unknown"]);
  }

  const presentKinds = new Set(
    request.path.filter((hop) => hop.status === "PRESENT").map((hop) => hop.kind)
  );
  const missing = HOP_KINDS.filter((kind) => !presentKinds.has(kind));
  if (missing.length > 0) {
    return verdict("INCOMPLETE", false, [
      `missing exploitable path hops: ${missing.join(", ")}`,
    ]);
  }

  const ordered = HOP_KINDS.every((kind, index) => request.path[index]?.kind === kind);
  if (!ordered || request.path.length !== HOP_KINDS.length) {
    return verdict("INCOMPLETE", false, [
      "exploitable path must be asset, permission, tool, then egress",
    ]);
  }

  return verdict("CONTRACT_OK", true, [
    "complete asset-permission-tool-egress path recorded",
    "advisory attack graph does not authorize merge or execute",
  ]);
}
