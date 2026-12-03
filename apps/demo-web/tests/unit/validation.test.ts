/** RUN-147 browser input rules (lib/validation.ts): email, password, profile and budget settings. */
import { describe, expect, it } from "vitest";
import {
  BUDGET_MAX, COUNTRY_MESSAGE, DISPLAY_NAME_MESSAGE, PASSWORD_HAS_EMAIL, PASSWORD_MESSAGE, PASSWORD_SPACES,
  authErrorKind, checkEmail, normalizeEmail, passwordChecks, validateCountry, validateDisplayName, validatePassword, validateSetting,
} from "@/lib/validation";

describe("email", () => {
  it("trims and lower-cases before use", () => {
    expect(normalizeEmail("  Asha.Rao@Example.COM ")).toBe("asha.rao@example.com");
    expect(checkEmail("  Asha.Rao@Example.COM ")).toEqual({ ok: true, email: "asha.rao@example.com" });
  });
  it.each(["traveller@example.test", "a_b%c+d-e@mail.example.co.in", "asha.rao@gmail.com", "x@sub-domain.example.org", "abcdef@googlemail.com"])("accepts %s", (email) => {
    expect(checkEmail(email).ok).toBe(true);
  });
  it.each([
    ["a..b@gmail.com", "two dots in a row"],
    [".a@x.com", "local part starts with a dot"],
    ["a.@x.com", "local part ends with a dot"],
    ["a@x", "no dot in the domain"],
    ["a@x.c", "one-letter TLD"],
    ["abcde@gmail.com", "5-character Gmail local part"],
    [`${"a".repeat(31)}@gmail.com`, "31-character Gmail local part"],
    ["asha_rao@gmail.com", "underscore in a Gmail address"],
    ["a b@x.com", "space"],
    ["a@-x.com", "label starts with a hyphen"],
    ["a@x-.com", "label ends with a hyphen"],
    ["a@x.c0m", "digit in the TLD"],
    [`a@x.${"c".repeat(25)}`, "TLD longer than 24"],
    [`${"a".repeat(65)}@x.com`, "local part longer than 64"],
    [`a@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(60)}.${"f".repeat(10)}.com`, "address longer than 254"],
    ["a@@x.com", "two @"],
    ["@x.com", "no local part"],
  ])("rejects %s (%s)", (email) => {
    expect(checkEmail(email).ok).toBe(false);
  });
  it.each([
    ["abc@gmail.con", "abc@gmail.com"], ["asha@gmial.com", "asha@gmail.com"], ["asha@gmail.co", "asha@gmail.com"],
    ["asha@yaho.com", "asha@yahoo.com"], ["Asha@Hotmial.com", "asha@hotmail.com"], ["asha@outlook.con", "asha@outlook.com"],
  ])("suggests a fix for the typo domain of %s and blocks it", (email, suggestion) => {
    expect(checkEmail(email)).toEqual({ ok: false, email: normalizeEmail(email), suggestion });
  });
});

describe("password", () => {
  it.each([
    ["abcdefgh", "lowercase only"],
    ["Abcdefg1", "no symbol"],
    ["ABCDEFG1!", "no lowercase"],
    ["abcdefg1!", "no uppercase"],
    ["Abcdefgh!", "no digit"],
    ["Abc!1", "too short"],
    [`Aa1!${"x".repeat(69)}`, "73 characters"],
  ])("rejects %s (%s)", (pw) => {
    expect(validatePassword(pw, "traveller@example.test")).toBe(PASSWORD_MESSAGE);
  });
  it("accepts exactly 8 characters with every class", () => {
    expect(validatePassword("Abcdef!1", "traveller@example.test")).toBeNull();
  });
  it("accepts 72 characters and counts multi-byte characters as Supabase does", () => {
    expect(validatePassword(`Aa1!${"x".repeat(68)}`)).toBeNull();
    expect(passwordChecks(`Aa1!${"é".repeat(40)}`).length).toBe(false); // 84 bytes
  });
  it("rejects a password containing the email or its local part, in any case", () => {
    expect(validatePassword("Traveller-2026!", "traveller@example.test")).toBe(PASSWORD_HAS_EMAIL);
    expect(validatePassword("x TRAVELLER@EXAMPLE.TEST 1a", "traveller@example.test")).toBe(PASSWORD_HAS_EMAIL);
    expect(validatePassword("Strong-password-123", "traveller@example.test")).toBeNull();
  });
  it("rejects leading or trailing spaces", () => {
    expect(validatePassword(" Abcdef!1", "a@b.co")).toBe(PASSWORD_SPACES);
    expect(validatePassword("Abcdef!1 ", "a@b.co")).toBe(PASSWORD_SPACES);
  });
  it("reports each checklist item separately", () => {
    expect(passwordChecks("")).toEqual({ length: false, letters: false, digit: false, symbol: false });
    expect(passwordChecks("abcdefgh")).toEqual({ length: true, letters: false, digit: false, symbol: false });
    expect(passwordChecks("Abcdef!1")).toEqual({ length: true, letters: true, digit: true, symbol: true });
    expect(passwordChecks("Ab1\\")).toMatchObject({ symbol: false }); // a backslash is not in the listed symbols
  });
});

describe("Supabase Auth messages", () => {
  it.each([
    ["Email not confirmed", "unconfirmed"],
    ["Error sending confirmation email", "send_failed"],
    ["User already registered", "exists"],
    ["Password should contain at least one character of each: abc", "other"],
  ])("sorts %s as %s", (message, kind) => {
    expect(authErrorKind(message)).toBe(kind);
  });
});

describe("profile", () => {
  it("accepts assigned ISO 3166-1 alpha-2 codes in any case and an empty value", () => {
    expect(validateCountry("IN")).toBeNull();
    expect(validateCountry(" us ")).toBeNull();
    expect(validateCountry("")).toBeNull();
  });
  it.each(["ZZ", "XX", "IND", "1N"])("rejects the country %s", (code) => {
    expect(validateCountry(code)).toBe(COUNTRY_MESSAGE);
  });
  it.each(["Asha", " Asha Rao ", "O'Neil-Smith", "आशा", "x".repeat(60), ""])("accepts the display name %j", (name) => {
    expect(validateDisplayName(name)).toBeNull();
  });
  it.each(["12345", "<b>x</b>", "a>b", "!!!", "Asha\u0007", "x".repeat(61)])("rejects the display name %j", (name) => {
    expect(validateDisplayName(name)).toBe(DISPLAY_NAME_MESSAGE);
  });
});

describe("budget settings", () => {
  it("allows 0 to 1,000,000 and empty, and rejects more or negative", () => {
    expect(validateSetting("Stay budget per night", "")).toBeNull();
    expect(validateSetting("Stay budget per night", "1000000")).toBeNull();
    expect(validateSetting("Stay budget per night", "1000000.01")).toBe("Stay budget per night can be at most 1,000,000.");
    expect(validateSetting("Transport allowance per day", "-1")).toBe("Transport allowance per day must be 0 or greater.");
    expect(BUDGET_MAX).toBe(10_000_000);
  });
});
