#!/usr/bin/env python3
"""Add generated semantic names, tags, and concepts for icon search.

This script keeps the source asset name as provenance and writes a generated
metadata layer beside it. User-added tags live in Supabase/localStorage and are
not touched here.
"""

from __future__ import annotations

import importlib.util
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BASE_TAG_SCRIPT = ROOT / "tools" / "add_chinese_asset_tags.py"


def load_base_tag_module():
    spec = importlib.util.spec_from_file_location("asset_base_tags", BASE_TAG_SCRIPT)
    if spec is None or spec.loader is None:
        raise RuntimeError("Could not load base tag module.")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


base_tags = load_base_tag_module()


EXTRA_WORD_ZH = {
    "accelerate": "加速",
    "acceleration": "加速",
    "align": "对齐",
    "anchor": "锚点",
    "api": "接口",
    "asian": "亚洲",
    "automation": "自动化",
    "benchmark": "基准",
    "benchmarks": "基准",
    "big": "大",
    "broken": "破损",
    "capitol": "议会大厦",
    "castle": "城堡",
    "centralized": "集中式",
    "city": "城市",
    "clarity": "清晰",
    "concept": "概念",
    "continuous": "持续",
    "corporate": "企业",
    "countdown": "倒计时",
    "curve": "曲线",
    "delivery": "交付",
    "duration": "周期",
    "elasticity": "弹性",
    "emissions": "排放",
    "exhibition": "展览",
    "exhibitions": "展览",
    "farm": "农场",
    "forward": "前进",
    "full": "完整",
    "gantt": "甘特图",
    "hierarchy": "层级",
    "historical": "历史",
    "hourglass": "沙漏",
    "hotel": "酒店",
    "house": "房屋",
    "hub": "枢纽",
    "increase": "上升",
    "integration": "整合",
    "kpi": "指标",
    "layer": "图层",
    "layers": "图层",
    "lighthouse": "灯塔",
    "logistics": "物流",
    "long": "长期",
    "mid": "中期",
    "milestone": "里程碑",
    "models": "模型",
    "moving": "移动",
    "museum": "博物馆",
    "museums": "博物馆",
    "outsourced": "外包",
    "portfolio": "组合",
    "priority": "优先级",
    "puzzle": "拼图",
    "pyramid": "金字塔",
    "relative": "相对",
    "replace": "替换",
    "roadmap": "路线图",
    "schedule": "日程",
    "sequence": "顺序",
    "short": "短期",
    "simplicity": "简洁",
    "stack": "堆叠",
    "synergies": "协同",
    "temple": "寺庙",
    "term": "周期",
    "timeline": "时间线",
    "timer": "计时器",
    "trend": "趋势",
    "trending": "趋势",
    "upward": "向上",
    "venn": "维恩图",
    "vertical": "垂直",
    "volatility": "波动",
    "volume": "规模",
    "waiting": "等待",
    "workflow": "工作流",
}

PHRASE_ZH = {
    **base_tags.PHRASE_ZH,
    "gantt chart": "甘特图",
    "time management": "时间管理",
    "time money": "时间成本",
    "time cost": "时间成本",
    "stop watch": "秒表",
    "stopwatch": "秒表",
    "real time": "实时",
    "full term": "完整周期",
    "long term": "长期",
    "mid term": "中期",
    "short term": "短期",
    "process optimization": "流程优化",
    "business process": "业务流程",
    "business optimization": "业务优化",
    "project plan": "项目计划",
    "next step": "下一步",
    "fast forward": "快进加速",
    "network hub": "节点连接",
    "layer stack": "层级堆叠",
    "idea automation": "创意自动化",
    "curved path": "转向路径",
    "down arrow": "向下箭头",
    "up arrow": "向上箭头",
    "right arrow": "右箭头",
}

WORD_ZH = {**base_tags.WORD_ZH, **EXTRA_WORD_ZH}

FILLER_WORDS = {
    "and",
    "or",
    "of",
    "our",
    "to",
    "the",
    "a",
    "an",
    "in",
    "for",
    "with",
    "relative",
    "er",
}

