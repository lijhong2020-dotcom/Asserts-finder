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

CATEGORY_VISUAL_TAGS = {
    "Buildings & Infrastructures": ["building", "house", "office", "factory", "city", "infrastructure"],
    "Business": ["business", "chart", "arrow", "target", "workflow", "strategy"],
    "Finance": ["money", "cash", "bank", "card", "payment", "wallet", "invoice"],
    "Food": ["food", "drink", "beverage", "fruit", "restaurant", "meal"],
    "Hands": ["hand", "finger", "gesture", "touch", "point"],
    "Healthcare": ["medical", "health", "doctor", "hospital", "medicine", "care"],
    "Industry": ["factory", "machine", "power", "tool", "energy"],
    "Miscellaneous": ["symbol", "object", "tool"],
    "Nature": ["nature", "plant", "weather", "animal", "environment"],
    "Navigation Numberballs": ["number", "step", "sequence"],
    "Office": ["document", "paper", "office", "work"],
    "People": ["people", "person", "user", "profile"],
    "Retail": ["shopping", "store", "cart", "bag", "commerce"],
    "Symbols": ["symbol", "sign", "marker"],
    "Technology Digital": ["technology", "device", "digital", "computer"],
    "Transportation": ["vehicle", "transport", "mobility"],
}

OBJECT_PHRASE_TAGS = [
    ("air defence", ["missile", "rocket", "defense"]),
    ("airplane ticket", ["airplane", "plane", "ticket", "flight"]),
    ("airport tractor", ["airport", "tractor", "vehicle"]),
    ("apple watch", ["watch", "smartwatch"]),
    ("bar code", ["barcode", "retail"]),
    ("baby carriage", ["baby", "stroller", "people"]),
    ("businessman", ["person", "man", "business"]),
    ("businessperson", ["person", "business"]),
    ("call center", ["headset", "support", "phone", "person"]),
    ("camper", ["camper", "vehicle", "car"]),
    ("charging station", ["charging", "electric", "car"]),
    ("container ship", ["ship", "boat", "container", "cargo"]),
    ("credit card", ["card", "payment", "money"]),
    ("data table", ["table", "data"]),
    ("electric bike", ["bike", "bicycle", "electric"]),
    ("electric car", ["car", "electric", "charging"]),
    ("fire truck", ["truck", "fire", "emergency"]),
    ("gas pump", ["gas", "fuel", "pump"]),
    ("headphones", ["headphones", "audio"]),
    ("high education", ["student", "education", "person"]),
    ("hot beverage", ["coffee", "drink", "cup"]),
    ("large group", ["people", "group", "team"]),
    ("light bulb", ["lightbulb", "idea", "lamp"]),
    ("medical kit", ["medical", "kit", "health"]),
    ("office building", ["office", "building"]),
    ("pc monitor", ["computer", "monitor", "screen"]),
    ("pickup", ["pickup", "truck", "car"]),
    ("price tag", ["price", "tag", "retail"]),
    ("sailing", ["boat", "sailboat", "ship"]),
    ("shopping bag", ["shopping", "bag", "retail"]),
    ("shopping cart", ["shopping", "cart", "retail"]),
    ("smart watch", ["watch", "smartwatch"]),
    ("steering wheel", ["steering", "wheel", "car"]),
    ("test tube", ["test", "tube", "science", "medical"]),
    ("tire wheel", ["tire", "wheel", "car"]),
    ("vr simulation", ["vr", "headset", "virtual reality"]),
    ("washing machine", ["washing machine", "appliance"]),
]

