import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { getAppUrl } from "@/lib/app-url";
import { publicCanonicalUrl, publicLocaleAlternates } from "@/lib/seo/public-canonical";
import { publicOpenGraph } from "@/lib/seo/public-open-graph";

/**
 * Self-canonical + hreflang + OG for a public marketing page.
 * Prefer this over layout headers(): static/OpenNext builds often lack
 * `x-aistroyka-pathname`, which previously collapsed every page to `/{locale}`.
 */
export function publicPageMetadata(input: {
  locale: string;
  /** Path after locale, e.g. `""` (home), `"/features"`, `"/docs/getting-started"`. */
  pathAfterLocale: string;
  title?: string | { absolute: string };
  description?: string;
}): Metadata {
  const restRaw = input.pathAfterLocale.trim();
  const rest =
    restRaw === "" || restRaw === "/"
      ? ""
      : restRaw.startsWith("/")
        ? restRaw.replace(/\/+$/, "") || ""
        : `/${restRaw.replace(/\/+$/, "")}`;
  const pathname = `/${input.locale}${rest}`;
  const origin = getAppUrl();
  const canonical = publicCanonicalUrl({ origin, pathname });
  const titleText =
    typeof input.title === "string"
      ? input.title
      : input.title && typeof input.title === "object" && "absolute" in input.title
        ? input.title.absolute
        : undefined;

  return {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    alternates: {
      canonical,
      languages: publicLocaleAlternates({
        origin,
        pathname,
        locales: routing.locales,
        defaultLocale: routing.defaultLocale,
      }),
    },
    openGraph: publicOpenGraph({
      locale: input.locale,
      canonical,
      title: titleText,
      description: input.description,
    }),
  };
}
