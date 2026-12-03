# Sprint 8 index (week 8): Release and demonstration — gate SG-8

**RUN-114B · Jeel Fefar · 29 November 2026 · source `main` at `7f43f4c`.**
Documentation refresh only; **0 points until gate closure**. SG-7 is
[pre-close, not passed](gates.md#sg-7-end-of-week-7-release-candidate-and-extension-freeze-imp-799);
SG-8 has **not run**. Merged preparation and drafts do not award HUMAN/release acceptance.
Unknown deployment, completion and sign-off results are **pending staging window**.

## Planned cards and recorded state

The [task register](../spec/TASK_REGISTER.md#sprint-8-week-8-release-and-demonstration--gate-sg-8)
allocates 16 points; none is newly credited by this index.

| Card | Owners / planned allocation | State at snapshot | Evidence | What still needs completion |
| --- | --- | --- | --- | --- |
| IMP-801 | Kirtan 4, Nidhi 1 | Preparation and demo/release drafts merged; production acceptance open. | [Deploy prep](parts/IMP-801-deploy-prep.md), [release draft](parts/IMP-801-release-notes-draft.md), [RUN-113 script/video](parts/RUN-113-demo-script.md); PRs #301/#316/#318. | SG-7 close; snapshot, tagged same-commit deployment, production health/smoke, frozen demo data/prompt, two measured rehearsals, failure drill and uploaded backup video: pending staging window. |
| IMP-802 | Junaid 2, Kirtan 1, Nidhi 1, Manasvi 1 | No recorded rehearsal-defect completion. Earlier D/N fixes are supporting work, not an IMP-802 sign-off. | [Rehearsal log](../demo/rehearsal-log.md), [known defects](../test-reports/defects.md), [card](../spec/TASK_REGISTER.md#imp-802-fix-severe-defects-found-in-rehearsal-regression-tested). | Rehearsal findings, severity triage, regression-backed fixes/workarounds, green journey/check/smoke and redeploy if needed: pending staging window. |
| IMP-803 | Malhar 1, Jeel 1 | T-24 h / T-1 h / T-10 min template merged, not executed. | [Checklist part](parts/RUN-113-pre-demo-checklist.md), [checklist](../demo/pre-demo-checklist.md); PRs #301/#318. | Actual names/times, production smoke, snapshot, account/data/provider checks, saved samples, offline video, equipment and all-member attendance: pending staging window. |
| IMP-804 | Malhar 1, Jeel 1, Manya 1 | Final-report, deck and contribution drafts exist; human confirmation open. | [Data/report](parts/IMP-804-report-data-architecture.md), [AI chapter](parts/IMP-804-report-ai-chapter.md), [slides S1–S5](parts/RUN-113-slides-s1-s5.md), [S6–S10](parts/RUN-113-slides-s6-s10.md); PRs #292/#301/#306/#318. | TC-397 review by Junaid, agreed ratings/marks/signatures, measured five-minute talk and updated production claims: pending staging window. |
| IMP-899 | Kirtan 1 | SG-8 not run; no release-gate completion recorded. | [SG-8](gates.md#sg-8-week-8-release-and-demo-imp-899), [card](../spec/TASK_REGISTER.md#imp-899-sprint-8-gate-sg-8-release-demo-and-submission). | Production `v1.0-mvp`, final checklist with evidence/exceptions, no open severity-1/failed security item, completed backup/sample/checklist and submission confirmation: pending staging window. |

## Zero-point work integrated during the Sprint 8 week

- Any-city IMP-721–IMP-733 is implemented in PRs #294–#301; the
  [course Sprint 8 part table](../course/02-sprints/sprint-8.md#work-added-in-the-sprint-8-week-any-city-mode-imd-210-imd-215)
  links each owner record. Staging ACC-20–23 and TC-491 remain open.
- IMD-222 backup Gemini and IMD-223 optional Groq/migration 0009 are merged in PRs #304/#305/#311.
  See [provider-chain record](parts/IMD-223-groq-provider.md). Live Groq success is pending staging window.
- D1–D7 fixes and N1–N4 follow-ups are merged in PRs #308–#315; local findings and limits
  remain in [RUN-104](../test-reports/live-local-2026-11-28.md), [RUN-107](../test-reports/live-local-2026-11-28b.md)
  and the [N4 trace](../test-reports/n4-diagnosis-2026-11-29.md). G12 resource measurement is pending staging window.
- V5 was evaluated in PR #317 and **not activated** (IMD-224); [the live gate](../test-reports/prompt-v5-eval-2026-11-29.md)
  was unmet before generation. V2 remains active.
- [RUN-112](../test-reports/main-readiness-2026-11-29.md), PR #319, records offline readiness
  and packaging/build evidence with N5 still open. It is not a staging acceptance pass.
- The [RUN-113 demo pack](../demo/README.md), PR #318, uses five minutes slides S1–S10,
  ten minutes app, one minute Git, then viva; all ten members present. Rehearsal/video
  completion is pending staging window. The six-minute card criterion is not silently closed.

The [Sprint 7 refresh](sprint-7.md#run-093run-113-integration-refresh) provides the run/PR
chronology and IMD-219–IMD-224 decisions without adding points.

## Gate closure work

The execution guide extends SG-8 through CHK-25 (AWS/tagged production and a built RAG index
with retrieval report); A2 adds release switch CHK-26. The IMP-899 card's CHK-01–23 list
does not remove those later requirements. The final checklist, each exception's owner,
production URL, tags, smoke and submission receipt are **pending staging window**.
Keep production available through evaluation as required by the
[deployment runbook](../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801).

Carried HUMAN/data work stays open: IMP-703/704/707, IMP-611/114, IMP-603/PD-AC-1,
remaining IMP-113 facts and IMP-706 blueprint confirmation. Owners/results are in the
[SG-7 open list](gates.md#sg-7-open-items). No tag is created by this documentation run.

## Release state on 3 December 2026 (RUN-140B.1)

Recorded by Junaid. No points are awarded here; the planned allocations above are unchanged.

- Production runs `v1.0.0-rc3` on `46b0757`. Staging deployed the same SHA first ([46973906089](https://github.com/het-lathiya/Group12/actions/runs/46973906089)), then production ([46978361621](https://github.com/het-lathiya/Group12/actions/runs/46978361621)). Both release tasks ran migration `0009 -> 0010` and the smoke step logged `5 passed`. Details: [IMP-801 production record](parts/IMP-801-production.md).
- [SG-7 re-evaluation](gates.md#sg-7-re-evaluation-of-the-five-not-verifiable-rows-run-140b1-3-december-2026): row 8 now passes; 11 pass, 2 fail, 4 not verifiable. SG-7 is not closed.
- [SG-8 result](gates.md#sg-8-result-run-140b1-3-december-2026): 5 pass, 3 fail, 4 not verifiable. SG-8 is not closed. The final tag `v1.0.0`, the final checklist, a recorded rehearsal and the backup video are still missing.
- Offline MOCK evaluation on `bda83b7`: 45/45 usable.
- Human items with no recorded result (usability sessions, device checks, rehearsals) are listed in [12-not-implemented.md](../course/12-not-implemented.md).
