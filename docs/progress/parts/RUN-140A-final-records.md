# RUN-140A · Final records part A (SG-7 result, IMD-228, rendered diagrams, slides S7, contribution draft)

| Field | Value |
| --- | --- |
| Run id | RUN-140A |
| Card | IMP-799 (SG-7 record), IMD-221 course deliverables (0 points) |
| Part | final-records (multi-owner) |
| Record owner | Nidhi Chauhan |
| Operator | Nidhi |
| Status | PR_OPEN |
| Branch | `docs/final-records` |
| Base commit | `46b0757` (`origin/main`, 3 December 2026) |
| Date | 3 December 2026 |

**Base commit note.** The run prompt names `63bd4af` as `origin/main`. When the branch was cut, `main` had already moved to `46b0757`: the 16 RUN-141 commits of PR #351 had merged on top. All evidence, the SG-7 snapshot and the contribution draft therefore use `46b0757`, the commit this branch starts from.

## Files by owner

Every commit is authored and committed by the owner named here.

| Owner | Files | Commit |
| --- | --- | --- |
| Het Lathiya | `docs/spec/DECISION_REGISTER.md` (adds the IMD-228 row only) | `docs(decisions): RUN-140A IMD-228 …` |
| Jeel Fefar | 48 PNGs in `docs/course/img/` and `docs/course/02-sprints/img/`, plus the image links under each Mermaid block in 13 Markdown files | `docs(course): RUN-140A rendered PNGs …` |
| Manya Rana | `docs/course/14-slides/slides.json` (S7 line, S7 notes, `testing_evidence`) | `docs(slides): RUN-140A S7 …` |
| Jeel Fefar | `docs/course/14-slides/Group12-IT314-slides.pptx` (rebuilt), `docs/course/14-slides/README.md` (S7 coverage paragraph) | `docs(slides): RUN-140A rebuild …` |
| Mohammad Junaid Kureshi | `docs/progress/gates.md` (new SG-7 result section), `docs/progress/sprint-7.md` | `docs(gates): RUN-140A SG-7 result …` |
| Nidhi Chauhan | `docs/course/15-contribution.md`, `15-contribution-evidence.json`, `15-contribution.pdf`, this record | `docs(course): RUN-140A contribution …`, `docs(progress): RUN-140A part record` |

No application code, test, script, contract, migration, workflow or `infra/` file was changed. Nothing was removed from the register, the gates file or the ledgers. Text was only added, or a status cell was extended.

## 1. IMD-228 (Het)

The row sits between IMD-227 and IMD-229. Its rule is the operator's wording, followed by the evidence at the time of recording:

- Deploy production run 46482759727 (30 November, `50bc411`) stopped at "Check the release tag" with `tag 'v1.0-rc1' is not a release tag (vMAJOR.MINOR.PATCH)`.
- `v1.0.0-rc2` is on `77192e5`. It was deployed to staging (46712947439) and then to production (46717996569 and 46723100341) on 1 December.
- `v1.0.0-rc3` and `v1.0.0` were not on the remote at `46b0757` (`git ls-remote --tags origin`: `contract-v1` and `v1.0.0-rc2` only).

No IMD-231 row was created. IMD-231 is cited in these existing files, which this run leaves unchanged:

| File | Line | Text |
| --- | --- | --- |
| `docs/progress/parts/RUN-138-course-final.md` | 122 | "**IMD-228 and IMD-231 are not in the register.** The run prompt names IMD-01 to IMD-231, …" |
| `docs/progress/parts/RUN-141-demo-web-final.md` | 196 | "**IMD-231 has no register row**, as RUN-138 already noted. …" |

`grep -rn "IMD-231" docs apps README.md the project rules (docs/guides/project-rules.md)` finds no other citation. With this run, the RUN-138 note about IMD-228 is resolved; the note about IMD-231 still holds.

## 2. SG-7 result (Junaid)

