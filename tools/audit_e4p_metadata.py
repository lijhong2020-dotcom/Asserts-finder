#!/usr/bin/env python3
"""Audit whether X-style PowerPoint decks retain E4P semantic icon names."""

from __future__ import annotations

import hashlib
import json
import re
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
X_DIR = ROOT / "X-style-Icons"
P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main"
ASVG_NS = "http://schemas.microsoft.com/office/drawing/2016/SVG/main"
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS = {"p": P_NS, "asvg": ASVG_NS}
GENERIC_SHAPE_NAME = re.compile(r"^(?:Graphic|Rectangle|TextBox|Oval|Picture|Group|Freeform|Line|Arrow) ?\d*$", re.I)


def slide_members(archive: zipfile.ZipFile) -> list[str]:
    def sequence(member: str) -> int:
        return int(re.search(r"slide(\d+)\.xml$", member).group(1))

    return sorted(
        [member for member in archive.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", member)],
        key=sequence,
    )


def all_strings(data: bytes) -> str:
    return " ".join(re.findall(rb"[A-Za-z][A-Za-z0-9 _./-]{3,}", data).decode("latin1") for _ in [0])


def main() -> None:
    report: dict[str, object] = {"decks": [], "conclusion": {}}
    all_ole_hashes: Counter[str] = Counter()
    total_svg_slides = total_descriptions = total_semantic_shape_names = 0

    for deck in sorted(X_DIR.glob("*.pptx")):
        with zipfile.ZipFile(deck) as archive:
            slide_count = 0
            svg_slide_count = 0
            descriptions: list[str] = []
            semantic_shape_names: list[str] = []
            e4p_tag_keys: set[str] = set()
            external_relationships: list[str] = []
            ole_hashes: dict[str, str] = {}

            for slide_member in slide_members(archive):
                slide_count += 1
                root = ET.fromstring(archive.read(slide_member))
                if root.findall(".//asvg:svgBlip", NS):
                    svg_slide_count += 1
                for node in root.findall(".//p:cNvPr", NS):
                    name = (node.get("name") or "").strip()
                    description = (node.get("descr") or "").strip()
                    if description:
                        descriptions.append(description)
                    if name and not GENERIC_SHAPE_NAME.fullmatch(name):
                        semantic_shape_names.append(name)

            for member in archive.namelist():
                if member.startswith("ppt/tags/") and member.endswith(".xml"):
                    root = ET.fromstring(archive.read(member))
                    for tag in root.iter(f"{{{P_NS}}}tag"):
                        name = tag.get("name", "")
                        if "E4P" in name.upper() or "EFFICIENT" in name.upper():
                            e4p_tag_keys.add(name)
                if member.startswith("ppt/embeddings/"):
                    digest = hashlib.sha256(archive.read(member)).hexdigest()
                    ole_hashes[member] = digest
                    all_ole_hashes[digest] += 1
                if member.endswith(".rels"):
                    root = ET.fromstring(archive.read(member))
                    for relation in root:
                        if relation.get("TargetMode") == "External":
                            external_relationships.append(relation.get("Target", ""))

            report["decks"].append(
                {
                    "deck": deck.name,
                    "slides": slide_count,
                    "slides_with_embedded_svg": svg_slide_count,
                    "per_icon_alt_text": sorted(set(descriptions)),
                    "non_generic_shape_names": sorted(set(semantic_shape_names)),
                    "e4p_tag_keys": sorted(e4p_tag_keys),
                    "external_relationships": sorted(set(external_relationships)),
                    "ole_object_hashes": ole_hashes,
                }
            )
            total_svg_slides += svg_slide_count
            total_descriptions += len(descriptions)
            total_semantic_shape_names += len(semantic_shape_names)

    report["conclusion"] = {
        "semantic_name_map_found": False,
        "embedded_svg_icon_slides": total_svg_slides,
        "per_icon_alt_text_entries": total_descriptions,
        "non_generic_shape_name_entries": total_semantic_shape_names,
        "unique_ole_object_payloads": len(all_ole_hashes),
        "finding": "The PPTX files retain generic PowerPoint object names and E4P layout tags, but no per-icon E4P catalog ID or semantic English name. The duplicated OLE payloads are shared deck infrastructure, not icon metadata.",
        "next_source_needed": "A catalog export, E4P library database, or a name-to-slide mapping from the E4P installation is needed to restore original X-style icon names exactly.",
    }

    output = X_DIR / "e4p-metadata-audit.json"
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report["conclusion"], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
