#!/usr/bin/env python3
"""Add concise Chinese search tags to the generated Asset Finder indexes.

The UI keeps the source English name as provenance, while ``zh_tags`` gives
short Chinese keywords for search and on-card display.  Tags deliberately
favor meaningful keywords over full sentence-length translations.
"""

from __future__ import annotations

import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]

CATEGORY_ZH = {
    "Analytics": "分析",
    "Buildings": "建筑",
    "Buildings & Infrastructures": "建筑基建",
    "Business": "商务",
    "Consumer": "消费",
    "Country Flags": "国旗",
    "Energy": "能源",
    "Finance": "金融",
    "Flags": "旗帜",
    "Food": "食品",
    "Food and Beverages": "食品饮料",
    "Hands": "手势",
    "Healthcare": "医疗健康",
    "Industrial": "工业",
    "Industry": "工业",
    "lineking": "线条图标",
    "Mining": "采矿",
    "Miscellaneous": "其他",
    "Nature": "自然",
    "Navigation Numberballs": "数字导航",
    "Office": "办公",
    "Organization Flags": "组织旗帜",
    "People": "人物",
    "Practice Areas": "专业领域",
    "Presentation": "演示",
    "Print Materials": "印刷",
    "Retail": "零售",
    "Sales and Marketing": "销售营销",
    "Strategy": "战略",
    "Symbols": "符号",
    "Technology": "科技",
    "Technology Digital": "数字科技",
    "Tool": "工具",
    "Transportation": "交通运输",
    "Travel and Tourism": "旅游",
}

# Long phrases come first so their compact Chinese meaning is not split into
# less useful individual words.
PHRASE_ZH = {
    "artificial intelligence": "人工智能",
    "augmented reality": "增强现实",
    "virtual reality": "虚拟现实",
    "machine learning": "机器学习",
    "data analysis": "数据分析",
    "data center": "数据中心",
    "data storage": "数据存储",
    "bar chart": "柱状图",
    "line chart": "折线图",
    "pie chart": "饼图",
    "supply chain": "供应链",
    "power plant": "发电厂",
    "electric vehicle": "电动车",
    "electric car": "电动车",
    "credit card": "信用卡",
    "debit card": "借记卡",
    "social media": "社交媒体",
    "project management": "项目管理",
    "risk management": "风险管理",
    "quality control": "质量管理",
    "customer service": "客户服务",
    "user profile": "用户资料",
    "human resources": "人力资源",
    "team meeting": "团队会议",
    "market growth": "市场增长",
    "stock market": "股票市场",
    "cloud storage": "云存储",
    "mobile phone": "手机",
    "video call": "视频通话",
    "security camera": "监控摄像头",
    "shopping cart": "购物车",
    "shopping bag": "购物袋",
    "construction worker": "建筑工人",
    "office building": "办公楼",
    "train station": "火车站",
    "gas station": "加油站",
    "traffic light": "交通灯",
    "public transport": "公共交通",
    "shipping container": "集装箱",
    "medical doctor": "医生",
    "energy efficiency": "能效",
    "digital transformation": "数字化转型",
    "web dashboard": "网页仪表盘",
    "food and beverage": "食品饮料",
    "gender neutral": "性别中性",
    "gender equality": "性别平等",
    "hot air balloon": "热气球",
    "test tube": "试管",
    "water bottle": "水瓶",
    "life insurance": "人寿保险",
    "health insurance": "健康保险",
}

