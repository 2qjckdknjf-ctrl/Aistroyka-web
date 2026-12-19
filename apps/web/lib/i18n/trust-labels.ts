type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

const TRUST_LEVEL_KEYS = {
  low: "trustLevelLow",
  medium: "trustLevelMedium",
  high: "trustLevelHigh",
} as const;

const TRUST_SEVERITY_KEYS = {
  info: "trustSeverityInfo",
  warning: "trustSeverityWarning",
  critical: "trustSeverityCritical",
} as const;

type TrustIndexLevel = keyof typeof TRUST_LEVEL_KEYS;
type TrustSeverity = keyof typeof TRUST_SEVERITY_KEYS;

function isTrustIndexLevel(value: string): value is TrustIndexLevel {
  return value === "low" || value === "medium" || value === "high";
}

function isTrustSeverity(value: string): value is TrustSeverity {
  return value === "info" || value === "warning" || value === "critical";
}

/** Localize stored trust index labels (`low|medium|high`); pass unknown tokens through. */
export function localizeTrustIndexLevel(raw: string | undefined, t: Translate): string {
  const value = (raw ?? "medium").trim().toLowerCase();
  if (isTrustIndexLevel(value)) return t(TRUST_LEVEL_KEYS[value]);
  return value.replace(/_/g, " ");
}

/** Localize causal-hint severity tokens; pass unknown tokens through. */
export function localizeTrustSeverity(raw: string | undefined, t: Translate): string {
  const value = (raw ?? "info").trim().toLowerCase();
  if (isTrustSeverity(value)) return t(TRUST_SEVERITY_KEYS[value]);
  return value.replace(/_/g, " ");
}

function translatedOrFallback(t: Translate, key: string, fallback: string): string {
  try {
    const label = t(key);
    if (!label || label === key || label === `dashboardDetail.${key}`) return fallback;
    return label;
  } catch {
    return fallback;
  }
}

/** Localize known causal-hint types; unknown types keep underscore-replaced tokens. */
export function localizeTrustHintType(raw: string | undefined, t: Translate): string {
  if (!raw || raw.trim() === "") return translatedOrFallback(t, "hint", "hint");
  const value = raw.trim();
  return translatedOrFallback(t, `trustHintType_${value}`, value.replace(/_/g, " "));
}
