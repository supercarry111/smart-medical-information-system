# -*- coding: utf-8 -*-
"""Generate the simplified concept class diagram (no methods, no data types)."""
from pathlib import Path

OUT = Path("C:/Users/34313/WorkBuddy/2026-12-16-12-44-18/_concept.html")

# boxes: name_cn, name_en, [attrs], x, y, w, h
boxes = [
    ("用户", "User", ["账号", "加密密码", "角色标识", "状态"], 60, 90, 200, 150),
    ("医师", "Doctor", ["编号", "姓名", "性别", "职称", "科室", "电话"], 60, 320, 200, 200),
    ("城市", "City", ["城市名称", "行政区划代码", "备注"], 60, 640, 200, 140),
    ("医药公司", "Company", ["公司名称", "联系电话", "地址", "简介"], 380, 90, 220, 160),
    ("药品", "Medicine", ["药品名称", "规格", "价格", "图片路径"], 380, 330, 220, 160),
    ("必备材料", "RequiredMaterial", ["材料名称", "材料类型", "是否必需", "说明"], 380, 595, 220, 160),
    ("公司政策", "CompanyPolicy", ["政策标题", "政策内容", "发布日期"], 690, 90, 235, 130),
    ("医保政策", "MedicalInsurancePolicy", ["政策名称", "医保类别", "报销比例", "生效日期"], 690, 330, 235, 160),
    ("销售地点", "SaleLocation", ["药店名称", "地址", "经度", "纬度"], 690, 595, 235, 160),
]

HEADER_H = 34
ATTR_H = 24

def box_svg(cn, en, attrs, x, y, w, h):
    parts = []
    parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" ry="4" fill="#ffffff" stroke="#33465c" stroke-width="1.8"/>')
    parts.append(f'<path d="M{x},{y+HEADER_H} H{x+w}" stroke="#33465c" stroke-width="1.4"/>')
    # header text: Chinese bold + English smaller
    parts.append(f'<text x="{x+w/2}" y="{y+22}" text-anchor="middle" font-family="Microsoft YaHei,Sans-serif" font-size="15" font-weight="700" fill="#22303f">{cn}</text>')
    parts.append(f'<text x="{x+w/2}" y="{y+31}" text-anchor="middle" font-family="Times New Roman,Serif" font-size="10.5" font-style="italic" fill="#5a6b7b">{en}</text>')
    for i, a in enumerate(attrs):
        ty = y + HEADER_H + 19 + i * ATTR_H
        parts.append(f'<text x="{x+14}" y="{ty}" font-family="Microsoft YaHei,Sans-serif" font-size="13" fill="#2b2b2b">{a}</text>')
    return "\n".join(parts)

def line(x1,y1,x2,y2):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#3c6e9e" stroke-width="1.8"/>'

def poly(points):
    pts = " ".join(f"{x},{y}" for x,y in points)
    return f'<polyline points="{pts}" fill="none" stroke="#3c6e9e" stroke-width="1.8"/>'

def mul(x,y,t):
    return (f'<rect x="{x-9}" y="{y-9}" width="18" height="16" fill="#ffffff" rx="2"/>'
            f'<text x="{x}" y="{y+3}" text-anchor="middle" font-family="Times New Roman,Serif" font-size="12" font-weight="700" fill="#b23a2b">{t}</text>')

rels = []
# 用户 - 医师 (1:1) vertical
rels.append(line(160,240,160,320)); rels.append(mul(160,258,"1")); rels.append(mul(160,304,"1"))
# 医师 - 城市 (N:1) vertical
rels.append(line(160,520,160,640)); rels.append(mul(160,538,"N")); rels.append(mul(160,624,"1"))
# 医药公司 - 药品 (1:N) vertical
rels.append(line(490,250,490,330)); rels.append(mul(490,268,"1")); rels.append(mul(490,314,"N"))
# 药品 - 必备材料 (1:N) vertical
rels.append(line(490,490,490,595)); rels.append(mul(490,508,"1")); rels.append(mul(490,579,"N"))
# 医药公司 - 公司政策 (1:N) horizontal
rels.append(line(600,160,690,160)); rels.append(mul(615,148,"1")); rels.append(mul(675,148,"N"))
# 药品 - 医保政策 (N:1) horizontal
rels.append(line(600,405,690,405)); rels.append(mul(615,393,"N")); rels.append(mul(675,393,"1"))
# 城市 - 销售地点 (1:N) routed below
rels.append(poly([(160,780),(160,830),(807,830),(807,755)]))
rels.append(mul(175,820,"1")); rels.append(mul(807,742,"N"))

svg_boxes = "\n".join(box_svg(*b) for b in boxes)
svg_rels = "\n".join(rels)

html = f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>图5-1 系统总体概念模型图</title><style>
html,body{{margin:0;padding:0;background:#ffffff;}}
svg{{display:block;}}
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="900" viewBox="0 0 1000 900">
<rect x="0" y="0" width="1000" height="900" fill="#ffffff"/>
<text x="500" y="34" text-anchor="middle" font-family="Microsoft YaHei,Sans-serif" font-size="19" font-weight="700" fill="#1f2d3a">系统总体概念模型图（9 大核心实体）</text>
<text x="500" y="56" text-anchor="middle" font-family="Microsoft YaHei,Sans-serif" font-size="12" fill="#6b7b8a">只含类名与核心属性（不标数据类型）及实体间关联，不含方法</text>
{svg_rels}
{svg_boxes}
<g font-family="Microsoft YaHei,Sans-serif" font-size="11.5" fill="#5a6b7b">
<rect x="250" y="870" width="500" height="22" fill="#ffffff"/>
<text x="500" y="886" text-anchor="middle">关联线两端数字表示多重性：1 = 一，N = 多（如 医师 N — 1 城市 表示多名医师属于一个城市）</text>
</g>
</svg>
</body></html>'''

OUT.write_text(html, encoding="utf-8")
print("written", OUT)
