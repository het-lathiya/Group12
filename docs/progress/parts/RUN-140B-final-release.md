# RUN-140B.1 · Final release records and contribution document

| Field | Value |
| --- | --- |
| Run id | RUN-140B.1 |
| Card | IMP-801 / IMP-899 records, IMD-221 course deliverables (0 points) |
| Part | final-release (multi-owner) |
| Record owner | Nidhi Chauhan |
| Operator | Nidhi |
| Status | PR_OPEN ([#354](https://github.com/het-lathiya/Group12/pull/354)) |
| Branch | `docs/final-release` |
| Base commit | `bda83b7` (`origin/main`, 3 December 2026) |
| Date | 3 December 2026 |

## Inputs as supplied

`RC3_EVIDENCE_FILE: none` · `SCREENSHOTS_DIR: none` · `GOOGLE_SIGNIN_LIVE: yes` · `YOUTUBE_URL: none` · ratings blank · `MARKS_SPLIT` left as the placeholder (treated as blank) · `USABILITY_NOTES` left as the placeholder (treated as none) · student IDs as given; Manya's ID was given as `_202401115` and is printed as `202401115` · submission date 3 December 2026.

Consequences: Krrish's usability part and Manasvi's screenshots part had no input and were not done (no commit). S9 and S10 keep "to be filled by the team". The contribution document's marks table is blank for the group to fill in.

## Files by owner

Every commit is authored and committed by the owner named here.

| Owner | Files | Commits |
| --- | --- | --- |
| chaudhari kirtan sandipbhai | `docs/progress/parts/IMP-801-production.md` (`deployment.md` had no stale URL or tag line and is unchanged) | `docs(progress): RUN-140B production record for v1.0.0-rc3`, `docs(progress): RUN-140B fix two report links in the production record` |
| Mohammad Junaid Kureshi | `docs/progress/gates.md`, `docs/progress/sprint-8.md` | `docs(gates): RUN-140B SG-7 re-evaluation and SG-8 result` |
| Manya Rana | `docs/course/14-slides/slides.json` (S4) | `docs(slides): RUN-140B S4 releases rc2, rc3 and v1.0.0` |
| Jeel Fefar | `docs/course/14-slides/Group12-IT314-slides.pptx` | `docs(slides): RUN-140B rebuild the deck with the S4 releases` |
| Malhar Mer | `docs/course/12-not-implemented.md` (§9) | `docs(course): RUN-140B final release limits and items not verified` |
| Het Lathiya | `docs/spec/DECISION_REGISTER.md` (IMD-232 note, operator wording) | `docs(decisions): RUN-140B IMD-232 Google OAuth app published` |
| Nidhi Chauhan | `README.md`, `docs/course/15-contribution.md`, `15-contribution-evidence.json`, `15-contribution.pdf`, this record | `docs(course): RUN-140B README and final contribution document`, `docs(progress): RUN-140B part record` |

## 1. Production record and gates

- Sources used, since no evidence file was supplied: `git ls-remote --tags origin`, `gh variable list` (non-secret repository variables), the logs of Deploy staging 46973906089 and Deploy production 46978361621, and `infra/aws/services/api.production.json.tmpl`.
- Verified: production web and API URLs; `v1.0.0-rc3` on `46b0757`; staging deployed that SHA first; migration `0009 -> 0010` on both; RAG index `errors=0`; smoke `5 passed in 1.77s` (production) and `5 passed in 1.43s` (staging); production switch `!any_city_mode` and web directory `apps/demo-web`; daily caps 10 per user and 200 global (generations), 5 and 50 (live imports).
- Not verified: demo-city re-import results; Google sign-in on production (operator input only); final tag `v1.0.0`.
- Offline evaluation: `python -m app.evaluation.run --dataset trips/v1 --provider MOCK` at `bda83b7`, output in a scratch folder: `evaluation 20261203T070407Z-mock: 45 attempts`; 45/45 usable, 0 errors. No live provider call.
- SG-7 re-evaluation: row 8 moves to pass; 11 pass, 2 fail, 4 not verifiable. SG-8: 5 pass, 3 fail, 4 not verifiable. Neither gate is closed.

## 2. Contribution document

- Evidence refreshed with `scripts/build_contribution.py`'s `collect()` at `origin/main` (`bda83b7`) and a fresh `gh pr list --state merged --limit 1000` (143 PRs). `merged_ledger_parts` was asserted equal to the previous file. PR #352's commit authors were read with `gh pr view 352 --json commits` and added to `pr_commit_evidence`; `member_pr_counts` was recomputed from it. Submitted reviews: 1 (`kirtan-S111` approved PR #2).
- The writer function was not run: the document was written fresh to the required seven-part structure. Member work is described from the task register's owner lines, limited to cards with a merged row or a part record. Assigned cards with no merged record (for example IMP-114 interviews, IMP-603 destination 2, IMP-802 rehearsal fixes) are not claimed.
- PDF: Markdown converted to HTML with marked 18.3.0 and an A4 print stylesheet with "Page N of M" in the footer (CSS page margin boxes), then printed with `scripts/render_course_pdf.mjs` (HTML input path, mermaid-cli 12.2.0 package, system Chrome via `PUPPETEER_EXECUTABLE_PATH`). Result: 6 pages.
- Content check (pypdf text, case-insensitive pattern of the run): only the project title "AI Travel Planner" and the role titles "Fallback Planner" and "Prompt Engineering" match.

| Member | Commits on main (`bda83b7`) | Merged PRs with member commits |
| --- | --- | --- |
| Nidhi | 90 | 47 |
| Kirtan | 91 | 39 |
| Manal | 47 | 21 |
| Het | 72 | 39 |
| Junaid | 44 | 30 |
| Malhar | 56 | 26 |
| Jeel | 57 | 32 |
| Manya | 52 | 35 |
| Manasvi | 68 | 35 |
| Krrish | 77 | 38 |
| Total | 654 | 143 unique |

## 3. Issues closed

Each was closed by the operator account with one comment and an evidence link.

| Issues | Reason |
| --- | --- |
| #177 | SG-7 recorded per criterion in `gates.md`; re-evaluation in #354 |
| #180, #181, #182, #183 | Fixes in PRs #344 and #346, #345, #346 and #344, #351 |
| #186, #187, #188 | Course documents, slides and part records |
| #154, #155, #156, #157, #158 | IMP-707 documents; the clean-account and new-member trials were not recorded |
| #118, #119, #120 | Superseded by Amendment A2 (any-city live data) |
| #21 | Vercel and Render superseded by AWS (Amendment A1); Supabase Auth kept |
| #22, #23, #24, #25, #136, #137, #149, #150, #151, #184, #185 | "Not completed; recorded in docs/course/12-not-implemented.md" |

Left open: #178, #179, #189.

## Commands and results

| Command | Result line |
| --- | --- |
| `make lint` (tools linked from the main checkout) | `All checks passed!` · `292 files already formatted` · `All matched files use Prettier code style!` |
| `build_slides.py --reuse-diagram` (python-pptx 1.0.2, scratch venv) | `Overflow check: 0 warnings` |
| python-pptx reload | `slides 10` · `out-of-bounds 0` |
| Link check over `docs/**/*.md` and `README.md` (scratch script) | `links=1604 broken=0 broken_in_changed_files=0` |
| pypdf read-back of `15-contribution.pdf` | `pages 6`; pattern hits only the title and role titles |
| Offline evaluation, MOCK, trips/v1 | `evaluation 20261203T070407Z-mock: 45 attempts` |
| Identity check | author equals committer equals owner on every commit |
| Attribution check | prints nothing |

Not run: `make check` and `make e2e` (operator fast mode; CI covers).

## Open issues and proposed decisions

- The marks split and the S9/S10 ratings still need a team decision.
- Both requested reviewers, as the run named them, are also part owners in this PR: Het (IMD-232 note) and Kirtan (production record). the project rules (docs/guides/project-rules.md) §12 says the reviewer is never the part owner. Each should therefore review the other's part, or the team names a third reviewer.
- `scripts/render_course_pdf.mjs` forces a page break before every `h2` in `15-contribution.md` and prints no page numbers. This run printed through the script's HTML input path instead. A script change would remove the need for that step.

## RUN-140B.1b fix (3 December 2026)

The branch was rebased on `origin/main` at `cfff672`, which includes #353 and #355. Each commit kept its owner as author and committer (rebase `--exec` set committer to author).

- **Conflicts.** `slides.json` merged by itself: #355's S9/S10 ratings and notes are kept unchanged, together with this branch's S4. The deck was rebuilt from it, with 10 slides and `Overflow check: 0 warnings`. `15-contribution.*` kept this branch's formal document, and the PDF was produced again rather than merged by hand. `12-not-implemented.md` merged by itself, but both added sections were numbered §9. This branch's section is now §10. Its staging-acceptance row was dropped, because Manal's §9 already has it.
- **Deployed commit.** `gh run view 46978361621 --json headSha,displayTitle` gives `headSha` `bda83b7`. That is the `main` revision the manually started workflow ran from. The run checked out tag `v1.0.0-rc3` and deployed `46b0757` (`deploying 46b07576cea3c84cc4ccbd711a8d073aeb8754a8`, images tagged with that SHA). `git diff --name-only 46b0757 bda83b7` lists only `docs/` files. IMP-801, SG-8 row 1 and `12-not-implemented.md` (§8 "Deployed state", the §9 intro and the header line) now say this the same way.
- **Stray text.** "Auto packing the repository…" was not found in the Markdown, the JSON or the PDF text, in any commit (`git log --all -S`) or in the PR body. The evidence refresh reads git and gh output into variables through `subprocess.run(capture_output=True)` and checks that neither "Auto packing" nor "git help" is in the JSON before writing it.
- **Contribution document.** It has the new method line and the equal-split sentence from the team's decision of 3 December 2026; the empty percentage table is removed. Counts were refreshed at `origin/main` `cfff672`, with 145 merged PRs; #353 and #355 were added to `pr_commit_evidence`. Manal now has 62 commits and 23 PRs, and the total is 669 commits. Manal's subsection names the #353 fixes and the #355 test results.
- **Layout.** There is no forced page break before sections. Each member subsection and the Declaration section with its signature table are kept on one page, and tables are not split. "IT314 Group 12 · Contribution Document" is the top running header and "Page X of Y" is the bottom footer, so they cannot overlap. The PDF has 6 pages.
- **PDF check.** The banned-word list now also covers `auto packing|git help|shortlog|draft`. The only hits are "AI Travel Planner" and the role titles "Fallback Planner" and "Prompt Engineering".
- **Reviewers.** Changed to Manasvi1704 and Assassin-byte, neither of whom owns a part in this PR. This replaces the reviewer note above.
