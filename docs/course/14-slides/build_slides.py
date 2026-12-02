"""Build the five-minute course deck; authored text and evidence live in slides.json."""

import argparse
import html
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.util import Inches, Pt

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
INK = "16302E"
TEAL = "0F766E"
PAPER = "FAFAF9"
MUTED = "57534E"
COURSE_FORMAT = "5 min slides · 10 min live app · 1 min Git · viva"
TITLES = [
    "Title",
    "Group leader and detailed task assignment",
    "Objectives",
    "Milestones",
    "Use case diagram / user story backlog by sprint",
    "Lessons learnt",
    "Achievements",
    "Mistakes",
    "Rating of software artefacts (0–5)",
    "Overall project rating (out of 10)",
]
HEADER = "GROUP 12  /  IT314  /  AI TRAVEL PLANNER · TRIPBOOK"
PLACEHOLDER = "to be filled by the team"
OVERFLOW: list[str] = []


def browser_path() -> str:
    override = os.environ.get("PUPPETEER_EXECUTABLE_PATH")
    if override:
        return override
    for name in ("chromium", "chromium-browser", "google-chrome"):
        if path := shutil.which(name):
            return path
    cache = Path.home() / ".cache/ms-playwright"
    matches = sorted(cache.glob("chromium-*/chrome-linux*/chrome"))
    if matches:
        return str(matches[-1])
    raise SystemExit("Set PUPPETEER_EXECUTABLE_PATH to an installed Chromium executable.")


def render_use_cases() -> Path:
    source = ROOT / "docs/course/01-requirements.md"
    section = source.read_text().split("### 4.3 Use case diagram", 1)[1]
    diagram = re.search(r"```mermaid\n(.*?)```", section, re.S)
    if diagram is None:
        raise SystemExit("The requirements use-case diagram is missing.")
    output = HERE / "use-cases.png"
    with tempfile.TemporaryDirectory(prefix="run102-mermaid-") as directory:
        work = Path(directory)
        (work / "use-cases.mmd").write_text(diagram.group(1))
        config = {"executablePath": browser_path(), "args": ["--no-sandbox"]}
        (work / "puppeteer.json").write_text(json.dumps(config))
        subprocess.run(
            [
                "npx",
                "--yes",
                "@mermaid-js/mermaid-cli@12.2.0",
                "-i",
                str(work / "use-cases.mmd"),
                "-o",
                str(output),
                "-p",
                str(work / "puppeteer.json"),
                "-b",
                "white",
                "--size",
                "2200",
                "-s",
                "2",
            ],
            check=True,
            env={**os.environ, "PUPPETEER_SKIP_DOWNLOAD": "true"},
        )
    # Preserve the complete source rendering, and use a labelled excerpt at presentation scale.
    focus = HERE / "use-cases-focus.png"
    keep = {"traveller", "uc03", "uc06", "uc07", "uc08", "uc10", "uc12"}
    lines = ["flowchart LR"]
    for line in diagram.group(1).splitlines():
        identifiers = set(re.findall(r"\b(?:traveller|uc\d+)\b", line))
        if (
            identifiers
            and identifiers <= keep
            and not any(
                external in line
                for external in ("visitor", "member", "auth", "gemini", "ors", "live")
            )
        ):
            lines.append(line)
    with tempfile.TemporaryDirectory(prefix="run102-mermaid-focus-") as directory:
        work = Path(directory)
        (work / "focus.mmd").write_text("\n".join(lines) + "\n")
        (work / "puppeteer.json").write_text(json.dumps(config))
        subprocess.run(
            [
                "npx",
                "--yes",
                "@mermaid-js/mermaid-cli@12.2.0",
                "-i",
                str(work / "focus.mmd"),
                "-o",
                str(focus),
                "-p",
                str(work / "puppeteer.json"),
                "--size",
                "1800",
                "-s",
                "2",
            ],
            check=True,
            env={**os.environ, "PUPPETEER_SKIP_DOWNLOAD": "true"},
        )
    return focus


def check_fit(text, width, height, size, label):
    """Estimate wrapped height (Arial, about 0.55 em a character) and record a warning on overflow."""
    chars_per_line = max(1, int(width * 72 / (size * 0.55)))
    lines = sum(max(1, math.ceil(len(line) / chars_per_line)) for line in text.split("\n"))
    needed = lines * size * 1.2 / 72 + (len(text.split("\n")) - 1) * 9 / 72
    if needed > height + 0.05:
        OVERFLOW.append(f"{label}: {text[:40]!r} needs {needed:.2f} in, box {height:.2f} in")


