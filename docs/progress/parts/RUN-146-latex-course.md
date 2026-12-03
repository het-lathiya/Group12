# RUN-146 · Course documents typeset in LaTeX

| Field | Value |
| --- | --- |
| Run id | RUN-146 |
| Card | IMD-221 course deliverables (0 points) |
| Parts | Step 1 contribution document (Nidhi Chauhan); Step 2 course documents (Jeel Fefar: style use, build script, PDFs; Nidhi Chauhan: this record) |
| Operator | Nidhi |
| Status | PR_OPEN (step 1 on PR #359; step 2 on this branch) |
| Branches | `docs/contribution-final` (step 1); `docs/latex-course` from `origin/main` `af77e8f` (step 2) |
| Date | 3 December 2026 |

## Tools

These were installed with Homebrew, outside the repository. Neither is a repository dependency.

| Tool | Version |
| --- | --- |
| Tectonic | `Tectonic 0.17.0` (XeTeX engine; the TeX Live bundle is downloaded on first use) |
| Pandoc | `pandoc 3.14` |

## Step 1: contribution document (Nidhi, PR #359)

RUN-140C's changes were already complete on `docs/contribution-final` at `befb0ae`: no declaration, no GitHub evidence lines, no method paragraph, a two-column summary, and the corrected Manal and Kirtan sections.

- `docs/course/latex/tripbook-course.sty` is the shared style:
  - A4, 2.5 cm margins, 11 pt;
  - TeX Gyre Termes for text, TeX Gyre Heros for headings and TeX Gyre Cursor for code, loaded with `fontspec` by file name under XeTeX (newtx and helvet are the fallback under pdfTeX);
  - titlesec headings, booktabs, tabularx and longtable;
  - fancyhdr with "IT314 Group 12 · <short title>" on the left of the header and "Page X of Y" (lastpage) in the centre of the footer;
  - hyperref with dark plain links, graphicx and boxed code blocks;
  - `\coursetitlepage[short]{title}` prints the course line, title, group, project, university, instructor, group leader, date, repository and live URL.
- `docs/course/latex/15-contribution.tex` was written by hand with the text of `15-contribution.md`. Each member's subsection is an unbreakable block, so no member is split across pages.
- The build is `tectonic docs/course/latex/15-contribution.tex`, and the output replaces `docs/course/15-contribution.pdf`. The PDF has 6 pages, with no empty page and no overfull box.
- The pypdf check uses the run's banned-word list. The only hits are "AI Travel Planner" and the role titles "Fallback Planner" and "Prompt Engineering".
- The pypdf text was compared word by word with the Markdown. It matches, apart from words hyphenated at line ends and the "Project" label, which the title block prints as the centred project name.
- Commit `1a97113`, pushed to `docs/contribution-final`.

## Step 2: all other course documents (Jeel)

- `tripbook-course.sty` was copied unchanged from step 1.
- `docs/course/latex/course-template.tex` is the Pandoc template. It loads the style, turns off LaTeX section numbers (the documents number their own headings) and calls `\coursetitlepage{<the document's own H1>}`.
- `docs/course/latex/course-filter.lua` holds the presentation rules. No Markdown source was edited.
  - The first H1 becomes the title and the other headings move up one level.
  - Mermaid code blocks are not printed. The rendered PNG under each block is shown, scaled to the text width (at most 72% of the text height) with its alt text as the caption.
  - Tables become longtables in a smaller font with wrapping columns. Each column is at least as wide as its longest word (monospace words count 1.4 times), and the rest of the width is shared by average cell length.
  - Code blocks go in a light box in small monospace, with line breaking.
  - Inline code may break after `/ . : = , ; - _`, at CamelCase boundaries and every 8 characters in runs longer than 14 characters. Plain words longer than 24 characters may break after `_ / . -`.
  - Relative links become plain text; web links stay links.
  - `<br>` becomes a line break, and other inline HTML-looking text such as `<id>` is printed as written.
  - `→ ← ✓ ≤ ≥` in text are set as math symbols. The seven emoji in the mutation-tool output block of `08-mutation-testing.md` (🎉 🫥 ⏰ 🤔 🙁 🔇 🧙) have no glyph in any font the bundle provides. They are printed as their Unicode names in brackets, for example "[party popper]".
- `scripts/build_course_latex.sh` runs pandoc and then tectonic for each document. It writes `docs/course/pdf/<same path>.pdf` and prints `missing_glyphs`, `overfull_gt20pt` and `images` per file. `\tracinglostchars=2` makes XeTeX log every missing glyph.
- `docs/course/README.md` has the line "Typeset PDFs of every document are in docs/course/pdf/ (built with scripts/build_course_latex.sh)."

### Check results

| Document | Pages | PNG refs | Images in PDF | Missing glyphs | Overfull > 20 pt |
| --- | --- | --- | --- | --- | --- |
| 01-requirements | 34 | 1 | 1 | 0 | 0 |
| 02-sprints/sprint-1 | 5 | 2 | 2 | 0 | 0 |
| 02-sprints/sprint-2 | 4 | 2 | 2 | 0 | 0 |
| 02-sprints/sprint-3 | 4 | 2 | 2 | 0 | 0 |
| 02-sprints/sprint-4 | 4 | 2 | 2 | 0 | 0 |
| 02-sprints/sprint-5 | 4 | 2 | 2 | 0 | 0 |
| 02-sprints/sprint-6 | 4 | 2 | 2 | 0 | 0 |
| 02-sprints/sprint-7 | 6 | 4 | 4 | 0 | 0 |
| 02-sprints/sprint-8 | 9 | 5 | 5 | 0 | 0 |
| 03-system-design | 9 | 5 | 5 | 0 | 0 |
| 04-object-design | 13 | 12 | 12 | 0 | 0 |
| 05-unit-testing | 11 | 0 | 0 | 0 | 0 |
| 06-system-testing | 10 | 2 | 2 | 0 | 0 |
| 07-gui-testing | 6 | 0 | 0 | 0 | 0 |
| 08-mutation-testing | 6 | 0 | 0 | 0 | 0 |
| 09-non-functional-testing | 8 | 0 | 0 | 0 | 0 |
| 11-design-diagrams | 8 | 7 | 7 | 0 | 0 |
| 12-not-implemented | 9 | 0 | 0 | 0 | 0 |
| 13-ui-ux | 11 | 2 | 2 | 0 | 0 |

There are 165 pages in total. Every PDF opens with PyMuPDF, and no PDF's text contains Mermaid source (`sequenceDiagram`, `classDiagram`, `stateDiagram`, `flowchart`). One page each of 04, 05 and 13 was rendered and inspected: a diagram, a code box with a table, and a flowchart.

## Open issues

- The PDFs total 7.9 MB in `docs/course/pdf/`. `scripts/build_submission_zip.py` still renders its own course PDFs with the HTML renderer (`course/<name>.pdf`). Using the typeset PDFs in their place would need a script change.
- The emoji substitution in 08 changes how those seven characters look in print, but not the Markdown.
- Not run: `make check` and `make e2e` (documents and a shell script only; CI covers).