[gates.md, SG-7 result](../gates.md#sg-7-result-run-140a-3-december-2026) has one row per item of the execution-guide SG-7 row: 17 rows in total.

- Result: **10 pass, 2 fail, 5 not verifiable in repo (operator to confirm). SG-7 is not closed.**
- The fails are row 5 (usability sessions not recorded: `docs/acceptance/usability-1/findings.md` is still an empty template) and row 6 (no evaluation or cost run on the tagged commit `77192e5`).
- The not-verifiable rows are 3 (ACC-01 to ACC-18 on staging), 4 (security rows on the deployed release), 8 (production switch and web-app variables), 14 (D-01, staging Gemini `config_error`) and 16 (acceptance record results).
- The pre-close record of 29 November is kept in full under a new "SG-7 pre-close (RUN-114B, 29 November 2026)" heading. One paragraph lists which pre-close rows the new evidence changes: 6, 12, 13 and 18 (for CORS).
- [sprint-7.md](../sprint-7.md) gets the following additions. No allocation row or point total changed: `build_contribution.collect()` returned the same 368 merged allocations.
  - a RUN-140A header line;
  - the IMP-799 status in both tables;
  - a later-state note on the IMD-224 row;
  - a new section, "RC evidence and Sprint 7 records since 29 November (RUN-140A)": RUN-114A #320, RUN-114B #321, RUN-111b #322, the tag failure, the `v1.0.0-rc2` CI, E2E and deploy runs, the RUN-129, RUN-132 and RUN-136 live records, CI and E2E on `46b0757`, and the human-results check.

## 3. Rendered diagrams (Jeel)

All 48 Mermaid blocks under `docs/course/**` were rendered with `npx -y @mermaid-js/mermaid-cli@12.2.0 -i <block>.mmd -o <png> -b white -s 2` (one call per block, each block extracted to a scratch `.mmd` file). Result: **48 rendered, 0 failed, so no syntax fix was needed.** Under each block, a blank line and an image link were added. The link's alt text is "Rendered diagram: " plus the nearest heading, and its target is the PNG in the `img/` folder next to the Markdown file. The Mermaid source is unchanged.

| File | Blocks | PNG names |
| --- | --- | --- |
| `01-requirements.md` | 1 | `img/01-requirements-flowchart.png` |
| `02-sprints/sprint-1.md` to `sprint-6.md` | 2 each | `02-sprints/img/sprint-N-sequence.png`, `sprint-N-class.png` |
| `02-sprints/sprint-7.md` | 4 | `sprint-7-sequence-1/2.png`, `sprint-7-class-1/2.png` |
| `02-sprints/sprint-8.md` | 5 | `sprint-8-sequence-1/2/3.png`, `sprint-8-class-1/2.png` |
| `03-system-design.md` | 5 | `03-system-design-flowchart-1/2/3.png`, `03-system-design-sequence-1/2.png` |
| `04-object-design.md` | 12 | `04-object-design-class-1` to `-11.png`, `04-object-design-state.png` |
| `11-design-diagrams.md` | 7 | `11-design-diagrams-flowchart-1/2/3.png`, `11-design-diagrams-state-1` to `-4.png` |
| `13-ui-ux.md` | 2 | `13-ui-ux-flowchart-1/2.png` |

Two images were opened and inspected: `sprint-8-sequence-3.png` and `04-object-design-class-1.png`. The PNGs total about 5.9 MB.

## 4. Slides S7 (Manya, then Jeel's rebuild)

- The S7 line is now "Lines 93.60% API, 79.58% demo-web · mutation 92% / 93%" (it was "Lines 93.71% API, 88.62% web …").
- The S7 notes now give these figures and sources:
  - API lines 93.60% (10189/10886) and branches 83.99% (1873/2230), re-measured locally by RUN-138 at `7b3658d`.
  - demo-web lines 79.58% (1290/1621), from RUN-141.
  - web (`apps/web`) mutation 93.18%, re-measured at `7b3658d`.
  - API mutation 92.22%, carried over from `77e52ba` as `08-mutation-testing.md` records it.
- `testing_evidence` now holds the same values and result lines.
- The deck was rebuilt with `build_slides.py --reuse-diagram`: 10 slides, overflow check 0.

## 5. Contribution draft (Nidhi)

- Method: the repo's own collector, `scripts/build_contribution.py`, with `collect(prs_file, "46b0757")` called from a scratch shell.
  - Input: a fresh `gh pr list --state merged --limit 1000 --json number,title,author,reviews,url,mergedAt,headRefName,mergeCommit` (142 PRs).
  - A paginated read-only GraphQL query listed the commit authors of each PR. Every PR's commit list was complete (the largest has 25 commits), and no commit author was left unmapped.
- The writer was not run over the file. Running it would have dropped the RUN-114B presentation adjustments, as that record warns. The numbers were updated in place instead.
- The evidence JSON now holds the new `source_main`, `captured_at`, shortlog, authors, merged-PR query, per-PR commit evidence, member PR counts, course ownership and the `refresh` block. `merged_ledger_parts` was asserted equal to the earlier one (368).
- The draft is labelled "Draft; final snapshot on 3 Dec after the v1.0.0 tag". The marks section reads "To be confirmed by the team". The signature fields still read `[team to fill]`. No marks split or signature was invented.
- The PDF was exported with `scripts/render_course_pdf.mjs` and the pinned mermaid-cli 12.2.0 and marked 18.3.0. A pypdf read-back of the 22 pages found `46b07576`, "142 merged PRs", "final snapshot on 3 Dec", "To be confirmed by the team" and all ten names.

| Member | Main commits (`git shortlog -sne 46b0757`) | Merged PRs with member commits | PRs opened |
| --- | --- | --- | --- |
| Nidhi | 88 | 46 | 16 |
| Kirtan | 91 | 39 | 0 |
| Manal | 47 | 21 | 1 |
| Het | 71 | 38 | 125 |
| Junaid | 43 | 29 | 0 |
| Malhar | 56 | 26 | 0 |
| Jeel | 55 | 31 | 0 |
| Manya | 51 | 34 | 0 |
| Manasvi | 68 | 35 | 0 |
| Krrish | 77 | 38 | 0 |
| Total | 647 | 142 unique | 142 |

There is still 1 submitted review in the query (Kirtan, `kirtan-S111`, on PR #2).

## Commands and results

| Command | Result line |
| --- | --- |
| `git fetch origin`, `git log -1 origin/main` | `46b0757 docs(demo-web): RUN-141 part record step 2` |
| `git ls-remote --tags origin` | `refs/tags/contract-v1`, `refs/tags/v1.0.0-rc2` (77192e5) |
| `gh run list --workflow deploy-staging.yml` / `deploy-production.yml` | `46712947439 success … 77192e5`; `46723100341 success … 77192e5`, `46717996569 success … 77192e5`, `46482759727 failure … 50bc411` |
| `gh run view 46482759727 --log` | `tag 'v1.0-rc1' is not a release tag (vMAJOR.MINOR.PATCH)` |
| `gh run view 46712947439 --log` / `46723100341 --log` (smoke step) | `5 passed in 2.00s` / `5 passed in 1.65s` |
| `gh run view` CI 46709069545 and E2E 46709069586 (`77192e5`), CI 46960864062 and E2E 46960864061 (`46b0757`) | every job `success`; `attribution` and E2E `staging` skipped |
| mermaid-cli render (48 blocks) | `rendered 48 failed 0` |
| `python docs/course/14-slides/build_slides.py --reuse-diagram` (python-pptx 1.0.2, venv outside the repo) | `PPTX reload: 10 slides; titles in order; speaker notes present` · `Overflow check: 0 warnings` |
| python-pptx reload of the deck | `slides: 10 out-of-bounds shapes: 0`; S7 text `Lines 93.60% API, 79.58% demo-web · mutation 92% / 93%` |
| `build_contribution.collect(prs.json, "46b0757")` | merged allocations 368 (unchanged); shortlog total 647 |
| `render_course_pdf.mjs` on `15-contribution.md` | `PDF exported: …/docs/course/15-contribution.pdf` |
| `make setup` | exit 0 (`setup: core.hooksPath set to .githooks`) |
| `make lint` | exit 0; `All checks passed!`; `292 files already formatted`; `All matched files use Prettier code style!` |
| Link check on `docs/course` and `docs/progress` (scratch script, not committed: relative paths and heading anchors) | `checked=1422 broken=1` before this record existed; the one break was this record, linked from `15-contribution.md` |

Not run:

| Command | Reason |
| --- | --- |
| `make check`, `make e2e` | operator fast mode; only documents and images changed; CI runs on the PR |
| `make submission-zip` | not in this run's list |

## Acceptance criteria

| Criterion | Status | How |
| --- | --- | --- |
| IMD-228 added with the operator's wording; nothing removed; no IMD-231 created | verified | `git show --stat` of the Het commit: 1 insertion; IMD-231 citations listed above |
| SG-7 result per guide criterion with evidence; production and staging items without repo evidence marked "not verifiable in repo (operator to confirm)" | verified | gates.md SG-7 result table, 17 rows |
| sprint-7.md compiled from part records; no points added | verified | collector re-run gives the same 368 allocations; point tables unchanged |
| Every Mermaid block in `docs/course/**` rendered to PNG next to its Markdown, with a link under the block and the source kept | verified | 48 of 48; link check finds 0 broken image links |
| S7 numbers updated and deck rebuilt: 10 slides, overflow 0 | verified | build output and python-pptx reload |
| Contribution draft refreshed with the repo method, labelled as a draft, marks "to be confirmed by the team", no invented split or signatures | verified | md, JSON and PDF read-back |
| Attribution checks | verified | the two `git log origin/main..HEAD` checks of the project rules (docs/guides/project-rules.md) §12, run before the push |

## Open issues

- **Submission PDF would show each diagram twice.** `scripts/render_course_pdf.mjs` renders every Mermaid block with mmdc and also embeds the new PNG link under it. The next `make submission-zip` will therefore show each diagram twice in the course PDFs. Fixing this needs a script change, such as skipping `img/*.png` links that directly follow a Mermaid block, or a team choice to keep only one form. Scripts were outside this run's file list.
- **`docs/course/README.md` line 80** still says that RUN-138 did not render the Mermaid blocks. That file (Malhar's) was outside this run's list; the next README update should cite RUN-140A (48 of 48 rendered).
- **demo-web coverage:** the operator gave 79.58% (RUN-141, after the aria-controls fix). RUN-141's step 2, later in the same record, measured 79.62% (1286/1615). S7 uses the operator's figure.
- **Releases:** `v1.0.0-rc3` and `v1.0.0` are planned in IMD-228 for 3 December and are not tagged at `46b0757`. The contribution draft's final snapshot follows the `v1.0.0` tag.
- **SG-7 closure** needs the operator to confirm rows 3, 4, 8, 14 and 16 with links, and the team to decide on rows 5 and 6.

## Proposed decisions

None.
