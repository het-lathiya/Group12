# Backup video plan: 7 minutes

**RUN-122A · IMD-225 · Nidhi Chauhan · DRAFT · 0 points until rehearsal.**
Recorded on the final frontend `apps/demo-web` (TripBook), using the same account, cities and
labels as the [live script](demo-script.md). Target **6–8 minutes**, edit plan **7:00**. These are
proposed shot times, not a recording. Nidhi records and edits; Jeel prepares the account and
saved plans; Kirtan confirms the deployed release and both switches.

| Recording detail | Value |
| --- | --- |
| Production URL / tag / commit / recording date | [after deploy] |
| Narrator / final measured length | [after deploy] |
| YouTube URL / offline file on presenter and spare laptop | [after deploy] |
| Course Form URL / submission receipt | [after deploy] |

## Shot list

| Video time | Shot (exact labels) | Narration cue |
| --- | --- | --- |
| 00:00–00:20 | Title card: AI Travel Planner, Group 12. | "A signed-in traveller gets a day-wise, costed, editable itinerary." |
| 00:20–00:40 | Objectives card: preferences, validation in code, edits, source and price labels. | "The model proposes; code checks and recalculates." |
| 00:40–01:10 | Landing → **Sign in** → **Dashboard**, **My trips**. | "Trips belong to the signed-in account." |
| 01:10–01:55 | **New trip** → **Where**: curated city card via **Search destinations**. | "Curated cities have team-checked data." |
| 01:55–02:40 | **Any city (live data)** → result with **Live data** chip → **Building your city: finding places…** → **Ready: N places from OpenStreetMap** → **When & who**, **Your vibe**, **Review** → **Create & generate**. | "Live data is labelled and not checked by our team." |
| 02:40–03:10 | **Generate with AI** progress steps → **Validated and saved.** (cut marked if shortened). | "The server validates every place ID, time and price." |
| 03:10–03:45 | **Day-by-Day**: **AI plan • \<provider\>**, **Curated** / **OpenStreetMap** badges, **Price unknown**, **Hours unknown**, **Details** → **Sources**, **Data sources** footer. | "Unknown is never shown as free; notes cite guide passages." |
| 03:45–04:10 | **Plan checks** panel and map **All Days / Day N**. | "Findings are visible on every change." |
| 04:10–04:55 | **Edit**: **Move down**, **Move to day**, **Lock**, **Remove**, **Validate plan**; remove → **Undo** on **Day-by-Day**. | "Edits recalculate the plan in one transaction." |
| 04:55–05:25 | **Costs**: **Planning total**, **By day**, **By category**, **Budget settings** → **Save settings**. | "Estimates from data, never from the model." |
| 05:25–05:50 | **Versions**: **Name this version** → **Save**, restore; **Summary**: **At a glance**, **Copy plan**. | "Every version is kept." |
| 05:50–06:30 | Saved plan with **Rule-based plan** chip and its message **The AI was unavailable, so a rule-based plan was made.**; chain card Gemini → backup Gemini → Groq → rules. | "If every provider fails, the traveller still gets a labelled plan." |
| 06:30–07:00 | Repository: PR #327, green `demo-web` and `e2e` jobs, a part record. | "Every change is reviewed, tested and recorded." |

## Upload checklist (Nidhi)

- [ ] Record on the deployed release after two rehearsals; write the real timestamps above and in the script.
- [ ] Check every frame for passwords, tokens, keys, account details and unrelated tabs.
- [ ] Mark any shortened generation wait as a cut; do not present edited footage as a continuous run.
- [ ] Upload to YouTube as Unlisted or Public (never Private); description: project, objectives, release, repository link; chapters at the real edit points.
- [ ] Open the link signed out and check playback; copy it to the links sheet and the course Form.
- [ ] Put an offline MP4 on the presenter and spare laptop; test seeking to every fallback timestamp with Wi-Fi off.
- [ ] Record URL, paths, length and release in [README.md](README.md); keep the video out of Git.

Unchecked items are a plan, not completed evidence.
