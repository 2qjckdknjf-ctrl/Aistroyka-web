type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

const CONTACT_ERROR_KEY: Record<string, string> = {
  "Name is required": "errorNameRequired",
  "Invalid email": "errorInvalidEmail",
  "Message is required": "errorMessageRequired",
  "Validation failed": "errorValidation",
  "Something went wrong": "error",
};

const CONTACT_ERROR_PHRASES: Array<[string, string]> = [
  ["Name is required", "errorNameRequired"],
  ["Invalid email", "errorInvalidEmail"],
  ["Message is required", "errorMessageRequired"],
  ["Validation failed", "errorValidation"],
];

/** Map known public contact API errors to `public.v41.pilot` copy. */
export function translateContactError(raw: string | undefined, t: Translate): string {
  if (raw == null || raw.trim() === "") return t("error");
  const exact = CONTACT_ERROR_KEY[raw];
  if (exact) return t(exact);
  const mapped = CONTACT_ERROR_PHRASES.filter(([phrase]) => raw.includes(phrase)).map(([, key]) => t(key));
  if (mapped.length > 0) return mapped.join(" ");
  return t("error");
}
