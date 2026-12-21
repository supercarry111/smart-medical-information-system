# -*- coding: utf-8 -*-
"""孙智攀 04 · 核心类图源脚本（医药公司管理 + 首页面板）。
运行后生成同目录下的 04-核心类图.png 与 04-核心类图.drawio。
依赖 Pillow；字体使用 Windows 微软雅黑，离线可用。"""
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
W, H = 1560, 1040
FONT = "C:/Windows/Fonts/msyh.ttc"
BOLD = "C:/Windows/Fonts/msyhbd.ttc"
f_title = ImageFont.truetype(BOLD, 30)
f_name = ImageFont.truetype(BOLD, 20)
f_text = ImageFont.truetype(FONT, 17)
f_small = ImageFont.truetype(FONT, 15)
f_edge = ImageFont.truetype(FONT, 16)

# 类框：名称 / 属性 / 操作
classes = [
    ("CompanyController", 60, 130, 320,
     ["+ list(keyword, page, pageSize)", "+ add(form)", "+ update(id, form)", "+ remove(id)"],
     ["D01–D04 路由与角色校验", "错误码 400/401/403/404/409/500"]),
    ("DashboardController", 420, 130, 320,
     ["+ overview()", "+ roleCheck()", "+ timeoutFallback()"],
     ["D05 GET /api/dashboard", "仅管理员，医师直接请求 403"]),
    ("CompanyForm", 780, 130, 320,
     ["+ companyName: String", "+ phone: String", "+ address: String", "+ introduction: String"],
     ["必填三项，简介 ≤500 字"]),
    ("DashboardVO", 1140, 130, 320,
     ["+ counts: Counts", "+ titles: Group[]", "+ departments: Group[]", "+ news: News[]", "+ snapshotTime: String"],
     ["+ cached: Boolean", "+ message: String"]),
    ("CompanyService", 60, 420, 320,
     ["+ validate(form)", "+ checkDuplicate(name)", "+ checkReference(id)", "+ save(form)", "+ remove(id)"],
     ["重名 409，引用冲突 409", "删除前预览 drug / company_policy"]),
    ("DashboardService", 420, 420, 320,
     ["+ aggregate()", "+ mergeNews()", "+ cacheFallback()", "+ buildVO()"],
     ["四个数量与两组分布", "两类政策合并排序取 5 条"]),
    ("CompanyVO", 780, 420, 320,
     ["+ id: String", "+ companyName: String", "+ phone: String", "+ address: String", "+ introduction: String"],
     ["主键按十进制字符串返回"]),
    ("SaleRecord", 1140, 420, 320,
     ["+ id: BIGINT UNSIGNED", "+ doctorId: BIGINT UNSIGNED", "+ drugId: BIGINT UNSIGNED", "+ locationId: BIGINT"],
     ["仅预置引用校验数据", "不提供交易入口"]),
    ("CompanyMapper", 60, 710, 320,
     ["+ selectPage(keyword, page, size)", "+ insert(form)", "+ update(id, form)", "+ delete(id)", "+ countRef(id)"],
     ["drugcompany 表读写", "uk_company_name 兜底重名"]),
    ("DashboardMapper", 420, 710, 320,
     ["+ countDoctor()", "+ countCompany()", "+ countDrug()", "+ countLocation()", "+ groupTitle() / groupDept() / news()"],
     ["数据源 doctor / drugcompany", "drug / sale_location / 两类政策"]),
    ("Drugcompany", 780, 710, 320,
     ["+ companyId: BIGINT", "+ companyName: VARCHAR(100)", "+ phone: VARCHAR(32)", "+ address: VARCHAR(255)", "+ introduction: TEXT"],
     ["PK company_id，UK company_name", "被 drug 与 company_policy 引用"]),
    ("ReferenceMapper", 1140, 710, 320,
     ["+ countDrugByCompany(id)", "+ countPolicyByCompany(id)", "+ existsByDoctor(id)", "+ existsByLocation(id)"],
     ["drug / company_policy / doctor", "sale_location / sale_record"]),
]

# 连线：起点、终点、标签
edges = [
    (0, 4, "调用"), (0, 2, "接收"), (0, 6, "返回"),
    (1, 5, "调用"), (1, 3, "返回"),
    (4, 8, "读写"), (4, 10, "映射"), (4, 11, "引用校验"),
    (5, 9, "聚合查询"), (5, 3, "组装"),
    (8, 10, "SQL"), (9, 11, "统计"), (9, 7, "读取"),
]