TOKEN_OBJECT_TAGS = {
    "ambulance": ["ambulance", "medical", "vehicle"],
    "api": ["api", "cloud", "gear"],
    "baby": ["baby", "people"],
    "bag": ["bag", "shopping"],
    "bank": ["bank", "money"],
    "barrel": ["barrel", "oil"],
    "battery": ["battery", "power", "energy"],
    "bicycle": ["bicycle", "bike"],
    "bike": ["bicycle", "bike"],
    "boat": ["boat", "ship"],
    "book": ["book", "document"],
    "bridge": ["bridge", "infrastructure"],
    "bus": ["bus", "vehicle"],
    "calculator": ["calculator"],
    "calendar": ["calendar", "date"],
    "camera": ["camera"],
    "car": ["car", "vehicle"],
    "card": ["card", "payment"],
    "cart": ["cart", "shopping"],
    "cat": ["cat", "animal"],
    "chart": ["chart", "graph"],
    "clock": ["clock", "time"],
    "cloud": ["cloud"],
    "coffee": ["coffee", "drink", "cup"],
    "computer": ["computer", "device"],
    "contract": ["contract", "document"],
    "doctor": ["doctor", "medical", "person"],
    "document": ["document", "paper"],
    "dog": ["dog", "animal"],
    "duck": ["duck", "animal"],
    "factory": ["factory", "building"],
    "fingerprint": ["fingerprint", "identity"],
    "folder": ["folder", "file"],
    "gear": ["gear", "settings"],
    "glasses": ["glasses", "eyewear"],
    "heart": ["heart", "love", "health"],
    "helicopter": ["helicopter", "aircraft"],
    "hospital": ["hospital", "medical", "building"],
    "hourglass": ["hourglass", "time"],
    "key": ["key", "lock"],
    "keyboard": ["keyboard", "computer"],
    "laptop": ["laptop", "computer"],
    "lion": ["lion", "animal"],
    "lock": ["lock", "security"],
    "map": ["map", "location"],
    "microphone": ["microphone", "audio"],
    "monitor": ["monitor", "screen", "computer"],
    "mouse": ["mouse", "computer"],
    "passport": ["passport", "travel"],
    "phone": ["phone", "telephone"],
    "plane": ["plane", "airplane", "flight"],
    "printer": ["printer", "print"],
    "rocket": ["rocket", "launch"],
    "screen": ["screen", "monitor"],
    "server": ["server", "computer"],
    "ship": ["ship", "boat"],
    "suitcase": ["suitcase", "luggage", "travel"],
    "tablet": ["tablet", "device"],
    "taxi": ["taxi", "car"],
    "telephone": ["phone", "telephone"],
    "train": ["train", "rail"],
    "truck": ["truck", "vehicle"],
    "wallet": ["wallet", "money"],
    "watch": ["watch", "time"],
    "webcam": ["webcam", "camera"],
    "wifi": ["wifi", "wireless"],
}

