# RUN-139 · Presentation slides final refresh (IT314 item 14)

- Run: RUN-139 · Sprint 8 · operator Nidhi
- Owners: Jeel Fefar (builder, layout, regenerated `.pptx`), Manya Rana (content `slides.json`, README, this record)
- Status: PR_OPEN
- Base commit: `7b3658db70e834d6a92f82dd21f07cdee514789c` (`origin/main`)
- Branch: `docs/slides-final`

## Changed files

- `docs/course/14-slides/slides.json`: S1–S10 content and speaker notes refreshed from `main` at `7b3658d` (Manya)
- `docs/course/14-slides/README.md`: rebuild steps, slide sources, team items (Manya)
- `docs/course/14-slides/build_slides.py`: S1 member grid; S2 four columns read from `slides.json`; space for six-line slides; new header and footer; rating checks use "to be filled by the team"; estimated text-overflow check (Jeel)
- `docs/course/14-slides/Group12-IT314-slides.pptx`: regenerated (Jeel)
- `docs/progress/parts/RUN-139-slides-final.md`: this record (Manya)

`use-cases.png` and `use-cases-focus.png` are kept unchanged (`--reuse-diagram`). The Mermaid
source in `01-requirements.md` §4.3 has not changed.

## Commands

| Command | Result |
| --- | --- |
| `python docs/course/14-slides/build_slides.py --reuse-diagram` (python-pptx 1.0.2 in a venv outside the repository) | `PPTX reload: 10 slides; titles in order; speaker notes present` · `Overflow check: 0 warnings` · `Target slot: 300 seconds planned; rehearsal not run` |
| python-pptx open-check (load, count slides, shape bounds) | `slides: 10` · `out-of-bounds shapes: 0` |
| `ruff format --line-length 100` / `ruff check --line-length 100` on the builder (ruff 0.17.6) | `1 file reformatted`; `Found 1 error.` (FURB167 `re.S` on a line unchanged from `main`; the same error is reported on the `main` version) |

Not run: the Mermaid re-render (diagrams reused); a PNG/PDF preview (LibreOffice is not installed);
`make check` (only course documents changed; no application code).

## Acceptance

| Criterion | Status | How |
| --- | --- | --- |
| Ten slides in the fixed order S1–S10 | verified | builder title assertion and reload |
| About 30 s a slide, short text | verified | `target_seconds` sum 300 asserted; at most six short lines a slide |
| S1 lists Group 12, IT314, AI Travel Planner / TripBook and all ten names | verified | S1 text read back from the deck |
| S2 group leader Nidhi and per-member assignments from TASK_REGISTER and the team table | verified | every card owner checked against TASK_REGISTER "Owners and parts" |
| S4 gate status from `gates.md` and release state | verified | SG-1–SG-6 pass with listed gaps, SG-7 pre-close not passed, SG-8 not run; tags read with `git ls-remote --tags origin` |
| S7 numbers as on `main` in `docs/course/05` and `08` | verified | 93.71% / 88.62% lines; 92.22% / 93.18% mutation |
| S8 mistakes from recorded sources | verified | commits 50bc411, ba049b0; RUN-104/107/129/132; IMD-225; `gates.md` |
| S9/S10 ratings left for the team | verified | no ratings supplied; every value reads "to be filled by the team" |
| No text overflow reported | verified | `Overflow check: 0 warnings` (an estimate, not a rendered check) |

## Open issues

- The run prompt names releases `v1.0.0-rc1`/`rc2`/`rc3` → `v1.0.0`. Only `v1.0.0-rc2` exists
  (77192e5, 1 Dec 2026); S4 states that the others are not tagged. Update S4 if they are tagged later.
- AWS production: Deploy production runs 46717996569 and 46723100341 succeeded on 1 Dec 2026
  (77192e5). SG-8 is still "not run" in `gates.md`, so S4 and S7 claim a green deploy, not a closed gate.
- S9 and S10 ratings, presenter hand-offs and a timed rehearsal are for the team.
- The overflow check estimates character widths; nothing was rendered visually.
