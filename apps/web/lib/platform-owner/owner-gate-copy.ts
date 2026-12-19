import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

const COPY = {
  en: { forbidden: en.apiErrors.forbidden, sessionStale: en.platformAdmin.sessionRefreshRequired },
  es: { forbidden: es.apiErrors.forbidden, sessionStale: es.platformAdmin.sessionRefreshRequired },
  it: { forbidden: it.apiErrors.forbidden, sessionStale: it.platformAdmin.sessionRefreshRequired },
  ru: { forbidden: ru.apiErrors.forbidden, sessionStale: ru.platformAdmin.sessionRefreshRequired },
} as const;

export type OwnerGateLocale = keyof typeof COPY;

export function localeFromOwnerPath(pathname: string): OwnerGateLocale {
  const segment = pathname.split("/").filter(Boolean)[0];
  if (segment === "en" || segment === "es" || segment === "it" || segment === "ru") {
    return segment;
  }
  return "ru";
}

export function ownerForbiddenPageCopy(pathname: string): string {
  return COPY[localeFromOwnerPath(pathname)].forbidden;
}

export function ownerSessionStalePageCopy(pathname: string): string {
  return COPY[localeFromOwnerPath(pathname)].sessionStale;
}
