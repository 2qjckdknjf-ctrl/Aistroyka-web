import { describe, expect, it } from "vitest";
import {
  localizePasswordRecoveryApiMessage,
  resolvePasswordRecoveryLocale,
} from "./password-recovery-api-errors";

describe("resolvePasswordRecoveryLocale", () => {
  it("prefers the body locale", () => {
    const request = new Request("http://localhost/api/v1/auth/forgot-password", {
      headers: { referer: "http://localhost/es/forgot-password" },
    });
    expect(resolvePasswordRecoveryLocale(request, "it")).toBe("it");
  });

  it("falls back to the Referer locale path", () => {
    const request = new Request("http://localhost/api/v1/auth/reset-password", {
      headers: { referer: "http://localhost/ru/reset-password" },
    });
    expect(resolvePasswordRecoveryLocale(request)).toBe("ru");
  });
});

describe("localizePasswordRecoveryApiMessage", () => {
  it("maps known recovery API errors", () => {
    expect(localizePasswordRecoveryApiMessage("A valid email is required.", "es")).toBe(
      "Indique un correo válido."
    );
    expect(localizePasswordRecoveryApiMessage("Password must be at least 8 characters.", "ru")).toBe(
      "Пароль должен содержать не менее 8 символов."
    );
    expect(localizePasswordRecoveryApiMessage("Invalid or expired reset link.", "it")).toBe(
      "Questo link di reimpostazione non è valido o è scaduto."
    );
  });

  it("hides unknown backend text behind the generic error", () => {
    expect(localizePasswordRecoveryApiMessage("AuthApiError: boom", "en")).toBe(
      "Something went wrong. Please try again."
    );
  });
});