HEIGHTS = [200, 178, 178, 225, 225, 200, 200, 200, 225, 225, 225, 200]


def draw_class(g, idx):
    name, x, y, w, fields, notes = classes[idx]
    h = HEIGHTS[idx]
    g.rounded_rectangle((x, y, x + w, y + h), radius=12, fill="#FFFFFF", outline="#1F3864", width=3)
    g.rounded_rectangle((x, y, x + w, y + 44), radius=12, fill="#EAF0F9", outline="#1F3864", width=3)
    g.rectangle((x, y + 34, x + w, y + 46), fill="#EAF0F9")
    g.text((x + w / 2, y + 23), name, font=f_name, fill="#1F3864", anchor="mm")
    fy = y + 54
    for f in fields:
        g.text((x + 14, fy), f, font=f_text, fill="#24405D")
        fy += 23
    g.line((x, fy + 2, x + w, fy + 2), fill="#D7E1ED", width=2)
    for n in notes:
        g.text((x + 14, fy + 10), n, font=f_small, fill="#007570")
        fy += 21


def anchor(idx, other):
    name, x, y, w, _, _ = classes[idx]
    h = HEIGHTS[idx]
    _, ox, oy, _, _, _ = classes[other]
    if abs(oy - y) < 120:
        return (x + w, y + h / 2) if ox > x else (x, y + h / 2)
    return (x + w / 2, y + h) if oy > y else (x + w / 2, y)


def arrow(g, a, b, label):
    x1, y1 = a
    x2, y2 = b
    col = "#247778"
    g.line((x1, y1, x2, y2), fill=col, width=3)
    import math
    ang = math.atan2(y2 - y1, x2 - x1)
    g.polygon([(x2, y2), (x2 - 14 * math.cos(ang - 0.45), y2 - 14 * math.sin(ang - 0.45)),
               (x2 - 14 * math.cos(ang + 0.45), y2 - 14 * math.sin(ang + 0.45))], fill=col)
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    g.text((mx, my - 13), label, font=f_edge, fill="#007570", anchor="mm")


def make_png():
    im = Image.new("RGB", (W, H), "#F7FAFD")
    g = ImageDraw.Draw(im)
    g.text((W / 2, 34), "第13组 · 核心类图（医药公司管理 UC-07 / 首页面板 UC-04）", font=f_title, fill="#1F3864", anchor="mm")
    g.text((W / 2, 72), "孙智攀 04 · 设计稿 · D01–D05 · 与合稿 V0.9 表结构对齐", font=f_small, fill="#526985", anchor="mm")
    for i in range(len(classes)):
        draw_class(g, i)
    for a, b, label in edges:
        arrow(g, anchor(a, b), anchor(b, a), label)
    g.rounded_rectangle((60, 978, 1500, 1016), radius=8, fill="#EAF4F7", outline="#A2C0CF", width=2)
    g.text((W / 2, 997), "说明：Controller 负责路由与角色校验，Service 承担业务规则与事务，Mapper 读写数据库；大整数主键在 JSON 中按十进制字符串传输。", font=f_small, fill="#1F3864", anchor="mm")
    im.save(OUT / "04-核心类图.png")


def make_drawio():
    cells = []
    for i, (name, x, y, w, fields, notes) in enumerate(classes):
        h = HEIGHTS[i]
        label = escape("«class»\n" + name + "\n\n" + "\n".join(fields) + "\n\n" + "\n".join(notes))
        cells.append(f'<mxCell id="c{i}" value="{label}" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#1F3864;align=left;verticalAlign=top;spacingLeft=8;spacingTop=4;fontSize=12;" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
    for i, (a, b, label) in enumerate(edges):
        cells.append(f'<mxCell id="e{i}" value="{escape(label)}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor=#247778;fontColor=#007570;endArrow=block;" edge="1" parent="1" source="c{a}" target="c{b}"><mxGeometry relative="1" as="geometry"/></mxCell>')
    xml = ('<mxfile host="app.diagrams.net"><diagram name="核心类图" id="sun-core-class">'
           '<mxGraphModel dx="1560" dy="980" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1560" pageHeight="1040" math="0" shadow="0"><root>'
           '<mxCell id="0"/><mxCell id="1" parent="0"/>' + "".join(cells) + '</root></mxGraphModel></diagram></mxfile>')
    (OUT / "04-核心类图.drawio").write_text(xml, encoding="utf-8")


if __name__ == "__main__":
    make_png()
    make_drawio()
    print("generated:", OUT / "04-核心类图.png", OUT / "04-核心类图.drawio")
