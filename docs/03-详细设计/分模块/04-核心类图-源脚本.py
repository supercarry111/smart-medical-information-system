# -*- coding: utf-8 -*-
"""生成 D01-D05 核心类图（PNG + drawio）与逐类说明表。

风格对照《UML-CodeArts 软件建模》第 19-22 页示例：
- 每个模块一张 5-6 个类的朴素 UML 类图，使用 draw.io 默认淡紫类框；
- 属性写成「可见性 类型 名称」，方法写成「可见性 方法名(参数名: 类型) 返回类型」；
- 只画三种关系：依赖（虚线开箭头）、关联（实线开箭头）、实现（虚线空心三角）；
- 异常、默认值、事件等明细放在逐类说明表，不塞进类框。
"""

import html
import pathlib
from PIL import Image, ImageDraw, ImageFont

BASE = pathlib.Path(__file__).resolve().parent
FONT = "C:/Windows/Fonts/msyh.ttc"
BOLD = "C:/Windows/Fonts/msyhbd.ttc"

f_title = ImageFont.truetype(BOLD, 17)
f_cls = ImageFont.truetype(BOLD, 14)
f_line = ImageFont.truetype(FONT, 13)
f_edge = ImageFont.truetype(FONT, 12)

BG = "#FFFFFF"
BOX = "#ECECFF"       # draw.io 默认 UML 类填充
IFACE = "#DAE8FC"     # 接口稍作区分
BORDER = "#666666"
SPLIT = "#B4B4B4"
TEXT = "#000000"


def a(v, t, n):
    return (v, t, n)


def m(v, name, params, ret):
    return (v, name, params, ret)


