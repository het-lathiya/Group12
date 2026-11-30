# Course demo script: 10 minutes live, then 1 minute Git

**RUN-122A · IMD-225 · Nidhi Chauhan · DRAFT · 0 points until rehearsal.**
Course order: **5 minutes of slides (S1–S10), 10 minutes of live app demo, 1 minute of Git
repository demo, then viva. All 10 members must be present.** The app shown is the final
frontend `apps/demo-web` (TripBook), chosen by [IMD-225](../spec/DECISION_REGISTER.md); every
button and section name below is copied from its code. These are planned slots; measured
times belong in the [rehearsal log](rehearsal-log.md).

| Preparation | Value |
| --- | --- |
| Presenter / hand-offs | [after deploy] |
| Production web URL / release tag / commit | [after deploy] |
| `PRODUCTION_WEB_APP_DIR=apps/demo-web` set and web smoke passed ([deployment guide](../guides/deployment.md)) | [after deploy] |
| Any-city switch ON in web (`NEXT_PUBLIC_FEATURES_DISABLED=!any_city_mode`) and API | [after deploy] |
| Pre-imported live cities (Jaipur, Udaipur, Mumbai, Kyoto), fully embedded | [after deploy] |
| Saved tabs: curated plan, live-city plan, rule-based plan (Jeel) | [after deploy] |
| Video URL / offline file (Nidhi) | [after deploy] |

Before the clock starts, complete the [checklist](pre-demo-checklist.md). Keep the app signed
out, the saved plans in separate tabs, the offline video cued and the repository tabs ready.
Keep credentials off the projector. Video timestamps refer to the [backup video plan](backup-video-plan.md).

## Live app: minute by minute

| Clock | What to click (exact labels) | What to say | If it fails |
| --- | --- | --- | --- |
| 00:00–00:45 | Open the production URL; on the landing page click **Sign in**. Enter the demo account, click **Sign in**. The **Dashboard** shows **My trips**. | "A signed-in traveller sees only their own trips." | Use the signed-in saved-plan tab; else video **00:40**. |
| 00:45–01:45 | Click **New trip**. Step **Where**: type in **Search destinations** and pick a curated city card. Show the **Anything the AI should know? (optional)** box. **Continue**. | "Curated cities have team-checked places, hours and prices." | Open the saved curated plan; video **01:10**. |
| 01:45–03:00 | Second path, same step: in **Any city (live data)** type a pre-imported city into **Search any city, town or village**, press Enter. Pick a result with the **Live data** chip. **Checking this place…** then the import box: **Building your city: finding places…** → **Ready: N places from OpenStreetMap**. | "Any city works from OpenStreetMap and Wikivoyage. This data is not checked by our team, so hours and prices are unknown." | If the import box shows **We could not reach the map data service…**, click **Try again** once, then pick another pre-imported city. If it says **We could not find enough places…**, click **Search \<nearby city\>**. Never wait for a fresh import on stage; video **01:55**. |
| 03:00–03:45 | **Continue** → **When & who** (**Start**, **End**, **Adults**, **Children**) → **Your vibe** (interests, pace **Relaxed / Balanced / Busy**, **Set a total budget**) → **Review** (**Looks good?**). Click **Create & generate**. | "Up to 14 days; the form refuses past dates." | Open the saved live plan; video **02:40**. |
| 03:45–04:30 | On **Build your itinerary**, tick **AI notice.** if shown and click **Generate with AI**. Progress: **Queued**, **Finding places & asking the AI**, **Validating hours, times & costs**, **Repairing any problems**, **Saved your itinerary**; then **Validated and saved.** | "The model picks place IDs from our shortlist; the server recalculates every time, travel gap and price." | On **Generation failed**, click **Make a rule-based plan** (or **Quick rule-based plan**); otherwise open the saved plan; video **02:40**. |
| 04:30–05:45 | **Day-by-Day** tab. Point to the plan chip **AI plan • \<provider\>**, each stop's source badge (**Curated** or **OpenStreetMap**), **Price unknown** and **Hours unknown** on live stops. Click a stop's **Details** → **Sources** (Guide or Place record). Scroll to the **Data sources** footer (source link, **CC BY-SA 4.0 licence**). Show **Plan checks** and the map filter **All Days / Day N**. | "Unknown prices are labelled, not shown as free. Notes cite guide passages that were in the request." | If this plan has no citations, say so and open the saved plan with **Sources**; video **03:10**. |
| 05:45–07:00 | **Edit** tab (**Edit itinerary**): on an unlocked stop click **Move down**, change **Move to day**, then **Lock** (it now shows **Unlock**) and **Remove** another stop. Click **Validate plan**. On **Day-by-Day**, remove a stop and click **Undo** in the toast. | "Every edit is one server transaction that recalculates times and costs and revalidates." | If an edit says the plan changed elsewhere, it has reloaded: repeat once. Else saved plan; video **04:10**. |
| 07:00–07:45 | **Costs** tab: **Planning total**, **By day**, **By category**, **Per traveller**, **Contingency**; open **Budget settings**, change a value, **Save settings**. | "Totals are labelled estimates from data, never from the model. No bookings, no live prices." | Saved Costs tab; video **04:55**. |
| 07:45–08:30 | **Versions** tab (**Version history**): type in **Name this version**, **Save**, then restore an older version. **Summary** tab: **At a glance**, **Before you go**, **Copy plan**. | "Every generation and edit is kept and can be restored." | Saved plan's Versions tab; video **05:25**. |
| 08:30–10:00 | Provider chain: open the saved rule-based plan. Its chip reads **Rule-based plan**; its generation page said **The AI was unavailable, so a rule-based plan was made.** Compare with an **AI plan • \<provider\>** chip. | "Gemini primary → Gemini backup model → optional Groq → labelled rule-based plan. The chip names the provider recorded for this plan." | Keep the saved rule-based tab open; video **05:50**. Never force an outage on stage. |

