export function actorDisplayLabel(
  userId: string,
  label?: string | null
): string {
  const trimmed = label?.trim();
  if (trimmed) return trimmed;
  return `${userId.slice(0, 8)}…`;
}