MODULES = [
    {
        "title": "图 2.2-1　医药公司管理类图（D01–D04）",
        "png": "04-核心类图.png",
        "w": 1240,
        "h": 950,
        "classes": [
            {
                "name": "CompanyController", "kind": "class",
                "x": 420, "y": 70, "w": 340,
                "attrs": [a("-", "CompanyService", "companyService")],
                "methods": [
                    m("+", "list", "keyword: String, pageNum: int, pageSize: int", "Result"),
                    m("+", "add", "dto: CompanyDTO", "Result"),
                    m("+", "update", "id: Long, dto: CompanyDTO", "Result"),
                    m("+", "delete", "id: Long", "Result"),
                ],
                "pkg": "medical.company", "extends": "无", "implements": "无",
                "default": "由 Spring 依赖注入，无显式默认值",
                "method_desc": {
                    "list": "D01 名称或编号模糊分页查询，医师同样可查",
                    "add": "D02 管理员新增公司，重名返回 409",
                    "update": "D03 管理员修改公司，重名返回 409",
                    "delete": "D04 删除无引用公司，有引用返回 409",
                },
                "exception": {
                    "list": "IllegalArgumentException",
                    "add": "IllegalArgumentException、DuplicateCompanyException",
                    "update": "IllegalArgumentException、DuplicateCompanyException、NoSuchElementException",
                    "delete": "NoSuchElementException、ReferenceConflictException",
                },
                "normal": "管理员按名称或编号查询公司分页列表，再新增或修改一条记录",
                "error": "医师写操作 403；重名 409；删除有药品或公司政策引用时 409",
                "table": "drugcompany",
            },
            {
                "name": "CompanyDTO", "kind": "class",
                "x": 30, "y": 280, "w": 250,
                "attrs": [
                    a("-", "String", "companyName"),
                    a("-", "String", "phone"),
                    a("-", "String", "address"),
                    a("-", "String", "introduction"),
                ],
                "methods": [m("+", "get/set", "", "void")],
                "pkg": "medical.company.dto", "extends": "无", "implements": "无",
                "default": "字段均未赋默认值；introduction 可为 null",
                "method_desc": {"get/set": "各字段的读写方法"},
                "exception": {"get/set": "无"},
                "normal": "接收新增或修改表单的四个字段",
                "error": "companyName、phone、address 为空或超长时由 Controller 拒绝，返回 400",
                "table": "drugcompany",
            },
            {
                "name": "CompanyService", "kind": "interface",
                "x": 880, "y": 250, "w": 330,
                "attrs": [],
                "methods": [
                    m("+", "list", "keyword: String, pageNum: int, pageSize: int", "List<Company>"),
                    m("+", "add", "company: Company", "int"),
                    m("+", "update", "company: Company", "int"),
                    m("+", "delete", "id: Long", "int"),
                ],
                "pkg": "medical.company.service", "extends": "无", "implements": "无",
                "default": "接口无属性",
                "method_desc": {
                    "list": "按关键词分页查询公司实体列表",
                    "add": "保存新公司，返回影响行数",
                    "update": "按主键更新公司，返回影响行数",
                    "delete": "校验引用后按主键删除，返回影响行数",
                },
                "exception": {
                    "list": "无",
                    "add": "DuplicateCompanyException",
                    "update": "DuplicateCompanyException、NoSuchElementException",
                    "delete": "NoSuchElementException、ReferenceConflictException",
                },
                "normal": "供 CompanyController 调用的业务接口",
                "error": "由 CompanyServiceImpl 抛出，Controller 统一转为约定错误体",
                "table": "drugcompany、drug、company_policy",
            },
            {
                "name": "CompanyServiceImpl", "kind": "class",
                "x": 400, "y": 470, "w": 350,
                "attrs": [a("-", "CompanyMapper", "companyMapper")],
                "methods": [
                    m("+", "list", "keyword: String, pageNum: int, pageSize: int", "List<Company>"),
                    m("+", "add", "company: Company", "int"),
                    m("+", "update", "company: Company", "int"),
                    m("+", "delete", "id: Long", "int"),
                ],
                "pkg": "medical.company.service.impl", "extends": "无", "implements": "CompanyService",
                "default": "companyMapper 由构造器注入，无显式默认值",
                "method_desc": {
                    "list": "去空格后调用 Mapper 按名称或编号筛选，并计算分页",
                    "add": "校验必填与长度后插入，捕获唯一键冲突转 409",
                    "update": "先查存在性再更新，捕获唯一键冲突转 409",
                    "delete": "先查药品与政策引用，无引用才执行删除",
                },
                "exception": {
                    "list": "IllegalArgumentException",
                    "add": "IllegalArgumentException、DuplicateCompanyException",
                    "update": "IllegalArgumentException、DuplicateCompanyException、NoSuchElementException",
                    "delete": "NoSuchElementException、ReferenceConflictException",
                },
                "normal": "去首尾空格后查库分页；新增/修改后由 Controller 返回最新列表所需结果",
                "error": "数据库 uk_company_name 冲突转 409；删除前查到引用转 409 并附 referenceType",
                "table": "drugcompany",
            },
            {
                "name": "CompanyMapper", "kind": "interface",
                "x": 30, "y": 700, "w": 320,
                "attrs": [],
                "methods": [
                    m("+", "selectByKeyword", "keyword: String", "List<Company>"),
                    m("+", "selectById", "id: Long", "Company"),
                    m("+", "insert", "company: Company", "int"),
                    m("+", "updateById", "company: Company", "int"),
                    m("+", "deleteById", "id: Long", "int"),
                ],
                "pkg": "medical.company.mapper", "extends": "无", "implements": "无",
                "default": "接口无属性",
                "method_desc": {
                    "selectByKeyword": "按 company_name 或 company_id 模糊查询",
                    "selectById": "按公司主键查询单条记录",
                    "insert": "插入一条公司记录",
                    "updateById": "按主键更新公司记录",
                    "deleteById": "按主键删除公司记录",
                },
                "exception": {
                    "selectByKeyword": "无", "selectById": "无",
                    "insert": "DuplicateKeyException",
                    "updateById": "DuplicateKeyException", "deleteById": "无",
                },
                "normal": "对 drugcompany 表执行查询、插入、更新、删除",
                "error": "违反 uk_company_name 时由 MyBatis 抛 DuplicateKeyException",
                "table": "drugcompany",
            },
            {
                "name": "Company", "kind": "class",
                "x": 880, "y": 660, "w": 330,
                "attrs": [
                    a("-", "Long", "companyId"),
                    a("-", "String", "companyName"),
                    a("-", "String", "phone"),
                    a("-", "String", "address"),
                    a("-", "String", "introduction"),
                ],
                "methods": [m("+", "get/set", "", "void")],
                "pkg": "medical.company.entity", "extends": "无", "implements": "无",
                "default": "各字段未赋默认值；introduction 允许 null，其余字段 NOT NULL",
                "method_desc": {"get/set": "各字段的读写方法"},
                "exception": {"get/set": "无"},
                "normal": "映射 drugcompany 表一行，由 Service 传给 Mapper",
                "error": "JSON 层 companyId 按十进制字符串传输，Service/Mapper 层用 Long",
                "table": "drugcompany",
            },
        ],
        "edges": [
            ("CompanyController", "left", "CompanyDTO", "top", "assoc", ""),
            ("CompanyController", "right", "CompanyService", "top", "dep", ""),
            ("CompanyServiceImpl", "right", "CompanyService", "bottom", "impl", ""),
            ("CompanyServiceImpl", "left", "CompanyMapper", "right", "dep", ""),
            ("CompanyServiceImpl", "bottom", "Company", "top", "assoc", ""),
            ("CompanyMapper", "right", "Company", "left", "assoc", ""),
        ],
        "note": "关系说明：Controller 依赖 Service 接口、关联 CompanyDTO；ServiceImpl 实现 Service 接口，依赖 Mapper 并关联 Company；Mapper 关联 Company。",
    },
    {
        "title": "图 2.2-2　首页数据面板类图（D05）",
        "png": "04-数据面板类图.png",
        "w": 1240,
        "h": 850,
        "classes": [
            {
                "name": "DashboardController", "kind": "class",
                "x": 420, "y": 70, "w": 340,
                "attrs": [a("-", "DashboardService", "dashboardService")],
                "methods": [m("+", "overview", "", "Result")],
                "pkg": "medical.dashboard", "extends": "无", "implements": "无",
                "default": "由 Spring 依赖注入，无显式默认值",
                "method_desc": {"overview": "D05 返回首页统计快照，仅管理员可访问"},
                "exception": {"overview": "ForbiddenException、ServiceUnavailableException"},
                "normal": "管理员请求 GET /api/dashboard，返回同一快照的统计与资讯",
                "error": "医师 403；统计超时且无缓存 503，保留已显示内容并提示重试",
                "table": "doctor、drugcompany、drug、sale_location、medical_policy、company_policy",
            },
            {
                "name": "DashboardService", "kind": "interface",
                "x": 880, "y": 240, "w": 330,
                "attrs": [],
                "methods": [m("+", "overview", "", "DashboardVO")],
                "pkg": "medical.dashboard.service", "extends": "无", "implements": "无",
                "default": "接口无属性",
                "method_desc": {"overview": "获取面板快照的业务接口"},
                "exception": {"overview": "ServiceUnavailableException"},
                "normal": "供 DashboardController 调用的面板业务接口",
                "error": "超时无快照时由实现类抛出",
                "table": "同 DashboardServiceImpl",
            },
            {
                "name": "DashboardServiceImpl", "kind": "class",
                "x": 400, "y": 410, "w": 350,
                "attrs": [
                    a("-", "DashboardMapper", "dashboardMapper"),
                    a("-", "Map<String, DashboardVO>", "cache"),
                ],
                "methods": [m("+", "overview", "", "DashboardVO")],
                "pkg": "medical.dashboard.service.impl", "extends": "无", "implements": "DashboardService",
                "default": "cache 初始化为空 ConcurrentHashMap，按账号隔离",
                "method_desc": {"overview": "取同一快照填充 counts、职称、科室与资讯；超时按缓存兜底"},
                "exception": {"overview": "ServiceUnavailableException"},
                "normal": "统计成功返回 200、cached=false 并更新快照与缓存",
                "error": "超时有上次快照返回 200、cached=true 且提示数据延迟；无快照 503；权限失效清空缓存",
                "table": "同 DashboardMapper",
            },
            {
                "name": "DashboardVO", "kind": "class",
                "x": 30, "y": 540, "w": 310,
                "attrs": [
                    a("-", "Map<String, Long>", "counts"),
                    a("-", "List<Map<String, Object>>", "titles"),
                    a("-", "List<Map<String, Object>>", "departments"),
                    a("-", "List<Map<String, Object>>", "news"),
                    a("-", "String", "snapshotTime"),
                    a("-", "boolean", "cached"),
                    a("-", "String", "message"),
                ],
                "methods": [m("+", "get/set", "", "void")],
                "pkg": "medical.dashboard.vo", "extends": "无", "implements": "无",
                "default": "counts 与三个列表初始化为空集合；cached 默认 false；message 默认 null",
                "method_desc": {"get/set": "各字段的读写方法"},
                "exception": {"get/set": "无"},
                "normal": "封装面板一次查询的同一快照结果，直接序列化为 JSON",
                "error": "字段与 D05 一致，不返回数据库内部字段",
                "table": "无直接表映射，由多表统计组装",
            },
            {
                "name": "DashboardMapper", "kind": "interface",
                "x": 880, "y": 470, "w": 330,
                "attrs": [],
                "methods": [
                    m("+", "countDoctors", "", "Long"),
                    m("+", "countCompanies", "", "Long"),
                    m("+", "countDrugs", "", "Long"),
                    m("+", "countLocations", "", "Long"),
                    m("+", "groupTitles", "", "List<Map<String, Object>>"),
                    m("+", "groupDepartments", "", "List<Map<String, Object>>"),
                    m("+", "recentNews", "", "List<Map<String, Object>>"),
                ],
                "pkg": "medical.dashboard.mapper", "extends": "无", "implements": "无",
                "default": "接口无属性",
                "method_desc": {
                    "countDoctors": "统计 doctor 行数",
                    "countCompanies": "统计 drugcompany 行数",
                    "countDrugs": "统计 drug 行数",
                    "countLocations": "统计 sale_location 行数",
                    "groupTitles": "按职称分组计数，含未填写",
                    "groupDepartments": "按科室分组计数，其他与未填写分开",
                    "recentNews": "合并两类政策，日期倒序、同日医保优先，取前 5 条",
                },
                "exception": {k: "无" for k in ("countDoctors", "countCompanies", "countDrugs", "countLocations", "groupTitles", "groupDepartments", "recentNews")},
                "normal": "为面板提供四项计数、两个分组统计与五条资讯",
                "error": "查询超时由上层捕获并触发缓存兜底",
                "table": "doctor、drugcompany、drug、sale_location、medical_policy、company_policy",
            },
        ],
        "edges": [
            ("DashboardController", "right", "DashboardService", "top", "dep", ""),
            ("DashboardServiceImpl", "right", "DashboardService", "bottom", "impl", ""),
            ("DashboardServiceImpl", "left", "DashboardVO", "right", "assoc", ""),
            ("DashboardServiceImpl", "bottom", "DashboardMapper", "left", "dep", ""),
        ],
        "note": "关系说明：Controller 依赖 Service 接口；ServiceImpl 实现 Service 接口，依赖 Mapper 并关联 DashboardVO。资讯合并遵循 BR-06。",
    },
]