CATEGORY_CONCEPTS = {
    "Analytics": (["analytics", "data", "chart", "metric", "insight"], ["分析", "数据", "图表", "指标", "洞察"]),
    "Buildings": (["building", "infrastructure", "place", "facility"], ["建筑", "基建", "场所", "设施"]),
    "Buildings & Infrastructures": (["building", "infrastructure", "place", "facility"], ["建筑", "基建", "场所", "设施"]),
    "Business": (["business", "strategy", "operation", "workflow"], ["商务", "战略", "运营", "工作流"]),
    "Consumer": (["consumer", "product", "retail", "lifestyle"], ["消费", "产品", "零售", "生活方式"]),
    "Energy": (["energy", "power", "sustainability", "efficiency"], ["能源", "电力", "可持续", "效率"]),
    "Finance": (["finance", "money", "banking", "investment"], ["金融", "金钱", "银行", "投资"]),
    "Food": (["food", "beverage", "restaurant", "consumer"], ["食品", "饮料", "餐饮", "消费"]),
    "Food and Beverages": (["food", "beverage", "restaurant", "consumer"], ["食品", "饮料", "餐饮", "消费"]),
    "Hands": (["hand", "gesture", "touch", "interaction"], ["手势", "动作", "触控", "交互"]),
    "Healthcare": (["healthcare", "medical", "hospital", "wellness"], ["医疗", "健康", "医院", "护理"]),
    "Industrial": (["industry", "factory", "manufacturing", "operations"], ["工业", "工厂", "制造", "运营"]),
    "Industry": (["industry", "factory", "manufacturing", "operations"], ["工业", "工厂", "制造", "运营"]),
    "Mining": (["mining", "resources", "industry"], ["采矿", "资源", "工业"]),
    "Miscellaneous": (["general", "symbol", "concept"], ["通用", "符号", "概念"]),
    "Nature": (["nature", "environment", "sustainability"], ["自然", "环境", "可持续"]),
    "Navigation Numberballs": (["number", "navigation", "step", "sequence"], ["数字", "导航", "步骤", "顺序"]),
    "Office": (["office", "work", "workspace"], ["办公", "工作", "工作空间"]),
    "People": (["people", "person", "role", "team"], ["人物", "角色", "团队"]),
    "Practice Areas": (["practice area", "strategy", "transformation", "globalization"], ["专业领域", "战略", "转型", "全球化"]),
    "Presentation": (["presentation", "slide", "communication"], ["演示", "幻灯片", "沟通"]),
    "Print Materials": (["print", "document", "calendar"], ["印刷", "文档", "日历"]),
    "Retail": (["retail", "store", "commerce", "shopping"], ["零售", "门店", "商业", "购物"]),
    "Sales and Marketing": (["sales", "marketing", "customer", "growth"], ["销售", "营销", "客户", "增长"]),
    "Strategy": (["strategy", "planning", "roadmap"], ["战略", "规划", "路线图"]),
    "Symbols": (["symbol", "sign", "marker"], ["符号", "标记", "标识"]),
    "Technology": (["technology", "digital", "data", "device"], ["科技", "数字化", "数据", "设备"]),
    "Technology Digital": (["technology", "digital", "data", "device"], ["科技", "数字化", "数据", "设备"]),
    "Tool": (["tool", "utility", "work"], ["工具", "实用", "工作"]),
    "Transportation": (["transportation", "logistics", "mobility", "delivery"], ["交通", "物流", "出行", "交付"]),
    "Travel and Tourism": (["travel", "tourism", "transportation"], ["旅行", "旅游", "交通"]),
}

CONCEPT_RULES = [
    ({"time", "clock", "calendar", "hourglass", "watch", "timer", "gantt", "schedule", "deadline", "term"}, ["time", "schedule", "deadline", "timeline"], ["时间", "排期", "截止日期", "时间线"]),
    ({"process", "workflow", "step", "steps", "flow", "optimization", "automation"}, ["process", "workflow", "efficiency", "optimization"], ["流程", "工作流", "效率", "优化"]),
    ({"chart", "data", "analytics", "metric", "kpi", "dashboard", "analysis"}, ["analytics", "data", "chart", "metric"], ["分析", "数据", "图表", "指标"]),
    ({"increase", "growth", "up", "upward", "trending"}, ["growth", "trend", "performance"], ["增长", "趋势", "绩效"]),
    ({"decrease", "down", "negative"}, ["decline", "risk", "trend"], ["下降", "风险", "趋势"]),
    ({"arrow", "arrows", "forward", "next", "direction", "path"}, ["navigation", "direction", "movement"], ["导航", "方向", "移动"]),
    ({"money", "finance", "bank", "cash", "card", "investment", "budget", "cost"}, ["finance", "money", "cost", "investment"], ["金融", "金钱", "成本", "投资"]),
    ({"person", "people", "male", "female", "gender", "team", "meeting", "worker"}, ["people", "role", "team", "collaboration"], ["人物", "角色", "团队", "协作"]),
    ({"network", "hub", "connection", "share", "social"}, ["network", "connection", "collaboration"], ["网络", "连接", "协作"]),
    ({"speed", "fast", "efficiency", "performance", "productivity"}, ["efficiency", "speed", "productivity", "performance"], ["效率", "速度", "生产力", "绩效"]),
]