WORD_ZH = {
    "agile": "敏捷",
    "agility": "敏捷",
    "air": "空气",
    "aircraft": "飞机",
    "airplane": "飞机",
    "apple": "苹果",
    "analysis": "分析",
    "analytics": "分析",
    "armchair": "扶手椅",
    "arrow": "箭头",
    "arrows": "箭头",
    "athlete": "运动员",
    "award": "奖项",
    "baby": "婴儿",
    "bag": "包袋",
    "backpack": "背包",
    "bank": "银行",
    "battery": "电池",
    "behance": "Behance",
    "beer": "啤酒",
    "bill": "账单",
    "bottle": "瓶子",
    "birdhouse": "鸟屋",
    "bread": "面包",
    "bridge": "桥梁",
    "building": "建筑",
    "business": "商务",
    "cake": "蛋糕",
    "call": "通话",
    "cable": "线缆",
    "calculator": "计算器",
    "calendar": "日历",
    "camera": "相机",
    "card": "卡片",
    "car": "汽车",
    "carbon": "碳",
    "cash": "现金",
    "chart": "图表",
    "check": "勾选",
    "chess": "国际象棋",
    "cloud": "云",
    "coffee": "咖啡",
    "compass": "指南针",
    "coach": "教练",
    "code": "代码",
    "construction": "建设",
    "contract": "合同",
    "credit": "信用",
    "currency": "货币",
    "cup": "杯子",
    "dashboard": "仪表盘",
    "data": "数据",
    "decrease": "下降",
    "design": "设计",
    "digital": "数字化",
    "doctor": "医生",
    "down": "向下",
    "driver": "司机",
    "education": "教育",
    "efficiency": "效率",
    "electric": "电动",
    "energy": "能源",
    "factory": "工厂",
    "family": "家庭",
    "facebook": "Facebook",
    "female": "女性",
    "finance": "金融",
    "fishing": "钓鱼",
    "food": "食品",
    "front": "正面",
    "gas": "燃气",
    "gender": "性别",
    "gears": "齿轮",
    "glass": "玻璃",
    "glasses": "眼镜",
    "growth": "增长",
    "hand": "手势",
    "headphones": "耳机",
    "heart": "爱心",
    "health": "健康",
    "healthcare": "医疗",
    "head": "头像",
    "human": "人类",
    "industry": "工业",
    "imac": "iMac",
    "innovation": "创新",
    "insurance": "保险",
    "intelligence": "智能",
    "investment": "投资",
    "light": "灯光",
    "lightbulb": "灯泡",
    "linkedin": "LinkedIn",
    "lock": "锁定",
    "machine": "机器",
    "male": "男性",
    "management": "管理",
    "market": "市场",
    "medical": "医疗",
    "meeting": "会议",
    "mic": "麦克风",
    "microphone": "麦克风",
    "microwave": "微波炉",
    "mouse": "鼠标",
    "mining": "采矿",
    "mobile": "移动",
    "nature": "自然",
    "negative": "负面",
    "neutral": "中性",
    "nuclear": "核能",
    "oil": "石油",
    "notebook": "笔记本",
    "note": "便签",
    "optimization": "优化",
    "package": "包装",
    "partnership": "合作",
    "people": "人物",
    "pc": "电脑",
    "pencil": "铅笔",
    "pen": "钢笔",
    "player": "播放器",
    "phone": "电话",
    "plant": "工厂",
    "police": "警察",
    "power": "电力",
    "printer": "打印机",
    "presentation": "演示",
    "print": "印刷",
    "process": "流程",
    "project": "项目",
    "public": "公共",
    "railway": "铁路",
    "reality": "现实",
    "ring": "戒指",
    "retail": "零售",
    "risk": "风险",
    "sales": "销售",
    "scientist": "科学家",
    "security": "安全",
    "speaker": "音箱",
    "sensors": "传感器",
    "services": "服务",
    "share": "共享",
    "ship": "船舶",
    "shoe": "鞋子",
    "smart": "智能",
    "social": "社交",
    "sports": "体育",
    "star": "星标",
    "station": "站点",
    "stock": "股票",
    "strategy": "战略",
    "structure": "结构",
    "sugar": "糖",
    "supply": "供应",
    "technology": "科技",
    "tablet": "平板",
    "tenis": "网球",
    "testing": "测试",
    "time": "时间",
    "tool": "工具",
    "tools": "工具",
    "tower": "塔楼",
    "train": "火车",
    "transportation": "交通",
    "travel": "旅行",
    "tree": "树木",
    "truck": "卡车",
    "turbine": "涡轮",
    "up": "向上",
    "value": "价值",
    "video": "视频",
    "virtual": "虚拟",
    "weather": "天气",
    "watch": "手表",
    "webcam": "网络摄像头",
    "web": "网页",
    "wheel": "车轮",
    "wind": "风能",
    "wine": "葡萄酒",
    "worker": "工人",
    "world": "世界",
    "youtube": "YouTube",
    "zoom": "放大",
}

