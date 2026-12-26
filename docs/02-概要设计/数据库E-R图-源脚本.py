"""生成第13组总体数据库 E-R 图（PNG + drawio 源文件）。仅用 Pillow，坐标与 drawio 一一对应。"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import xml.etree.ElementTree as ET

W, H = 1360, 900
S = 2  # 2 倍绘制后缩放输出高清图
BASE = Path(__file__).resolve().parent

FONT_CN = "C:/Windows/Fonts/msyh.ttc"
FONT_CN_B = "C:/Windows/Fonts/msyhbd.ttc"
try:
    _f = ImageFont.truetype(FONT_CN_B, 24)
except OSError:
    FONT_CN_B = FONT_CN


def font(size, bold=False):
    return ImageFont.truetype(FONT_CN_B if bold else FONT_CN, int(size * S))


im = Image.new("RGB", (W * S, H * S), "#FFFFFF")
draw = ImageDraw.Draw(im)

xml = ET.Element("mxfile", host="app.diagrams.net", type="device")
diagram = ET.SubElement(xml, "diagram", name="数据库E-R图", id="er-diagram")
model = ET.SubElement(diagram, "mxGraphModel", dx="1360", dy="900", grid="1", gridSize="10",
                      pageWidth=str(W), pageHeight=str(H))
root = ET.SubElement(model, "root")
ET.SubElement(root, "mxCell", id="0")
ET.SubElement(root, "mxCell", id="1", parent="0")
_cid = [10]


def nid():
    _cid[0] += 1
    return str(_cid[0])


# 主题色：蓝=账号/医师/城市，绿=公司/政策/药品，橙=销售记录，灰=独立表
THEMES = {
    "blue": ("#2F5597", "#F4F8FD", "#2F5597"),
    "teal": ("#1F6F78", "#F2FAFA", "#1F6F78"),
    "green": ("#2E7D5B", "#F3FAF6", "#2E7D5B"),
    "orange": ("#B45309", "#FFF8EF", "#B45309"),
    "gray": ("#5B6B7C", "#F7F9FB", "#5B6B7C"),
}
BADGE = {"PK": "#B26A00", "FK": "#1D6F8B", "UK": "#6B46C1"}

# 表定义：(key, 中文名, 表名, 主题, x, y, [(key, 字段, 类型), ...])
TABLES = {
    "city": ("城市", "city", "blue", 40, 40, [
        ("PK", "city_id", "BIGINT"),
        ("UK", "city_code", "VARCHAR(12)"),
        ("", "city_name", "VARCHAR(80)"),
        ("", "remark", "VARCHAR(255)"),
    ]),
    "account": ("账号", "account", "blue", 360, 40, [
        ("PK", "id", "BIGINT UNSIGNED"),
        ("", "username", "VARCHAR(64)"),
        ("", "password_hash", "VARCHAR(255)"),
        ("", "role", "ENUM"),
        ("", "status", "ENUM"),
        ("", "token_version", "INT UNSIGNED"),
    ]),
    "doctor": ("医师", "doctor", "blue", 360, 260, [
        ("PK", "id", "BIGINT UNSIGNED"),
        ("FK", "account_id", "BIGINT UNSIGNED"),
        ("", "doctor_no", "VARCHAR(32)"),
        ("", "name", "VARCHAR(64)"),
        ("", "gender", "VARCHAR(12)"),
        ("", "phone", "VARCHAR(11)"),
        ("", "age", "INT UNSIGNED"),
        ("FK", "city_code", "VARCHAR(12)"),
        ("", "title", "VARCHAR(16)"),
        ("", "department", "VARCHAR(16)"),
    ]),
    "company": ("医药公司", "drugcompany", "green", 700, 40, [
        ("PK", "company_id", "BIGINT"),
        ("UK", "company_name", "VARCHAR(100)"),
        ("", "phone", "VARCHAR(32)"),
        ("", "address", "VARCHAR(255)"),
        ("", "introduction", "TEXT"),
    ]),
    "company_policy": ("公司政策", "company_policy", "green", 700, 250, [
        ("PK", "id", "BIGINT"),
        ("FK", "company_id", "BIGINT"),
        ("", "title", "VARCHAR(255)"),
        ("", "message", "TEXT"),
        ("", "publish_date", "DATE"),
    ]),
    "insurance": ("医保政策", "medical_policy", "green", 1030, 460, [
        ("PK", "id", "BIGINT"),
        ("FK", "city_id", "BIGINT"),
        ("", "title", "VARCHAR(255)"),
        ("", "message", "TEXT"),
        ("", "category", "VARCHAR(10)"),
        ("", "reimbursement_rate", "DECIMAL(5,2)"),
        ("", "publish_date", "DATE"),
        ("", "effective_date", "DATE"),
    ]),
    "medicine": ("药品", "drug", "green", 700, 460, [
        ("PK", "id", "BIGINT UNSIGNED"),
        ("", "drug_name", "VARCHAR(100)"),
        ("", "specification", "VARCHAR(100)"),
        ("", "price", "DECIMAL(10,2)"),
        ("FK", "company_id", "BIGINT"),
        ("FK", "insurance_policy_id", "BIGINT"),
        ("", "image_path", "VARCHAR(255)"),
    ]),
    "sale_location": ("销售地点", "sale_location", "blue", 40, 230, [
        ("PK", "id", "BIGINT"),
        ("", "pharmacy_name", "VARCHAR(100)"),
        ("", "phone", "VARCHAR(32)"),
        ("", "address", "VARCHAR(255)"),
        ("FK", "city_code", "VARCHAR(12)"),
        ("", "longitude", "DECIMAL(10,6)"),
        ("", "latitude", "DECIMAL(10,6)"),
    ]),
    "sale_record": ("销售记录", "sale_record", "orange", 360, 560, [
        ("PK", "id", "BIGINT UNSIGNED"),
        ("FK", "doctor_id", "BIGINT UNSIGNED"),
        ("FK", "drug_id", "BIGINT UNSIGNED"),
        ("FK", "location_id", "BIGINT"),
    ]),
    "required_material": ("必备材料", "required_material", "gray", 40, 520, [
        ("PK", "id", "BIGINT UNSIGNED"),
        ("", "title", "VARCHAR(100)"),
        ("", "content", "TEXT"),
    ]),
}

HEADER = 34
ROW = 21
PAD_BOTTOM = 10
BOX_W = 260
BOX = {}  # key -> (x, y, w, h)


def rr(x1, y1, x2, y2, r, fill=None, outline=None, width=1):
    draw.rounded_rectangle((x1 * S, y1 * S, x2 * S, y2 * S), r * S, fill=fill, outline=outline, width=width * S)


def text(x, y, s, fnt, fill="#1B2A3A", anchor="la"):
    draw.text((x * S, y * S), s, font=fnt, fill=fill, anchor=anchor)


def draw_tables():
    for key, (cn, table, theme, x, y, fields) in TABLES.items():
        h = HEADER + len(fields) * ROW + PAD_BOTTOM
        BOX[key] = (x, y, BOX_W, h)
        head, body, border = THEMES[theme]
        # 阴影与主体
        rr(x + 2, y + 3, x + BOX_W + 2, y + h + 3, 8, fill="#E4EAF1")
        rr(x, y, x + BOX_W, y + h, 8, fill=body, outline=border, width=2)
        # 表头（上方圆角，下方直边）
        rr(x, y, x + BOX_W, y + HEADER + 8, 8, fill=head)
        draw.rectangle(((x) * S, (y + HEADER - 8) * S, (x + BOX_W) * S, (y + HEADER) * S), fill=head)
        # 表头文字：中文名 + 表名
        text(x + 12, y + HEADER / 2, cn, font(15, True), fill="#FFFFFF", anchor="lm")
        text(x + BOX_W - 12, y + HEADER / 2, table, font(11.5), fill="#E8F0FA", anchor="rm")
        # 字段行
        for i, (badge, name, typ) in enumerate(fields):
            cy = y + HEADER + PAD_BOTTOM / 2 + i * ROW + ROW / 2
            fx = x + 10
            if badge:
                bw = 26
                draw.rounded_rectangle((fx * S, (cy - 8) * S, (fx + bw) * S, (cy + 8) * S), 4 * S, fill=BADGE[badge])
                text(fx + bw / 2, cy, badge, font(10, True), fill="#FFFFFF", anchor="mm")
                fx += bw + 7
            text(fx, cy, name, font(11.5), fill="#1B2A3A", anchor="lm")
            nw = font(11.5).getlength(name) / S
            tx = fx + nw + 6
            # 类型文字过长时右对齐到框内，避免溢出
            tf = font(10)
            if tx + tf.getlength(typ) / S > x + BOX_W - 8:
                tf = font(9)
            text(tx, cy + 0.5, typ, tf, fill="#5A6B7C", anchor="lm")
        # drawio 节点
        val = f"**{cn}（{table}）**\n" + "\n".join(
            (f"[{b}] " if b else "") + n + "  " + t for b, n, t in fields)
        cell = ET.SubElement(root, "mxCell", id=nid(), parent="1", vertex="1", value=val,
                             style=f"rounded=1;whiteSpace=wrap;html=0;align=left;spacingLeft=8;fontSize=11;"
                                   f"fillColor={body};strokeColor={border};fontColor=#1B2A3A;")
        ET.SubElement(cell, "mxGeometry", x=str(x), y=str(y), width=str(BOX_W), height=str(h), **{"as": "geometry"})


draw_tables()


def pill(cx, cy, label, fg="#1B2A3A"):
    w = max(22, 11 + len(label) * 8.2)
    h = 18
    draw.rounded_rectangle(((cx - w / 2) * S, (cy - h / 2) * S, (cx + w / 2) * S, (cy + h / 2) * S),
                           9 * S, fill="#FFFFFF", outline="#8DA2B8", width=1 * S)
    text(cx, cy, label, font(10.5, True), fill=fg, anchor="mm")
    cell = ET.SubElement(root, "mxCell", id=nid(), parent="1", vertex="1", value=label,
                         style="rounded=1;arcSize=50;whiteSpace=wrap;html=0;fontSize=10;fontStyle=1;"
                               "fillColor=#FFFFFF;strokeColor=#8DA2B8;fontColor=#1B2A3A;")
    ET.SubElement(cell, "mxGeometry", x=str(cx - w / 2), y=str(cy - h / 2), width=str(w), height=str(h),
                  **{"as": "geometry"})


def route(points, tags):
    """points: 折线点；tags: [(x, y, 文本), ...]"""
    pts = [(px * S, py * S) for px, py in points]
    draw.line(pts, fill="#45617B", width=2 * S, joint="curve")
    # 起点小圆点
    sx, sy = pts[0]
    draw.ellipse((sx - 3 * S, sy - 3 * S, sx + 3 * S, sy + 3 * S), fill="#45617B")
    for (px, py) in (points[0], points[-1]):
        pass
    # drawio 连线（显式坐标，段间以多个 edge 或单折线近似：这里用两端点 + 途经点）
    cell = ET.SubElement(root, "mxCell", id=nid(), parent="1", edge="1",
                         style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=0;strokeColor=#45617B;endArrow=none;")
    geo = ET.SubElement(cell, "mxGeometry", relative="1", **{"as": "geometry"})
    ET.SubElement(geo, "mxPoint", x=str(points[0][0]), y=str(points[0][1]), **{"as": "sourcePoint"})
    ET.SubElement(geo, "mxPoint", x=str(points[-1][0]), y=str(points[-1][1]), **{"as": "targetPoint"})
    for tx, ty, label in tags:
        pill(tx, ty, label)


# 主外键关系与基数：先“1”端，后“N/0..1”端
route([(300, 104), (338, 104), (338, 330), (360, 330)], [(316, 90, "1"), (338, 250, "N")])            # city 1 : N doctor
route([(490, 210), (490, 260)], [(490, 222, "1"), (490, 244, "0..1")])                               # account 1 : 0..1 doctor
route([(170, 168), (170, 230)], [(170, 186, "1"), (170, 212, "N")])                                   # city 1 : N sale_location
route([(830, 189), (830, 250)], [(830, 205, "1"), (830, 231, "N")])                                   # drugcompany 1 : N company_policy
route([(960, 115), (995, 115), (995, 530), (960, 530)], [(976, 100, "1"), (995, 495, "N")])            # drugcompany 1 : N drug
route([(1030, 560), (960, 560)], [(1014, 547, "1"), (978, 574, "N")])                                 # medical_policy 1 : N drug
route([(300, 335), (330, 335), (330, 600), (360, 600)], [(314, 322, "1"), (330, 574, "N")])            # sale_location 1 : N sale_record
route([(490, 514), (490, 560)], [(490, 527, "1"), (490, 546, "N")])                                   # doctor 1 : N sale_record
route([(700, 600), (680, 600), (680, 650), (620, 650)], [(683, 587, "1"), (668, 626, "N")])            # drug 1 : N sale_record
route([(190, 40), (190, 26), (1160, 26), (1160, 460)], [(208, 36, "1"), (1160, 444, "0..1")])          # city 1 : N medical_policy (city_id 可空)

# 独立表注记
text(170, 660, "独立维护，不设外键", font(11), fill="#5B6B7C", anchor="mm")
text(170, 678, "（按报销事项由管理员维护）", font(10), fill="#7A8A99", anchor="mm")

# 底部说明
rr(40, 802, 1320, 886, 8, fill="#F8FAFC", outline="#CBD5E1", width=1)
text(56, 820, "说明：PK＝主键，FK＝外键，UK＝唯一键；连线表示外键引用，两端“1 / N”“1 : 0..1”为基数；全部外键 ON DELETE RESTRICT，不级联删除（BR-02）.",
     font(12), fill="#1B2A3A", anchor="lm")
text(56, 844, "建表顺序（依赖前置）：city → account → doctor → drugcompany → company_policy → medical_policy → drug / required_material / sale_location → sale_record",
     font(11.5), fill="#334255", anchor="lm")
text(56, 866, "实体与数据表一一对应：10 个实体 → 10 张主表；账号与医师为一对零或一；公司、医保政策、网点为有符号 BIGINT，医师、药品为 BIGINT UNSIGNED。", font(10), fill="#7A8A99", anchor="lm")

out = BASE / "数据库E-R图.png"
im = im.resize((W, H), Image.LANCZOS)
im.save(out)
ET.ElementTree(xml).write(BASE / "数据库E-R图.drawio", encoding="utf-8", xml_declaration=True)
print("saved", out, out.stat().st_size, "bytes")
