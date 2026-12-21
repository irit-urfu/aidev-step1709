"""Проверка связей проектных документов; не тест приложения или макетов."""
from pathlib import Path
import re
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
errors = []


def require(condition, message):
    if not condition:
        errors.append(message)


required = [
    "vision", "product", "spec", "design", "testing", "architecture",
    "agents", "tasks", "api", "data-model",
]
for name in required:
    require((ROOT / "docs" / (name + ".md")).is_file(), "Missing " + name)

files = list((ROOT / "docs").rglob("*.md")) + [
    path for path in (ROOT / "lab/lab6").glob("*.md") if path.name != "task.md"
] + [ROOT / "lab/lab6/images/README.md", ROOT / "AGENTS.md"]
for path in files:
    content = path.read_text(encoding="utf-8")
    for target in re.findall(r"\]\(([^)]+)\)", content):
        if target.startswith(("https://", "http://", "#")):
            continue
        local = target.split("#", 1)[0]
        require((path.parent / local).exists(), f"Broken link: {path.name}: {local}")

spec = (ROOT / "docs/spec.md").read_text(encoding="utf-8")
tasks = (ROOT / "docs/tasks.md").read_text(encoding="utf-8")
owners = {}
for line in spec.splitlines():
    if re.match(r"\| ФТ-\d+ \|", line):
        cols = [x.strip() for x in line.strip("|").split("|")]
        require(cols[3] == "подтверждено", "Unexpected FT status: " + cols[0])
        require(cols[0] not in owners, "Duplicate FT: " + cols[0])
        owners[cols[0]] = cols[4]
require(set(owners) == {f"ФТ-{n}" for n in range(1, 9)}, "FT coverage must be 1..8")
task_owners = {}
for line in tasks.splitlines():
    if re.match(r"\| Б-[1-4] ", line):
        cols = [x.strip() for x in line.strip("|").split("|")]
        block = re.match(r"Б-\d", cols[0]).group()
        for ft in re.findall(r"ФТ-\d+", cols[1]):
            require(ft not in task_owners, "Duplicate task FT: " + ft)
            task_owners[ft] = block
require(owners == task_owners, "Spec and task FT owners differ")

design = (ROOT / "docs/design.md").read_text(encoding="utf-8")
map_counts = {}
count_rows = {}
for line in design.splitlines():
    if re.match(r"\| Э-[1-4] [^|]", line):
        cols = [x.strip() for x in line.strip("|").split("|")]
        screen = re.match(r"Э-\d", cols[0]).group()
        map_counts[screen] = len(cols[4].split(" · "))
    elif re.match(r"\| Э-[1-4] \|", line):
        cols = [x.strip() for x in line.strip("|").split("|")]
        count_rows[cols[0]] = (int(cols[1]), int(cols[2]), int(cols[4]))
for screen, (states, phone, total) in count_rows.items():
    require(states == phone == map_counts.get(screen), "State count mismatch: " + screen)
    require(total == phone + 1, "Desktop count mismatch: " + screen)
    section = re.search(r"### 2\.[3-6] " + screen + r" .*?(?=\n###|\Z)", design, re.S)
    require(section is not None, "Missing state descriptions: " + screen)
    if section:
        require(len(re.findall(r"^- ", section.group(), re.M)) == states,
                "Description count mismatch: " + screen)
require(len(count_rows) == 4, "Four screens required")
require(sum(row[2] for row in count_rows.values()) == 27, "Expected 27 frames")


def luminance(hex_color):
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in rgb]
    return sum(v * weight for v, weight in zip(linear, (0.2126, 0.7152, 0.0722)))


minimum = 100.0
for foreground in ("#25251F", "#625F54"):
    for background in ("#F7F3EA", "#FFFFFF", "#E5ECDD", "#FAE9E5"):
        values = sorted((luminance(foreground), luminance(background)))
        ratio = (values[1] + 0.05) / (values[0] + 0.05)
        minimum = min(minimum, ratio)
        require(ratio >= 4.5, f"Text contrast below 4.5: {foreground}/{background}")
for foreground, background in (("#FFFFFF", "#315648"), ("#FFFFFF", "#A12B22"),
                               ("#A12B22", "#FAE9E5"), ("#A12B22", "#FFFFFF")):
    values = sorted((luminance(foreground), luminance(background)))
    ratio = (values[1] + 0.05) / (values[0] + 0.05)
    minimum = min(minimum, ratio)
    require(ratio >= 4.5, "Accent/error contrast below 4.5")

ET.parse(ROOT / "lab/lab6/images/logo.svg")
if errors:
    print("FAIL\n" + "\n".join(errors))
    raise SystemExit(1)
print(f"PASS: {len(files)} Markdown files; local Markdown links resolve.")
print("PASS: 8 functional requirements; one matching block owner per requirement.")
print("PASS: 4 screens; 23 phone states + 4 desktop frames = 27 frames specified.")
print(f"PASS: specified text color pairs >= 4.5:1; minimum {minimum:.2f}:1.")
print("PASS: logo SVG is well-formed XML.")
audit_path = ROOT / "lab/lab6/figma-audit.json"
if audit_path.exists():
    audit = json.loads(audit_path.read_text(encoding="utf-8-sig"))
    require(audit["frameCount"] == 27, "Figma audit must contain 27 frames")
    for frame in audit["frames"]:
        require(not frame["overflow"], "Figma overflow: " + frame["id"])
        require(not frame["overlaps"], "Figma overlap: " + frame["id"])
        require(not frame["images"], "Raster UI: " + frame["id"])
        require(not frame["badFonts"], "Font mismatch: " + frame["id"])
        require(frame["styledText"] == frame["textCount"], "Unstyled text: " + frame["id"])
    if errors:
        print("FAIL\n" + "\n".join(errors))
        raise SystemExit(1)
    print("PASS: saved Figma structural audit has 27 editable frames, no reported overflow/overlap/font drift.")
    before = list((ROOT / "lab/lab6/images/before").glob("*.png"))
    after = list((ROOT / "lab/lab6/images/after").glob("*.png"))
    print(f"PARTIAL: screenshots saved: {len(before)} before, {len(after)}/27 after; Figma MCP quota exhausted.")
print("NOT CHECKED: complete visual acceptance, teacher access, boundary renders, app code, CI, user metrics.")
