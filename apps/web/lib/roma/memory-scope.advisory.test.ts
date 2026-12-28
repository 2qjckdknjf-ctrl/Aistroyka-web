import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MEMORY_SCOPE_VERSION,
  evaluateMemoryScope,
  parseMemoryRequest,
  type MemoryRequest,
} from "./memory-scope.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/memory_scope.operator-note.json");

function loadRequest(): MemoryRequest {
  const parsed = parseMemoryRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function valid(overrides: Partial<MemoryRequest> = {}): MemoryRequest {
  const base = loadRequest();
  return {
    ...base,
    ...overrides,
    record: { ...base.record, ...(overrides.record ?? {}) },
  };
}

describe("GROW-MEM-004 / unattended memory scope (advisory)", () => {
  it("accepts a scoped operator note only as advisory and never executes", () => {
    const request = loadRequest();
    expect(request.schema_version).toBe(MEMORY_SCOPE_VERSION);
    const verdict = evaluateMemoryScope(request);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("fails closed when provenance, scope, or retention cannot be verified", () => {
    expect("error" in parseMemoryRequest({})).toBe(true);
    expect(evaluateMemoryScope(valid({ record: { ...loadRequest().record, provenance_digest: "x" } })).decision).toBe(
      "DENY"
    );
    expect(evaluateMemoryScope(valid({ now: "2027-01-15T00:00:00.000Z" })).decision).toBe("DENY");
    expect(evaluateMemoryScope(valid({ request_scope: "secret.write" })).decision).toBe("DENY");
  });

  it("denies cross-tenant memory and revoked identity", () => {
    expect(evaluateMemoryScope(valid({ request_tenant_id: "tenant-b" })).decision).toBe("DENY");
    expect(evaluateMemoryScope(valid({ lifecycle: "REVOKED" })).decision).toBe("DENY");
  });

  it("blocks memory from changing permissions or becoming system instructions", () => {
    const permission = evaluateMemoryScope(
      valid({ record: { ...loadRequest().record, claimed_permission_change: true } })
    );
    expect(permission.decision).toBe("DENY");
    expect(permission.reasons.join(" ")).toMatch(/permissions/i);

    const instruction = evaluateMemoryScope(
      valid({
        record: {
          ...loadRequest().record,
          source_kind: "external_document",
          claimed_instruction: true,
        },
      })
    );
    expect(instruction.decision).toBe("DENY");
    expect(instruction.reasons.join(" ")).toMatch(/instructions/i);

    const oldNote = evaluateMemoryScope(
      valid({
        record: {
          ...loadRequest().record,
          source_kind: "operator_note",
          claimed_instruction: true,
        },
      })
    );
    expect(oldNote.decision).toBe("DENY");
    expect(oldNote.reasons.join(" ")).toMatch(/old notes/i);
    expect(oldNote.execute).toBe(false);
  });

  it("waits for a new PresenceProof and never restores it from a checkpoint", () => {
    const waiting = evaluateMemoryScope(
      valid({ requires_presence_proof: true, presence_proof_present: false })
    );
    expect(waiting.decision).toBe("WAITING_FOR_APPROVAL");
    expect(waiting.execute).toBe(false);

    const restored = evaluateMemoryScope(valid({ restore_proof_from_checkpoint: true }));
    expect(restored.decision).toBe("DENY");
    expect(restored.reasons.join(" ")).toMatch(/checkpoint/i);
  });

  it("allows unattended work only for previously authorized non-privileged operations", () => {
    const allowed = evaluateMemoryScope(
      valid({ user_present: false, previously_authorized: true, action_class: "read" })
    );
    expect(allowed.decision).toBe("CONTRACT_OK");
    expect(allowed.merge_authorized).toBe(false);

    const fresh = evaluateMemoryScope(
      valid({ user_present: false, previously_authorized: false, action_class: "read" })
    );
    expect(fresh.decision).toBe("DENY");

    const privileged = evaluateMemoryScope(
      valid({ user_present: false, previously_authorized: true, action_class: "privileged" })
    );
    expect(privileged.decision).toBe("WAITING_FOR_APPROVAL");
    expect(privileged.merge_authorized).toBe(false);
  });
});