def text_box(slide, x, y, width, height, text, size=24, color=INK, bold=False, label=""):
    check_fit(text, width - 0.06, height, size, label)
    shape = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(width), Inches(height))
    frame = shape.text_frame
    frame.word_wrap = True
    frame.margin_left = frame.margin_right = Inches(0.03)
    for index, line in enumerate(text.split("\n")):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.text = line
        paragraph.font.name = "Arial"
        paragraph.font.size = Pt(size)
        paragraph.font.bold = bold
        paragraph.font.color.rgb = RGBColor.from_string(color)
        paragraph.space_after = Pt(9)
    return shape


def base_slide(deck, number, title):
    slide = deck.slides.add_slide(deck.slide_layouts[5])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = RGBColor.from_string(PAPER)
    stripe = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(0.16), Inches(7.5))
    stripe.fill.solid()
    stripe.fill.fore_color.rgb = RGBColor.from_string(TEAL)
    stripe.line.fill.background()
    title_shape = slide.shapes.title
    title_shape.left, title_shape.top = Inches(0.55), Inches(0.62)
    title_shape.width, title_shape.height = Inches(12.1), Inches(0.85)
    title_shape.text = title
    paragraph = title_shape.text_frame.paragraphs[0]
    paragraph.font.name, paragraph.font.size = "Arial", Pt(27)
    paragraph.font.bold = True
    paragraph.font.color.rgb = RGBColor.from_string(INK)
    text_box(
        slide,
        0.58,
        0.17,
        11.5,
        0.3,
        HEADER,
        10,
        TEAL,
        True,
    )
    text_box(
        slide,
        0.58,
        7.03,
        10.8,
        0.3,
        COURSE_FORMAT,
        10,
        MUTED,
    )
    text_box(slide, 12.0, 7.0, 0.7, 0.3, f"S{number}", 11, TEAL, True)
    return slide


def content():
    return json.loads((HERE / "slides.json").read_text())


def definitions():
    """Load the shared slide content, including gate dates and measured testing results."""
    return content()["slides"]


def build(output: Path, diagram: Path):
    deck = Presentation()
    deck.core_properties.author = "Group 12"
    deck.core_properties.last_modified_by = "Group 12"
    deck.core_properties.subject = "IT314 Software Engineering, Autumn 2026-27; " + COURSE_FORMAT
    deck.slide_width, deck.slide_height = Inches(13.333), Inches(7.5)
    data = content()
    for number, item in enumerate(data["slides"], 1):
        slide = base_slide(deck, number, item["title"])
        kind, lines, tag = item["kind"], item["lines"], f"S{number}"
        if kind == "title":
            text_box(slide, 0.72, 1.55, 11.9, 1.0, lines[0], 50, TEAL, True, tag)
            text_box(slide, 0.77, 2.7, 11.6, 0.7, lines[1], 28, INK, False, tag)
            text_box(slide, 0.77, 3.55, 11.6, 0.5, lines[2], 20, MUTED, False, tag)
            members = data["members"]
            half = math.ceil(len(members) / 2)
            for column, names in enumerate((members[:half], members[half:])):
                text_box(
                    slide,
                    0.77 + column * 5.9,
                    4.35,
                    5.7,
                    2.5,
                    "\n".join(names),
                    16,
                    INK,
                    False,
                    tag,
                )
        elif kind == "assignments":
            text_box(slide, 0.65, 1.38, 11.8, 0.4, lines[0], 15, MUTED, False, tag)
            for i, row in enumerate(data["assignments"]):
                y = 1.85 + i * 0.5
                text_box(slide, 0.65, y, 2.75, 0.43, row[0], 15, TEAL, True, tag)
                text_box(slide, 3.40, y, 2.25, 0.43, row[1], 15, MUTED, False, tag)
                text_box(slide, 5.65, y, 4.6, 0.43, row[2], 15, INK, False, tag)
                text_box(slide, 10.25, y, 2.5, 0.43, row[3], 14, MUTED, False, tag)
        elif kind == "diagram":
            slide.shapes.add_picture(str(diagram), Inches(0.6), Inches(1.6), height=Inches(5.2))
            text_box(slide, 7.3, 1.85, 5.2, 4.9, "\n\n".join(lines), 16, INK, False, tag)
        elif kind == "rating":
            text_box(slide, 0.85, 2.2, 11.6, 1.5, lines[0], 44, TEAL, True, tag)
            text_box(slide, 0.85, 4.4, 11.6, 1.0, lines[1], 24, MUTED, False, tag)
        else:
            step = min(1.0, 5.0 / len(lines))
            size = 27 if kind == "bullets" and len(lines) <= 5 else 24
            for i, line in enumerate(lines):
                text_box(
                    slide, 0.85, 1.85 + i * step, 11.6, step - 0.12, line, size, INK, False, tag
                )
        slide.notes_slide.notes_text_frame.text = item["notes"]
    assert sum(item["target_seconds"] for item in definitions()) == 300
    assert all(
        line.endswith(PLACEHOLDER) or line[-1].isdigit() for line in definitions()[8]["lines"]
    )
    assert len(definitions()[8]["lines"]) == 6, "S9 rates six artefacts"
    assert definitions()[9]["lines"][0] in (PLACEHOLDER,) or "/10" in definitions()[9]["lines"][0]
    assert len(data["members"]) == 10 and len(data["assignments"]) == 10
    deck.save(output)
    reloaded = Presentation(output)
    titles = [slide.shapes.title.text for slide in reloaded.slides]
    assert titles == TITLES, titles
    assert all(slide.notes_slide.notes_text_frame.text for slide in reloaded.slides)
    print(f"PPTX reload: {len(titles)} slides; titles in order; speaker notes present")
    for warning in OVERFLOW:
        print("Overflow warning: " + warning)
    print(f"Overflow check: {len(OVERFLOW)} warnings")
    print("Target slot: 300 seconds planned; rehearsal not run")
    print("Course order: " + COURSE_FORMAT + "; all 10 members present")
    print("Slide titles: " + " | ".join(titles))


