import { describe, expect, it } from "vitest";
import {
  localeFromOwnerPath,
  ownerForbiddenPageCopy,
  ownerSessionStalePageCopy,
} from "./owner-gate-copy";

describe("owner gate page copy", () => {
  it("reads the locale prefix from platform-admin paths", () => {
    expect(localeFromOwnerPath("/ru/platform-admin")).toBe("ru");
    expect(localeFromOwnerPath("/en/platform-admin/leads")).toBe("en");
    expect(localeFromOwnerPath("/platform-admin")).toBe("ru");
  });

  it("localizes forbidden and stale-session page copy", () => {
    expect(ownerForbiddenPageCopy("/ru/platform-admin")).toBe("Доступ запрещён.");
    expect(ownerForbiddenPageCopy("/en/platform-admin")).toBe("Access denied.");
    expect(ownerSessionStalePageCopy("/es/platform-admin")).toBe("Hay que actualizar la sesión.");
    expect(ownerSessionStalePageCopy("/it/platform-admin")).toBe("Aggiorna la sessione.");
  });
});
