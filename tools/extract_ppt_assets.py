#!/usr/bin/env python3
"""Build browser-ready Asset Finder libraries from their original sources.

X-style presentations store their icons as embedded SVG files.  This script
extracts those vector sources rather than rasterising slides, removing only a
full-canvas white/transparent placeholder rectangle when one exists.  The
Flags presentations already embed PNG assets, which are copied out unchanged.

Office Icons is supplied as a single SVG plus a Sketch file.  The Sketch slices
provide the original icon names and exact 44px export frames, so the SVG can be
split into faithful, individually named vectors rather than rasterised crops.

The generated indexes use paths relative to the repository root so the HTML
application can load one consolidated manifest.
"""

from __future__ import annotations

import json
import base64
import plistlib
import posixpath
import re
import shutil
import sqlite3
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path
from typing import Iterable
from xml.etree import ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
X_DIR = ROOT / "X-style-Icons"
FLAGS_DIR = ROOT / "Flags"
STANDARD_DIR = ROOT / "standar-style-Icons"
OFFICE_DIR = ROOT / "office-icons"
LINEKING_DIR = ROOT / "lineking-freebie"

X_OUTPUT = X_DIR / "svg"
FLAGS_OUTPUT = FLAGS_DIR / "png"
OFFICE_OUTPUT = OFFICE_DIR / "svg"
LINEKING_SVG_DIR = LINEKING_DIR / "SVG"
# Do not use a lower-case "svg" output folder here: macOS commonly treats it
# as the same directory as the supplied "SVG" source folder.
LINEKING_OUTPUT = LINEKING_DIR / "processed-svg"

DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/main"
PRESENTATION_NS = "http://schemas.openxmlformats.org/presentationml/2006/main"
REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PACKAGE_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
SVG_NS = "http://www.w3.org/2000/svg"
# The original Office SVG includes a 96px export margin before the Sketch
# artboard.  Slice frames are stored relative to that artboard.
OFFICE_SVG_EXPORT_OFFSET = (96.0, 96.0)
# A Sketch slice marks the nominal 44px cell, while several stroked outlines
# intentionally extend a few pixels beyond it. Keep a transparent safety
# margin so those strokes are never clipped in the library or after export.
OFFICE_ICON_PADDING = 10.0

NS = {
    "a": DRAWING_NS,
    "p": PRESENTATION_NS,
    "r": REL_NS,
    "asvg": "http://schemas.microsoft.com/office/drawing/2016/SVG/main",
}
R_EMBED = f"{{{REL_NS}}}embed"


def slide_number(member: str) -> int:
    match = re.search(r"slide(\d+)\.xml$", member)
    if not match:
        raise ValueError(f"Not a slide member: {member}")
    return int(match.group(1))


