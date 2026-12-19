"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

const COPY = {
  en: { forbidden: en.apiErrors.forbidden, goHome: en.common.goHome },
  es: { forbidden: es.apiErrors.forbidden, goHome: es.common.goHome },
  it: { forbidden: it.apiErrors.forbidden, goHome: it.common.goHome },
  ru: { forbidden: ru.apiErrors.forbidden, goHome: ru.common.goHome },
} as const;

function localeFromPath(pathname: string | null): keyof typeof COPY {
  const segment = pathname?.split("/").filter(Boolean)[0];
  if (segment === "en" || segment === "es" || segment === "it" || segment === "ru") {
    return segment;
  }
  return "ru";
}

export default function Forbidden() {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const t = COPY[locale];

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 px-4">
      <h1 className="text-xl font-bold text-aistroyka-text-primary">{t.forbidden}</h1>
      <Link href={`/${locale}`} className="btn-primary">
        {t.goHome}
      </Link>
    </div>
  );
}
