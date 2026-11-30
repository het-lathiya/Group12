# Final design front-end (apps/demo-web)

`apps/web` is the deployed product; `demo-web` is the team's final design front-end. It talks to the same API (Supabase sign-in, trips, AI generation, itinerary edits, costs, versions, saved places). With `NEXT_PUBLIC_FEATURES_DISABLED=!any_city_mode` (and the same token in the API's `FEATURES_DISABLED`) it also shows the any-city search, import progress, live-data labels and the data-sources footer (Amendment A2 §9); empty leaves them off.

## How it talks to the backend

The browser only calls same-origin `/api/v1/...`, so the API's `ALLOWED_ORIGINS` needs no change:

- `npm run dev`: `next.config.ts` rewrites `/api/*` to `API_ORIGIN` (default `http://localhost:8000`).
- AWS Amplify: a 200 rewrite rule proxies `/api/*` to `API_ORIGIN` (see `deploy/aws-deploy.sh`).

Trip pages are prerendered once as `/trips/_/...`; the hosting rewrites every real trip id to it and the page reads the id from the address bar (`lib/session.tsx` → `useTripId`).

## Run locally

```bash
cd apps/demo-web
cp .env.example .env.local   # fill in the public Supabase URL and anon key
npm ci
npm run dev                  # http://localhost:3000
```

- Against the local API: start it with `make api` from the repository root (port 8000) and leave `API_ORIGIN` empty.
- Against the production API: set `API_ORIGIN=<production API URL>` in `.env.local` and use the production Supabase values.

## Deploy / turn off on AWS (account owner only)

```bash
API_ORIGIN=<production API URL> ./deploy/aws-deploy.sh   # builds out/, creates or updates the Amplify app, prints the URL
./deploy/aws-teardown.sh                                  # deletes the Amplify app (stops all cost)
```

`aws-deploy.sh` stops with an error if `API_ORIGIN` is unset. Resources are tagged `Project=group12-demo_test`.

## Pages

`/`, `/sign-in`, `/sign-up`, `/dashboard`, `/profile`, `/trips/new`, and per trip: `generate`, `itinerary`, `explore`, `edit`, `costs`, `versions`, `summary`. The landing and sign-in visuals use sample photos from `lib/data.ts`; everything after sign-in comes from the API.
