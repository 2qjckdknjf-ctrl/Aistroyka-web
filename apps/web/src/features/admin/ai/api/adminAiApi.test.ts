import { afterEach, describe, expect, it, vi } from "vitest";
import { getAiUsageSummary, getRequestById } from "./adminAiApi";

vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co" }),
}));

describe("adminAiApi localization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("localizes Edge unauthorized errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(
      getAiUsageSummary("tenant-1", { from: "2026-12-26T00:00:00.000Z", to: "2026-12-26T23:59:59.000Z" }, async () => "token")
    ).rejects.toThrow("Войдите снова, чтобы открыть Admin AI.");
  });

  it("localizes missing auth token helper errors", async () => {
    await expect(getRequestById("req-1")).rejects.toThrow("В запросе Admin AI нет авторизации.");
  });

  it("localizes network failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(
      getAiUsageSummary("tenant-1", { from: "2026-12-26T00:00:00.000Z", to: "2026-12-26T23:59:59.000Z" }, async () => "token")
    ).rejects.toThrow("Не удалось загрузить данные Admin AI. Повторите попытку.");
  });
});
