// One source for the account name and avatar initials (header and profile page).

type Metadata = Record<string, unknown> | null | undefined;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** The saved profile name, else the sign-up name, else the name Google sends (full_name, then name). */
export function displayName(profileName: string | null | undefined, metadata?: Metadata): string {
  return text(profileName) || text(metadata?.display_name) || text(metadata?.full_name) || text(metadata?.name);
}

/** First letters of the first two words of the name, else the first two letters of the email's local part. */
export function initials(name: string | null | undefined, email: string | null | undefined): string {
  const words = text(name).split(/\s+/).filter(Boolean);
  if (words.length) return words.slice(0, 2).map((w) => Array.from(w)[0]).join("").toUpperCase();
  const local = text(email).split("@")[0];
  return local ? Array.from(local).slice(0, 2).join("").toUpperCase() : "?";
}