X_STYLE_SLIDE_LABELS = {
    "Transportation": {
        2: ("Route map", ["route", "map", "location", "pin"]),
        3: ("Rocket truck", ["rocket", "missile", "truck", "vehicle"]),
        4: ("Airplane", ["airplane", "plane", "flight"]),
        5: ("Airplane seat", ["airplane", "plane", "seat", "travel"]),
        6: ("Boarding pass", ["airplane", "plane", "ticket", "boarding pass", "flight"]),
        7: ("Airport", ["airport", "airplane", "plane", "control tower"]),
        8: ("Anchor", ["anchor", "ship", "boat"]),
        9: ("Tank", ["tank", "armored vehicle"]),
        10: ("Air freight", ["airplane", "plane", "truck", "cargo", "freight"]),
        11: ("Bulldozer", ["bulldozer", "construction", "vehicle"]),
        12: ("Bicycle", ["bicycle", "bike"]),
        13: ("Crane truck", ["truck", "crane", "vehicle"]),
        14: ("Bulldozer", ["bulldozer", "construction", "vehicle"]),
        15: ("Buoy", ["buoy", "water", "navigation"]),
        16: ("Bus", ["bus", "vehicle"]),
        17: ("Bus", ["bus", "vehicle"]),
        18: ("Car", ["car", "vehicle"]),
        19: ("Engine", ["engine", "motor", "car"]),
        20: ("Gear shift", ["gear shift", "car", "manual"]),
        21: ("Car", ["car", "vehicle"]),
        22: ("Car passengers", ["car", "people", "passengers"]),
        23: ("Cement mixer", ["cement mixer", "truck", "construction"]),
        24: ("Connected car", ["car", "connected", "wireless"]),
        25: ("Container ship", ["ship", "boat", "container", "cargo"]),
        26: ("Freight wagon", ["train", "rail", "cargo", "container"]),
        27: ("Control tower", ["airport", "control tower", "airplane"]),
        28: ("Signpost", ["sign", "direction"]),
        29: ("Ferry", ["ferry", "ship", "boat"]),
        30: ("Electric bicycle", ["bicycle", "bike", "electric"]),
        31: ("Electric car", ["car", "electric", "charging"]),
        32: ("Charging station", ["charging station", "electric", "car"]),
        33: ("Excavator", ["excavator", "digger", "construction"]),
        34: ("Hot air balloon", ["balloon", "travel"]),
        35: ("Footprints", ["footprints", "walking", "path"]),
        36: ("Delivery truck", ["truck", "delivery", "cargo"]),
        37: ("From sign", ["sign", "direction"]),
        38: ("Tanker truck", ["tanker", "truck", "fuel"]),
        39: ("Future sign", ["sign", "future", "direction"]),
        40: ("Gas pump", ["gas", "fuel", "pump"]),
        41: ("Golf cart", ["golf cart", "car", "vehicle"]),
        42: ("Map pin", ["map", "location", "pin"]),
        43: ("Helicopter", ["helicopter", "aircraft"]),
        44: ("High speed train", ["train", "rail"]),
        45: ("Car", ["car", "vehicle"]),
        46: ("Life buoy", ["lifebuoy", "safety", "ship"]),
        47: ("Cargo ship", ["ship", "boat", "cargo"]),
        48: ("Location pin", ["location", "pin", "map"]),
        49: ("Baggage scale", ["luggage", "suitcase", "baggage", "scale"]),
        50: ("Dump truck", ["dump truck", "truck", "construction"]),
        51: ("Rocket", ["rocket", "launch"]),
        52: ("Motorcycle", ["motorcycle", "bike", "vehicle"]),
        53: ("Ferry boat", ["ferry", "boat", "ship"]),
        54: ("Cargo ship", ["ship", "boat", "cargo"]),
        55: ("Passport", ["passport", "travel"]),
        56: ("Past sign", ["sign", "past", "direction"]),
        57: ("Pickup truck", ["pickup", "truck", "car"]),
        58: ("Airplane takeoff", ["airplane", "plane", "takeoff", "flight"]),
        59: ("Airplane landing", ["airplane", "plane", "landing", "flight"]),
        60: ("Airplane runway", ["airplane", "plane", "runway", "flight"]),
        61: ("Port crane", ["port", "crane", "ship", "cargo"]),
        62: ("Radar", ["radar", "navigation"]),
        63: ("Railway crossing", ["railway", "train", "crossing"]),
        64: ("Railway tracks", ["railway", "train", "tracks"]),
        65: ("Route pins", ["route", "location", "pin", "map"]),
        66: ("Rocket", ["rocket", "launch"]),
        67: ("Sailboat", ["sailboat", "boat", "ship"]),
        68: ("Kick scooter", ["scooter", "vehicle"]),
        69: ("Scooter", ["scooter", "moped", "vehicle"]),
        70: ("Trailer", ["trailer", "truck", "vehicle"]),
        71: ("Car", ["car", "vehicle"]),
        72: ("Car", ["car", "vehicle"]),
        73: ("Steering wheel", ["steering wheel", "car"]),
        74: ("Ship wheel", ["ship wheel", "ship", "boat"]),
        75: ("Road", ["road", "street"]),
        76: ("Submarine", ["submarine", "ship"]),
        77: ("Tanker truck", ["tanker", "truck", "fuel"]),
        78: ("Taxi", ["taxi", "car"]),
        79: ("Car front", ["car", "vehicle"]),
        80: ("Tire", ["tire", "wheel", "car"]),
        81: ("To sign", ["sign", "direction"]),
        82: ("Tow truck", ["tow truck", "truck", "crane"]),
        83: ("Tractor", ["tractor", "vehicle"]),
        84: ("Traffic light", ["traffic light", "signal", "road"]),
        85: ("Train", ["train", "rail"]),
        86: ("Train front", ["train", "rail"]),
        87: ("Multimodal transport", ["airplane", "plane", "train", "bus", "taxi"]),
        88: ("Suitcase", ["suitcase", "luggage", "travel"]),
        89: ("Truck", ["truck", "vehicle"]),
        90: ("Service truck", ["truck", "gear", "service"]),
        91: ("Delivery truck", ["truck", "delivery", "clock"]),
        92: ("Axle", ["axle", "wheel", "car"]),
    },
    "Technology Digital": {
        3: ("Laptop compare", ["laptop", "computer"]),
        5: ("API cloud", ["api", "cloud", "gear"]),
        7: ("AI brain", ["ai", "brain", "circuit"]),
        9: ("Battery charging", ["battery", "charging", "power"]),
        10: ("Battery", ["battery", "power"]),
        11: ("Battery", ["battery", "power"]),
        13: ("Computer settings", ["computer", "monitor", "gear"]),
        16: ("Cloud server upload", ["cloud", "server", "upload"]),
        17: ("Cloud network", ["cloud", "network"]),
        18: ("Server", ["server", "computer"]),
        22: ("Database", ["database", "data"]),
        23: ("Database search", ["database", "search", "data"]),
        27: ("Phone network", ["phone", "mobile", "network"]),
        31: ("Online shopping", ["shopping", "bag", "computer"]),
        32: ("Fingerprint", ["fingerprint", "identity"]),
        33: ("Payment chip", ["chip", "money", "payment"]),
        38: ("USB drive", ["usb", "drive"]),
        39: ("Gamepad", ["gamepad", "controller", "game"]),
        40: ("Headphones", ["headphones", "audio"]),
        42: ("Keyboard", ["keyboard", "computer"]),
        43: ("Laptop", ["laptop", "computer"]),
        46: ("Shopping phone", ["phone", "shopping", "bag"]),
        47: ("Phone", ["phone", "mobile"]),
        48: ("Mouse", ["mouse", "computer"]),
        49: ("Screen search", ["monitor", "screen", "search"]),
        50: ("Checklist screen", ["monitor", "screen", "checklist"]),
        51: ("Monitor", ["monitor", "screen", "computer"]),
        52: ("Video player", ["video", "play", "screen"]),
        53: ("Radio", ["radio", "audio"]),
        54: ("Remote control", ["remote", "controller"]),
        56: ("Robot", ["robot", "automation"]),
        58: ("Router", ["router", "wifi", "wireless"]),
        59: ("Satellite", ["satellite", "signal"]),
        60: ("Search bar", ["search", "browser"]),
        61: ("Antenna", ["antenna", "wireless"]),
        63: ("SIM card", ["sim card", "phone"]),
        64: ("Smart watch", ["watch", "smartwatch"]),
        65: ("Social messages", ["social", "chat", "message"]),
        68: ("Tablet", ["tablet", "device"]),
        70: ("Cell tower", ["cell tower", "wireless", "signal"]),
        71: ("Television", ["television", "screen"]),
        72: ("Touchscreen", ["touch", "screen", "finger"]),
        74: ("Cloud upload", ["cloud", "upload"]),
        75: ("Phone heart", ["phone", "heart", "health"]),
        76: ("Security camera", ["camera", "security"]),
        77: ("VR headset", ["vr", "headset", "virtual reality"]),
        78: ("Webcam", ["webcam", "camera"]),
        79: ("WiFi", ["wifi", "wireless"]),
    },
    "Office": {
        2: ("Binders", ["binder", "folder", "document"]),
        3: ("Brochure", ["brochure", "document", "paper"]),
        4: ("Calculator", ["calculator"]),
        5: ("Calendar", ["calendar", "date"]),
        6: ("Clipboard", ["clipboard", "document"]),
        7: ("Book", ["book"]),
        8: ("Spreadsheet", ["spreadsheet", "table"]),
        9: ("Pencil ruler", ["pencil", "ruler", "drawing"]),
        10: ("Desk", ["desk", "office"]),
        13: ("Envelope", ["envelope", "mail", "email"]),
        14: ("Compass", ["compass", "drawing"]),
        15: ("Filing cabinet", ["cabinet", "drawer", "file"]),
        16: ("Dollar document", ["document", "money", "invoice"]),
        21: ("Presentation chart", ["presentation", "chart"]),
        22: ("Folder", ["folder", "file"]),
        23: ("GDPR shield", ["gdpr", "shield", "security"]),
        24: ("Dashboard", ["dashboard", "chart", "report"]),
        25: ("Checklist clipboard", ["checklist", "clipboard"]),
        27: ("Inbox envelope", ["envelope", "mail", "inbox"]),
        28: ("Open book", ["book", "document"]),
        29: ("Document search", ["document", "search", "magnifier"]),
        32: ("Paperclip", ["paperclip"]),
        45: ("Fountain pen", ["pen", "signature"]),
        46: ("Pencil", ["pencil", "signature"]),
        47: ("Pushpin", ["pin", "pushpin"]),
        48: ("Printer", ["printer", "print"]),
        50: ("Triangle ruler", ["ruler", "drawing"]),
        51: ("Calculator pencil", ["calculator", "pencil"]),
        52: ("Approved mail", ["mail", "envelope", "check"]),
        53: ("Calendar check", ["calendar", "check", "date"]),
        54: ("Phone", ["phone", "telephone"]),
    },
    "People": {
        2: ("Person", ["people", "person", "user"]),
        3: ("Masked person", ["people", "person", "mask"]),
        4: ("Girl", ["people", "girl", "child"]),
        5: ("Masked girl", ["people", "girl", "mask"]),
        6: ("Skull", ["skull", "death"]),
        7: ("Family", ["people", "family", "child"]),
        8: ("Group", ["people", "group", "team"]),
        16: ("Doctor", ["people", "doctor", "medical"]),
        17: ("Worker", ["people", "worker"]),
        19: ("Engineer", ["people", "engineer", "helmet"]),
        20: ("Organization chart", ["people", "organization", "hierarchy"]),
        21: ("Police", ["people", "police"]),
        22: ("Person with map", ["people", "person", "map", "location"]),
        23: ("VR person", ["people", "vr", "headset"]),
        24: ("People swap", ["people", "exchange", "team"]),
        28: ("People chat", ["people", "chat", "message"]),
        41: ("Face recognition", ["face", "recognition", "identity"]),
        43: ("Head gear", ["people", "gear", "settings"]),
        44: ("Head heart", ["people", "heart", "love"]),
        45: ("Head star", ["people", "star", "favorite"]),
        67: ("Doctor", ["people", "doctor", "medical"]),
        69: ("Worker", ["people", "worker"]),
        71: ("Engineer", ["people", "engineer", "helmet"]),
        72: ("Organization chart", ["people", "organization", "hierarchy"]),
        73: ("Police", ["people", "police"]),
        74: ("Person with map", ["people", "person", "map", "location"]),
        75: ("VR person", ["people", "vr", "headset"]),
        81: ("Headset person", ["people", "headset", "support"]),
        84: ("Face recognition", ["face", "recognition", "identity"]),
        85: ("Doctor", ["people", "doctor", "medical"]),
        89: ("Engineer", ["people", "engineer", "helmet"]),
        90: ("Organization chart", ["people", "organization", "hierarchy"]),
        91: ("Police", ["people", "police"]),
        92: ("Person with map", ["people", "person", "map", "location"]),
        93: ("VR person", ["people", "vr", "headset"]),
    },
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


def visual_tags_from_name(name: str, category: str) -> list[str]:
    text = normalized_text(name)
    tags: list[str] = []
    for phrase, phrase_tags in OBJECT_PHRASE_TAGS:
        if phrase in text:
            tags.extend(phrase_tags)
    for token in english_tokens(text):
        tags.extend(TOKEN_OBJECT_TAGS.get(token, []))
    if not tags:
        tags.extend(CATEGORY_VISUAL_TAGS.get(category, []))
    return unique(tags, 16)


def x_style_slide_label(asset: dict) -> tuple[str, list[str]] | None:
    category = asset.get("category", "")
    slide = asset.get("source_slide")
    if not isinstance(slide, int):
        return None
    category_labels = X_STYLE_SLIDE_LABELS.get(category, {})
    return category_labels.get(slide)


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
    visual_tags_en = visual_tags_from_name(name, category)
    semantic_en = unique([*english_tags_from_name(name, category), *visual_tags_en], 18)
    semantic_zh = chinese_tags_from_name(name, category)
    concept_en, concept_zh = concepts_for(semantic_en, category)
    asset["visual_name_en"] = name
    asset["visual_name_zh"] = translate_name(name, category)
    asset["visual_tags_en"] = visual_tags_en
    asset["semantic_tags_en"] = semantic_en
    asset["semantic_tags_zh"] = semantic_zh
    asset["concepts_en"] = concept_en
    asset["concepts_zh"] = concept_zh
    asset["semantic_status"] = "generated_full_v1"


def enrich_x_style(asset: dict) -> None:
    category = asset.get("category", "")
    slide_label = x_style_slide_label(asset)
    override = X_STYLE_VISUAL_OVERRIDES.get(asset.get("id", ""))
    visual_tags_en: list[str]
    extra_en: list[str]
    extra_zh: list[str]
    if slide_label:
        name_en, visual_tags_en = slide_label
        name_zh = translate_name(name_en, category)
        extra_en = visual_tags_en
        extra_zh = []
    if override:
        name_en, name_zh, extra_en, extra_zh = override
        visual_tags_en = visual_tags_from_name(name_en, category)
    else:
        if not slide_label:
            source_slide = asset.get("source_slide")
            name_en = f"{category} icon {source_slide}" if source_slide else f"{category} icon"
            name_zh = f"{base_tags.CATEGORY_ZH.get(category, '图标')}图标"
            visual_tags_en = CATEGORY_VISUAL_TAGS.get(category, [])
            extra_en, extra_zh = [], []
    semantic_en = unique([category, *extra_en, *visual_tags_en, *english_tags_from_name(name_en, category)], 18)
    semantic_zh = unique([base_tags.CATEGORY_ZH.get(category, "图标"), *extra_zh, *chinese_tags_from_name(name_en, category)], 12)
    concept_en, concept_zh = concepts_for(semantic_en, category)
    asset["visual_name_en"] = name_en
    asset["visual_name_zh"] = name_zh
    asset["visual_tags_en"] = unique(visual_tags_en, 16)
    asset["semantic_tags_en"] = semantic_en
    asset["semantic_tags_zh"] = semantic_zh
    asset["concepts_en"] = concept_en
    asset["concepts_zh"] = concept_zh
    asset["semantic_status"] = "generated_visual_tags_v2" if (slide_label or override) else "generated_full_v1"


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
            for key in ["visual_name_en", "visual_name_zh", "visual_tags_en", "semantic_tags_en", "semantic_tags_zh", "concepts_en", "concepts_zh", "semantic_status"]:
                row[key] = enriched.get(key)
        write_json(path, library_rows)


if __name__ == "__main__":
    main()
