#!/usr/bin/env bash
# Typeset the course documents with the shared LaTeX style (docs/course/latex/tripbook-course.sty).
# Needs pandoc and tectonic on PATH (installed outside the repository). The Markdown is not changed.
# Usage: scripts/build_course_latex.sh [file.md ...]   (default: every course document)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COURSE="$ROOT/docs/course"
LATEX="$COURSE/latex"
OUT="$COURSE/pdf"
DOCS=(01-requirements.md 02-sprints/sprint-1.md 02-sprints/sprint-2.md 02-sprints/sprint-3.md
  02-sprints/sprint-4.md 02-sprints/sprint-5.md 02-sprints/sprint-6.md 02-sprints/sprint-7.md
  02-sprints/sprint-8.md 03-system-design.md 04-object-design.md 05-unit-testing.md
  06-system-testing.md 07-gui-testing.md 08-mutation-testing.md 09-non-functional-testing.md
  11-design-diagrams.md 12-not-implemented.md 13-ui-ux.md)
if [ "$#" -gt 0 ]; then DOCS=("$@"); fi
command -v pandoc >/dev/null || { echo "pandoc not found"; exit 1; }
command -v tectonic >/dev/null || { echo "tectonic not found"; exit 1; }
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
for doc in "${DOCS[@]}"; do
  src="$COURSE/$doc"
  name="${doc%.md}"
  mkdir -p "$OUT/$(dirname "$doc")" "$WORK/$(dirname "$doc")"
  tex="$WORK/$name.tex"
  TB_SRC_DIR="$(dirname "$src")" TB_IMAGE_LIST="$WORK/$name.images" \
    pandoc "$src" -f gfm+implicit_figures -t latex --standalone \
      --template="$LATEX/course-template.tex" --lua-filter="$LATEX/course-filter.lua" \
      --syntax-highlighting=none -o "$tex"
  tectonic --keep-logs -Z search-path="$LATEX" --outdir "$WORK/$(dirname "$doc")" "$tex" >"$WORK/$name.out" 2>&1 \
    || { cat "$WORK/$name.out"; echo "FAILED: $doc"; exit 1; }
  cp "$WORK/$name.pdf" "$OUT/$name.pdf"
  log="$WORK/$name.log"
  missing=$(grep -c "Missing character" "$log" || true)
  overfull=$({ grep -oE "Overfull \\\\hbox \(([0-9.]+)pt" "$log" || true; } | { grep -oE "[0-9.]+" || true; } | awk '$1>20' | wc -l | tr -d ' ')
  imgs=$(grep -c . "$WORK/$name.images" || true)
  echo "built docs/course/pdf/$name.pdf missing_glyphs=$missing overfull_gt20pt=$overfull images=$imgs"
  if [ -n "${TB_REPORT_DIR:-}" ]; then
    mkdir -p "$TB_REPORT_DIR/$(dirname "$doc")"
    cp "$log" "$TB_REPORT_DIR/$name.log"; cp "$WORK/$name.images" "$TB_REPORT_DIR/$name.images"
  fi
done
