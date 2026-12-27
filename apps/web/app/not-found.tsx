"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import it from "@/messages/it.json";
import ru from "@/messages/ru.json";

const COPY = {
  en: en.common,
  es: es.common,
  it: it.common,
  ru: ru.common,
} as const;

function localeFromPath(pathname: string | null): keyof typeof COPY {
  const segment = pathname?.split("/").filter(Boolean)[0];
  if (segment === "en" || segment === "es" || segment === "it" || segment === "ru") {
    return segment;
  }
  return "ru";
}

export default function NotFound() {
  const pathname = usePathname();
  const locale = localeFromPath(pathname);
  const t = COPY[locale];
  const homeHref = `/${locale}`;

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-5 px-4">
      <h1 className="text-xl font-bold text-aistroyka-text-primary">{t.pageNotFound}</h1>
      <p className="text-center text-aistroyka-text-secondary">{t.pageNotFoundHint}</p>
      <Link href={homeHref} className="btn-primary">
        {t.goHome}
      </Link>
    </div>
  );
}
