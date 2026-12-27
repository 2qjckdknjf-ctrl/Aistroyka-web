export const PROJECT_NAME_MAX_LENGTH = 200;
export const PROJECT_ADDRESS_MAX_LENGTH = 300;
export const PROJECT_CLIENT_LABEL_MAX_LENGTH = 200;
export const PROJECT_SETUP_NOTES_MAX_LENGTH = 2000;

export interface ProjectSetupFields {
  address?: string | null;
  client_label?: string | null;
  setup_notes?: string | null;
}

export function normalizeOptionalText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

export function hasProjectSetupFields(setup: ProjectSetupFields | undefined): boolean {
  return Boolean(setup?.address || setup?.client_label || setup?.setup_notes);
}

export function composeFallbackProjectName(
  name: string,
  address?: string | null,
  clientLabel?: string | null
): string {
  const parts = [name.trim()];
  if (address?.trim()) parts.push(address.trim());
  if (clientLabel?.trim()) parts.push(clientLabel.trim());
  return parts.join(" · ");
}

export function isMissingProjectSetupColumns(error: {
  code?: string | null;
  message?: string | null;
} | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  if (code === "42703" || code === "PGRST204") return true;
  return (
    message.includes("schema cache") ||
    (message.includes("column") && message.includes("does not exist")) ||
    message.includes("could not find the")
  );
}
