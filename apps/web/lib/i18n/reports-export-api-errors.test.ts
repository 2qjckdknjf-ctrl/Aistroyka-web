import { describe, expect, it } from "vitest";
import { localizeReportsExportApiMessage } from "./reports-export-api-errors";

describe("localizeReportsExportApiMessage", () => {
  it("maps insufficient rights for Spanish and Russian", () => {
    expect(localizeReportsExportApiMessage("Insufficient rights", "es")).toBe(
      "No tiene permiso para exportar informes."
    );
    expect(localizeReportsExportApiMessage("Insufficient rights", "ru")).toBe(
      "Недостаточно прав для экспорта отчётов."
    );
  });

  it("maps validation errors and falls unknown text back to the generic export failure", () => {
    expect(localizeReportsExportApiMessage("Invalid range_days", "it")).toBe(
      "Intervallo di esportazione non valido."
    );
    expect(localizeReportsExportApiMessage("Not found", "en")).toBe("Project not found.");
    expect(localizeReportsExportApiMessage("socket hang up", "ru")).toBe(
      "Не удалось экспортировать отчёты. Повторите попытку."
    );
  });
});
