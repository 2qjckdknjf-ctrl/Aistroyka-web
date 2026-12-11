import { beforeEach, describe, expect, it, vi } from "vitest";
import { retireStaleBillingChange } from "./billing-change-store";

const m = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  del: vi.fn(),
}));

function db() {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: m.maybeSingle,
        }),
      }),
      delete: () => ({
        eq: () => ({
          eq: m.del,
        }),
      }),
    }),
  } as any;
}

describe("retireStaleBillingChange", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.del.mockResolvedValue({ error: null });
  });

  it("keeps claims bound to the current period", async () => {
    m.maybeSingle.mockResolvedValue({
      data: {
        tenant_id: "t1",
        revision: JSON.stringify(["sub", 200, [], "team", 0]),
        schedule_id: null,
        created_at: "2026-01-01",
      },
      error: null,
    });
    await retireStaleBillingChange(db(), "t1", 200);
    expect(m.del).not.toHaveBeenCalled();
  });

  it("clears claims from a previous period end", async () => {
    m.maybeSingle.mockResolvedValue({
      data: {
        tenant_id: "t1",
        revision: JSON.stringify(["sub", 100, [], "team", 0]),
        schedule_id: null,
        created_at: "2026-01-01",
      },
      error: null,
    });
    await retireStaleBillingChange(db(), "t1", 200);
    expect(m.del).toHaveBeenCalled();
  });
});
