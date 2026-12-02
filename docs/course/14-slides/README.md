# IT314 course presentation

Group 12 · IT314 Software Engineering · Autumn 2026-27 · AI Travel Planner (TripBook).
Group leader: **Nidhi Chauhan** (RUN-102); integration lead: Kirtan Chaudhari.
Final refresh in RUN-139 (Jeel: builder, layout and the `.pptx`; Manya: content and this file);
S7 numbers refreshed and the deck rebuilt in RUN-140A.
Source snapshot: `origin/main` at `7b3658d` (`slides.json.source_main` pins the full commit).

## Rebuild

Use an external tool environment; no repository dependency manifest or lockfile changes:

```sh
uvx --from python-pptx==1.0.2 python docs/course/14-slides/build_slides.py --reuse-diagram
```

Without `uvx`, any virtual environment outside the repository with `python-pptx==1.0.2` works.
Without `--reuse-diagram` the script re-renders the use-case diagrams with
`npx @mermaid-js/mermaid-cli@12.2.0` and Chromium (`PUPPETEER_EXECUTABLE_PATH` if Chromium is
not on PATH). The complete diagram is extracted from `01-requirements.md` §4.3; `use-cases.png`
keeps it and `use-cases-focus.png` is the traveller-goal excerpt used on S5.

`--html <path>` also exports a printable HTML view from the same content. Speaker notes stay in
the PPTX. The build reloads the deck and checks: ten slides with the exact titles in order,
speaker notes on every slide, a 300-second planned slot, the rating placeholders and an
estimated text-overflow check for every text box (it prints the number of warnings).

## Slide order and sources

| Slide | Exact title | Sources |
| --- | --- | --- |
| S1 | Title | `01-requirements.md`; TripBook name from `apps/demo-web`; ten members from the specification team table, full names from git history |
| S2 | Group leader and detailed task assignment | Specification team table (role, area); TASK_REGISTER "Owners and parts" (three cards each); `15-contribution.md` ledger |
| S3 | Objectives | FR-007–010, FR-024–076, FR-136–139; Amendment A2 (any city); IMD-46 exclusions |
| S4 | Milestones | [gates.md](../../progress/gates.md): SG-1–SG-6 passed with listed gaps (2–16 Nov), SG-7 pre-close not passed (29 Nov), SG-8 not run; tag `v1.0.0-rc2` (77192e5, 1 Dec); Deploy staging 46712947439 and Deploy production 46723100341 succeeded on 1 Dec. No `v1.0.0-rc1`, `v1.0.0-rc3` or `v1.0.0` tag exists |
| S5 | Use case diagram / user story backlog by sprint | `01-requirements.md` §4.3 (diagram) and §5 (backlog); story sentences are not recorded, so none are quoted |
| S6 | Lessons learnt | RUN-104 live run; RUN-099 mutation correction; flaky-test fixes 6d9da1b, 50bc411, ba049b0; IMD-226; IMD-225 |
| S7 | Achievements | A2 / IMD-210; IMD-105, IMD-224 (v5 citations 3/3, RUN-111b); IMD-222/223; IMD-230 Commons photos; AWS deploy runs; coverage `05-unit-testing.md`, mutation `08-mutation-testing.md` |
| S8 | Mistakes | Flaky tests on main; Overpass 502 (RUN-104/107/129); Groq `schema_violation` (RUN-132, [live-final](../../test-reports/live-final-2026-12-01.md)); late frontend switch IMD-225; late live tests; SG-7 not passed |
| S9 | Rating of software artefacts (0–5) | Requirements, design, code, testing, deployment, documentation: **to be filled by the team** |
| S10 | Overall project rating (out of 10) | **to be filled by the team** |

S7 coverage (RUN-140A): API lines 93.60% and branches 83.99%, re-measured locally at `7b3658d`
in [RUN-138](../../progress/parts/RUN-138-course-final.md); demo-web lines 79.58% from
[RUN-141](../../progress/parts/RUN-141-demo-web-final.md). Mutation scores (API 92.22% carried
over from `77e52ba`, web 93.18% re-measured at `7b3658d`, see `08-mutation-testing.md`) are
bounded **local** runs, not CI results; `slides.json.testing_evidence` keeps the result lines.

## Timing and team completion

Course sequence: **five minutes of slides S1–S10, ten minutes of live app demo, one minute of
Git repository demo, then viva; all ten members present** (RUN-113). The notes plan 300 seconds
(about 30 seconds a slide); this is a plan, not a measured rehearsal.

The team must still fill or confirm:

- The S9 artefact ratings and the S10 overall rating, agreed together (no values were supplied
  for RUN-139).
- Presenter, hand-offs and a timed rehearsal.
- The contribution sheet's marks line and signatures (`15-contribution.md`).