def sorted_slides(archive: zipfile.ZipFile) -> list[str]:
    return sorted(
        [name for name in archive.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", name)],
        key=slide_number,
    )


def rel_member(slide_member: str) -> str:
    parent = posixpath.dirname(slide_member)
    stem = posixpath.basename(slide_member)
    return posixpath.join(parent, "_rels", f"{stem}.rels")


def relationships(archive: zipfile.ZipFile, slide_member: str) -> dict[str, str]:
    member = rel_member(slide_member)
    if member not in archive.namelist():
        return {}
    root = ET.fromstring(archive.read(member))
    base = posixpath.dirname(slide_member)
    return {
        relation.attrib["Id"]: posixpath.normpath(posixpath.join(base, relation.attrib["Target"]))
        for relation in root.findall(f"{{{PACKAGE_REL_NS}}}Relationship")
    }


def clean_text(text: str | None) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def slide_text(root: ET.Element) -> list[str]:
    text: list[str] = []
    for shape in root.findall(".//p:sp", NS):
        value = clean_text(" ".join(node.text or "" for node in shape.findall(".//a:t", NS)))
        if value and value not in text:
            text.append(value)
    return text


def slug(value: str) -> str:
    normalised = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", normalised.lower())).strip("-") or "asset"


def category_name(stem: str) -> str:
    return stem.replace("_", " ").replace("Buildings Infrastructures", "Buildings & Infrastructures")


def svg_canvas(root: ET.Element) -> tuple[float, float] | None:
    view_box = (root.get("viewBox") or "").replace(",", " ").split()
    if len(view_box) == 4:
        try:
            return float(view_box[2]), float(view_box[3])
        except ValueError:
            return None
    try:
        return float(str(root.get("width", "")).replace("px", "")), float(
            str(root.get("height", "")).replace("px", "")
        )
    except ValueError:
        return None


def style_value(element: ET.Element, key: str) -> str:
    if element.get(key):
        return element.get(key, "").strip().lower()
    values = {}
    for item in (element.get("style") or "").split(";"):
        if ":" in item:
            name, value = item.split(":", 1)
            values[name.strip().lower()] = value.strip().lower()
    return values.get(key, "")


def as_number(value: str | None, default: float | None = None) -> float | None:
    if value is None:
        return default
    match = re.match(r"^-?(?:\d+(?:\.\d*)?|\.\d+)", value.strip())
    return float(match.group(0)) if match else default


def is_placeholder_rect(rect: ET.Element, canvas: tuple[float, float] | None) -> bool:
    """Identify the PPT selection/background rectangle without touching artwork."""
    if canvas is None:
        return False
    width, height = canvas
    x = as_number(rect.get("x"), 0.0)
    y = as_number(rect.get("y"), 0.0)
    rect_width = as_number(rect.get("width"))
    rect_height = as_number(rect.get("height"))
    if None in (x, y, rect_width, rect_height):
        return False
    tolerance = 0.01
    fills_canvas = (
        abs(x) <= tolerance
        and abs(y) <= tolerance
        and abs(rect_width - width) <= tolerance
        and abs(rect_height - height) <= tolerance
    )
    if not fills_canvas:
        return False

    fill = style_value(rect, "fill")
    fill_opacity = style_value(rect, "fill-opacity")
    opacity = style_value(rect, "opacity")
    stroke = style_value(rect, "stroke")
    stroke_visible = stroke not in ("", "none", "transparent")
    transparent = fill in ("", "none", "transparent") or fill_opacity in ("0", "0.0") or opacity in ("0", "0.0")
    white_background = fill in ("#fff", "#ffffff", "white") and not stroke_visible
    return (transparent and not stroke_visible) or white_background


def strip_placeholder_rectangles(svg_bytes: bytes) -> tuple[bytes, int]:
    root = ET.fromstring(svg_bytes)
    canvas = svg_canvas(root)
    removed = 0
    protected_tags = {
        f"{{{SVG_NS}}}defs",
        f"{{{SVG_NS}}}clipPath",
        f"{{{SVG_NS}}}mask",
        f"{{{SVG_NS}}}pattern",
        f"{{{SVG_NS}}}marker",
        f"{{{SVG_NS}}}symbol",
    }

    def prune(parent: ET.Element, protected: bool = False) -> None:
        nonlocal removed
        for child in list(parent):
            child_protected = protected or child.tag in protected_tags
            if child.tag == f"{{{SVG_NS}}}rect" and not child_protected and is_placeholder_rect(child, canvas):
                parent.remove(child)
                removed += 1
                continue
            prune(child, child_protected)

    prune(root)
    if not removed:
        return svg_bytes, 0
    ET.register_namespace("", SVG_NS)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True), removed


