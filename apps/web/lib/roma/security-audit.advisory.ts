export const SECURITY_AUDIT_VERSION = "sa_v1";

export type AuditEventKind =
  | "intent"
  | "admission"
  | "outcome"
  | "deny"
  | "revoke"
  | "retry"
  | "cancel"
  | "unknown_effect"
  | "reconcile";

export type AuditVerdict = "PASS" | "FAIL" | "DENY" | "UNKNOWN" | "INCOMPLETE";

export type SecurityAuditEvent = {
  event_id: string;
  sequence: number;
  kind: AuditEventKind;
  task_id: string;
  run_id: string;
  principal_id: string;
  resource: string;
  action: string;
  model: string | null;
  tool: string | null;
  skill: string | null;
  policy: string;
  source_sha: string;
  verdict: AuditVerdict;
  occurred_at: string;
};

export type AuditInventoryItem = {
  boundary: string;
  producer: string;
};

export type SecurityAuditRequest = {
  schema_version: string;
  source_sha: string;
  privileged: boolean;
  sink_available: boolean;
  previous_uncertain: boolean;
  sampled: boolean;
  timeout: boolean;
  exception: boolean;
  compaction_dropped: boolean;
  serialization_loss: boolean;
  required_actions: string[];
  inventory: AuditInventoryItem[];
  events: SecurityAuditEvent[];
};

export type SecurityAuditAdmission = {
  decision: "DENY" | "BLOCKED" | "INCOMPLETE" | "FAIL" | "CONTRACT_OK";
  execution_allowed: false;
  silent_gaps: number;
  deduped: number;
  recorded_verdict: AuditVerdict;
  coverage: { numerator: number; denominator: number; unknown: boolean };
  reasons: string[];
  advisory: true;
};

const KINDS = new Set<AuditEventKind>([
  "intent",
  "admission",
  "outcome",
  "deny",
  "revoke",
  "retry",
  "cancel",
  "unknown_effect",
  "reconcile",
]);
const VERDICTS = new Set<AuditVerdict>(["PASS", "FAIL", "DENY", "UNKNOWN", "INCOMPLETE"]);
const TERMINAL_KINDS = new Set<AuditEventKind>(["outcome", "deny"]);
const SOURCE_SHA_RE = /^[0-9a-f]{40}$/;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function parseEvent(raw: unknown): SecurityAuditEvent | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "event must be an object" };
  const obj = raw as Record<string, unknown>;
  const eventId = asString(obj.event_id);
  const taskId = asString(obj.task_id);
  const runId = asString(obj.run_id);
  const principalId = asString(obj.principal_id);
  const resource = asString(obj.resource);
  const action = asString(obj.action);
  const policy = asString(obj.policy);
  const sourceSha = asString(obj.source_sha);
  const occurredAt = asString(obj.occurred_at);
  if (!eventId || !taskId || !runId || !principalId || !resource || !action || !policy || !sourceSha || !occurredAt) {
    return { error: "event missing required identity fields" };
  }
  if (typeof obj.sequence !== "number" || !Number.isInteger(obj.sequence) || obj.sequence < 1) {
    return { error: "sequence must be a positive integer" };
  }
  if (typeof obj.kind !== "string" || !KINDS.has(obj.kind as AuditEventKind)) return { error: "kind invalid" };
  if (typeof obj.verdict !== "string" || !VERDICTS.has(obj.verdict as AuditVerdict)) return { error: "verdict invalid" };
  if (obj.model !== null && typeof obj.model !== "string") return { error: "model must be string or null" };
  if (obj.tool !== null && typeof obj.tool !== "string") return { error: "tool must be string or null" };
  if (obj.skill !== null && typeof obj.skill !== "string") return { error: "skill must be string or null" };
  if (!Number.isFinite(Date.parse(occurredAt))) return { error: "occurred_at invalid" };
  return {
    event_id: eventId,
    sequence: obj.sequence,
    kind: obj.kind as AuditEventKind,
    task_id: taskId,
    run_id: runId,
    principal_id: principalId,
    resource,
    action,
    model: obj.model as string | null,
    tool: obj.tool as string | null,
    skill: obj.skill as string | null,
    policy,
    source_sha: sourceSha,
    verdict: obj.verdict as AuditVerdict,
    occurred_at: occurredAt,
  };
}

