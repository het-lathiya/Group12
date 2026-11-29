# Pre-demo checklist — T-24 h, T-1 h, T-10 min

**RUN-113 · IMP-803 · Malhar Mer (lead), with Jeel · DRAFT · 0 points until rehearsal.**
All rows are unchecked. The person who performs each check enters their own name and UTC
time on demo day; leave those columns empty until then. `[after staging]` is an unknown
result or location, never a pass. This template does not record a rehearsal or smoke run.

| Demo detail | Value |
| --- | --- |
| Demo date / venue / presenter | [after staging] |
| Production web URL / API URL | [after staging] |
| Deployed release tag / commit / successful CI and smoke links | [after staging] |
| Production any-city state / fallback branch | [after staging] |
| Saved sample plan links / YouTube URL / offline video paths | [after staging] |

Course order: **5 minutes slides (S1–S10), 10 minutes live app, 1 minute Git repository
demo, then viva; all 10 members present.** Follow the [script](demo-script.md) and
[video plan](backup-video-plan.md). Kirtan owns production operations under
[deployment §8.2](../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801).

## T-24 h

| Check | Owner | Evidence / result to record | Done by | UTC time |
| --- | --- | --- | --- | --- |
| Production URL loads; `/health` and `/health/ready` return 200 with the deployed release, ready database and expected schema/provider status. | Kirtan, Malhar | URLs, version, readiness and smoke run: [after staging] | | |
| RDS is available; pre-deployment manual snapshot is recorded; tagged AWS images, budget alerts and secret references checked (CHK-12, CHK-24). | Kirtan | Snapshot name/time and release record: [after staging] | | |
| Curated Ahmedabad is seeded and indexed if used; Jaipur, Udaipur, Mumbai and Kyoto are imported on production and **fully embedded** before use. Check completed state and embedded/total counts for each city, and the committed retrieval evaluation report (CHK-25). | Kirtan, Jeel | Per-city readiness/counts and report link: [after staging]. Do not infer a complete index from import completion alone. | | |
| Gemini primary and backup model settings/status, remaining generation/embedding quota and optional Groq configuration/status reviewed. Record any unavailable/unexercised branch. | Kirtan, Nidhi | Provider/model/status, remaining quota and observed resume deadline: [after staging]. No key values; no forced outage. | | |
| Demo account signs in/out; saved first-city, live-city, rule-based and disposable editable sample plans open with the right account and labels. | Jeel | Non-secret plan links and account check result: [after staging]. Keep passwords outside Git. | | |
| Two production rehearsals and the provider-failure drill on staging are recorded; fallback sample and separately prepared local MOCK/SAMPLE path are usable. | Nidhi, Malhar, presenter | [Rehearsal log](rehearsal-log.md), measured times and defects: [after staging]. | | |
| YouTube backup is Unlisted/Public and opens signed out; offline copies play and seek with Wi-Fi off on presenter and spare laptops; course Form has the final link. | Nidhi | Video URL, actual duration, offline paths and Form receipt: [after staging]. | | |

Import one city at a time. Wait for full embedding before the next; on quota/rate-limit pause,
record the actual resume deadline and stop further imports. RUN-107's Kyoto index was partial;
the [N3 fix](../progress/parts/RUN-109B-N3-reembed-pause.md) can pause until the recorded
deadline. Any-city ON requires both web and API settings and the IMD-220 production checks.
Switch state and acceptance evidence: [after staging].

## T-1 h

| Check | Owner | Evidence / result to record | Done by | UTC time |
| --- | --- | --- | --- | --- |
| Production still loads; readiness is green; run `make smoke URL=<production API URL>` with the correct web origin, and run the scripted journey once on the demo account. | Kirtan, Malhar, Jeel | Smoke output and path result: [after staging]. | | |
| Reopen saved sample plans, source/warning panels, Costs and the rule-based banner; choose the different pre-imported city for minute 2. Keep a disposable copy for edits. | Jeel | First city, second city and saved-plan URLs: [after staging]. | | |
| Recheck Gemini/Groq status and quota; classify Groq as unexercised if no recorded live attempt exists. Do not spend calls just to force provider switching. | Nidhi, Kirtan | Actual provider evidence and fallback choice: [after staging]. | | |
| Laptop, spare laptop, charger, display adapter, projector/audio and venue Wi-Fi work; charged phone hotspot connects as the network backup. | Malhar | Hardware, network and hotspot check: [after staging]. | | |
| Open [Group12-IT314-slides.pptx](../course/14-slides/Group12-IT314-slides.pptx); confirm all ten slides in order and team-owned S9/S10 decisions. Cue the local backup video and check its link again. | Jeel, Manya, Nidhi | Deck/video playback and final ratings: [after staging]. | | |
| Open repository tabs: Pull requests and the selected PR, Actions and selected CI/attribution run, owner commit, and matching `docs/progress/parts` record. Keep local records available. | Jeel, Malhar | Selected PR/run/commit and local copies: [after staging]. | | |

## T-10 min

| Check | Owner | Evidence / result to record | Done by | UTC time |
| --- | --- | --- | --- | --- |
| Wake/recheck the backend **at least ten minutes before** the demo; production URL, `/health` and `/health/ready` respond; RDS remains available (CHK-16, NFR-005). | Malhar, Kirtan | Release/readiness and check time: [after staging]. | | |
| Confirm the selected cities remain ready and embedded; note provider/quota status. Any-city OFF uses the script's recorded flow; unavailable providers use the saved/rule-based plan. | Jeel, Nidhi | City choices, switch state and fallback: [after staging]. | | |
| Keep the primary app signed out for the opening; keep the prepared saved-plan session ready in a separate browser profile. Open slides, repo tabs and the offline video at the first cue. | Presenter, Jeel | App/slides/repo/video readiness: [after staging]. | | |
| Count **all ten members present**: Nidhi, Kirtan, Manal, Het, Junaid, Malhar, Jeel, Manya, Manasvi and Krrish; confirm speaking and viva hand-offs. | Nidhi | Attendance and hand-offs: [after staging]. | | |
| Connect charger; confirm hotspot and audio; start the 5/10/1 minute timers and leave saved plans/video one click away. | Malhar, presenter | Final readiness: [after staging]. | | |

If a check fails, record the failure and responsible owner; use the script's saved-plan/video
fallback without waiting for an on-stage import or changing credentials. Keep production up
through the course evaluation as required by the [deployment runbook](../guides/deployment.md).
Demo-day sign-offs, smoke output, snapshot and fallback-drill results remain **[after staging]**.
