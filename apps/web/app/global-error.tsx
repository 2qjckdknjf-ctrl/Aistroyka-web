"use client";

import "./design-tokens.css";
import { usePathname } from "next/navigation";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

/**
 * Root error UI when the root layout throws. Keeps UX without `pages/500`, which conflicts with
 * standalone/OpenNext webpack cache + prerender worker edge cases on this codebase.
 */
const COPY = {
  en: { message: en.common.somethingWentWrongPleaseRetry, retry: en.common.retry },
  es: { message: es.common.somethingWentWrongPleaseRetry, retry: es.common.retry },
  it: { message: it.common.somethingWentWrongPleaseRetry, retry: it.common.retry },
  ru: { message: ru.common.somethingWentWrongPleaseRetry, retry: ru.common.retry },
} as const;

function localeFromPath(pathname: string | null): keyof typeof COPY {
  const segment = pathname?.split("/").filter(Boolean)[0];
  if (segment === "en" || segment === "es" || segment === "it" || segment === "ru") {
    return segment;
  }
  return "ru";
}

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const t = COPY[locale];

  return (
    <html lang={locale}>
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          background: "var(--aistroyka-bg-primary)",
          color: "var(--aistroyka-text-primary)",
        }}
      >
        <main
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: "var(--aistroyka-space-8)",
          }}
        >
          <div style={{ textAlign: "center", maxWidth: 420 }}>
            <h1 style={{ margin: 0, fontSize: "var(--aistroyka-font-title)" }}>500</h1>
            <p style={{ marginTop: "var(--aistroyka-space-3)", color: "var(--aistroyka-text-secondary)" }}>
              {t.message}
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                marginTop: "var(--aistroyka-space-6)",
                padding: "var(--aistroyka-space-3) var(--aistroyka-space-5)",
                borderRadius: "var(--aistroyka-radius-lg)",
                border: "none",
                cursor: "pointer",
                fontWeight: 600,
                background: "var(--aistroyka-accent)",
                color: "var(--aistroyka-text-inverse)",
              }}
            >
              {t.retry}
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