def wrap(draw, text, font, max_w):
    """按空格分词折行，续行缩进两个空格；单个词超宽才按字符断。"""
    lines, cur = [], ""
    for tok in text.split(" "):
        if not cur:
            cur = tok
            continue
        trial = cur + " " + tok
        if draw.textlength(trial, font=font) <= max_w:
            cur = trial
        else:
            lines.append(cur)
            cur = "  " + tok
    if cur:
        lines.append(cur)
    if not lines:
        return [""]
    # 单个 token 自身超宽时退化为按字符折行
    out = []
    for line in lines:
        if draw.textlength(line, font=font) <= max_w:
            out.append(line)
            continue
        buf = ""
        for ch in line:
            if buf and draw.textlength(buf + ch, font=font) > max_w:
                out.append(buf)
                buf = "  " + ch
            else:
                buf += ch
        if buf:
            out.append(buf)
    return out


def fmt_attr(a_):
    v, t, n = a_
    return f"{v} {t} {n}"


def fmt_method(m_):
    v, name, params, ret = m_
    return f"{v} {name}({params}) {ret}"


def class_lines(draw, c):
    title = "«interface»" if c["kind"] == "interface" else ""
    alines = [wrap(draw, fmt_attr(x), f_line, c["w"] - 28) for x in c["attrs"]]
    mlines = [wrap(draw, fmt_method(x), f_line, c["w"] - 28) for x in c["methods"]]
    flat_a = [s for part in alines for s in part]
    flat_m = [s for part in mlines for s in part]
    h = 36 + (18 if title else 0) + 14 + len(flat_a) * 20 + 12 + len(flat_m) * 20 + 10
    return title, flat_a, flat_m, h