X_STYLE_VISUAL_OVERRIDES = {
    "x-style--business--slide-002": ("Layer stack", "层级堆叠", ["layers", "stack", "hierarchy", "structure"], ["层级", "堆叠", "图层", "结构"]),
    "x-style--business--slide-003": ("Idea automation", "创意自动化", ["idea", "gear", "automation", "process", "optimization"], ["创意", "齿轮", "自动化", "流程", "优化"]),
    "x-style--business--slide-004": ("Curved path", "转向路径", ["path", "direction change", "turn", "workflow"], ["路径", "转向", "变化", "工作流"]),
    "x-style--business--slide-005": ("Down arrow", "向下箭头", ["down arrow", "decrease", "download", "move down"], ["向下箭头", "下降", "下载", "下移"]),
    "x-style--business--slide-006": ("Fast forward", "快进加速", ["fast forward", "speed", "acceleration", "efficiency"], ["快进", "加速", "速度", "效率"]),
    "x-style--business--slide-007": ("Next step arrow", "下一步箭头", ["right arrow", "next step", "forward", "workflow"], ["右箭头", "下一步", "前进", "工作流"]),
    "x-style--business--slide-008": ("Up arrow", "向上箭头", ["up arrow", "increase", "growth", "improvement"], ["向上箭头", "上升", "增长", "提升"]),
    "x-style--business--slide-009": ("Network hub", "节点连接", ["network", "hub", "connection", "collaboration"], ["网络", "节点", "连接", "协作"]),
}


def unique(values: list[str], limit: int | None = None) -> list[str]:
    output: list[str] = []
    seen: set[str] = set()
    for value in values:
        cleaned = str(value or "").strip().replace("  ", " ")
        key = cleaned.casefold()
        if cleaned and key not in seen:
            seen.add(key)
            output.append(cleaned)
    return output if limit is None else output[:limit]


