/**
 * Browser input rules (RUN-147). They match the API and the Supabase Auth settings of the
 * production project (minimum length 8; lowercase, uppercase, digits and symbols), so a traveller
 * is never surprised by a server rejection. The API stays the authority for trips and profiles.
 */

export const EMAIL_MESSAGE = "Enter a valid email address.";
export const PASSWORD_MESSAGE = "Use 8 to 72 characters with an uppercase letter, a lowercase letter, a digit and a symbol.";
export const PASSWORD_HAS_EMAIL = "Password must not contain your email.";
export const PASSWORD_SPACES = "Password must not start or end with a space.";
export const PASSWORDS_DIFFER = "Passwords do not match.";
export const COUNTRY_MESSAGE = "Enter a valid two-letter country code, such as IN.";
export const DISPLAY_NAME_MESSAGE = "Display name must contain letters (1 to 60 characters).";
export const BUDGET_MAX = 10_000_000;
export const BUDGET_MESSAGE = "Budget can be at most 10,000,000.";
export const SETTING_MAX = 1_000_000;

// ---------- email ----------

const TYPO_DOMAINS: Record<string, string> = {
  "gmail.con": "gmail.com", "gmail.co": "gmail.com", "gmail.cm": "gmail.com", "gmial.com": "gmail.com",
  "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com",
  "yahoo.con": "yahoo.com", "yaho.com": "yahoo.com",
  "hotmial.com": "hotmail.com", "hotmail.con": "hotmail.com",
  "outlook.con": "outlook.com",
};
const GMAIL = new Set(["gmail.com", "googlemail.com"]);
const LOCAL = /^[a-z0-9._%+-]{1,64}$/;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD = /^[a-z]{2,24}$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export type EmailCheck = { ok: boolean; email: string; suggestion?: string };

/** Checks a trimmed, lower-cased address; a typo domain gives a suggestion and is not ok. */
export function checkEmail(value: string): EmailCheck {
  const email = normalizeEmail(value);
  const at = email.lastIndexOf("@");
  if (at < 1 || email.indexOf("@") !== at) return { ok: false, email };
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const fix = TYPO_DOMAINS[domain];
  if (fix) return { ok: false, email, suggestion: `${local}@${fix}` };
  if (email.length > 254) return { ok: false, email };
  if (!LOCAL.test(local) || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return { ok: false, email };
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l)) || !TLD.test(labels[labels.length - 1])) return { ok: false, email };
  if (GMAIL.has(domain) && !/^[a-z0-9.]{6,30}$/.test(local)) return { ok: false, email };
  return { ok: true, email };
}

// ---------- password ----------

const SYMBOLS = "!@#$%^&*()_+-=[]{};':\"|<>?,./`~";

export type PasswordChecks = { length: boolean; letters: boolean; digit: boolean; symbol: boolean };

/** The four checklist items shown under a new-password field. */
export function passwordChecks(pw: string): PasswordChecks {
  const bytes = new TextEncoder().encode(pw).length; // Supabase (bcrypt) counts at most 72 bytes
  return {
    length: pw.length >= 8 && pw.length <= 72 && bytes <= 72,
    letters: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
    digit: /[0-9]/.test(pw),
    symbol: [...pw].some((ch) => SYMBOLS.includes(ch)),
  };
}

export const PASSWORD_CHECK_LABELS: [keyof PasswordChecks, string][] = [
  ["length", "8 to 72 characters"],
  ["letters", "An uppercase and a lowercase letter"],
  ["digit", "A digit (0–9)"],
  ["symbol", "A symbol, such as ! @ # ?"],
];

/** A new password's first problem, or null. The email's local part counts from 3 characters. */
export function validatePassword(pw: string, email?: string): string | null {
  const c = passwordChecks(pw);
  if (!(c.length && c.letters && c.digit && c.symbol)) return PASSWORD_MESSAGE;
  if (pw !== pw.trim()) return PASSWORD_SPACES;
  const address = normalizeEmail(email ?? "");
  if (address) {
    const lower = pw.toLowerCase();
    const local = address.split("@")[0];
    if (lower.includes(address) || (local.length >= 3 && lower.includes(local))) return PASSWORD_HAS_EMAIL;
  }
  return null;
}

// ---------- Supabase Auth messages ----------

export const CONFIRM_FIRST = "Confirm your email first — check your inbox and Spam.";
export const SEND_FAILED = "We couldn't send the confirmation email right now. Try again in a minute.";
export const CHECK_EMAIL = "Account created. Check your email (and Spam) to confirm it, then sign in.";

export type AuthErrorKind = "unconfirmed" | "send_failed" | "exists" | "other";

/** Sorts a Supabase Auth error so the screen can answer it without revealing who has an account. */
export function authErrorKind(message: string): AuthErrorKind {
  if (/email not confirmed/i.test(message)) return "unconfirmed";
  if (/error sending (confirmation|magic link|recovery)? ?email/i.test(message)) return "send_failed";
  if (/already (registered|exists)/i.test(message)) return "exists";
  return "other";
}

// ---------- profile ----------

const COUNTRIES = new Set(
  `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS
  BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE
  EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM
  HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC
  LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA
  NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
  SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO
  TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/),
);

/** The profile's currency choices; the API accepts any active ISO 4217 code, these included. */
export const PROFILE_CURRENCIES: [string, string][] = [["INR", "INR ₹"], ["USD", "USD $"], ["EUR", "EUR €"], ["GBP", "GBP £"]];

/** ISO 3166-1 alpha-2 (the API's list); an empty value clears the field. */
export function validateCountry(value: string): string | null {
  const code = value.trim().toUpperCase();
  return code && !COUNTRIES.has(code) ? COUNTRY_MESSAGE : null;
}

/** 1 to 60 characters once trimmed, a letter, no control characters, no < or >; empty clears it. */
export function validateDisplayName(value: string): string | null {
  const name = value.trim();
  if (!name) return null;
  const control = /[\u0000-\u001f\u007f-\u009f]/;
  if (name.length > 60 || !/\p{L}/u.test(name) || control.test(name) || /[<>]/.test(name)) return DISPLAY_NAME_MESSAGE;
  return null;
}

// ---------- money ----------

/** A budget-settings amount: empty clears it; otherwise 0 to 1,000,000. */
export function validateSetting(label: string, value: string): string | null {
  if (!value.trim()) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return `${label} must be 0 or greater.`;
  if (n > SETTING_MAX) return `${label} can be at most 1,000,000.`;
  return null;
}
