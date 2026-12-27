import { describe, expect, it } from "vitest";
import { localizeReportReviewApiMessage } from "./report-review-api-errors";

describe("localizeReportReviewApiMessage", () => {
  it("maps known review errors for Spanish and Italian", () => {
    expect(localizeReportReviewApiMessage("Insufficient rights", "es")).toBe(
      "No tiene permiso para revisar este informe.",
    );
    expect(localizeReportReviewApiMessage("Insufficient rights", "it")).toBe(
      "Non hai i permessi per revisionare questo report.",
    );
    expect(
      localizeReportReviewApiMessage("Manager note is required when rejecting or requesting changes", "ru"),
    ).toBe("При отклонении или запросе правок нужна заметка менеджера.");
  });

  it("keeps unknown or already localized messages", () => {
    expect(localizeReportReviewApiMessage("Custom backend detail", "en")).toBe("Custom backend detail");
    expect(localizeReportReviewApiMessage("No tiene permiso para revisar este informe.", "es")).toBe(
      "No tiene permiso para revisar este informe.",
    );
  });

  it("falls back to the product default locale", () => {
    expect(localizeReportReviewApiMessage("Insufficient rights", "de")).toBe(
      "Недостаточно прав для проверки этого отчёта.",
    );
  });
});
