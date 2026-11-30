# IT314 course presentation draft

Group 12 · IT314 Software Engineering · Autumn 2026-27. Course group leader: **Nidhi**
(RUN-102 assignment); product integration lead remains Kirtan. Jeel owns S1–S5 and Manya S6–S10.
Updated in RUN-113 with recorded gate dates and live-provider results. This IMP-804 draft
claims no human completion or rehearsed presentation; **0 points until rehearsal**.

## Rebuild

Use an external tool environment; no repository dependency manifest or lockfile changes:

```sh
uvx --from python-pptx==1.0.2 python docs/course/14-slides/build_slides.py
```

The script uses `npx @mermaid-js/mermaid-cli@12.2.0`, an installed Chromium browser and
`python-pptx==1.0.2`. Set `PUPPETEER_EXECUTABLE_PATH` if Chromium is not on PATH or in the
Playwright browser cache. The complete Mermaid diagram is extracted from `01-requirements.md`
§4.3; `use-cases.png` preserves it and `use-cases-focus.png` is the labelled traveller-goal
excerpt used on S5. Protected source documents are read only.

`--reuse-diagram` reuses the committed PNGs. `--html <path>` also exports a printable HTML view
from the same slide content; the submission builder prints that view with Chromium. Speaker
notes remain in the PPTX. `slides.json` holds the authored content, source snapshot and recorded
result lines. Build output reloads with python-pptx and verifies titles, speaker notes and placeholders.

## Slide order and sources

| Slide | Exact title | Sources / speaker-note basis |
| --- | --- | --- |
| S1 | Title | `01-requirements.md`, `docs/srs.md` §1; course/year/group from RUN-102 |
| S2 | Group leader and detailed task assignment | Role table in specification; TASK_REGISTER owner/part rows; Nidhi's course leadership from RUN-102; detailed ledger in `15-contribution.md` |
| S3 | Objectives | Requirements FR-007–010, FR-024–076, FR-136–139; IMD-46 exclusions |
| S4 | Milestones | Recorded gate dates in [gates.md](../../progress/gates.md): SG-1 2 Nov, SG-2 6 Nov, SG-3 7 Nov, SG-4 14 Nov, SG-5 15 Nov, SG-6 16 Nov, SG-7 22 Nov provisional and 29 Nov pre-close not passed; merged work to 30 Nov (PRs #294–#328); SG-8 not run |
| S5 | Use case diagram / user story backlog by sprint | `01-requirements.md` §4.3 and §5. UC IDs are local course identifiers; unrecorded story sentences are not invented |
| S6 | Lessons learnt | RUN-099 mutation setup correction and mutant/control check; RUN-104 live-provider failures |
| S7 | Achievements | Final frontend `apps/demo-web` (IMD-225, PR #327: 18 unit tests, 5 E2E tests, axe); prompt v5 3/3 live guide citations (RUN-111b); RUN-104/RUN-107 city results; CI lines 93.71%/88.62%; Groq chain; fixes from live tests (ORS endpoint, Wikivoyage source conflict, route-cache deadlock) |
| S8 | Mistakes | Recorded ORS HTTP 410, embedding quota, Overpass capacity and Next.js advisory failures; the late frontend switch (IMD-225) and its risk; design colours darkened for contrast |
| S9 | Rating of software artefacts (0–5) | RUN-102 course scale; every value remains `[team to fill]` |
| S10 | Overall project rating (out of 10) | RUN-102 course scale; value remains `[team to fill]`; Stage 2 remains conditional and not done |

The current source snapshot is `e9424c9` (RUN-122A; S1–S3, S5, S6, S9 and S10 notes still link `dcf18e1`); `slides.json.source_main` pins the full commit.
Coverage was measured at `b3248cf` in
[Course reports 46124142747](https://github.com/het-lathiya/Group12/actions/runs/46124142747).
Mutation values are bounded **local** runs, with the command/result lines in PR #302's
`docs/test-reports/course/mutation-*-summary.txt`; they are not CI mutation results.
`slides.json.testing_evidence` preserves those original source lines and their earlier snapshot.
Current reports are [coverage](../../test-reports/course/coverage-summary.txt),
[API mutation](../../test-reports/course/mutation-api-summary.txt) and
[web mutation](../../test-reports/course/mutation-web-summary.txt).

Live results are local workstation evidence: [RUN-104](../../test-reports/live-local-2026-11-28.md)
completed Jaipur, Udaipur and Mumbai; [RUN-107](../../test-reports/live-local-2026-11-28b.md)
completed Jaipur, Pushkar and Kyoto. D1–D7 fixes are merged, but D4 was partly verified and
D6 was not observable on re-check. All 29 RUN-107 travel legs used ORS without a distance
fallback. Live Groq was not exercised; see the [chain record](../../progress/parts/IMD-223-groq-provider.md).
The [N4 trace](../../test-reports/n4-diagnosis-2026-11-29.md) found guides reaching the prompt
without guide citations in output; [v5](../../test-reports/prompt-v5-eval-2026-11-29.md)
did not meet its live gate and v2 stays active. Staging/production outcomes: **[after staging]**.
The [numeric claims index](../../final-report-claims-check.md#run-113-course-slides)
records the figures; TC-397 human review is **[after staging]**.

## Timing and team completion

The course sequence is **five minutes of slides S1–S10, ten minutes of live app demo,
one minute of Git repository demo, then viva; all ten members present** (RUN-113).
The notes allocate **300 seconds as a proposed speaking plan**, not a measured result.
The build checks that sum; it cannot verify a human rehearsal fits. Presenter, hand-offs
and measured timing: **[after staging]**. The [live script](../../demo/demo-script.md)
covers the following app and repository slots.

The team must fill/confirm:

- Presenter and hand-offs; run and record a timed rehearsal: [after staging].
- All S9 artefact ratings and the S10 overall rating, jointly agreed.
- The contribution document's `[team to decide; default equal]` marks line and all signatures.
- TC-397 manual claims review by Junaid, final source/release candidate and staging evidence: [after staging].
- Live URL and YouTube link in the final submission links sheet: [after staging]; repository: [Group12](https://github.com/het-lathiya/Group12).
- Course item 10 is **Source code** (RUN-102 clarification): the selected ref is exported to
  `source/` with git archive, with no PDF; INDEX records the ref and commit. The protected index
  still needs that row added later.
- The later index rows for 14 (this deck) and 15 (contribution MD/PDF); RUN-102 lists those rows
  in the PR body and deliberately does not edit the index.

RUN-113 checks: ten-slide reload/order, 300-second planned slide slot, speaker notes and
rating placeholders; changed-document link check; builder Ruff check; `make lint`.
Full local `make check`/E2E and live provider calls were not run for this demo-pack draft.
