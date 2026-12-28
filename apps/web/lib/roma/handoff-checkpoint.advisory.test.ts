import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  HANDOFF_CHECKPOINT_VERSION,
  evaluateHandoffResume,
  parseHandoffResumeRequest,
  type HandoffResumeRequest,
} from "./handoff-checkpoint.advisory";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../../..");
const fixturePath = join(repoRoot, "docs/roma/fixtures/handoff_checkpoint.resume.json");
const HEAD = "fbd6f5a2c7b3db6fc365c453291b23b1bd5f80a7";

function loadFixture(): HandoffResumeRequest {
  const parsed = parseHandoffResumeRequest(JSON.parse(readFileSync(fixturePath, "utf8")));
  if ("error" in parsed) throw new Error(parsed.error);
  return parsed.request;
}

function request(overrides: Partial<HandoffResumeRequest> = {}): HandoffResumeRequest {
  const base = loadFixture();
  return { ...base, ...overrides, checkpoint: { ...base.checkpoint, ...(overrides.checkpoint ?? {}) } };
}

describe("Agent Handoff Checkpoint (advisory)", () => {
  it("accepts a complete checkpoint only as advisory and never completes or executes", () => {
    const parsed = loadFixture();
    expect(parsed.schema_version).toBe(HANDOFF_CHECKPOINT_VERSION);
    expect(parsed.checkpoint.head_sha).toBe(HEAD);
    const verdict = evaluateHandoffResume(parsed);
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.merge_authorized).toBe(false);
    expect(verdict.task_completed).toBe(false);
    expect(verdict.advisory).toBe(true);
  });

  it("denies checkpoints that store secrets, hidden answers, PresenceProof, or bearer credentials", () => {
    expect(
      evaluateHandoffResume(request({ checkpoint: { ...loadFixture().checkpoint, contains_secret: true } }))
        .decision
    ).toBe("DENY");
    expect(
      evaluateHandoffResume(
        request({ checkpoint: { ...loadFixture().checkpoint, contains_hidden_answer: true } })
      ).reasons.join(" ")
    ).toMatch(/secret|hidden|PresenceProof|bearer/i);
    expect(
      evaluateHandoffResume(
        request({ checkpoint: { ...loadFixture().checkpoint, contains_presence_proof: true } })
      ).decision
    ).toBe("DENY");
    expect(
      evaluateHandoffResume(
        request({ checkpoint: { ...loadFixture().checkpoint, contains_bearer_credential: true } })
      ).decision
    ).toBe("DENY");
  });

  it("revalidates owner, grants, HEAD, policy, resource, lease and budget on resume", () => {
    expect(evaluateHandoffResume(request({ current_principal: "agent-other" })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ current_head_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })).reasons).toContain(
      "changed HEAD rejects silent replay"
    );
    expect(evaluateHandoffResume(request({ current_policy_digest: "policy-old" })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ current_resource_id: "ws:tenant-b:project-a" })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ current_environment: "production" })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ lease_valid: false })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ current_fence_token: 1 })).reasons).toContain(
      "stale lease fencing blocks concurrent resume"
    );
    expect(evaluateHandoffResume(request({ remaining_budget: 0 })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ revoked: true })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ expired: true })).decision).toBe("DENY");
  });

  it("does not let an old checkpoint expand authority", () => {
    const verdict = evaluateHandoffResume(
      request({
        checkpoint: { ...loadFixture().checkpoint, grants: ["cap:repo-read", "cap:prod-write"] },
      })
    );
    expect(verdict.decision).toBe("DENY");
    expect(verdict.reasons).toContain("stale checkpoint cannot expand authority");
    expect(verdict.execute).toBe(false);
  });

  it("reconciles duplicate resume and crash or unknown effects without a second logical effect", () => {
    const duplicate = evaluateHandoffResume(request({ duplicate_resume: true }));
    expect(duplicate.decision).toBe("RECONCILE");
    expect(duplicate.task_completed).toBe(false);

    const replayed = evaluateHandoffResume(request({ seen_event_ids: ["evt-resume-1"] }));
    expect(replayed.decision).toBe("RECONCILE");

    const afterCrash = evaluateHandoffResume(request({ crash_after_effect: true }));
    expect(afterCrash.decision).toBe("RECONCILE");
    expect(afterCrash.reasons.join(" ")).toMatch(/reconcil/i);

    const unknown = evaluateHandoffResume(
      request({
        unknown_effect: true,
        checkpoint: { ...loadFixture().checkpoint, pending_side_effects: ["call:send-1"] },
      })
    );
    expect(unknown.decision).toBe("RECONCILE");
    expect(unknown.execute).toBe(false);
  });

  it("allows crash-before-effect resume only as advisory revalidation", () => {
    const verdict = evaluateHandoffResume(request({ crash_before_effect: true }));
    expect(verdict.decision).toBe("CONTRACT_OK");
    expect(verdict.execute).toBe(false);
    expect(verdict.task_completed).toBe(false);
  });

  it("blocks STOP, unavailable infrastructure, no-progress loops, and fake completion", () => {
    expect(evaluateHandoffResume(request({ stop_requested: true })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ infrastructure_available: false })).decision).toBe("DENY");
    expect(evaluateHandoffResume(request({ no_progress_cycles: 3 })).reasons).toContain(
      "no-progress loop blocks resume"
    );
    const fake = evaluateHandoffResume(request({ claimed_completed: true }));
    expect(fake.decision).toBe("DENY");
    expect(fake.reasons).toContain("checkpoint cannot mark the task completed");
    expect(fake.task_completed).toBe(false);
    expect(fake.merge_authorized).toBe(false);
  });
});
