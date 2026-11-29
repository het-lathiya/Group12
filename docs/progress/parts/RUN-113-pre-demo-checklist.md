# RUN-113 · IMP-803 · pre-demo checklist draft

- Owner: Malhar Mer. Branch: `docs/demo-pack`. Base: `dcf18e1`.
- Status: template; **0 points until rehearsal**. [IMP-803 card](../../spec/TASK_REGISTER.md#imp-803-pre-demo-checklist).
- Rewrote [pre-demo-checklist.md](../../demo/pre-demo-checklist.md) into T-24 h, T-1 h and T-10 min checks. Covers production/readiness, database snapshot, CHK-24/25 index readiness, all four imported/embedded demo cities, Gemini/backup/Groq status, accounts, saved plans, video and offline copies, equipment/hotspot, slides, repository tabs and all ten members.
- Owner assignments distinguish Kirtan's production operations, Jeel's accounts/data, Nidhi's providers/video and Malhar's fallback/equipment checks. Every row keeps blank Done by/UTC time columns; unknown values stay `[after staging]`.
- Sources: the existing IMP-803 part records, [deployment §8.2](../../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801), [RUN-107](../../test-reports/live-local-2026-11-28b.md) and [N3 pause record](RUN-109B-N3-reembed-pause.md).
- Validation: changed-document link check and `git diff --check` pass. Demo-day smoke, attendance, sign-offs, snapshot and drills: **[after staging]**. No production or local database operation was run for this draft.