With the any-city switch OFF the **Any city (live data)** field and source badges are hidden:
say "built but disabled", play video **01:55**, and continue on the curated plan.

## Git repository: separate 1-minute slot

| Clock | What to click | What to say | If it fails |
| --- | --- | --- | --- |
| 10:00–10:20 | Repository **Pull requests** → [PR #327](https://github.com/het-lathiya/Group12/pull/327) (final frontend any-city screens), its commits with one author per part. | "Each part has an owner and a reviewed pull request." | Local `git log`; video **06:30**. |
| 10:20–10:40 | **Actions** → the green run on that PR: the `demo-web` and `e2e` jobs. | "CI runs lint, types, 18 unit tests, the E2E journeys and axe on every change." | Saved CI summary; video **06:30**. |
| 10:40–11:00 | `docs/progress/parts/` → a part record and its linked test report. Hand over to viva. | "Each part record lists the commands run and what was verified." | Local checkout; video **06:30**. |

## Guardrails

- The **AI notice.** text names Gemini; the provider actually used is the one on the
  **AI plan • \<provider\>** chip, taken from the saved generation. Do not infer more.
- Live Groq is intermittent in the recorded probe ([IMD-223 contract record](../progress/parts/IMD-223-groq-contract.md));
  do not promise a Groq plan on stage.
- Guide citations: [prompt v5](../test-reports/prompt-v5-eval-2026-11-29.md) cited guide passages
  in 3/3 live Pushkar plans (RUN-111b). Other cities are not measured; show what the plan has.
- `apps/web` stays the tested reference; rollback is unsetting `PRODUCTION_WEB_APP_DIR`.
- If production fails entirely, use the saved plans; if they cannot load, play the offline video
  at the current segment. Record failures and timings in the rehearsal log. This draft claims
  no rehearsal, production smoke or recorded video.