FLAG_ZH = dict(
    line.split("|", 1)
    for line in """European Union|欧盟
Austria|奥地利
Belgium|比利时
Bulgaria|保加利亚
Cyprus|塞浦路斯
Czech Republic|捷克
Denmark|丹麦
Estonia|爱沙尼亚
Finland|芬兰
France|法国
Germany|德国
Greece|希腊
Hungary|匈牙利
Ireland|爱尔兰
Italy|意大利
Latvia|拉脱维亚
Lithuania|立陶宛
Luxembourg|卢森堡
Malta|马耳他
Netherlands|荷兰
Poland|波兰
Portugal|葡萄牙
Romania|罗马尼亚
Slovakia|斯洛伐克
Slovenia|斯洛文尼亚
Spain|西班牙
Sweden|瑞典
United Kingdom|英国
Albania|阿尔巴尼亚
Belarus|白俄罗斯
Bosnia and Herzegovina|波黑
Croatia|克罗地亚
Iceland|冰岛
Kazakhstan|哈萨克斯坦
Kosovo|科索沃
Macedonia|北马其顿
Moldova|摩尔多瓦
Norway|挪威
Russia|俄罗斯
Serbia|塞尔维亚
Switzerland|瑞士
Turkey|土耳其
Ukraine|乌克兰
Argentina|阿根廷
Bolivia|玻利维亚
Brazil|巴西
Canada|加拿大
Chile|智利
Colombia|哥伦比亚
Costa Rica|哥斯达黎加
Ecuador|厄瓜多尔
El Salvador|萨尔瓦多
Guatemala|危地马拉
Honduras|洪都拉斯
Mexico|墨西哥
Nicaragua|尼加拉瓜
Panama|巴拿马
Paraguay|巴拉圭
Peru|秘鲁
Uruguay|乌拉圭
USA|美国
Venezuela|委内瑞拉
Australia|澳大利亚
China|中国
Hong Kong|中国香港
India|印度
Indonesia|印度尼西亚
Japan|日本
Malaysia|马来西亚
New Zealand|新西兰
Singapore|新加坡
South Korea|韩国
Taiwan|中国台湾
Thailand|泰国
Vietnam|越南
Algeria|阿尔及利亚
Angola|安哥拉
Benin|贝宁
Botswana|博茨瓦纳
Burkina Faso|布基纳法索
Burundi|布隆迪
Cameroon|喀麦隆
Central African Republic|中非共和国
Chad|乍得
Congo|刚果共和国
Ivory Coast|科特迪瓦
Democratic Republic of the Congo|刚果民主共和国
Egypt|埃及
Eritrea|厄立特里亚
Ethiopia|埃塞俄比亚
Ghana|加纳
Guinea|几内亚
Kenya|肯尼亚
Lesotho|莱索托
Liberia|利比里亚
Libya|利比亚
Madagascar|马达加斯加
Mali|马里
Mauritania|毛里塔尼亚
Morocco|摩洛哥
Mozambique|莫桑比克
Namibia|纳米比亚
Niger|尼日尔
Nigeria|尼日利亚
Rwanda|卢旺达
Senegal|塞内加尔
Sierra Leone|塞拉利昂
Somalia|索马里
South Africa|南非
Sudan|苏丹
Tanzania|坦桑尼亚
Togo|多哥
Tunisia|突尼斯
Uganda|乌干达
Zambia|赞比亚
Zimbabwe|津巴布韦
Armenia|亚美尼亚
Azerbaijan|阿塞拜疆
Bahrain|巴林
Georgia|格鲁吉亚
Iran|伊朗
Iraq|伊拉克
Israel|以色列
Jordan|约旦
Kuwait|科威特
Lebanon|黎巴嫩
Mongolia|蒙古
Oman|阿曼
Qatar|卡塔尔
Saudi Arabia|沙特阿拉伯
Syria|叙利亚
Tajikistan|塔吉克斯坦
UAE|阿联酋
Uzbekistan|乌兹别克斯坦
Yemen|也门
Philippines|菲律宾
Liechtenstein|列支敦士登
Montenegro|黑山
Palestine|巴勒斯坦
Arab League|阿拉伯国家联盟
ASEAN|东盟
Commonwealth|英联邦
FAO Food and Agriculture Organization Logo|联合国粮农组织
IAEA International Atomic Energy Agency|国际原子能机构
IHO International Hydrographic Organization|国际海道测量组织
NATO North Atlantic Treaty Organization|北约
OAS Organization of American States|美洲国家组织
African Union Since July 2002|非洲联盟
OAU Organization of African Unity 1963–2002|非洲统一组织
OPEC Organization of Petroleum Exporting Countries Logo|石油输出国组织
OECD Organization for Economic Cooperation and Development|经济合作与发展组织
Olympics|奥林匹克
UNESCO United Nations Educational, Scientific and Cultural Organization|联合国教科文组织
UNICEF United Nations International Children's Emergency Fund|联合国儿童基金会
UN United Nations|联合国
WHO World Health Organization|世界卫生组织
WTO World Trade Organization Organisation Mondiale du Commerce Logo|世界贸易组织
WFP World Food Programme Logo|世界粮食计划署""".splitlines()
)


