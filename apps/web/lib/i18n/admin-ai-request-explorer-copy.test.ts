import { describe, expect, it } from "vitest";
import {
  adminAiRequestExplorerBoolean,
  adminAiRequestExplorerText,
} from "./admin-ai-request-explorer-copy";

describe("adminAiRequestExplorerText", () => {
  it("localizes request explorer labels", () => {
    expect(adminAiRequestExplorerText("requestId", "es")).toBe("ID de solicitud");
    expect(adminAiRequestExplorerText("retrievedCount", "it")).toBe("Conteggio recuperato");
    expect(adminAiRequestExplorerText("totalMs", "ru")).toBe("Общее время (мс)");
  });

  it("maps booleans to localized yes/no", () => {
    expect(adminAiRequestExplorerBoolean(true, "es")).toBe("Sí");
    expect(adminAiRequestExplorerBoolean(false, "it")).toBe("No");
    expect(adminAiRequestExplorerBoolean(true, "ru")).toBe("Да");
    expect(adminAiRequestExplorerBoolean(null, "en")).toBe("—");
    expect(adminAiRequestExplorerBoolean(undefined, "ru")).toBe("—");
  });
});
