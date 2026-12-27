import { describe, expect, it } from "vitest";
import { localizeLoginApiMessage, resolveLoginLocale } from "./login-api-errors";

describe("resolveLoginLocale", () => {
  it("prefers the Referer locale path", () => {
    const request = new Request("http://localhost/api/v1/auth/login", {
      headers: { referer: "http://localhost/es/login", cookie: "NEXT_LOCALE=ru" },
    });
    expect(resolveLoginLocale(request)).toBe("es");
  });

  it("falls back to the NEXT_LOCALE cookie", () => {
    const request = new Request("http://localhost/api/v1/auth/login", {
      headers: { cookie: "NEXT_LOCALE=it" },
    });
    expect(resolveLoginLocale(request)).toBe("it");
  });
});

describe("localizeLoginApiMessage", () => {
  it("maps known login API errors", () => {
    expect(localizeLoginApiMessage("Invalid login credentials", "es")).toBe("Correo o contraseña incorrectos.");
    expect(localizeLoginApiMessage("Email and password are required.", "ru")).toBe(
      "Укажите email и пароль."
    );
    expect(localizeLoginApiMessage("Login timed out after 25000ms", "it")).toBe(
      "La richiesta è scaduta. Riprova."
    );
    expect(localizeLoginApiMessage("Too many requests from this IP.", "en")).toBe(
      "Too many sign-in attempts from this network. Try again later."
    );
  });

  it("hides unknown backend text behind the generic error", () => {
    expect(localizeLoginApiMessage("AuthApiError: boom", "ru")).toBe("Что-то пошло не так. Попробуйте снова.");
  });
});