def arrow(draw, p1, p2, kind, color="#333333"):
    if kind == "dep":
        draw.line([p1, p2], fill=color, width=1)
        dash = 7
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        length = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / length, dy / length
        px, py = -uy, ux
        s = 0
        while s < length - 10:
            e = min(s + dash, length - 10)
            draw.line([(p1[0] + ux * s, p1[1] + uy * s), (p1[0] + ux * e, p1[1] + uy * e)], fill=color, width=1)
            s += dash + 8
        # 开放箭头
        ax, ay = p2[0] - ux * 9, p2[1] - uy * 9
        draw.line([(ax + px * 5, ay + py * 5), p2, (ax - px * 5, ay - py * 5)], fill=color, width=1)
    elif kind == "impl":
        draw.line([p1, p2], fill=color, width=1)
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        length = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / length, dy / length
        px, py = -uy, ux
        s = 0
        while s < length - 11:
            e = min(s + 6, length - 11)
            draw.line([(p1[0] + ux * s, p1[1] + uy * s), (p1[0] + ux * e, p1[1] + uy * e)], fill=color, width=1)
            s += 14
        ax, ay = p2[0] - ux * 11, p2[1] - uy * 11
        tip = [(ax + px * 7, ay + py * 7), p2, (ax - px * 7, ay - py * 7)]
        draw.polygon(tip, fill="#FFFFFF", outline=color)
        draw.line(tip + [tip[0]], fill=color, width=1)
    else:  # assoc 实线开箭头
        draw.line([p1, p2], fill=color, width=1)
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        length = (dx * dx + dy * dy) ** 0.5 or 1
        ux, uy = dx / length, dy / length
        px, py = -uy, ux
        ax, ay = p2[0] - ux * 9, p2[1] - uy * 9
        draw.line([(ax + px * 4, ay + py * 4), p2, (ax - px * 4, ay - py * 4)], fill=color, width=1)


