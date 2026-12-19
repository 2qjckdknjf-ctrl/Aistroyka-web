import { describe, expect, it } from "vitest";
import {
  localizeReviewPackAction,
  localizeReviewPackAftercareNarrative,
  localizeReviewPackBudgetNarrative,
  localizeReviewPackCommercialNarrative,
  localizeReviewPackHealth,
  localizeReviewPackMetaSummarizes,
  localizeReviewPackReason,
  localizeReviewPackRecentTitle,
  localizeReviewPackStatus,
} from "./review-pack-copy";

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

describe("review-pack-copy", () => {
  it("maps known generated review-pack copy and keeps unknown text", () => {
    expect(localizeReviewPackReason("Handover readiness blocked — see project handover panel.", t)).toBe(
      "reviewPackReasonHandover",
    );
    expect(localizeReviewPackReason("Custom reason", t)).toBe("Custom reason");
    expect(localizeReviewPackStatus("Draft", t)).toBe("reviewPackStatusDraft");
    expect(localizeReviewPackHealth("Good", t)).toBe("reviewPackHealthGood");
    expect(
      localizeReviewPackMetaSummarizes(
        "Portfolio control posture, budget, handover, aftercare, and recent client/stakeholder activity.",
        t,
      ),
    ).toBe("reviewPackSummary");
    expect(localizeReviewPackBudgetNarrative("Planned vs actual tracked in RUB.", t)).toBe(
      'reviewPackBudgetTracked:{"currency":"RUB"}',
    );
    expect(localizeReviewPackCommercialNarrative("No commercial billing lines recorded yet.", t)).toBe(
      "reviewPackCommercialNone",
    );
    expect(
      localizeReviewPackCommercialNarrative(
        "2 line(s) overdue or unpaid past due date. Open 1,200 RUB outstanding (lines matching budget currency).",
        t,
      ),
    ).toBe('reviewPackCommercialOverdue:{"count":2,"amount":"1,200","currency":"RUB"}');
    expect(localizeReviewPackAftercareNarrative("No open aftercare requests.", t)).toBe(
      "reviewPackAftercareNone",
    );
    expect(localizeReviewPackAction("Clear handover blockers in priority order before closing.", t)).toBe(
      "reviewPackActionHandover",
    );
    expect(localizeReviewPackRecentTitle("Change order: QA smoke", t)).toBe(
      'reviewPackRecentChangeOrder:{"title":"QA smoke"}',
    );
    expect(localizeReviewPackRecentTitle("User authored", t)).toBe("User authored");
  });
});
