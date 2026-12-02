/** Pure helpers for the manager acceptance UX panel (T05/T07/T08). */

export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

/** Client-side hint only; the server re-validates. */
export function deliveryQuantitiesBalance(q: {
  ordered: string;
  usable: string;
  missing: string;
  quarantine: string;
}): boolean {
  const n = (v: string) => (v.trim() === "" ? NaN : Number(v));
  const ordered = n(q.ordered);
  const sum = n(q.usable) + n(q.missing) + n(q.quarantine);
  if (!Number.isFinite(ordered) || !Number.isFinite(sum)) return false;
  return Math.round(ordered * 1000) === Math.round(sum * 1000);
}
