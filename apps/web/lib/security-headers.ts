// Security response headers for every page (OWASP ASVS 14.4), applied by next.config.ts.
// The Content-Security-Policy lists what this app really loads:
// - scripts: the app's own bundle; Next.js inlines its bootstrap scripts, hence 'unsafe-inline'
//   (no per-request nonce). `next dev` also needs 'unsafe-eval'.
// - styles and fonts: the app only (next/font self-hosts Inter).
// - images: the app, data: and blob: (map markers and canvas exports).
// - connections: the same origin, the API (NEXT_PUBLIC_API_BASE_URL may be another origin),
//   Supabase Auth and OpenFreeMap map tiles.
// - workers: the MapLibre worker served by the app (lib/map.ts), or a blob: URL.
// Framing is forbidden (clickjacking), and so are plugins and a changed <base>.

export type HeaderEntry = { key: string; value: string };

const MAP_TILES = "https://tiles.openfreemap.org";

/** The origin of a configured URL, or null when it is empty, relative, a placeholder or not http(s). */
export function originOf(url: string | undefined): string | null {
  const value = url?.trim() ?? "";
  if (!value || /[<>]/.test(value)) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.origin
      : null;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy(
  supabaseUrl: string | undefined,
  apiBaseUrl: string | undefined,
  dev: boolean,
): string {
  const origins = new Set(["'self'"]);
  for (const origin of [
    originOf(apiBaseUrl),
    originOf(supabaseUrl),
    MAP_TILES,
  ]) {
    if (origin) origins.add(origin);
  }
  const script = ["'self'", "'unsafe-inline'", dev ? "'unsafe-eval'" : null]
    .filter(Boolean)
    .join(" ");
  return [
    "default-src 'self'",
    `script-src ${script}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    `connect-src ${[...origins].join(" ")}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function securityHeaders(
  supabaseUrl: string | undefined,
  apiBaseUrl: string | undefined,
  dev: boolean,
): HeaderEntry[] {
  return [
    {
      key: "Content-Security-Policy",
      value: contentSecurityPolicy(supabaseUrl, apiBaseUrl, dev),
    },
    {
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];
}