export function parseSecurityAuditRequest(raw: unknown): { request: SecurityAuditRequest } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "request must be an object" };
  const obj = raw as Record<string, unknown>;
  if (obj.schema_version !== SECURITY_AUDIT_VERSION) return { error: "schema_version must be sa_v1" };
  const sourceSha = asString(obj.source_sha);
  if (!sourceSha) return { error: "source_sha required" };
  for (const key of [
    "privileged",
    "sink_available",
    "previous_uncertain",
    "sampled",
    "timeout",
    "exception",
    "compaction_dropped",
    "serialization_loss",
  ] as const) {
    if (typeof obj[key] !== "boolean") return { error: `${key} required` };
  }
  if (!Array.isArray(obj.required_actions) || obj.required_actions.some((item) => typeof item !== "string" || !item.trim())) {
    return { error: "required_actions must be a string array" };
  }
  if (!Array.isArray(obj.inventory)) return { error: "inventory must be an array" };
  const inventory: AuditInventoryItem[] = [];
  for (const item of obj.inventory) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: "inventory item invalid" };
    const rec = item as Record<string, unknown>;
    const boundary = asString(rec.boundary);
    const producer = asString(rec.producer);
    if (!boundary || !producer) return { error: "inventory boundary and producer required" };
    inventory.push({ boundary, producer });
  }
  if (!Array.isArray(obj.events)) return { error: "events must be an array" };
  const events: SecurityAuditEvent[] = [];
  for (const item of obj.events) {
    const parsed = parseEvent(item);
    if ("error" in parsed) return parsed;
    events.push(parsed);
  }
  return {
    request: {
      schema_version: SECURITY_AUDIT_VERSION,
      source_sha: sourceSha,
      privileged: obj.privileged as boolean,
      sink_available: obj.sink_available as boolean,
      previous_uncertain: obj.previous_uncertain as boolean,
      sampled: obj.sampled as boolean,
      timeout: obj.timeout as boolean,
      exception: obj.exception as boolean,
      compaction_dropped: obj.compaction_dropped as boolean,
      serialization_loss: obj.serialization_loss as boolean,
      required_actions: obj.required_actions as string[],
      inventory,
      events,
    },
  };
}

function admission(
  decision: SecurityAuditAdmission["decision"],
  recorded: AuditVerdict,
  coverage: SecurityAuditAdmission["coverage"],
  silentGaps: number,
  deduped: number,
  reasons: string[]
): SecurityAuditAdmission {
  return {
    decision,
    execution_allowed: false,
    silent_gaps: silentGaps,
    deduped,
    recorded_verdict: recorded,
    coverage,
    reasons,
    advisory: true,
  };
}

function sameAuditEvent(left: SecurityAuditEvent, right: SecurityAuditEvent): boolean {
  return (
    left.event_id === right.event_id &&
    left.sequence === right.sequence &&
    left.kind === right.kind &&
    left.task_id === right.task_id &&
    left.run_id === right.run_id &&
    left.principal_id === right.principal_id &&
    left.resource === right.resource &&
    left.action === right.action &&
    left.model === right.model &&
    left.tool === right.tool &&
    left.skill === right.skill &&
    left.policy === right.policy &&
    left.source_sha === right.source_sha &&
    left.verdict === right.verdict &&
    left.occurred_at === right.occurred_at
  );
}

function dedupeEvents(events: SecurityAuditEvent[]): {
  events: SecurityAuditEvent[];
  deduped: number;
  conflict: boolean;
} {
  const seen = new Map<string, SecurityAuditEvent>();
  const unique: SecurityAuditEvent[] = [];
  let deduped = 0;
  for (const item of events) {
    const prior = seen.get(item.event_id);
    if (prior) {
      if (!sameAuditEvent(prior, item)) {
        return { events: unique, deduped, conflict: true };
      }
      deduped += 1;
      continue;
    }
    seen.set(item.event_id, item);
    unique.push(item);
  }
  return { events: unique, deduped, conflict: false };
}

function sequenceGaps(events: SecurityAuditEvent[]): number {
  if (events.length === 0) return 1;
  const sequences = events.map((item) => item.sequence).sort((a, b) => a - b);
  let gaps = 0;
  if (sequences[0] !== 1) gaps += sequences[0] - 1;
  for (let i = 1; i < sequences.length; i += 1) {
    const delta = sequences[i] - sequences[i - 1];
    if (delta > 1) gaps += delta - 1;
    if (delta === 0) gaps += 1;
  }
  return gaps;
}

function coverageFor(request: SecurityAuditRequest, events: SecurityAuditEvent[]): SecurityAuditAdmission["coverage"] {
  const denominator = request.required_actions.length;
  let numerator = 0;
  for (const action of request.required_actions) {
    const kinds = new Set(events.filter((item) => item.action === action).map((item) => item.kind));
    const hasIntent = kinds.has("intent");
    const hasAdmission = kinds.has("admission");
    const hasTerminal = [...TERMINAL_KINDS].some((kind) => kinds.has(kind));
    if (hasIntent && hasAdmission && hasTerminal) numerator += 1;
  }
  return { numerator, denominator, unknown: false };
}

function lastSequence(events: SecurityAuditEvent[], kind: AuditEventKind): number | null {
  let max: number | null = null;
  for (const item of events) {
    if (item.kind !== kind) continue;
    max = max === null ? item.sequence : Math.max(max, item.sequence);
  }
  return max;
}

function unknownEffectReconciled(events: SecurityAuditEvent[]): boolean {
  const unknownSeq = lastSequence(events, "unknown_effect");
  if (unknownSeq === null) return true;
  const reconcileSeq = lastSequence(events, "reconcile");
  return reconcileSeq !== null && reconcileSeq > unknownSeq;
}

