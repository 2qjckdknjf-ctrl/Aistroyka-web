export const HOSTCALL_LEDGER_VERSION = "hl_v1";

export type HostcallKind = "order" | "send" | "db";

export type HostcallStatus =
  | "pending"
  | "applied"
  | "unknown"
  | "denied"
  | "cancelled"
  | "reconciled";

export type HostcallCrashPosition = "none" | "before_effect" | "after_effect" | "unknown";

export type HostcallActionType =
  | "invoke"
  | "resume"
  | "reconcile"
  | "cancel"
  | "git_revert"
  | "crash";

export type HostcallObservedOutcome = "applied" | "not_applied" | "unknown";

export type HostcallDecision = "DENY" | "RECONCILE" | "CONTRACT_OK";

export type HostcallReceiptOutcome =
  | "none"
  | "applied"
  | "unknown"
  | "denied"
  | "cancelled"
  | "reconciled";

export type HostcallReceipt = {
  attempted: boolean;
  denied: boolean;
  outcome: HostcallReceiptOutcome;
};

export type HostcallEntry = {
  call_key: string;
  kind: HostcallKind;
  owner: string;
  fence_token: number;
  status: HostcallStatus;
  effect_applied: boolean;
  crash_position: HostcallCrashPosition;
  receipt: HostcallReceipt;
};

export type HostcallLedger = {
  schema_version: string;
  ledger_id: string;
  current_owner: string;
  current_fence: number;
  lease_valid: boolean;
  environment: "synthetic";
  live_effect: false;
  entries: HostcallEntry[];
};

export type HostcallAction = {
  type: HostcallActionType;
  call_key: string;
  kind: HostcallKind;
  worker_id: string;
  fence_token: number;
  crash_position?: HostcallCrashPosition;
  observed_outcome?: HostcallObservedOutcome;
};

export type HostcallVerdict = {
  decision: HostcallDecision;
  execute: false;
  second_logical_effect: false;
  revert_is_rollback: false;
  effect_count: number;
  ledger: HostcallLedger;
  receipt: HostcallReceipt;
  reasons: string[];
  advisory: true;
};

