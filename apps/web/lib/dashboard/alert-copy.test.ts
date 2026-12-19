import { describe, expect, it } from "vitest";
import { localizeAlertMessage, localizeAlertType } from "./alert-copy";

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

describe("alert-copy", () => {
  it("maps known alert types and generated budget messages", () => {
    expect(localizeAlertType("ai_budget_exceeded", t)).toBe("alertTypeBudgetExceeded");
    expect(localizeAlertType("custom_future_type", t)).toBe("custom_future_type");
    expect(
      localizeAlertMessage("AI monthly budget exceeded (spent 12.50 USD, budget 10 USD).", t),
    ).toBe('alertMsgBudgetExceeded:{"spent":"12.50","budget":"10"}');
    expect(localizeAlertMessage("AI monthly usage reached 80% of budget (10 USD).", t)).toBe(
      'alertMsgBudgetSoft:{"pct":"80","budget":"10"}',
    );
    expect(localizeAlertMessage("Operator note", t)).toBe("Operator note");
  });
});
