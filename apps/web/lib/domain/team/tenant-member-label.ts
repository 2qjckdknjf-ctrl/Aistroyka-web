/** Client-safe display label for a tenant member. */

export function tenantMemberDisplayLabel(input: {
  email?: string | null;
  user_id: string;
}): string {
  const email = input.email?.trim();
  if (email && email.includes("@")) return email;
  const id = input.user_id.trim();
  if (!id) return "—";
  return `${id.slice(0, 8)}…`;
}