def anchor(box, side):
    x, y, w, h = box
    return {
        "top": (x + w / 2, y),
        "bottom": (x + w / 2, y + h),
        "left": (x, y + h / 2),
        "right": (x + w, y + h / 2),
    }[side]


def draw_module(mod):
    img = Image.new("RGB", (mod["w"], mod["h"]), BG)
    g = ImageDraw.Draw(img)
    g.text((30, 22), mod["title"], font=f_title, fill=TEXT)
    boxes = {}
    for c in mod["classes"]:
        title, flat_a, flat_m, h = class_lines(g, c)
        x, y, w = c["x"], c["y"], c["w"]
        boxes[c["name"]] = (x, y, w, h)
        fill = IFACE if c["kind"] == "interface" else BOX
        g.rectangle((x, y, x + w, y + h), fill=fill, outline=BORDER, width=1)
        fy = y
        if title:
            g.text((x + w / 2, fy + 16), title, font=f_line, fill=TEXT, anchor="mm")
            fy += 30
        g.text((x + w / 2, fy + 18), c["name"], font=f_cls, fill=TEXT, anchor="mm")
        fy += 36
        if not flat_a and not flat_m:
            continue
        if flat_a:
            g.line((x, fy, x + w, fy), fill=SPLIT)
            fy += 7
            for s in flat_a:
                g.text((x + 12, fy + 8), s, font=f_line, fill=TEXT, anchor="lm")
                fy += 20
            fy += 5
        else:
            g.line((x, fy, x + w, fy), fill=SPLIT)
            fy += 7
        if flat_m:
            g.line((x, fy, x + w, fy), fill=SPLIT)
            fy += 7
            for s in flat_m:
                g.text((x + 12, fy + 8), s, font=f_line, fill=TEXT, anchor="lm")
                fy += 20
    for frm, fside, to, tside, kind, label in mod["edges"]:
        p1 = anchor(boxes[frm], fside)
        p2 = anchor(boxes[to], tside)
        arrow(g, p1, p2, kind)
        if label:
            g.text(((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 - 10), label, font=f_edge, fill=TEXT, anchor="mm")
    img.save(BASE / mod["png"])
    return boxes


def drawio_html(c, title, flat_a, flat_m):
    def cell(lines):
        return "".join(f'<div style="white-space:nowrap;">{html.escape(s)}</div>' for s in lines)
    parts = [f'<div style="text-align:center;font-weight:bold;">{html.escape(c["name"])}</div>']
    if title:
        parts.insert(0, f'<div style="text-align:center;">{html.escape(title)}</div>')
    if c["attrs"] or c["methods"]:
        parts.append('<hr size="1" style="border-color:#B4B4B4;"/>')
        if c["attrs"]:
            parts.append(cell(flat_a))
        if c["attrs"] and c["methods"]:
            parts.append('<hr size="1" style="border-color:#B4B4B4;"/>')
        if c["methods"]:
            parts.append(cell(flat_m))
    return (
        '<div style="background-color:' + (IFACE if c["kind"] == "interface" else BOX)
        + ';border:1px solid #666666;font-family:Microsoft YaHei;font-size:13px;color:#000000;padding:2px;">'
        + "".join(parts) + "</div>"
    )


def drawio_xml():
    pages = []
    for mi, mod in enumerate(MODULES):
        g = ImageDraw.Draw(Image.new("RGB", (10, 10)))
        cells = []
        boxes = {}
        for ci, c in enumerate(mod["classes"]):
            title, flat_a, flat_m, h = class_lines(g, c)
            boxes[c["name"]] = (c["x"], c["y"], c["w"], h)
            style = "rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;align=left;verticalAlign=top;"
            cells.append(
                f'<mxCell id="c{mi}_{ci}" value="{html.escape(drawio_html(c, title, flat_a, flat_m), quote=True)}" '
                f'style="{style}" vertex="1" parent="1">'
                f'<mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{h}" as="geometry"/></mxCell>'
            )
        for ei, (frm, fside, to, tside, kind, label) in enumerate(mod["edges"]):
            p1, p2 = anchor(boxes[frm], fside), anchor(boxes[to], tside)
            if kind == "dep":
                style = "endArrow=open;dashed=1;strokeColor=#333333;html=1;"
            elif kind == "impl":
                style = "endArrow=block;endFill=0;dashed=1;strokeColor=#333333;html=1;"
            else:
                style = "endArrow=open;strokeColor=#333333;html=1;"
            cells.append(
                f'<mxCell id="e{mi}_{ei}" value="{html.escape(label)}" style="{style}" edge="1" parent="1">'
                f'<mxGeometry relative="1" as="geometry">'
                f'<mxPoint x="{p1[0]:.0f}" y="{p1[1]:.0f}" as="sourcePoint"/>'
                f'<mxPoint x="{p2[0]:.0f}" y="{p2[1]:.0f}" as="targetPoint"/>'
                f'</mxGeometry></mxCell>'
            )
        pages.append(
            f'<diagram id="m{mi}" name="{html.escape(mod["title"])}">'
            + "<mxGraphModel dx=\"1180\" dy=\"950\" grid=\"1\" gridSize=\"10\" guides=\"1\" page=\"1\">"
            + '<root><mxCell id="0"/><mxCell id="1" parent="0"/>'
            + "".join(cells)
            + "</root></mxGraphModel></diagram>"
        )
    return '<mxfile host="app.diagrams.net" version="21.0.0">' + "".join(pages) + "</mxfile>"


def spec_md():
    out = [
        "# D01–D05 核心类图与逐类说明表",
        "",
        "孙智攀 · 成员 4 · 医药公司管理（D01–D04）与首页数据面板（D05）",
        "",
        "## 1 建模口径",
        "",
        "- 依据《UML-CodeArts 软件建模》第 19–22 页与学院《设计类说明表》模板；每张模块视图控制在 5–6 个类，与课件“用户模块 UML 类图”示例保持同一粒度。",
        "- 类框中属性写「可见性 类型 名称」，方法写「可见性 方法名(参数名: 类型) 返回类型」；异常、默认值、事件等明细放在逐类说明表，不挤入类框。",
        "- 关系只画三种：虚线开箭头＝依赖（临时调用），实线开箭头＝关联（长期持有），虚线空心三角＝实现（指向接口）。",
        "- 属性一律使用 Java 类型；SQL 的 BIGINT、VARCHAR 留在数据字典，JSON 层大整数主键以十进制字符串传输。",
        "- 仓库当前尚无后端实现类，下列类名与签名均为**拟实现**，建模权限已开通，待迁入组内 CodeArts 模型工程并对照代码核实。",
        "",
        "| 建模登记项 | 当前值 |",
        "|---|---|",
        "| 建模工具 | 组内 CodeArts 软件建模（权限已开通，正在迁入；现交可编辑 drawio 源文件，不以截图充当建模证明） |",
        "| 工程名 / 图名 | 待组长确认；图名暂定「第13组-核心类图」，含「医药公司管理」「首页数据面板」两页 |",
        "| 模型路径 / 导出日期 | 待迁入后回填 |",
        "| 对应代码提交号 | 对照基线 `cee26e0`（D01–D05 为拟实现，尚无后端代码提交） |",
        "",
        "迁入范围仅本人 D01–D05 的两页（源文件 `04-核心类图.drawio`，可用 `04-核心类图.png`、`04-数据面板类图.png` 核对），A、B、C、E 各组由各人自行迁入，本人不代建页面、不代填登记项。",
        "",
        "## 2 核心类图",
        "",
        "| 图号与图名 | 文件 | 覆盖范围 |",
        "|---|---|---|",
    ]
    for mod in MODULES:
        out.append(f'| {mod["title"]} | `{mod["png"]}` | {", ".join(c["name"] for c in mod["classes"])} |')
    out += ["", "## 3 逐类说明表", ""]
    idx = 0
    for mi, mod in enumerate(MODULES, 1):
        for c in mod["classes"]:
            idx += 1
            label = "接口" if c["kind"] == "interface" else "类"
            out += [
                f"### 3.{idx} {c['name']}（{label}）",
                "",
                "| 项目 | 内容 |",
                "|---|---|",
                f"| 类名 | {c['name']} |",
                f"| 所属包 | {c['pkg']} |",
                f"| 继承 | {c['extends']} |",
                f"| 实现 | {c['implements']} |",
                "| 状态 | 拟实现（对照基线 cee26e0，尚无后端代码） |",
                "",
                "属性：",
                "",
                "| 名称 | 类型 | 默认值 | Pub/Prv/Pro |",
                "|---|---|---|---|",
            ]
            if c["attrs"]:
                for v, t, n in c["attrs"]:
                    acc = {"+": "Pub", "-": "Prv", "#": "Pro", "~": "包内"}[v]
                    out.append(f"| {n} | {t} | 未赋默认值 | {acc} |")
            else:
                out.append("| 无 | 无 | 接口无属性 | 无 |")
            out += ["", f"> 默认值与可空说明：{c['default']}。", ""]
            out += [
                "",
                "方法：",
                "",
                "| 名称 | 参数 | 返回值 | 异常 | 描述 |",
                "|---|---|---|---|---|",
            ]
            for v, name, params, ret in c["methods"]:
                acc = {"+": "Pub", "-": "Prv", "#": "Pro", "~": "包内"}[v]
                out.append(
                    f"| {acc} {name} | {params if params else '无'} | {ret} | "
                    f"{c['exception'].get(name, '无')} | {c['method_desc'].get(name, '')} |"
                )
            out += [
                "",
                "事件：",
                "",
                "| 名称 | 条件 | 参数 | 目的 |",
                "|---|---|---|---|",
                "| 无 | 本类不发布事件（适用范围：D01–D05 同步请求响应，未引入异步事件） | 无 | 无 |",
                "",
                f"代码位置或目标包名：`{c['pkg']}.{c['name']}`（拟实现）　图号与图名：{mod['title']}　对应表字段：{c['table']}",
                "",
                f"正常路径：{c['normal']}　异常分支：{c['error']}",
                "",
            ]
    out += [
        "## 4 图与说明",
        "",
    ]
    for mod in MODULES:
        out += [f"- {mod['note']}", ""]
    out += [
        "- 两张图对应本人负责的 D01–D05；类图中的 `Result` 为本组统一响应包装，分页结果为 `{\"total\",\"records\"}`（不套 `data`）。",
        "- 说明表中的异常名是拟实现时的处理约定，最终以后端工程实际抛出并捕获的类型为准，待代码落地后逐项核实。",
    ]
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    for mod in MODULES:
        boxes = draw_module(mod)
        print(mod["png"], "classes:", len(boxes), "edges:", len(mod["edges"]),
              "sizes:", [(k, v[2], v[3]) for k, v in boxes.items()])
    (BASE / "04-核心类图.drawio").write_text(drawio_xml(), encoding="utf-8")
    (BASE / "04-孙智攀-核心类图与类说明表.md").write_text(spec_md(), encoding="utf-8")
    print("drawio pages:", len(MODULES), "spec written")