def write_html(path: Path, diagram: Path):
    sections = []
    for number, item in enumerate(definitions(), 1):
        body = "".join(f"<p>{html.escape(line)}</p>" for line in item["lines"])
        if item["kind"] == "assignments":
            body = (
                "<table>"
                + "".join(
                    "<tr>" + "".join(f"<td>{html.escape(c)}</td>" for c in row) + "</tr>"
                    for row in content()["assignments"]
                )
                + "</table>"
            )
        if item["kind"] == "title":
            body += (
                "<p class='members'>" + " · ".join(map(html.escape, content()["members"])) + "</p>"
            )
        if item["kind"] == "diagram":
            body = (
                f'<img class="diagram" src="{diagram.as_uri()}" alt="Use case diagram from requirements">'
                + body
            )
        sections.append(
            f"<section data-kind='{item['kind']}'><small>{html.escape(HEADER)} · S{number}</small><h1>{html.escape(item['title'])}</h1><article>{body}</article><footer>Autumn 2026-27 · {COURSE_FORMAT}</footer></section>"
        )
    path.write_text(
        """<!doctype html><meta charset="utf-8"><title>Group 12 course slides</title><style>
@page {size:13.333in 7.5in;margin:0}*{box-sizing:border-box}body{margin:0;background:#FAFAF9;color:#16302E;font:24pt Arial,sans-serif}section{height:7.5in;width:13.333in;padding:.35in .6in;border-left:.16in solid #0F766E;position:relative;break-after:page}section:last-child{break-after:auto}small{font-size:10pt;color:#0F766E}h1{font-size:27pt;margin:.22in 0 .35in}article p{margin:.22in 0 .4in}table{border-collapse:collapse;width:100%;font-size:16pt}td{padding:.13in .04in;border-bottom:1px solid #deded9}td:first-child{color:#0F766E;font-weight:bold}td:last-child{font-size:15pt;color:#57534E}.diagram{height:5.05in;max-width:6.5in;object-fit:contain;float:left;margin-right:.35in}section[data-kind="diagram"] article p{font-size:18pt;margin:.12in 0 .25in}section[data-kind="title"] article p:first-child{font-size:56pt;color:#0F766E;font-weight:bold}section[data-kind="rating"] article p:first-child{font-size:44pt;color:#0F766E}.members{font-size:15pt}footer{position:absolute;bottom:.25in;font-size:10pt;color:#57534E}</style>"""
        + "".join(sections)
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=HERE / "Group12-IT314-slides.pptx")
    parser.add_argument("--html", type=Path)
    parser.add_argument("--reuse-diagram", action="store_true")
    args = parser.parse_args()
    diagram = HERE / "use-cases-focus.png" if args.reuse_diagram else render_use_cases()
    build(args.output, diagram)
    if args.html:
        write_html(args.html.resolve(), diagram.resolve())


if __name__ == "__main__":
    main()
