# RUN-140C · Contribution document final

| Field | Value |
| --- | --- |
| Run id | RUN-140C |
| Card | IMD-221 course deliverables (0 points) |
| Part | contribution-final |
| Owner | Nidhi Chauhan |
| Operator | Nidhi |
| Status | PR_OPEN |
| Branch | `docs/contribution-final` |
| Base commit | `af77e8f` (`origin/main`, 3 December 2026, includes #357) |

The worktree `~/Group12-r140c` did not exist, so it was created with `git worktree add ~/Group12-r140c -b docs/contribution-final origin/main`.

## Changes

Files changed: `docs/course/15-contribution.md`, `15-contribution-evidence.json`, `15-contribution.pdf` and this record.

1. Section "6. Declaration" is deleted: the heading, the sentence and the signature table. The document now ends with "5. Distribution of marks". The evidence JSON's `refresh.signatures` key is removed.
2. Section 5 is now one sentence: "The group agrees that the marks should be distributed equally among all ten members."
3. Counts were refreshed at `origin/main` `af77e8f` with `scripts/build_contribution.py`'s `collect()`. The fresh merged-PR list has 148 PRs. The commit authors of #354, #356 and #357 were read with `gh pr view <n> --json commits` and added to `pr_commit_evidence`. All output was captured with `subprocess.run(capture_output=True)`, only parsed numbers were written, and the JSON was checked for "Auto packing" and "git help" before it was written. `merged_ledger_parts` was asserted unchanged.
4. Manal's section adds the #357 security work: audit reports on architecture, authentication, the API, data, the AI features, dependencies, infrastructure, CI/CD, accessibility and performance, plus security response headers and a Content-Security-Policy for the API and both web apps, with tests. It also names the final re-measured test results of #355. The summary line is now "Core trip API, budget and cost API, security audit and security headers".
5. Kirtan's section was checked against his commits.
   - `git log origin/main --format=%an -- apps/api/app/core/security_headers.py apps/demo-web/lib/security-headers.ts apps/web/lib/security-headers.ts` returns only `Manal Patel`, so "security headers" is removed.
   - Kirtan's own commits are `f6efa07` "test(security): IMP-702 CORS/header checks and secret-scan review" (`test_security_headers.py`, `IMP-702-headers-secret-scan.md`, `security-sprint7.md`) and `bea938c` "ci: IMD-214 scope the push secret scan to the pushed branch history".
   - The line now reads "CORS and response-header tests and the secret-scan review, including the scope of the CI secret scan".
6. Demo video: `YOUTUBE_URL` was not supplied, so it stays "Submitted in the form".
7. The PDF was printed with `scripts/render_course_pdf.mjs` from HTML, using an A4 stylesheet. The top header is "IT314 Group 12 · Contribution Document" and the bottom footer is "Page X of Y". Each member subsection, the summary and section 5 are kept on one page. The PDF has 5 pages.

## Counts at `af77e8f`

| Member | Commits on main | Merged PRs with member commits |
| --- | --- | --- |
| Nidhi Chauhan | 95 | 49 |
| Chaudhari Kirtan Sandipbhai | 94 | 40 |
| Manal Patel | 76 | 24 |
| Het Lathiya | 73 | 40 |
| Mohammad Junaid Kureshi | 46 | 31 |
| Malhar Mer | 58 | 27 |
| Jeel Fefar | 58 | 33 |
| Manya Rana | 53 | 36 |
| Manasvi Rathore | 69 | 36 |
| Krrish Kamani | 78 | 39 |
| Total | 700 | 148 unique |

## Commands and results

| Command | Result |
| --- | --- |
| pypdf text check (run pattern including `declaration|signature|auto packing|git help|shortlog`) | `pages 5`; hits only "AI Travel Planner" and the role titles "Fallback Planner" and "Prompt Engineering"; "Page N of 5" and the header on every page |
| Identity and attribution checks | Nidhi Chauhan as author and committer; the attribution check prints nothing |

Not run: `make check` and `make e2e` (documentation only; CI covers).

## RUN-140C.2 (same branch, same PR)

- The "GitHub evidence" line was removed from all ten member sections.
- The method paragraph at the start of section 3 was removed: the commit-count sentence and the sentence on which account opened pull requests.
- Section 4 "Summary" now has two columns, Name and Main contribution. There are no count columns and no totals row.
- `15-contribution-evidence.json` is unchanged. It is a data file and is not shown in the PDF; the counts table above stays as the record.
- The PDF was printed again with the same renderer and layout: 5 pages, with the header and "Page N of 5" on every page. The pypdf check pattern adds "commits on main", "merged pull requests", "github evidence", "declaration" and "signature" to the earlier list. The only hits are "AI Travel Planner" and the role titles "Fallback Planner" and "Prompt Engineering".
