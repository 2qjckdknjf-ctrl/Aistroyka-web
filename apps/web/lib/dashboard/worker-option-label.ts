export function workerOptionLabel(worker: { user_id: string; label?: string | null }): string {
  const label = worker.label?.trim();
  if (label) return label;
  return `${worker.user_id.slice(0, 8)}…`;
}
