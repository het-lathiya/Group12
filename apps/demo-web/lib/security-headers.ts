// Security response headers for every page (OWASP ASVS 14.4), applied by next.config.ts.
// The Content-Security-Policy lists what the app really loads:
// - scripts: the app's own bundle; Next.js inlines its bootstrap scripts, hence 'unsafe-inline'
//   (no per-request nonce). `next dev` also needs 'unsafe-eval'.
// - styles and fonts: the app, plus Google Fonts for the Material Symbols icon font (app/layout.tsx).
// - images: any https source (Wikimedia Commons photos, Unsplash on the landing page), data: and blob:.
// - connections: the same origin (/api/v1 is proxied), Supabase Auth, and OpenFreeMap map tiles.
// - workers: the MapLibre worker from the app's own origin, or a blob: URL.
// Framing is forbidden (clickjacking), and so are plugins and a changed <base>.

export type HeaderEntry = { key: string; value: string };

const MAP_TILES = "https://tiles.openfreemap.org";
const GOOGLE_FONT_CSS = "https://fonts.googleapis.com";
const GOOGLE_FONT_FILES = "https://fonts.gstatic.com";

/** The origin of a configured URL, or null when it is empty, a placeholder or not http(s). */
export function originOf(url: string | undefined): string | null {
  const value = url?.trim() ?? "";
  if (!value || /[<>]/.test(value)) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy(supabaseUrl: string | undefined, dev: boolean): string {
  const supabase = originOf(supabaseUrl);
  const connect = ["'self'", supabase, MAP_TILES].filter(Boolean).join(" ");
  const script = ["'self'", "'unsafe-inline'", dev ? "'unsafe-eval'" : null].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    `script-src ${script}`,
    `style-src 'self' 'unsafe-inline' ${GOOGLE_FONT_CSS}`,
    `font-src 'self' data: ${GOOGLE_FONT_FILES}`,
    "img-src 'self' data: blob: https:",
    `connect-src ${connect}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function securityHeaders(supabaseUrl: string | undefined, dev: boolean): HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(supabaseUrl, dev) },
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ];
}
