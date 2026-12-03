# IT314 course documents: index

| Item | Value |
| --- | --- |
| Project | AI Travel Planner (Group 12) |
| Decision | [IMD-221](../spec/DECISION_REGISTER.md) (course deliverables under `docs/course/`, 0 points) |
| Final state | 2 December 2026, `main` at `7b3658d` (RUN-138); testing documents 05 to 09 and 12 updated 3 December 2026 at `bda83b7`, the commit deployed to production |
| Built from | first written at `77e52ba`, the specification v1.3 with [Amendment A1](../spec/AMENDMENT_A1_AWS_RAG.md) and [Amendment A2](../spec/AMENDMENT_A2_ANY_CITY.md), the registers in `docs/spec/` and the records in `docs/progress/` |
| Precedence | Where a course document and the specification disagree, the specification wins (CLAUDE.md §13) |

Typeset PDFs of every document are in docs/course/pdf/ (built with scripts/build_course_latex.sh).

## Course rules (IMD-221)

- One file per document, all under `docs/course/`.
- The submission is one ZIP file named `<group_No>.zip`.
- The live URL must work for the whole evaluation period.
- The repository is frozen after 3 December 2026, 23:59 IST.

## Final state

**Final-state date: 2 December 2026.** RUN-138 refreshed documents 01 to 09 and 11 to 13 against `main` at `7b3658d`, the last product commit before this refresh. Each refreshed document has a "Final refresh" row or section that says what was re-measured in RUN-138 and what was carried over with its original commit. The run record is [RUN-138-course-final.md](../progress/parts/RUN-138-course-final.md).

Re-measured in RUN-138:

- API coverage, 93.60% lines and 83.99% branches, and demo-web coverage, 75.60% lines and 70.39% branches ([05](05-unit-testing.md)).
- The web mutation score, 93.18% ([08](08-mutation-testing.md)).
- The CI and E2E result lines of `7b3658d` ([06](06-system-testing.md), [07](07-gui-testing.md), [09](09-non-functional-testing.md)).

Carried over:

- The API mutation score, 92.22% from RUN-099, because `uv` was missing.
- The live results of RUN-129 and RUN-132.

Not in the repository, and so marked "not verified in repo" wherever it matters: any staging or production result, including the production URL, release tag, production smoke, release switch state and SG-8.

## Documents (items 1 to 15)

| No. | Document | File | Owner of the final refresh | State at 2 December 2026 |
| --- | --- | --- | --- | --- |
| 1 | Requirements, use cases and user stories | [01-requirements.md](01-requirements.md) | Nidhi Chauhan | refreshed in RUN-138 (§3A final-state stories FS-01 to FS-14) |
| 2 | Sprint details, Sprints 1 to 8 | [02-sprints/](02-sprints/): [sprint-1](02-sprints/sprint-1.md), [sprint-2](02-sprints/sprint-2.md), [sprint-3](02-sprints/sprint-3.md), [sprint-4](02-sprints/sprint-4.md), [sprint-5](02-sprints/sprint-5.md), [sprint-6](02-sprints/sprint-6.md), [sprint-7](02-sprints/sprint-7.md), [sprint-8](02-sprints/sprint-8.md) | Jeel Fefar (sprints 7 and 8); sprints 1 to 6 unchanged (Malhar, Jeel) | sprints 7 and 8 refreshed in RUN-138 with final-state sequence and class diagrams (Mermaid) |
| 3 | System design | [03-system-design.md](03-system-design.md) | Malhar Mer | refreshed in RUN-138 (§10 final state) |
| 4 | Object design | [04-object-design.md](04-object-design.md) | Manal Patel | refreshed in RUN-138 (§7 changes since `77e52ba`) |
| 5 | Unit testing and white-box testing | [05-unit-testing.md](05-unit-testing.md) | Mohammad Junaid Kureshi | coverage re-measured at `bda83b7` (3 December 2026): API 93.64% / 84.04%, demo-web 79.62% / 73.52% |
| 6 | System testing | [06-system-testing.md](06-system-testing.md) | Mohammad Junaid Kureshi | CI, E2E and production smoke at `bda83b7` (3 December 2026); RUN-129 and RUN-132 kept |
| 7 | GUI testing | [07-gui-testing.md](07-gui-testing.md) | Krrish Kamani | demo-web Playwright and axe at `bda83b7` (9 passed) and a production browser check (3 December 2026) |
| 8 | Mutation testing | [08-mutation-testing.md](08-mutation-testing.md) | Manya Rana | web (93.18%) and API (92.22%) both re-measured at `bda83b7` (3 December 2026) |
| 9 | Non-functional testing | [09-non-functional-testing.md](09-non-functional-testing.md) | Krrish Kamani | production latency, security and HTTPS checks at `bda83b7` (3 December 2026) |
| 10 | Source code | The repository itself; the submission ZIP holds it as `source/`, a git archive of the selected ref ([course-submission.md](../guides/course-submission.md)) | not a document | no file under `docs/course/` (RUN-102 clarification) |
| 11 | Design diagrams (activity and state) | [11-design-diagrams.md](11-design-diagrams.md) | Manal Patel | refreshed in RUN-138 (§7 AI provider chain) |
| 12 | Not implemented | [12-not-implemented.md](12-not-implemented.md) | Malhar Mer | §9 unmet testing targets and production findings (3 December 2026) |
| 13 | UI/UX | [13-ui-ux.md](13-ui-ux.md) | Manasvi Rathore | refreshed in RUN-138 (§6 TripBook, `apps/demo-web`) |
| 14 | Presentation slides | [14-slides/](14-slides/README.md): [Group12-IT314-slides.pptx](14-slides/Group12-IT314-slides.pptx) | Jeel (S1 to S5), Manya (S6 to S10) | not changed in RUN-138 (last updated in RUN-122A) |
| 15 | Group leader's contribution document | [15-contribution.md](15-contribution.md), [PDF](15-contribution.pdf) | Nidhi | not changed in RUN-138 |

History of the earlier batches:

- Batch A was produced by RUN-098 and batch B by RUN-099 (05 to 09) and RUN-102 (14, 15).
- RUN-110A added the live results to 06 and 09.
- RUN-122A added the `apps/demo-web` sections.
- RUN-122B refreshed 07 and 09 for the final frontend.

## Project documents the course documents use

These were written before the course set. They stay where they are, and the course documents link to them.

| Document | File |
| --- | --- |
| Software requirements specification (IMP-707) | [docs/srs.md](../srs.md) |
| Architecture (IMP-707) | [docs/architecture.md](../architecture.md) |
| API description (IMP-707) | [docs/api.md](../api.md) |
| Test plan (IMP-707) | [docs/test-plan.md](../test-plan.md) |
| Final report draft (IMP-804) | [docs/final-report.md](../final-report.md) |
| Sprint indexes and gates | [docs/progress/](../progress/), [gates.md](../progress/gates.md) |

## How these documents were checked

- Every class, method, endpoint, table, state and test name was taken from the code or the specification at `77e52ba`, and the names added in RUN-138 from `7b3658d`.
- Where a fact is not in the repository, the document says "not recorded".
- Diagrams are Mermaid blocks, which GitHub renders.
- Relative links were checked with a script in RUN-098 and again in RUN-138. Whether the Mermaid blocks render is recorded in each run's SYNC REPORT; RUN-138 did not render them locally (no Mermaid CLI on the operator's machine).
