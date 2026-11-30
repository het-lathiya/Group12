// The same switch rule as apps/web/lib/flags.ts (Amendment A2 §3.1): any_city_mode is default-off,
// ON only when NEXT_PUBLIC_FEATURES_DISABLED holds "!any_city_mode" and not "any_city_mode".
export function parseDisabledFeatures(raw: string | undefined): ReadonlySet<string> {
  return new Set((raw ?? "").split(/[\s,]+/).map((n) => n.trim()).filter(Boolean));
}

export function anyCityOn(raw: string | undefined = process.env.NEXT_PUBLIC_FEATURES_DISABLED): boolean {
  const off = parseDisabledFeatures(raw);
  return off.has("!any_city_mode") && !off.has("any_city_mode");
}
