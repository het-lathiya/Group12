# Third-party integration audit

Audit date: 3 December 2026. Method: code review of every outbound client and of the browser's outbound connections (now pinned by the CSP on this branch). No third-party service was called in this audit; contract tests use recorded responses or FAKE providers.

## Server-side integrations (API container)

| Service | Purpose | Where called | Secret | Timeout and failure path | Input from users? | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Google Gemini (`google-genai`) | Itinerary generation, embeddings | Only `app/ai/providers/gemini.py` (import-linter rule) | `GEMINI_API_KEY` in SSM | 35 s, 1 retry with jitter, then repair once, then rule-based plan | Trip text, as quoted data | Pass |
| Groq (optional) | Fallback model | `app/ai/providers/groq.py` | `GROQ_API_KEY` in SSM | Retries with backoff; failure → rule-based plan | Same as Gemini | Pass (reliability issue AI-R2) |
| OpenRouteService | Travel times between places | Only `app/routing/client.py` | `ORS_API_KEY` in SSM | 8 s (`core/config.py:67`); daily allowance 2000; distance estimate fallback, labelled | Coordinates from the database only | Pass |
| Nominatim (OpenStreetMap) | City search for any-city mode | `app/livedata/providers/osm.py` | None; identifying `User-Agent` (`WIKI_USER_AGENT`) as the usage policy asks | 10 s | City text from the user, sent as a query parameter to a fixed host | Pass |
| Overpass API | Places of an imported city | `app/livedata/providers/osm.py` | None | 90 s, then a fallback endpoint at 45 s (`config.py:103-109`) | Bounding box from Nominatim, not user text | Pass |
| MediaWiki, Wikidata, Wikimedia Commons | Place descriptions and photos | `app/livedata/providers/` (`MediaWikiGuides`, `WikimediaPhotos`) | None | 10 s | Titles from OSM tags | Pass |
| Supabase Auth JWKS | Token signing keys | `app/auth/tokens.py` | None (public keys) | 5 s fetch, cached 10 min; outage → 503, never accept | No | Pass |

**SSRF:** every host above is fixed in configuration; users never supply a URL the server fetches. City search sends user text only as a query value to the configured Nominatim host.

**Untrusted responses:** all responses are parsed into typed records. OSM `website` values are kept only if they start with `https://` (`app/livedata/normalise.py:215-219`), which blocks `javascript:` links reaching the page. Photos are limited to `upload.wikimedia.org` thumbnails (`livedata/providers/base.py:159`). Wikipedia text reaches prompts only as quoted data (see [AI_SECURITY_AUDIT.md](AI_SECURITY_AUDIT.md)).

**Licensing and usage policy:** Nominatim and Overpass are public, rate-limited services. Live imports are capped at 5 per user and 50 per day globally (`config.py:113-114`), which keeps the app within their fair-use rules. A heavier launch would need a commercial or self-hosted geocoder.

## Browser-side connections

With the new CSP (`apps/demo-web/lib/security-headers.ts`), the deployed web app can connect only to:

| Origin | Why |
| --- | --- |
| Same origin | Pages, and `/api/v1` rewritten to the API |
| The Supabase project origin | Sign-in, token refresh |
| `https://tiles.openfreemap.org` | Map tiles, styles and glyphs |
| `https://fonts.googleapis.com`, `https://fonts.gstatic.com` (styles and fonts only) | Icon font |
| Images: any `https:` origin, `data:`, `blob:` | Wikimedia photos and map sprites |

The browser holds only the public Supabase URL and anon key (the project rules §6); it never calls a model, ORS or OSM directly.

## Findings

| ID | Finding | Severity | Status |
| --- | --- | --- | --- |
| TP-1 | `img-src https:` in demo-web is broad; it allows tracking pixels from any host if an injection ever placed one. Narrow to `upload.wikimedia.org` and the tile host once the image sources are confirmed in every screen | Low (hardening) | Open |
| TP-2 | Google Fonts are loaded from Google at runtime, which sends visitors' IP addresses to Google. Self-hosting with `next/font` (as `apps/web` does) removes the third party | Low (privacy) | Open |
| TP-3 | No monitoring of third-party quota exhaustion (Gemini, ORS) beyond logs; a quota alarm would show degradation to rule-based plans early | Informational | Open (needs AWS access) |