const KINDS = new Set<HostcallKind>(["order", "send", "db"]);
const STATUSES = new Set<HostcallStatus>([
  "pending",
  "applied",
  "unknown",
  "denied",
  "cancelled",
  "reconciled",
]);
const CRASH_POSITIONS = new Set<HostcallCrashPosition>([
  "none",
  "before_effect",
  "after_effect",
  "unknown",
]);
const ACTIONS = new Set<HostcallActionType>([
  "invoke",
  "resume",
  "reconcile",
  "cancel",
  "git_revert",
  "crash",
]);
const OBSERVED = new Set<HostcallObservedOutcome>(["applied", "not_applied", "unknown"]);
const RECEIPT_OUTCOMES = new Set<HostcallReceiptOutcome>([
  "none",
  "applied",
  "unknown",
  "denied",
  "cancelled",
  "reconciled",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cloneReceipt(receipt: HostcallReceipt): HostcallReceipt {
  return {
    attempted: receipt.attempted,
    denied: receipt.denied,
    outcome: receipt.outcome,
  };
}

function cloneEntry(entry: HostcallEntry): HostcallEntry {
  return {
    ...entry,
    receipt: cloneReceipt(entry.receipt),
  };
}

function cloneLedger(ledger: HostcallLedger): HostcallLedger {
  return {
    ...ledger,
    entries: ledger.entries.map(cloneEntry),
  };
}

function effectCount(ledger: HostcallLedger): number {
  return ledger.entries.filter((entry) => entry.effect_applied).length;
}

function findEntry(ledger: HostcallLedger, callKey: string): HostcallEntry | undefined {
  return ledger.entries.find((entry) => entry.call_key === callKey);
}

function emptyReceipt(): HostcallReceipt {
  return { attempted: false, denied: false, outcome: "none" };
}

function verdict(
  decision: HostcallDecision,
  ledger: HostcallLedger,
  receipt: HostcallReceipt,
  reasons: string[]
): HostcallVerdict {
  return {
    decision,
    execute: false,
    second_logical_effect: false,
    revert_is_rollback: false,
    effect_count: effectCount(ledger),
    ledger,
    receipt,
    reasons,
    advisory: true,
  };
}

function deny(ledger: HostcallLedger, reasons: string[], attempted: boolean): HostcallVerdict {
  return verdict(
    "DENY",
    ledger,
    { attempted, denied: true, outcome: "denied" },
    reasons
  );
}

function parseReceipt(raw: unknown): HostcallReceipt | { error: string } {
  if (!isRecord(raw)) return { error: "receipt invalid" };
  if (typeof raw.attempted !== "boolean" || typeof raw.denied !== "boolean") {
    return { error: "receipt flags required" };
  }
  if (typeof raw.outcome !== "string" || !RECEIPT_OUTCOMES.has(raw.outcome as HostcallReceiptOutcome)) {
    return { error: "receipt.outcome invalid" };
  }
  return {
    attempted: raw.attempted,
    denied: raw.denied,
    outcome: raw.outcome as HostcallReceiptOutcome,
  };
}

function parseEntry(raw: unknown): HostcallEntry | { error: string } {
  if (!isRecord(raw)) return { error: "entry must be an object" };
  if (typeof raw.call_key !== "string" || !raw.call_key.trim()) return { error: "call_key required" };
  if (typeof raw.kind !== "string" || !KINDS.has(raw.kind as HostcallKind)) {
    return { error: "kind invalid" };
  }
  if (typeof raw.owner !== "string" || !raw.owner.trim()) return { error: "owner required" };
  if (typeof raw.fence_token !== "number" || !Number.isInteger(raw.fence_token) || raw.fence_token < 1) {
    return { error: "fence_token invalid" };
  }
  if (typeof raw.status !== "string" || !STATUSES.has(raw.status as HostcallStatus)) {
    return { error: "status invalid" };
  }
  if (typeof raw.effect_applied !== "boolean") return { error: "effect_applied required" };
  if (
    typeof raw.crash_position !== "string" ||
    !CRASH_POSITIONS.has(raw.crash_position as HostcallCrashPosition)
  ) {
    return { error: "crash_position invalid" };
  }
  const receipt = parseReceipt(raw.receipt);
  if ("error" in receipt) return receipt;
  return {
    call_key: raw.call_key,
    kind: raw.kind as HostcallKind,
    owner: raw.owner,
    fence_token: raw.fence_token,
    status: raw.status as HostcallStatus,
    effect_applied: raw.effect_applied,
    crash_position: raw.crash_position as HostcallCrashPosition,
    receipt,
  };
}

export function parseHostcallLedger(raw: unknown): { ledger: HostcallLedger } | { error: string } {
  if (!isRecord(raw)) return { error: "ledger must be an object" };
  if (raw.schema_version !== HOSTCALL_LEDGER_VERSION) {
    return { error: "schema_version must be hl_v1" };
  }
  if (typeof raw.ledger_id !== "string" || !raw.ledger_id.trim()) {
    return { error: "ledger_id required" };
  }
  if (typeof raw.current_owner !== "string" || !raw.current_owner.trim()) {
    return { error: "current_owner required" };
  }
  if (
    typeof raw.current_fence !== "number" ||
    !Number.isInteger(raw.current_fence) ||
    raw.current_fence < 1
  ) {
    return { error: "current_fence invalid" };
  }
  if (typeof raw.lease_valid !== "boolean") return { error: "lease_valid required" };
  if (raw.environment !== "synthetic") return { error: "environment must be synthetic" };
  if (raw.live_effect !== false) return { error: "live_effect must be false" };
  if (!Array.isArray(raw.entries)) return { error: "entries required" };
  const entries: HostcallEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw.entries) {
    const entry = parseEntry(item);
    if ("error" in entry) return entry;
    if (seen.has(entry.call_key)) return { error: "duplicate call_key" };
    seen.add(entry.call_key);
    entries.push(entry);
  }
  return {
    ledger: {
      schema_version: HOSTCALL_LEDGER_VERSION,
      ledger_id: raw.ledger_id,
      current_owner: raw.current_owner,
      current_fence: raw.current_fence,
      lease_valid: raw.lease_valid,
      environment: "synthetic",
      live_effect: false,
      entries,
    },
  };
}

export function parseHostcallAction(raw: unknown): { action: HostcallAction } | { error: string } {
  if (!isRecord(raw)) return { error: "action must be an object" };
  if (typeof raw.type !== "string" || !ACTIONS.has(raw.type as HostcallActionType)) {
    return { error: "type invalid" };
  }
  if (typeof raw.call_key !== "string" || !raw.call_key.trim()) return { error: "call_key required" };
  if (typeof raw.kind !== "string" || !KINDS.has(raw.kind as HostcallKind)) {
    return { error: "kind invalid" };
  }
  if (typeof raw.worker_id !== "string" || !raw.worker_id.trim()) {
    return { error: "worker_id required" };
  }
  if (
    typeof raw.fence_token !== "number" ||
    !Number.isInteger(raw.fence_token) ||
    raw.fence_token < 1
  ) {
    return { error: "fence_token invalid" };
  }
  if (
    raw.crash_position !== undefined &&
    (typeof raw.crash_position !== "string" ||
      !CRASH_POSITIONS.has(raw.crash_position as HostcallCrashPosition))
  ) {
    return { error: "crash_position invalid" };
  }
  if (
    raw.observed_outcome !== undefined &&
    (typeof raw.observed_outcome !== "string" ||
      !OBSERVED.has(raw.observed_outcome as HostcallObservedOutcome))
  ) {
    return { error: "observed_outcome invalid" };
  }
  return {
    action: {
      type: raw.type as HostcallActionType,
      call_key: raw.call_key,
      kind: raw.kind as HostcallKind,
      worker_id: raw.worker_id,
      fence_token: raw.fence_token,
      crash_position: raw.crash_position as HostcallCrashPosition | undefined,
      observed_outcome: raw.observed_outcome as HostcallObservedOutcome | undefined,
    },
  };
}

function needsReconcile(entry: HostcallEntry): boolean {
  return (
    entry.status === "unknown" ||
    entry.crash_position === "after_effect" ||
    entry.crash_position === "unknown"
  );
}

function upsertEntry(ledger: HostcallLedger, nextEntry: HostcallEntry): HostcallLedger {
  const next = cloneLedger(ledger);
  const index = next.entries.findIndex((entry) => entry.call_key === nextEntry.call_key);
  if (index === -1) next.entries.push(nextEntry);
  else next.entries[index] = nextEntry;
  return next;
}

function applySyntheticEffect(ledger: HostcallLedger, action: HostcallAction): HostcallLedger {
  return upsertEntry(ledger, {
    call_key: action.call_key,
    kind: action.kind,
    owner: action.worker_id,
    fence_token: action.fence_token,
    status: "applied",
    effect_applied: true,
    crash_position: "none",
    receipt: { attempted: true, denied: false, outcome: "applied" },
  });
}

export function evaluateHostcallAction(
  ledger: HostcallLedger,
  action: HostcallAction
): HostcallVerdict {
  if (ledger.schema_version !== HOSTCALL_LEDGER_VERSION) {
    return deny(ledger, ["schema_version must be hl_v1"], false);
  }
  if (ledger.environment !== "synthetic" || ledger.live_effect !== false) {
    return deny(ledger, ["live order/send/db effects are not admitted"], true);
  }
  if (!ledger.lease_valid) {
    return deny(ledger, ["invalid lease denies the hostcall"], true);
  }
  if (action.worker_id !== ledger.current_owner) {
    return deny(ledger, ["stale or concurrent worker cannot own the hostcall"], true);
  }
  if (action.fence_token !== ledger.current_fence) {
    return deny(ledger, ["stale fence denies the hostcall"], true);
  }

  const existing = findEntry(ledger, action.call_key);
  if (existing && existing.kind !== action.kind) {
    return deny(ledger, ["call_key kind mismatch"], true);
  }

  switch (action.type) {
    case "invoke":
    case "resume": {
      if (existing && needsReconcile(existing)) {
        return verdict(
          "RECONCILE",
          ledger,
          { attempted: true, denied: false, outcome: "unknown" },
          ["unknown result reconciles before retry"]
        );
      }
      if (existing?.status === "cancelled") {
        return deny(ledger, ["cancelled hostcall does not create an effect"], true);
      }
      if (existing?.status === "denied") {
        return deny(ledger, ["denied hostcall does not create an effect"], true);
      }
      if (existing?.effect_applied || existing?.status === "applied") {
        return verdict(
          "CONTRACT_OK",
          ledger,
          cloneReceipt(existing.receipt),
          ["duplicate call_key does not create a second logical effect"]
        );
      }
      if (
        existing &&
        existing.status === "pending" &&
        existing.crash_position === "before_effect" &&
        action.type !== "resume"
      ) {
        return verdict(
          "CONTRACT_OK",
          ledger,
          cloneReceipt(existing.receipt),
          ["crash before effect stays pending; resume after revalidation"]
        );
      }
      const next = applySyntheticEffect(ledger, action);
      return verdict(
        "CONTRACT_OK",
        next,
        { attempted: true, denied: false, outcome: "applied" },
        ["synthetic hostcall recorded; execute stays false"]
      );
    }
    case "reconcile": {
      if (!existing) {
        return deny(ledger, ["reconcile requires a ledger entry"], true);
      }
      if (!needsReconcile(existing) && existing.status !== "unknown") {
        return deny(ledger, ["reconcile requires an unknown outcome"], true);
      }
      if (!action.observed_outcome || action.observed_outcome === "unknown") {
        return verdict(
          "RECONCILE",
          ledger,
          { attempted: true, denied: false, outcome: "unknown" },
          ["unknown observed outcome stays in reconciliation"]
        );
      }
      const applied = action.observed_outcome === "applied";
      const next = upsertEntry(ledger, {
        ...existing,
        status: "reconciled",
        effect_applied: applied || existing.effect_applied,
        crash_position: "none",
        receipt: {
          attempted: true,
          denied: false,
          outcome: applied || existing.effect_applied ? "reconciled" : "none",
        },
      });
      return verdict(
        "CONTRACT_OK",
        next,
        next.entries.find((entry) => entry.call_key === action.call_key)?.receipt ?? emptyReceipt(),
        ["reconciliation recorded; no second logical effect"]
      );
    }
    case "cancel": {
      if (existing?.effect_applied) {
        return verdict(
          "CONTRACT_OK",
          ledger,
          cloneReceipt(existing.receipt),
          ["cancel does not reverse an already applied external effect"]
        );
      }
      if (existing && needsReconcile(existing)) {
        return verdict(
          "RECONCILE",
          ledger,
          { attempted: true, denied: false, outcome: "unknown" },
          ["unknown result reconciles before retry"]
        );
      }
      const next = upsertEntry(ledger, {
        call_key: action.call_key,
        kind: action.kind,
        owner: action.worker_id,
        fence_token: action.fence_token,
        status: "cancelled",
        effect_applied: false,
        crash_position: existing?.crash_position ?? "none",
        receipt: { attempted: true, denied: false, outcome: "cancelled" },
      });
      return verdict(
        "CONTRACT_OK",
        next,
        { attempted: true, denied: false, outcome: "cancelled" },
        ["cancel does not create an effect"]
      );
    }
    case "git_revert": {
      const next = cloneLedger(ledger);
      return verdict(
        "CONTRACT_OK",
        next,
        existing
          ? cloneReceipt(existing.receipt)
          : { attempted: true, denied: false, outcome: "none" },
        ["git revert is not rollback of an external effect"]
      );
    }
    case "crash": {
      const crashPosition = action.crash_position ?? "unknown";
      if (crashPosition === "none") {
        return deny(ledger, ["crash requires a crash position"], true);
      }
      if (crashPosition === "before_effect") {
        if (existing?.effect_applied) {
          return deny(ledger, ["crash before effect cannot rewrite an applied hostcall"], true);
        }
        if (existing?.status === "cancelled") {
          return deny(ledger, ["cancelled hostcall does not create an effect"], true);
        }
        if (existing?.status === "denied") {
          return deny(ledger, ["denied hostcall does not create an effect"], true);
        }
        if (existing && needsReconcile(existing)) {
          return verdict(
            "RECONCILE",
            ledger,
            { attempted: true, denied: false, outcome: "unknown" },
            ["unknown result reconciles before retry"]
          );
        }
        const next = upsertEntry(ledger, {
          call_key: action.call_key,
          kind: action.kind,
          owner: action.worker_id,
          fence_token: action.fence_token,
          status: "pending",
          effect_applied: false,
          crash_position: "before_effect",
          receipt: { attempted: true, denied: false, outcome: "none" },
        });
        return verdict(
          "CONTRACT_OK",
          next,
          { attempted: true, denied: false, outcome: "none" },
          ["crash before effect does not apply the effect"]
        );
      }
      const applied = existing?.effect_applied === true || crashPosition === "after_effect";
      const next = upsertEntry(ledger, {
        call_key: action.call_key,
        kind: action.kind,
        owner: action.worker_id,
        fence_token: action.fence_token,
        status: "unknown",
        effect_applied: applied,
        crash_position: crashPosition,
        receipt: { attempted: true, denied: false, outcome: "unknown" },
      });
      return verdict(
        "RECONCILE",
        next,
        { attempted: true, denied: false, outcome: "unknown" },
        ["crash after effect or unknown result reconciles before retry"]
      );
    }
    default: {
      const exhaustive: never = action.type;
      return deny(ledger, [`unsupported action ${String(exhaustive)}`], false);
    }
  }
}
