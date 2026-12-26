import { describe, expect, it } from "vitest";
import { localizeAdminAiApiMessage } from "./admin-ai-api-errors";

describe("localizeAdminAiApiMessage", () => {
  it("maps known Admin AI errors for Spanish", () => {
    expect(localizeAdminAiApiMessage("Admin AI endpoint not configured", "es")).toBe(
      "Admin AI no está configurado."
    );
    expect(localizeAdminAiApiMessage("Unauthorized", "es", 401)).toBe(
      "Vuelva a iniciar sesión para ver Admin AI."
    );
  });

  it("maps forbidden status for Italian and unknown text to the generic load error", () => {
    expect(localizeAdminAiApiMessage("nope", "it", 403)).toBe(
      "Solo i titolari e gli amministratori del tenant possono vedere Admin AI."
    );
    expect(localizeAdminAiApiMessage("Edge exploded", "ru")).toBe(
      "Не удалось загрузить данные Admin AI. Повторите попытку."
    );
  });
});