def clean_english_name(value: str) -> str:
    cleaned = re.sub(r"[_/]+", " ", str(value or ""))
    cleaned = re.sub(r"\s*[-–]\s*Negative$", " negative", cleaned, flags=re.I)
    cleaned = re.sub(r"[-–]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:1].upper() + cleaned[1:] if cleaned else "Icon"


def normalized_text(value: str) -> str:
    text = str(value or "").replace("+", " plus ")
    text = re.sub(r"[^a-zA-Z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip().lower()


def english_tokens(value: str) -> list[str]:
    return [token for token in re.findall(r"[a-z]+", normalized_text(value)) if token not in FILLER_WORDS]


def phrase_matches(text: str) -> list[tuple[str, str]]:
    return [(phrase, zh) for phrase, zh in PHRASE_ZH.items() if phrase in text]


def translate_name(name: str, category: str) -> str:
    text = normalized_text(name)
    phrases = phrase_matches(text)
    zh_parts = [zh for _, zh in phrases]
    covered = set()
    for phrase, _ in phrases:
        covered.update(phrase.split())
    for token in english_tokens(text):
        if token in covered:
            continue
        translated = WORD_ZH.get(token)
        if translated:
            zh_parts.append(translated)
    if not zh_parts:
        zh_parts.append(base_tags.CATEGORY_ZH.get(category, "图标"))
    return " ".join(unique(zh_parts, 4))


def english_tags_from_name(name: str, category: str) -> list[str]:
    text = normalized_text(name)
    tags = [category]
    tags.extend(phrase for phrase, _ in phrase_matches(text))
    tags.extend(token for token in english_tokens(text))
    return unique(tags, 10)


def chinese_tags_from_name(name: str, category: str) -> list[str]:
    text = normalized_text(name)
    tags = [base_tags.CATEGORY_ZH.get(category, "图标")]
    tags.extend(zh for _, zh in phrase_matches(text))
    for token in english_tokens(text):
        if token in WORD_ZH:
            tags.append(WORD_ZH[token])
    return unique(tags, 10)


def concepts_for(tags_en: list[str], category: str) -> tuple[list[str], list[str]]:
    token_set = set()
    for tag in tags_en:
        token_set.update(english_tokens(tag))
    concept_en: list[str] = []
    concept_zh: list[str] = []
    category_concepts = CATEGORY_CONCEPTS.get(category)
    if category_concepts:
        concept_en.extend(category_concepts[0])
        concept_zh.extend(category_concepts[1])
    for trigger_words, en_values, zh_values in CONCEPT_RULES:
        if token_set & trigger_words:
            concept_en.extend(en_values)
            concept_zh.extend(zh_values)
    return unique(concept_en, 16), unique(concept_zh, 16)


def enrich_standard(asset: dict) -> None:
    name = clean_english_name(asset.get("name", ""))
    category = asset.get("category", "")
    semantic_en = english_tags_from_name(name, category)
    semantic_zh = chinese_tags_from_name(name, category)
    concept_en, concept_zh = concepts_for(semantic_en, category)
    asset["visual_name_en"] = name
    asset["visual_name_zh"] = translate_name(name, category)
    asset["semantic_tags_en"] = semantic_en
    asset["semantic_tags_zh"] = semantic_zh
    asset["concepts_en"] = concept_en
    asset["concepts_zh"] = concept_zh
    asset["semantic_status"] = "generated_full_v1"


def enrich_x_style(asset: dict) -> None:
    category = asset.get("category", "")
    override = X_STYLE_VISUAL_OVERRIDES.get(asset.get("id", ""))
    if override:
        name_en, name_zh, extra_en, extra_zh = override
    else:
        source_slide = asset.get("source_slide")
        name_en = f"{category} icon {source_slide}" if source_slide else f"{category} icon"
        name_zh = f"{base_tags.CATEGORY_ZH.get(category, '图标')}图标"
        extra_en, extra_zh = [], []
    semantic_en = unique([category, *extra_en, *english_tags_from_name(name_en, category)], 12)
    semantic_zh = unique([base_tags.CATEGORY_ZH.get(category, "图标"), *extra_zh, *chinese_tags_from_name(name_en, category)], 12)
    concept_en, concept_zh = concepts_for(semantic_en, category)
    asset["visual_name_en"] = name_en
    asset["visual_name_zh"] = name_zh
    asset["semantic_tags_en"] = semantic_en
    asset["semantic_tags_zh"] = semantic_zh
    asset["concepts_en"] = concept_en
    asset["concepts_zh"] = concept_zh
    asset["semantic_status"] = "generated_full_v1" if not override else "generated_visual_demo_v1"


def write_json(path: Path, rows: list[dict]) -> None:
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_js_index(path: Path, rows: list[dict]) -> None:
    path.write_text(
        "window.ASSET_INDEX = Object.freeze(" + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ");\n",
        encoding="utf-8",
    )


def main() -> None:
    index_path = ROOT / "asset-index.json"
    rows = json.loads(index_path.read_text(encoding="utf-8"))
    for row in rows:
        if row.get("group") == "Standard":
            enrich_standard(row)
        elif row.get("group") == "X Style":
            enrich_x_style(row)
    write_json(index_path, rows)
    write_js_index(ROOT / "asset-index.js", rows)

    by_id = {row["id"]: row for row in rows}
    for relative_path in ["X-style-Icons/index.json", "standar-style-Icons/index.json"]:
        path = ROOT / relative_path
        if not path.exists():
            continue
        library_rows = json.loads(path.read_text(encoding="utf-8"))
        for row in library_rows:
            enriched = by_id.get(row.get("id"))
            if not enriched:
                continue
            for key in ["visual_name_en", "visual_name_zh", "semantic_tags_en", "semantic_tags_zh", "concepts_en", "concepts_zh", "semantic_status"]:
                row[key] = enriched.get(key)
        write_json(path, library_rows)


if __name__ == "__main__":
    main()