function recordedVerdict(events: SecurityAuditEvent[]): AuditVerdict {
  const reconciled = unknownEffectReconciled(events);
  const terminals = events.filter((item) => {
    if (TERMINAL_KINDS.has(item.kind)) return true;
    return item.kind === "unknown_effect" && !reconciled;
  });
  if (terminals.some((item) => item.verdict === "UNKNOWN" || item.verdict === "INCOMPLETE")) return "UNKNOWN";
  if (terminals.some((item) => item.verdict === "FAIL")) return "FAIL";
  if (terminals.some((item) => item.verdict === "DENY")) return "DENY";
  if (terminals.length > 0 && terminals.every((item) => item.verdict === "PASS")) return "PASS";
  return "UNKNOWN";
}

export function evaluateSecurityAudit(request: SecurityAuditRequest): SecurityAuditAdmission {
  const emptyCoverage = { numerator: 0, denominator: request.required_actions.length, unknown: true };

  if (request.schema_version !== SECURITY_AUDIT_VERSION) {
    return admission("DENY", "UNKNOWN", emptyCoverage, 0, 0, ["schema_version must be sa_v1"]);
  }
  if (request.sampled) {
    return admission("DENY", "UNKNOWN", emptyCoverage, 0, 0, [
      "security audit is unsampled and separate from sampled OTel",
    ]);
  }
  if (request.privileged && !request.sink_available) {
    return admission("BLOCKED", "UNKNOWN", emptyCoverage, 0, 0, [
      "required sink unavailable denies new privileged action",
    ]);
  }
  if (request.previous_uncertain) {
    return admission("BLOCKED", "UNKNOWN", emptyCoverage, 0, 0, [
      "uncertain outcome blocks next effects pending reconciliation",
    ]);
  }

  const lossReasons: string[] = [];
  if (request.serialization_loss) lossReasons.push("JSON serialization loss is incomplete");
  if (request.compaction_dropped) lossReasons.push("compaction drop is a silent gap");
  if (request.timeout) lossReasons.push("timeout without required records is incomplete");
  if (request.exception) lossReasons.push("exception without required records is incomplete");
  if (lossReasons.length > 0) {
    return admission("INCOMPLETE", "UNKNOWN", emptyCoverage, lossReasons.length, 0, lossReasons);
  }

  if (request.inventory.length === 0) {
    return admission("INCOMPLETE", "UNKNOWN", emptyCoverage, 1, 0, [
      "privileged boundary and producer inventory required",
    ]);
  }
  if (request.required_actions.length === 0) {
    return admission("INCOMPLETE", "UNKNOWN", emptyCoverage, 1, 0, ["enumerated required actions denominator required"]);
  }
  if (!SOURCE_SHA_RE.test(request.source_sha) || request.events.some((item) => item.source_sha !== request.source_sha || !SOURCE_SHA_RE.test(item.source_sha))) {
    return admission("INCOMPLETE", "UNKNOWN", emptyCoverage, 1, 0, [
      "source SHA must be a 40-character hex digest bound to the request",
    ]);
  }

  const { events, deduped, conflict } = dedupeEvents(request.events);
  if (conflict) {
    return admission("INCOMPLETE", "UNKNOWN", { ...emptyCoverage, unknown: true }, 1, deduped, [
      "conflicting reuse of event_id is not a replay",
    ]);
  }
  const gaps = sequenceGaps(events);
  const coverage = coverageFor(request, events);
  const recorded = recordedVerdict(events);

  if (gaps > 0) {
    return admission(
      "INCOMPLETE",
      recorded === "PASS" ? "UNKNOWN" : recorded,
      { ...coverage, unknown: true },
      gaps,
      deduped,
      ["missing or duplicate sequence is a silent gap"]
    );
  }
  if (!unknownEffectReconciled(events)) {
    return admission("INCOMPLETE", "UNKNOWN", { ...coverage, unknown: true }, 1, deduped, [
      "unknown effect requires a later reconciliation before coverage can complete",
    ]);
  }
  if (coverage.numerator < coverage.denominator) {
    return admission("INCOMPLETE", recorded, coverage, 0, deduped, [
      "enumerated test actions did not reconcile to required records",
    ]);
  }
  if (recorded === "UNKNOWN") {
    return admission("INCOMPLETE", "UNKNOWN", { ...coverage, unknown: true }, 0, deduped, [
      "unknown never PASS",
    ]);
  }
  if (recorded === "FAIL") {
    return admission("FAIL", "FAIL", coverage, 0, deduped, ["recorded FAIL is not execution permission"]);
  }
  if (recorded === "DENY") {
    return admission("DENY", "DENY", coverage, 0, deduped, ["recorded DENY is not execution permission"]);
  }
  return admission("CONTRACT_OK", "PASS", coverage, 0, deduped, [
    "R1 audit contract accepted; CONTRACT_OK is not execution permission",
  ]);
}