def safe_write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def write_json(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_javascript_index(path: Path, payload: object) -> None:
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    path.write_text(f"window.ASSET_INDEX = Object.freeze({serialized});\n", encoding="utf-8")


def write_svg_content_bundle(path: Path, records: list[dict]) -> None:
    payload = {record["id"]: (ROOT / record["path"]).read_text(encoding="utf-8") for record in records}
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    path.write_text(
        f"window.ASSET_SVG_CONTENTS = Object.assign(window.ASSET_SVG_CONTENTS || {{}}, {serialized});\n",
        encoding="utf-8",
    )


def write_png_content_bundle(path: Path, records: list[dict]) -> None:
    payload = {
        record["id"]: "data:image/png;base64," + base64.b64encode((ROOT / record["path"]).read_bytes()).decode("ascii")
        for record in records
    }
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    path.write_text(
        f"window.ASSET_PNG_CONTENTS = Object.assign(window.ASSET_PNG_CONTENTS || {{}}, {serialized});\n",
        encoding="utf-8",
    )


def x_source_name(category: str, slide: int) -> tuple[str, str]:
    # The X-style decks expose only generic PowerPoint object names ("Graphic 2")
    # and no per-icon alt text. Preserve provenance rather than inventing a name.
    return category, "source_name_missing_in_pptx"


def extract_x_svgs() -> tuple[list[dict], Counter, list[dict]]:
    if X_OUTPUT.exists():
        shutil.rmtree(X_OUTPUT)
    X_OUTPUT.mkdir(parents=True)

    records: list[dict] = []
    report = Counter()
    missing_name_records: list[dict] = []

    for pptx_path in sorted(X_DIR.glob("*.pptx")):
        category = category_name(pptx_path.stem)
        with zipfile.ZipFile(pptx_path) as archive:
            for slide_member in sorted_slides(archive):
                slide = slide_number(slide_member)
                root = ET.fromstring(archive.read(slide_member))
                rels = relationships(archive, slide_member)
                svg_refs = []
                for svg_blip in root.findall(".//asvg:svgBlip", NS):
                    rel_id = svg_blip.get(R_EMBED)
                    member = rels.get(rel_id or "")
                    if member and member.lower().endswith(".svg"):
                        svg_refs.append(member)

                for index, source_member in enumerate(dict.fromkeys(svg_refs), start=1):
                    source_svg = archive.read(source_member)
                    cleaned_svg, rectangles_removed = strip_placeholder_rectangles(source_svg)
                    suffix = f"-{index}" if len(svg_refs) > 1 else ""
                    output_name = f"{slug(category)}--slide-{slide:03d}{suffix}.svg"
                    output_path = X_OUTPUT / output_name
                    safe_write(output_path, cleaned_svg)

                    name, name_status = x_source_name(category, slide)
                    record = {
                        "id": f"x-style--{slug(category)}--slide-{slide:03d}{suffix}",
                        "name": name,
                        "aliases": [category, pptx_path.name, f"slide {slide}"],
                        "group": "X Style",
                        "category": category,
                        "format": "svg",
                        "path": output_path.relative_to(ROOT).as_posix(),
                        "source_file": pptx_path.relative_to(ROOT).as_posix(),
                        "source_slide": slide,
                        "source_member": source_member,
                        "name_status": name_status,
                        "placeholder_rectangles_removed": rectangles_removed,
                    }
                    records.append(record)
                    missing_name_records.append(
                        {"id": record["id"], "source_file": record["source_file"], "source_slide": slide}
                    )
                    report["x_svg_exported"] += 1
                    report["x_placeholder_rectangles_removed"] += rectangles_removed

            if pptx_path.stem == "Navigation_Numberballs":
                records.extend(extract_numberballs(archive, pptx_path, report))

    write_json(X_DIR / "index.json", records)
    write_json(X_DIR / "source-name-gaps.json", missing_name_records)
    return records, report, missing_name_records


def extract_numberballs(archive: zipfile.ZipFile, pptx_path: Path, report: Counter) -> list[dict]:
    """Export native PPT ellipse/text number balls as standalone, clean SVGs."""
    records: list[dict] = []
    category = "Navigation Numberballs"
    for slide_member in sorted_slides(archive):
        slide = slide_number(slide_member)
        root = ET.fromstring(archive.read(slide_member))
        labels = [clean_text(node.text) for node in root.findall(".//a:t", NS) if clean_text(node.text)]
        if len(labels) != 1 or not labels[0].isdigit():
            continue
        number = labels[0]
        output_path = X_OUTPUT / f"navigation-numberballs--{number}.svg"
        svg = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Number {number}">
  <circle cx="64" cy="64" r="56" fill="#111111"/>
  <text x="64" y="64" fill="#ffffff" font-family="Arial, sans-serif" font-size="56" font-weight="700" text-anchor="middle" dominant-baseline="central">{number}</text>
</svg>
'''.encode("utf-8")
        safe_write(output_path, svg)
        records.append(
            {
                "id": f"x-style--navigation-numberballs--{number}",
                "name": f"Number {number}",
                "aliases": [f"number ball {number}", number, "Navigation Numberballs"],
                "group": "X Style",
                "category": category,
                "format": "svg",
                "path": output_path.relative_to(ROOT).as_posix(),
                "source_file": pptx_path.relative_to(ROOT).as_posix(),
                "source_slide": slide,
                "source_member": "native PowerPoint ellipse and text",
                "name_status": "source_text_present_in_pptx",
                "placeholder_rectangles_removed": 0,
            }
        )
        report["x_numberballs_exported"] += 1
    return records


def eligible_flag_labels(values: Iterable[str]) -> list[str]:
    result: list[str] = []
    for value in values:
        text = clean_text(value)
        low = text.lower()
        if not text or low in {"agenda", "logo"} or low.startswith("since ") or re.fullmatch(r"\d{4}(?:[–-]\d{4})?", text):
            continue
        if text not in result:
            result.append(text)
    return result


def extract_flag_images() -> tuple[list[dict], Counter]:
    if FLAGS_OUTPUT.exists():
        shutil.rmtree(FLAGS_OUTPUT)
    FLAGS_OUTPUT.mkdir(parents=True)

    records: list[dict] = []
    report = Counter()
    for pptx_path in sorted(FLAGS_DIR.glob("*.pptx")):
        deck_group = "Organization Flags" if "II" in pptx_path.stem else "Country Flags"
        with zipfile.ZipFile(pptx_path) as archive:
            for slide_member in sorted_slides(archive):
                slide = slide_number(slide_member)
                root = ET.fromstring(archive.read(slide_member))
                rels = relationships(archive, slide_member)
                png_refs: list[str] = []
                for picture in root.findall(".//p:pic", NS):
                    blip = picture.find(".//a:blip", NS)
                    rel_id = blip.get(R_EMBED) if blip is not None else None
                    member = rels.get(rel_id or "")
                    if member and member.lower().endswith(".png"):
                        png_refs.append(member)
                png_refs = list(dict.fromkeys(png_refs))
                if not png_refs:
                    continue

                all_text = slide_text(root)
                labels = eligible_flag_labels(all_text)
                for index, source_member in enumerate(png_refs):
                    name = labels[index] if index < len(labels) else labels[0] if labels else f"Flag slide {slide}"
                    suffix = f"-{index + 1}" if len(png_refs) > 1 else ""
                    output_path = FLAGS_OUTPUT / f"{slug(pptx_path.stem)}--slide-{slide:03d}--{slug(name)}{suffix}.png"
                    safe_write(output_path, archive.read(source_member))
                    records.append(
                        {
                            "id": f"flags--{slug(pptx_path.stem)}--slide-{slide:03d}{suffix}",
                            "name": name,
                            "aliases": all_text,
                            "group": "Flags",
                            "category": deck_group,
                            "format": "png",
                            "path": output_path.relative_to(ROOT).as_posix(),
                            "source_file": pptx_path.relative_to(ROOT).as_posix(),
                            "source_slide": slide,
                            "source_member": source_member,
                            "name_status": "source_text_present_in_pptx",
                        }
                    )
                    report["flag_png_exported"] += 1
    write_json(FLAGS_DIR / "index.json", records)
    return records, report


def sketch_value(objects: list[object], value: object) -> object:
    """Resolve one NSKeyedArchiver UID from the legacy Sketch database."""
    if isinstance(value, plistlib.UID):
        return objects[value.data]
    return value


def sketch_slice_frames() -> list[tuple[str, float, float, float, float]]:
    """Read original names and export frames from the Office Sketch source."""
    sketch_path = OFFICE_DIR / "Office_icons.sketch"
    with sqlite3.connect(f"file:{sketch_path}?mode=ro", uri=True) as connection:
        row = connection.execute("SELECT value FROM payload WHERE name = 'main'").fetchone()
    if row is None:
        raise ValueError("Office Sketch source does not contain a main payload")

    archive = plistlib.loads(row[0])
    objects: list[object] = archive["$objects"]
    frames: list[tuple[str, float, float, float, float]] = []
    for object_value in objects:
        if not isinstance(object_value, dict):
            continue
        class_value = sketch_value(objects, object_value.get("$class"))
        if not isinstance(class_value, dict) or class_value.get("$classname") != "MSSliceLayer":
            continue
        raw_name = sketch_value(objects, object_value.get("name"))
        frame = sketch_value(objects, object_value.get("frame"))
        if not isinstance(raw_name, str) or not isinstance(frame, dict):
            continue
        try:
            frames.append(
                (
                    raw_name.strip(),
                    float(frame["x"]),
                    float(frame["y"]),
                    float(frame["width"]),
                    float(frame["height"]),
                )
            )
        except (KeyError, TypeError, ValueError):
            continue
    if not frames:
        raise ValueError("No Office icon slices were found in the Sketch source")
    return sorted(frames, key=lambda item: (-item[2], item[1], item[0]))


def pretty_icon_name(raw_name: str) -> str:
    """Make concise display names while retaining the exact source name as an alias."""
    special = {
        "coffe": "Coffee",
        "microvawe": "Microwave",
        "pc": "PC",
        "pc&phone": "PC and Phone",
        "mic": "Microphone",
        "imac": "iMac",
        "youtube": "YouTube",
        "linkedin": "LinkedIn",
        "googleplus": "Google Plus",
    }
    key = raw_name.strip().lower()
    if key in special:
        return special[key]
    return " ".join(part.capitalize() for part in re.split(r"[_-]+", key) if part)


def split_office_svg(source_svg: bytes, frame: tuple[str, float, float, float, float]) -> bytes:
    """Return one clipped vector viewport for an original Office Sketch slice."""
    _, x, y, width, height = frame
    root = ET.fromstring(source_svg)
    offset_x, offset_y = OFFICE_SVG_EXPORT_OFFSET
    padded_width = width + OFFICE_ICON_PADDING * 2
    padded_height = height + OFFICE_ICON_PADDING * 2
    root.set("width", f"{padded_width:g}")
    root.set("height", f"{padded_height:g}")
    root.set(
        "viewBox",
        f"{x + offset_x - OFFICE_ICON_PADDING:g} {y + offset_y - OFFICE_ICON_PADDING:g} {padded_width:g} {padded_height:g}",
    )
    root.set("overflow", "hidden")
    root.attrib.pop("x", None)
    root.attrib.pop("y", None)
    ET.register_namespace("", SVG_NS)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def extract_office_icons() -> tuple[list[dict], Counter]:
    """Split the original Office SVG using its named Sketch export slices."""
    if OFFICE_OUTPUT.exists():
        shutil.rmtree(OFFICE_OUTPUT)
    OFFICE_OUTPUT.mkdir(parents=True)

    source_path = OFFICE_DIR / "Office_icons.svg"
    source_svg = source_path.read_bytes()
    records: list[dict] = []
    report = Counter()
    used_stems: set[str] = set()
    for raw_name, x, y, width, height in sketch_slice_frames():
        output_stem = slug(raw_name)
        if output_stem in used_stems:
            raise ValueError(f"Duplicate Office icon name: {raw_name}")
        used_stems.add(output_stem)
        output_path = OFFICE_OUTPUT / f"{output_stem}.svg"
        safe_write(output_path, split_office_svg(source_svg, (raw_name, x, y, width, height)))
        record = {
            "id": f"office--{output_stem}",
            "name": pretty_icon_name(raw_name),
            "aliases": [raw_name, "Office Icons", "office"],
            "group": "Office",
            "category": "Office",
            "format": "svg",
            "path": output_path.relative_to(ROOT).as_posix(),
            "source_file": source_path.relative_to(ROOT).as_posix(),
            "source_slice": raw_name,
            "source_coordinates": {"x": x, "y": y, "width": width, "height": height},
            "name_status": "source_name_present_in_sketch",
        }
        records.append(record)
        report["office_svg_exported"] += 1
    write_json(OFFICE_DIR / "index.json", records)
    return records, report


def extract_lineking_icons() -> tuple[list[dict], Counter]:
    """Prepare standalone lineking SVGs for a consistent light UI preview."""
    if LINEKING_OUTPUT.exists():
        shutil.rmtree(LINEKING_OUTPUT)
    LINEKING_OUTPUT.mkdir(parents=True)
    records: list[dict] = []
    report = Counter()
    for source_path in sorted(LINEKING_SVG_DIR.glob("*.svg")):
        raw_name = source_path.stem
        output_stem = slug(raw_name)
        source_svg = source_path.read_text(encoding="utf-8")
        normalised_svg, replacements = re.subn(r"#(?:fff|ffffff)\b", "#444444", source_svg, flags=re.IGNORECASE)
        output_path = LINEKING_OUTPUT / f"{output_stem}.svg"
        output_path.write_text(normalised_svg, encoding="utf-8")
        records.append(
            {
                "id": f"lineking--{output_stem}",
                "name": pretty_icon_name(raw_name),
                "aliases": [raw_name, "lineking freebies", "lineking"],
                "group": "lineking",
                "category": "lineking",
                "format": "svg",
                "path": output_path.relative_to(ROOT).as_posix(),
                "source_file": source_path.relative_to(ROOT).as_posix(),
                "name_status": "source_name_present_in_filename",
            }
        )
        report["lineking_svg_indexed"] += 1
        report["lineking_white_colours_normalised"] += replacements
    if not records:
        raise ValueError("No lineking SVG files were found")
    write_json(LINEKING_DIR / "index.json", records)
    return records, report


def build_unified_index(
    x_records: list[dict], flag_records: list[dict], office_records: list[dict], lineking_records: list[dict]
) -> list[dict]:
    standard_records = json.loads((STANDARD_DIR / "index.json").read_text(encoding="utf-8"))
    unified_standard = [
        {
            "id": f"standard--{record['id']}",
            "name": record["name"],
            "aliases": [record["name"], record["category"]],
            "group": "Standard",
            "category": record["category"],
            "format": "svg",
            "path": f"standar-style-Icons/{record['svg']}",
            "source_file": record["source_pptx"],
            "source_slide": record["source_slide"],
            "name_status": "source_name_present_in_index",
            "content_bundle": "asset-svg-standard.js",
        }
        for record in standard_records
    ]
    unified_x = [{**record, "content_bundle": "asset-svg-x-style.js"} for record in x_records]
    unified_flags = [{**record, "content_bundle": "asset-png-flags.js"} for record in flag_records]
    unified_office = [{**record, "content_bundle": "asset-svg-office.js"} for record in office_records]
    unified_lineking = [{**record, "content_bundle": "asset-svg-lineking.js"} for record in lineking_records]
    return unified_standard + unified_x + unified_flags + unified_office + unified_lineking


def main() -> None:
    x_records, x_report, name_gaps = extract_x_svgs()
    flag_records, flag_report = extract_flag_images()
    office_records, office_report = extract_office_icons()
    lineking_records, lineking_report = extract_lineking_icons()
    unified = build_unified_index(x_records, flag_records, office_records, lineking_records)
    write_json(ROOT / "asset-index.json", unified)
    write_javascript_index(ROOT / "asset-index.js", unified)
    write_svg_content_bundle(
        ROOT / "asset-svg-standard.js",
        [record for record in unified if record.get("content_bundle") == "asset-svg-standard.js"],
    )
    write_svg_content_bundle(
        ROOT / "asset-svg-x-style.js",
        [record for record in unified if record.get("content_bundle") == "asset-svg-x-style.js"],
    )
    write_svg_content_bundle(
        ROOT / "asset-svg-office.js",
        [record for record in unified if record.get("content_bundle") == "asset-svg-office.js"],
    )
    write_svg_content_bundle(
        ROOT / "asset-svg-lineking.js",
        [record for record in unified if record.get("content_bundle") == "asset-svg-lineking.js"],
    )
    write_png_content_bundle(
        ROOT / "asset-png-flags.js",
        [record for record in unified if record.get("content_bundle") == "asset-png-flags.js"],
    )
    report = {
        "x_style": dict(x_report),
        "flags": dict(flag_report),
        "office": dict(office_report),
        "lineking": dict(lineking_report),
        "standard_style_records_included": len(unified)
        - len(x_records)
        - len(flag_records)
        - len(office_records)
        - len(lineking_records),
        "unified_asset_records": len(unified),
        "x_style_source_name_gaps": len(name_gaps),
        "notes": [
            "X-style SVG files are extracted from the original embedded SVG source, not rasterised from slides.",
            "Full-canvas white or transparent placeholder rectangles are removed only when they are not visible artwork.",
            "X-style decks do not expose per-icon semantic names in their PowerPoint object names or alt text; their provenance is retained in source-name-gaps.json.",
            "Flags are exported as the original embedded PNG data and retain slide text as name and aliases.",
            "Office icons are split from their original SVG using the named export slices in the supplied Sketch source.",
            "lineking icons use copies of the supplied standalone SVG files; white vector artwork is normalised to #444444 for visibility on the light interface.",
        ],
    }
    write_json(ROOT / "pptx-asset-export-report.json", report)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