def unique(values: list[str]) -> list[str]:
    output: list[str] = []
    for value in values:
        cleaned = value.strip()
        if cleaned and cleaned not in output:
            output.append(cleaned)
    return output


def english_keyword_tags(name: str, category: str) -> list[str]:
    text = re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()
    tags = [CATEGORY_ZH.get(category, "图标")]
    for phrase, translated in PHRASE_ZH.items():
        if phrase in text:
            tags.append(translated)
    for word in re.findall(r"[a-z]+", text):
        if word in WORD_ZH:
            tags.append(WORD_ZH[word])
    return unique(tags)[:4]


def chinese_tags(asset: dict) -> list[str]:
    category = asset.get("category", "")
    if asset.get("group") == "Flags":
        translated = FLAG_ZH.get(asset.get("name", ""))
        return unique([translated or CATEGORY_ZH.get(category, "旗帜"), CATEGORY_ZH.get(category, "旗帜")])[:2]
    return english_keyword_tags(asset.get("name", ""), category)


def write_json(path: Path, rows: list[dict], indent: int = 2) -> None:
    path.write_text(json.dumps(rows, ensure_ascii=False, indent=indent) + "\n", encoding="utf-8")


def write_js_index(path: Path, rows: list[dict]) -> None:
    path.write_text(
        "window.ASSET_INDEX = Object.freeze(" + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ");\n",
        encoding="utf-8",
    )


def main() -> None:
    index_path = ROOT / "asset-index.json"
    rows = json.loads(index_path.read_text(encoding="utf-8"))
    for row in rows:
        row["zh_tags"] = chinese_tags(row)
    write_json(index_path, rows)
    write_js_index(ROOT / "asset-index.js", rows)

    by_id = {row["id"]: row["zh_tags"] for row in rows}
    for relative_path in [
        "X-style-Icons/index.json",
        "Flags/index.json",
        "office-icons/index.json",
        "lineking-freebie/index.json",
    ]:
        path = ROOT / relative_path
        library_rows = json.loads(path.read_text(encoding="utf-8"))
        for row in library_rows:
            row["zh_tags"] = by_id.get(row["id"], chinese_tags(row))
        write_json(path, library_rows)

    counts = {
        "assets": len(rows),
        "assets_with_chinese_tags": sum(bool(row.get("zh_tags")) for row in rows),
        "flag_names_with_direct_chinese_translation": sum(
            1 for row in rows if row.get("group") == "Flags" and row.get("name") in FLAG_ZH
        ),
        "x_style_assets_with_source_name_gap": sum(
            1 for row in rows if row.get("name_status") == "source_name_missing_in_pptx"
        ),
    }
    print(json.dumps(counts, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
