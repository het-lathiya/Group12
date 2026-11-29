# Course demo script — 10 minutes live, then 1 minute Git

**RUN-113 · IMP-801 · Nidhi Chauhan · DRAFT · 0 points until rehearsal.**
Course order: **5 minutes of slides (S1–S10), 10 minutes of live app demo,
1 minute of Git repository demo, then viva. All 10 members must be present.**
These are planned slots; measured times belong in the [rehearsal log](rehearsal-log.md).
The older [IMP-801 card](../spec/TASK_REGISTER.md#imp-801-production-deployment-smoke-tests-release-candidate-tag-demo-script-and-backup-video)
targets six minutes; this script uses RUN-113's course slot and does not close that acceptance criterion.

| Preparation | Value |
| --- | --- |
| Presenter / hand-offs | [after staging] |
| Production web URL / release tag / commit | [after staging] |
| Production any-city switch / successful smoke record | [after staging] |
| Curated Ahmedabad availability; otherwise use ready Jaipur (Live data) | [after staging] |
| Saved curated, live-city and rule-based plan links (Jeel) | [after staging] |
| Video URL / local offline file (Nidhi) | [after staging] |
| Two production rehearsals, provider-failure drill on staging, measured duration | [after staging] |

Before the clock starts, complete the [checklist](pre-demo-checklist.md). Keep the app
signed out, saved plans in separate tabs, the offline video cued, and repository tabs ready.
Use rehearsed future dates and budget: [after staging]. Keep credentials outside the repo
and off the projector. The [backup video plan](backup-video-plan.md) defines the timestamps below;
they are planned edit points, to be confirmed after recording: [after staging].

## Live app — minute by minute

| Clock | What to click | What to say (one line) | If it fails |
| --- | --- | --- | --- |
| 00:00–01:00 | Open production **Sign in**, use the prepared demo account, then show the dashboard. | “A signed-in traveller creates and reopens their own trips.” | Use the prepared authenticated saved-plan tab; if unavailable, play video **00:40**. |
| 01:00–02:00 | **Create a trip → Details**; choose curated **Ahmedabad** if seeded; enter rehearsed dates, travellers and budget, then show preferences. If Ahmedabad is absent, choose pre-imported **Jaipur** via **Any city (live data)** and identify its tier. | “Ahmedabad is our curated example; Jaipur is the live-data fallback when Ahmedabad is not seeded.” | Open the matching saved sample plan; video **01:10**. Never call a live Jaipur plan curated. |
| 02:00–03:00 | Open a second **Create a trip → Details**; in **Any city (live data)** type a different ready city, press **Search**, select it and show **Ready: N places from OpenStreetMap**; continue through preferences, places and **Review**. | “This is a new destination for this trip, already imported before the demo; its live data is not team-verified.” | Use another pre-imported city from Jaipur, Udaipur, Mumbai or Kyoto; otherwise open the saved live plan or video **01:55**. |
| 03:00–04:00 | On **Review**, choose **Generate itinerary**; acknowledge **I understand, continue** if shown, then show progress and the resulting plan. | “The provider proposes from stored places; code validates and recalculates the itinerary.” | At this minute's end, switch to the saved live plan; on quota choose **Build a rule-based plan**; video **02:40**. |
| 04:00–05:00 | Open one **AI-written** note's **Sources (n)** if present; show **OpenStreetMap**, **Price unknown**, **Hours unknown**, and the **Data sources** footer; compare the saved curated plan's labels. | “Sources and price labels show what is known; a zero known-cost total does not mean a free trip.” | Open the saved plan with a source panel; if this plan has no citations, say so and use video **03:10**. |
| 05:00–06:00 | Open **Plan checks**, expand **Warnings** / **Infos**, and use **Go to item** on an existing finding. | “Checks expose uncertain hours and other findings so the traveller can inspect the affected stop.” | Use the saved plan with recorded findings; if none, show **No issues found** without inventing a warning; video **03:45**. |
| 06:00–07:00 | On the disposable demo plan choose **Move down** on an unlocked stop; **Remove → confirm → Undo** on another; choose **Lock** and point to **Locked**. | “Edits recalculate times, travel and costs; a locked stop is preserved during regeneration.” | Stop after a failed edit and reopen the saved sample; video **04:10** demonstrates move, remove/undo and lock. |
| 07:00–08:00 | Open **Costs**; point to daily/category totals, contingency, budget status, and **Known costs only: N stops have no price** on the live plan. | “These are labelled estimates and known costs only; we do not offer bookings or live prices.” | Open the saved Costs tab; video **04:55**. |
| 08:00–09:00 | Switch to the prepared rule-based plan and point to its banner; open the prepared redacted generation evidence with actual provider/model/outcome if available. | “The configured chain is Gemini → backup Gemini → optional Groq → rules; the visible banner identifies a rule-based result.” | Keep the saved rule-based plan open, or use video **05:25**; if provider evidence is missing, show the linked chain record and state live Groq verification is [after staging]. |
| 09:00–10:00 | Use **Tab** / **Shift+Tab** to reach a stop's move/lock control and open/close **Sources** using the keyboard; show visible focus and the itinerary list beside the map. | “The core controls work by keyboard, and the list keeps the itinerary usable when map tiles are unavailable.” | Use the saved sample's keyboard controls, then video **06:05**; finish the app slot at 10:00. |

The new-city choice must differ from the first example: normally Ahmedabad → Jaipur;
with Jaipur first, choose Udaipur, Mumbai or Kyoto. Kirtan must pre-import **all four** on
production and confirm full embedding before demo day; status: [after staging]. Never wait
for a fresh public-service import on stage. With any-city OFF, say “built but disabled”,
show the saved recorded flow at video **01:55**, then resume the remaining live steps on the
curated plan. Rehearse that branch too.

## Git repository — separate 1-minute slot

| Clock | What to click | What to say (one line) | If it fails |
| --- | --- | --- | --- |
| 10:00–10:20 | Open the repository **Pull requests** tab and an already selected merged PR with its review/commit history. | “Each part has a traceable change and an owner; this PR is the example.” | Open the local Git history and saved part record; video **06:30**. |
| 10:20–10:40 | Open **Actions** and the selected green run, then the attribution job and an owner commit showing matching author and committer. | “CI and attribution checks record what was checked on this commit.” | Use the saved CI summary with its run URL; video **06:30**. Do not describe an unrecorded run as green. |
| 10:40–11:00 | Open **docs/progress/parts**, the corresponding part record and linked test report; hand over to viva with all members present. | “Part records separate implemented work, verified evidence and work still awaiting staging or rehearsal.” | Open the local checkout's record; video **06:30**. |

Repository: [Group12](https://github.com/het-lathiya/Group12).
PR/run/commit selected for the live tabs: [after staging]. Use recorded examples such as
[PR #302](https://github.com/het-lathiya/Group12/pull/302), its
[mutation part](../progress/parts/RUN-099-course-mutation.md), and
[coverage run](https://github.com/het-lathiya/Group12/actions/runs/46124142747).

## Provider and evidence guardrails

Show the actual banner: **“Built by rules because the AI service was unavailable or its
answer failed checks”**. **AI-written** identifies a note's origin; it does not identify
Gemini versus Groq. Show vendor/model only from a recorded generation, never infer it from
that badge. Do not force outages, edit credentials, or exhaust quota during the demo.

The [provider-chain record](../progress/parts/IMD-223-groq-provider.md) verifies the chain
with scripted tests; live Groq was not verified. The [deployment runbook §8.2](../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801)
sets the pre-import and full-index checks. The [local live re-check](../test-reports/live-local-2026-11-28b.md)
is workstation evidence, not staging acceptance. The [N4 diagnosis](../test-reports/n4-diagnosis-2026-11-29.md)
found guide passages in the prompt but no guide citations in the model output; do not promise
a guide citation. [Prompt v5 evaluation](../test-reports/prompt-v5-eval-2026-11-29.md)
did not meet its live gate; v2 remains active.

If production fails entirely, use the prepared saved plan; if it cannot load, play the local
backup video at the current segment. A separately prepared MOCK fallback may be used only
after identifying its SAMPLE data. Record failures and actual timings in the rehearsal log;
this draft claims no completed rehearsal, production smoke, accessibility session or video.
