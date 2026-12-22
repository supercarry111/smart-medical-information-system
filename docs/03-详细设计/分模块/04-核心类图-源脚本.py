# -*- coding: utf-8 -*-
"""孙智攀 04 · 核心类图与逐类说明表源脚本（D01–D05：医药公司管理 / 首页面板）。

单一数据源生成三份交付物，保证图、drawio 与逐类说明表的方法名和参数一致：
  - 04-核心类图.png          离线预览图（UML 三栏类框：名称 / 属性 / 操作）
  - 04-核心类图.drawio       可编辑源文件（待迁入 CodeArts 模型工程）
  - 04-孙智攀-核心类图与类说明表.md  按课堂模板逐类填写属性、方法、事件

属性一律写 Java 类型，SQL 的 BIGINT/VARCHAR/TEXT 只留在数据字典；
大整数主键在 JSON 层以十进制字符串传输，Service/Mapper 层用 Long。
"""
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
W, H = 2240, 1980
FONT = "C:/Windows/Fonts/msyh.ttc"
BOLD = "C:/Windows/Fonts/msyhbd.ttc"
f_title = ImageFont.truetype(BOLD, 32)
f_sub = ImageFont.truetype(FONT, 17)
f_name = ImageFont.truetype(BOLD, 20)
f_sec = ImageFont.truetype(BOLD, 14)
f_attr = ImageFont.truetype(FONT, 13)
f_op = ImageFont.truetype(FONT, 12)
f_edge = ImageFont.truetype(FONT, 14)
f_note = ImageFont.truetype(FONT, 16)

# ---------------------------------------------------------------------------
# 单一数据源：类与接口定义
# access: + Pub / - Prv / # Pro / ~ Pkg
# ---------------------------------------------------------------------------
CLASSES = [
    dict(
        key="CompanyController", kind="class", name="CompanyController", pkg="medical.company",
        x=40, y=120, w=500,
        inherits="无显式继承", implements="无",
        attrs=[("- companyService", "CompanyService", "构造注入，无默认值", "Prv，final")],
        methods=[
            ("+", "page", "keyword: String, page: int, size: int", "PageVO<CompanyVO>", "IllegalArgumentException", "D01 按公司名称或编号分页查询"),
            ("+", "create", "form: CompanyForm", "CompanyVO", "IllegalArgumentException, DuplicateCompanyException", "D02 新增医药公司"),
            ("+", "update", "id: String, form: CompanyForm", "CompanyVO", "IllegalArgumentException, NoSuchElementException, DuplicateCompanyException", "D03 修改医药公司"),
            ("+", "delete", "id: String", "void", "NoSuchElementException, ReferenceConflictException", "D04 删除医药公司"),
            ("-", "requireAdmin", "", "void", "ForbiddenException", "越权校验，医师返回 403"),
        ],
        events=[],
        code="拟实现 · medical/company/CompanyController.java",
        tables="drugcompany",
        normal="管理员查询、新增、修改、删除；医师仅可 D01 查询",
        error="400 参数非法、401 令牌失效、403 越权、404 不存在、409 重名或引用冲突、500 数据库异常",
    ),
    dict(
        key="DashboardController", kind="class", name="DashboardController", pkg="medical.dashboard",
        x=580, y=120, w=500,
        inherits="无显式继承", implements="无",
        attrs=[("- dashboardService", "DashboardService", "构造注入，无默认值", "Prv，final")],
        methods=[
            ("+", "overview", "", "DashboardVO", "UnauthorizedException, ForbiddenException, DashboardTimeoutException", "D05 首页统计聚合"),
            ("-", "requireAdmin", "", "void", "ForbiddenException", "仅管理员，医师 403"),
        ],
        events=[],
        code="拟实现 · medical/dashboard/DashboardController.java",
        tables="doctor、drugcompany、drug、sale_location、medical_policy、company_policy",
        normal="管理员取得同一快照的四项统计、两组分布与五条资讯",
        error="401 令牌失效、403 越权、503 统计超时且无缓存",
    ),
    dict(
        key="CompanyForm", kind="class", name="CompanyForm", pkg="medical.company.dto",
        x=1120, y=120, w=500, stereo="«DTO»",
        inherits="无显式继承", implements="无",
        attrs=[
            ("+ companyName", "String", "null（必填，trim 后非空，≤100 字符）", "Pub"),
            ("+ phone", "String", "null（必填，trim 后非空，≤32 字符）", "Pub"),
            ("+ address", "String", "null（必填，trim 后非空，≤255 字符）", "Pub"),
            ("+ introduction", "String", "null（选填，允许 null，≤500 字符）", "Pub"),
        ],
        methods=[],
        events=[],
        code="拟实现 · medical/company/dto/CompanyForm.java",
        tables="drugcompany",
        normal="D02/D03 表单承载，字段与接口契约一致",
        error="由 CompanyServiceImpl 校验并抛 IllegalArgumentException",
    ),
    dict(
        key="CompanyVO", kind="class", name="CompanyVO", pkg="medical.company.vo",
        x=1660, y=120, w=500, stereo="«VO»",
        inherits="无显式继承", implements="无",
        attrs=[
            ("+ id", "String", "null（JSON 十进制字符串，对应 company_id）", "Pub"),
            ("+ companyName", "String", "null", "Pub"),
            ("+ phone", "String", "null", "Pub"),
            ("+ address", "String", "null", "Pub"),
            ("+ introduction", "String", "null（允许 null，非 null 时原样返回）", "Pub"),
        ],
        methods=[],
        events=[],
        code="拟实现 · medical/company/vo/CompanyVO.java",
        tables="drugcompany",
        normal="D01/D02/D03 出参，ids 以十进制字符串传输",
        error="无（纯 VO，不主动抛异常）",
    ),
    dict(
        key="CompanyService", kind="interface", name="CompanyService", pkg="medical.company",
        x=40, y=560, w=500,
        inherits="无（接口）", implements="无（接口）",
        attrs=[],
        methods=[
            ("+", "page", "keyword: String, pageNum: int, pageSize: int", "PageVO<CompanyVO>", "IllegalArgumentException", "D01 分页查询，关键词匹配名称或编号"),
            ("+", "create", "form: CompanyForm", "CompanyVO", "IllegalArgumentException, DuplicateCompanyException", "D02 新增，唯一索引兜底重名"),
            ("+", "update", "id: Long, form: CompanyForm", "CompanyVO", "IllegalArgumentException, NoSuchElementException, DuplicateCompanyException", "D03 修改，查重排除自身"),
            ("+", "delete", "id: Long", "void", "NoSuchElementException, ReferenceConflictException", "D04 删除，有引用时拒绝"),
            ("+", "listReferences", "id: Long", "List<String>", "NoSuchElementException", "返回引用来源描述，供 409 references"),
        ],
        events=[],
        code="拟实现 · medical/company/CompanyService.java",
        tables="drugcompany、drug、company_policy",
        normal="业务规则与事务边界，Controller 只做路由与角色校验",
        error="重名与引用冲突由 Service 统一转换为业务异常",
    ),
    dict(
        key="CompanyServiceImpl", kind="class", name="CompanyServiceImpl", pkg="medical.company",
        x=580, y=560, w=500,
        inherits="无显式继承", implements="CompanyService",
        attrs=[
            ("- companyMapper", "CompanyMapper", "构造注入，无默认值", "Prv，final"),
            ("- referenceMapper", "ReferenceMapper", "构造注入，无默认值", "Prv，final"),
            ("- log", "org.slf4j.Logger", "LoggerFactory.getLogger(CompanyServiceImpl.class)", "Prv，static final"),
        ],
        methods=[
            ("+", "page", "keyword: String, pageNum: int, pageSize: int", "PageVO<CompanyVO>", "IllegalArgumentException", "转义 %/_、去空格后分页并映射 VO"),
            ("+", "create", "form: CompanyForm", "CompanyVO", "IllegalArgumentException, DuplicateCompanyException", "校验非空与长度，捕获唯一键冲突转 409"),
            ("+", "update", "id: Long, form: CompanyForm", "CompanyVO", "IllegalArgumentException, NoSuchElementException, DuplicateCompanyException", "查重排除自身，存在则更新"),
            ("+", "delete", "id: Long", "void", "NoSuchElementException, ReferenceConflictException", "先查引用来源，非空则抛冲突异常"),
            ("+", "listReferences", "id: Long", "List<String>", "NoSuchElementException", "汇总 drug 与 company_policy 引用描述"),
            ("-", "normalize", "keyword: String", "String", "无", "trim 并转义 % 与 _ 为字面量"),
        ],
        events=[],
        code="拟实现 · medical/company/CompanyServiceImpl.java",
        tables="drugcompany、drug、company_policy",
        normal="单事务内完成查重与写入；删除前读取引用来源",
        error="DuplicateCompanyException → 409；ReferenceConflictException → 409 带 referenceType/references",
    ),
    dict(
        key="DashboardService", kind="interface", name="DashboardService", pkg="medical.dashboard",
        x=1120, y=560, w=500,
        inherits="无（接口）", implements="无（接口）",
        attrs=[],
        methods=[
            ("+", "overview", "", "DashboardVO", "ForbiddenException, DashboardTimeoutException", "D05 取同一快照并组装面板 VO"),
        ],
        events=[],
        code="拟实现 · medical/dashboard/DashboardService.java",
        tables="doctor、drugcompany、drug、sale_location、medical_policy、company_policy",
        normal="聚合统计与缓存兜底的策略接口",
        error="权限失效或统计超时交由 Controller 映射 403 / 503",
    ),
    dict(
        key="DashboardServiceImpl", kind="class", name="DashboardServiceImpl", pkg="medical.dashboard",
        x=1660, y=560, w=500,
        inherits="无显式继承", implements="DashboardService",
        attrs=[
            ("- dashboardMapper", "DashboardMapper", "构造注入，无默认值", "Prv，final"),
            ("- cache", "DashboardCache", "构造注入，无默认值", "Prv，final"),
            ("- clock", "java.time.Clock", "Clock.systemUTC()", "Prv，final"),
        ],
        methods=[
            ("+", "overview", "", "DashboardVO", "ForbiddenException, DashboardTimeoutException", "读缓存/聚合同一快照，超时返回上次结果"),
            ("-", "buildCounts", "snapshot: DashboardSnapshot", "CountsVO", "无", "按 BR-06 去重并统计四项数量"),
            ("-", "mergeNews", "medical: List<NewsVO>, company: List<NewsVO>", "List<NewsVO>", "无", "按发布日期倒序、同日医保优先、同类 id 降序取 5"),
        ],
        events=[],
        code="拟实现 · medical/dashboard/DashboardServiceImpl.java",
        tables="doctor、drugcompany、drug、sale_location、medical_policy、company_policy",
        normal="成功 200 且 cached=false；超时有快照 200 且 cached=true 并提示延迟",
        error="超时且无快照抛 DashboardTimeoutException → 503",
    ),
    dict(
        key="CompanyMapper", kind="interface", name="CompanyMapper", pkg="medical.company",
        x=40, y=1080, w=500, stereo="«Mapper»",
        inherits="无（接口）", implements="无（接口）",
        attrs=[],
        methods=[
            ("+", "selectPage", "keyword: String, offset: long, limit: int", "List<CompanyEntity>", "无", "按名称或编号字面模糊分页"),
            ("+", "countByKeyword", "keyword: String", "long", "无", "统计匹配总数"),
            ("+", "selectById", "id: Long", "CompanyEntity", "无", "不存在返回 null"),
            ("+", "existsByName", "companyName: String", "boolean", "无", "新增查重"),
            ("+", "existsByNameExcludingId", "companyName: String, id: Long", "boolean", "无", "修改查重排除自身"),
            ("+", "insert", "entity: CompanyEntity", "int", "DuplicateKeyException", "落库，uk_company_name 兜底"),
            ("+", "updateById", "entity: CompanyEntity", "int", "DuplicateKeyException", "按主键更新"),
            ("+", "deleteById", "id: Long", "int", "无", "按主键删除"),
        ],
        events=[],
        code="拟实现 · medical/company/CompanyMapper.java",
        tables="drugcompany",
        normal="CRUD 与分页 COUNT/LIMIT",
        error="唯一键冲突由 MyBatis 抛 DuplicateKeyException",
    ),
    dict(
        key="ReferenceMapper", kind="interface", name="ReferenceMapper", pkg="medical.company",
        x=580, y=1080, w=500, stereo="«Mapper»",
        inherits="无（接口）", implements="无（接口）",
        attrs=[],
        methods=[
            ("+", "countDrugByCompany", "companyId: Long", "long", "无", "统计 drug.company_id 引用"),
            ("+", "countPolicyByCompany", "companyId: Long", "long", "无", "统计 company_policy.company_id 引用"),
            ("+", "existsByDoctor", "doctorId: Long", "boolean", "无", "统计 sale_record.doctor_id 引用"),
            ("+", "existsByLocation", "locationId: Long", "boolean", "无", "统计 sale_record.location_id 引用"),
            ("+", "countByCompany", "companyId: Long", "Map<String, Long>", "无", "按引用来源分组计数"),
        ],
        events=[],
        code="拟实现 · medical/company/ReferenceMapper.java",
        tables="drug、company_policy、sale_record",
        normal="D04 删除前给出引用来源清单",
        error="无（只读查询）",
    ),
    dict(
        key="DashboardMapper", kind="interface", name="DashboardMapper", pkg="medical.dashboard",
        x=1120, y=1080, w=500, stereo="«Mapper»",
        inherits="无（接口）", implements="无（接口）",
        attrs=[],
        methods=[
            ("+", "countDoctors", "", "long", "无", "医师数量"),
            ("+", "countCompanies", "", "long", "无", "医药公司数量"),
            ("+", "countDrugs", "", "long", "无", "药品数量"),
            ("+", "countSaleLocations", "", "long", "无", "销售地点数量"),
            ("+", "groupByTitle", "", "List<GroupVO>", "无", "职称分组，缺项归未填写"),
            ("+", "groupByDepartment", "", "List<GroupVO>", "无", "科室分组，其他与未填写分列"),
            ("+", "recentMedicalPolicies", "limit: int", "List<NewsVO>", "无", "按发布日期取医保政策"),
            ("+", "recentCompanyPolicies", "limit: int", "List<NewsVO>", "无", "按发布日期取公司政策"),
        ],
        events=[],
        code="拟实现 · medical/dashboard/DashboardMapper.java",
        tables="doctor、drugcompany、drug、sale_location、medical_policy、company_policy",
        normal="同一快照内完成四项统计、两组分布与两类资讯取数",
        error="查询超时由 Service 捕获并走缓存兜底",
    ),
    dict(
        key="DashboardCache", kind="class", name="DashboardCache", pkg="medical.dashboard",
        x=1660, y=1080, w=500,
        inherits="无显式继承", implements="无",
        attrs=[
            ("- store", "java.util.Map<Long, DashboardVO>", "new ConcurrentHashMap<>()", "Prv，final"),
            ("- ttl", "java.time.Duration", "Duration.ofMinutes(5)", "Prv，final"),
        ],
        methods=[
            ("+", "get", "accountId: Long", "DashboardVO", "无", "按账号取上次成功快照，未命中返回 null"),
            ("+", "put", "accountId: Long, vo: DashboardVO", "void", "无", "成功聚合后写入快照与 snapshotTime"),
            ("+", "clear", "accountId: Long", "void", "无", "权限变更或令牌失效时清空"),
        ],
        events=[],
        code="拟实现 · medical/dashboard/DashboardCache.java",
        tables="无（内存缓存，不落库）",
        normal="按账号隔离，缓存按 TTL 失效",
        error="无（超时兜底由 Service 判定）",
    ),
    dict(
        key="DashboardVO", kind="class", name="DashboardVO", pkg="medical.dashboard.vo",
        x=40, y=1580, w=500, stereo="«VO»",
        inherits="无显式继承", implements="无",
        attrs=[
            ("+ counts", "CountsVO", "null（聚合后赋值）", "Pub"),
            ("+ titles", "List<GroupVO>", "Collections.emptyList()", "Pub"),
            ("+ departments", "List<GroupVO>", "Collections.emptyList()", "Pub"),
            ("+ news", "List<NewsVO>", "Collections.emptyList()", "Pub"),
            ("+ snapshotTime", "String", "null（ISO-8601 快照时间）", "Pub"),
            ("+ cached", "boolean", "false", "Pub"),
            ("+ message", "String", "null（延迟时置「数据可能存在延迟」）", "Pub"),
        ],
        methods=[],
        events=[],
        code="拟实现 · medical/dashboard/vo/DashboardVO.java",
        tables="对应 D05 响应体",
        normal="成功 cached=false；超时有缓存 cached=true",
        error="无（纯 VO，不主动抛异常）",
    ),
    dict(
        key="ReferenceConflictException", kind="class", name="ReferenceConflictException", pkg="medical.company.exception",
        x=580, y=1580, w=500,
        inherits="java.lang.RuntimeException", implements="无",
        attrs=[
            ("- referenceType", "String", "构造时传入，无默认值", "Prv，final"),
            ("- references", "List<String>", "构造时传入，无默认值", "Prv，final"),
        ],
        methods=[
            ("+", "getReferenceType", "", "String", "无", "返回引用类型，如 drug / company_policy"),
            ("+", "getReferences", "", "List<String>", "无", "返回引用来源描述清单"),
        ],
        events=[],
        code="拟实现 · medical/company/exception/ReferenceConflictException.java",
        tables="对应 409 错误体",
        normal="Service 检出引用后抛出，全局异常处理器映射 409",
        error="无（异常类本身）",
    ),
    dict(
        key="DuplicateCompanyException", kind="class", name="DuplicateCompanyException", pkg="medical.company.exception",
        x=1120, y=1580, w=500,
        inherits="java.lang.RuntimeException", implements="无",
        attrs=[("- companyName", "String", "构造时传入，无默认值", "Prv，final")],
        methods=[("+", "getCompanyName", "", "String", "无", "返回冲突的公司名称")],
        events=[],
        code="拟实现 · medical/company/exception/DuplicateCompanyException.java",
        tables="drugcompany.uk_company_name",
        normal="捕获 DuplicateKeyException 或应用层查重命中后抛出",
        error="无（异常类本身）",
    ),
    dict(
        key="PageVO", kind="class", name="PageVO<T>", pkg="medical.common.vo",
        x=1660, y=1580, w=500, stereo="«VO»",
        inherits="无显式继承", implements="无",
        attrs=[
            ("+ total", "long", "0L", "Pub"),
            ("+ records", "List<T>", "Collections.emptyList()", "Pub"),
        ],
        methods=[],
        events=[],
        code="拟实现 · medical/common/vo/PageVO.java",
        tables="对应组内分页约定",
        normal="返回 {\"total\": ..., \"records\": [...]}，不套 data",
        error="无（纯 VO）",
    ),
]

# 关系：起点、终点、类型（dep 依赖 / impl 实现 / assoc 关联）、标签、多重性
# 依赖：虚线开箭头；实现：虚线空心三角；关联：实线，注明角色与多重性
EDGES = [
    ("CompanyController", "CompanyService", "dep", "调用", ""),
    ("CompanyController", "CompanyForm", "dep", "接收", ""),
    ("CompanyController", "CompanyVO", "dep", "返回", ""),
    ("DashboardController", "DashboardService", "dep", "调用", ""),
    ("DashboardController", "DashboardVO", "dep", "返回", ""),
    ("CompanyServiceImpl", "CompanyService", "impl", "实现", ""),
    ("DashboardServiceImpl", "DashboardService", "impl", "实现", ""),
    ("CompanyServiceImpl", "CompanyMapper", "assoc", "持有", "0..1"),
    ("CompanyServiceImpl", "ReferenceMapper", "assoc", "持有", "0..1"),
    ("DashboardServiceImpl", "DashboardMapper", "assoc", "持有", "0..1"),
    ("DashboardServiceImpl", "DashboardCache", "assoc", "持有", "0..1"),
    ("CompanyServiceImpl", "DuplicateCompanyException", "dep", "抛出", ""),
    ("CompanyServiceImpl", "ReferenceConflictException", "dep", "抛出", ""),
]

IDX = {c["key"]: i for i, c in enumerate(CLASSES)}


def exc_chunks(exc):
    if exc == "无":
        return []
    parts = [e.strip() for e in exc.split(",")]
    return [", ".join(parts[i:i + 2]) for i in range(0, len(parts), 2)]


def heights():
    """与 draw_class 完全一致的 fy 推进逻辑，确保文本不溢出。"""
    hs = []
    for c in CLASSES:
        fy = 48 + 20 + len(c["attrs"]) * 20 + 20 + 20
        for _, _, _, _, exc, _ in c["methods"]:
            fy += 16 + len(exc_chunks(exc)) * 15
        hs.append(max(fy + 12, 150))
    return hs


HS = heights()


def draw_class(g, idx):
    c = CLASSES[idx]
    x, y, w, h = c["x"], c["y"], c["w"], HS[idx]
    head = c["name"] + ("  " + c["stereo"] if c.get("stereo") else "")
    g.rounded_rectangle((x, y, x + w, y + h), radius=6, fill="#FFFFFF", outline="#1F3864", width=2)
    g.rectangle((x, y, x + w, y + 38), fill="#E8EFF8", outline="#1F3864", width=2)
    g.text((x + 12, y + 19), head, font=f_name, fill="#1F3864", anchor="lm")
    fy = y + 48
    g.text((x + 12, fy), "属性", font=f_sec, fill="#526985", anchor="lm")
    fy += 20
    for aname, atype, default, acc in c["attrs"]:
        g.text((x + 14, fy), f"{aname}: {atype}  [{default}]", font=f_attr, fill="#24405D", anchor="lm")
        fy += 20
    g.line((x, fy + 4, x + w, fy + 4), fill="#C7D5E6", width=1)
    fy += 20
    g.text((x + 12, fy), "操作", font=f_sec, fill="#526985", anchor="lm")
    fy += 20
    for acc, mname, params, ret, exc, desc in c["methods"]:
        sig = f"{acc} {mname}({params}): {ret}"
        g.text((x + 14, fy), sig, font=f_op, fill="#1F3864", anchor="lm")
        fy += 16
        for i, chunk in enumerate(exc_chunks(exc)):
            g.text((x + 24, fy), ("throws " if i == 0 else "       ") + chunk,
                   font=f_op, fill="#8A4B08", anchor="lm")
            fy += 15


def anchor(idx, other):
    c = CLASSES[idx]
    x, y, w, h = c["x"], c["y"], c["w"], HS[idx]
    oc = CLASSES[other]
    ox, oy = oc["x"], oc["y"]
    if abs(oy - y) < 150:
        return (x + w, y + h / 2) if ox > x else (x, y + h / 2)
    return (x + w / 2, y + h) if oy > y else (x + w / 2, y)


def arrow(g, a, b, kind, label, mult):
    import math
    x1, y1 = a
    x2, y2 = b
    col = "#1F3864" if kind == "impl" else "#247778"
    if kind == "dep":
        for t in range(0, 100, 14):
            g.line((x1 + (x2 - x1) * t / 100, y1 + (y2 - y1) * t / 100,
                    x1 + (x2 - x1) * min(t + 7, 100) / 100,
                    y1 + (y2 - y1) * min(t + 7, 100) / 100), fill=col, width=2)
    else:
        g.line((x1, y1, x2, y2), fill=col, width=2)
    ang = math.atan2(y2 - y1, x2 - x1)
    tip = [(x2, y2),
           (x2 - 13 * math.cos(ang - 0.42), y2 - 13 * math.sin(ang - 0.42)),
           (x2 - 13 * math.cos(ang + 0.42), y2 - 13 * math.sin(ang + 0.42))]
    if kind == "impl":
        g.polygon(tip, fill="#FFFFFF", outline=col, width=2)
    else:
        g.polygon(tip, fill=col)
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    if abs(x2 - x1) < 60:
        mx += 52
    else:
        my -= 16
    txt = label + (f" {mult}" if mult else "")
    tw = g.textlength(txt, font=f_edge)
    g.rectangle((mx - tw / 2 - 5, my - 11, mx + tw / 2 + 5, my + 11), fill="#F7FAFD")
    g.text((mx, my), txt, font=f_edge, fill="#007570", anchor="mm")


def make_png():
    im = Image.new("RGB", (W, H), "#F7FAFD")
    g = ImageDraw.Draw(im)
    g.text((W / 2, 36), "第13组 · 核心类图（医药公司管理 D01–D04 / 首页面板 D05）", font=f_title, fill="#1F3864", anchor="mm")
    g.text((W / 2, 74), "孙智攀 04 · 属性使用 Java 类型、方法含完整签名与异常 · UML 三栏类框 · 待迁入 CodeArts 模型工程",
           font=f_sub, fill="#526985", anchor="mm")
    for a, b, kind, label, mult in EDGES:
        arrow(g, anchor(IDX[a], IDX[b]), anchor(IDX[b], IDX[a]), kind, label, mult)
    for i in range(len(CLASSES)):
        draw_class(g, i)
    g.rounded_rectangle((40, H - 66, W - 40, H - 18), radius=8, fill="#EAF4F7", outline="#A2C0CF", width=2)
    g.text((W / 2, H - 42),
           "图例：虚线开箭头＝依赖；虚线空心三角＝实现；实线＝关联（0..1 持有）。JSON 大整数主键用 String；SQL 类型见附录数据字典。",
           font=f_note, fill="#1F3864", anchor="mm")
    im.save(OUT / "04-核心类图.png")


def drawio_html(c):
    """UML 三栏类框（名称 / 属性 / 操作），html=1 可直接在 draw.io 与 CodeArts 中编辑。"""
    esc = escape
    stereo = f"&lt;&lt;{c['stereo'].strip('«»')}&gt;&gt;&lt;br&gt;" if c.get("stereo") else ""
    title = f"<b>{esc(c['name'])}</b>"
    if c["kind"] == "interface":
        title = "&lt;&lt;interface&gt;&gt;&lt;br&gt;" + title
    elif c.get("stereo"):
        title = esc(c["stereo"]) + "&lt;br&gt;" + title
    a_rows = "".join(
        f"<tr><td style='padding:1px 6px;white-space:nowrap;'>{esc(an)}: {esc(at)} = {esc(df)} [{esc(ac)}]</td></tr>"
        for an, at, df, ac in c["attrs"]
    ) or "<tr><td style='padding:1px 6px;color:#888;'>&lt;i&gt;无属性&lt;/i&gt;</td></tr>"
    m_rows = "".join(
        f"<tr><td style='padding:1px 6px;white-space:nowrap;'>{esc(acc)} {esc(mn)}({esc(pa)}): {esc(rt)} throws {esc(ex)}</td></tr>"
        for acc, mn, pa, rt, ex, _ in c["methods"]
    ) or "<tr><td style='padding:1px 6px;color:#888;'>&lt;i&gt;无操作&lt;/i&gt;</td></tr>"
    return (
        "<table style='width:100%;height:100%;border-collapse:collapse;font-family:Microsoft YaHei;font-size:11px;'>"
        f"<tr><td style='background:#E8EFF8;border:1px solid #1F3864;padding:4px 6px;text-align:center;'>{title}</td></tr>"
        f"<tr><td style='border:1px solid #1F3864;padding:2px 0;'>{a_rows}</td></tr>"
        f"<tr><td style='border:1px solid #1F3864;padding:2px 0;'>{m_rows}</td></tr>"
        "</table>"
    )


def make_drawio():
    cells = []
    for i, c in enumerate(CLASSES):
        cells.append(
            f'<mxCell id="c{i}" value="{escape(drawio_html(c))}" '
            'style="html=1;whiteSpace=wrap;rounded=0;fillColor=#FFFFFF;strokeColor=#1F3864;align=left;verticalAlign=top;spacing=0;" '
            f'vertex="1" parent="1"><mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{HS[i]}" as="geometry"/></mxCell>'
        )
    for i, (a, b, kind, label, mult) in enumerate(EDGES):
        if kind == "dep":
            style = "edgeStyle=orthogonalEdgeStyle;dashed=1;endArrow=open;endFill=0;strokeColor=#247778;fontColor=#007570;html=1;"
        elif kind == "impl":
            style = "edgeStyle=orthogonalEdgeStyle;dashed=1;endArrow=block;endFill=0;strokeColor=#1F3864;fontColor=#1F3864;html=1;"
        else:
            style = "edgeStyle=orthogonalEdgeStyle;endArrow=open;endFill=0;strokeColor=#247778;fontColor=#007570;html=1;"
        val = escape(label + (f" {mult}" if mult else ""))
        cells.append(
            f'<mxCell id="e{i}" value="{val}" style="{style}" edge="1" parent="1" '
            f'source="c{IDX[a]}" target="c{IDX[b]}"><mxGeometry relative="1" as="geometry"/></mxCell>'
        )
    xml = ('<mxfile host="app.diagrams.net"><diagram name="孙智攀-核心类图(D01-D05)" id="sun-core-class-v2">'
           f'<mxGraphModel dx="{W}" dy="{H}" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" '
           f'fold="1" page="1" pageScale="1" pageWidth="{W}" pageHeight="{H}" math="0" shadow="0"><root>'
           '<mxCell id="0"/><mxCell id="1" parent="0"/>' + "".join(cells) + '</root></mxGraphModel></diagram></mxfile>')
    (OUT / "04-核心类图.drawio").write_text(xml, encoding="utf-8")


def spec_line(rows):
    return "\n".join("| " + " | ".join(str(x) for x in r) + " |" for r in rows)


def make_spec_md():
    L = []
    L.append("# 孙智攀 04 · 核心类图与逐类说明表（D01–D05）\n")
    L.append("## 建模工程与交付信息\n")
    L.append("| 项目 | 内容 |")
    L.append("| --- | --- |")
    L.append("| 建模工程 | 第13组 CodeArts 模型工程（组内模型工程，待组长开通编辑权限后迁入） |")
    L.append("| 图名与模型路径 | `第13组核心类图 / 孙智攀-D01至D05核心类图`（待迁入；路径以组内工程为准） |")
    L.append("| 可编辑源文件 | `docs/03-详细设计/分模块/04-核心类图.drawio`（UML 三栏类框，非截图）；源脚本 `04-核心类图-源脚本.py` |")
    L.append("| 导出日期 | 2026-12-22 |")
    L.append("| 对应代码提交号 | D01–D05 为拟实现设计类，尚无后端代码提交；对照基线为组长合稿 `cee26e0`、接口总表与 `sql/整合验证/` |")
    L.append("| 图号与图名 | 图 2.2-1　医药公司管理与首页面板核心类图 |")
    L.append("| 类型口径 | 属性一律用 Java 类型；SQL 的 `BIGINT`/`VARCHAR`/`TEXT` 仅留在数据字典；JSON 大整数主键以十进制字符串传输 |")
    L.append("| 状态说明 | 当前账号未提供 CodeArts 模型工程编辑权限，先交可编辑 drawio 源文件并标注**待迁入**，不以 PNG 截图充当已建模证明 |\n")
    L.append("## 图 2.2-1　医药公司管理与首页面板核心类图\n")
    L.append("![核心类图](04-核心类图.png)\n")
    L.append("**调用与分工说明**：`CompanyController` / `DashboardController` 只做路由、角色校验与异常映射；"
             "`CompanyService` / `DashboardService` 接口定义业务契约，`CompanyServiceImpl` / `DashboardServiceImpl` 承担校验、事务与缓存兜底；"
             "`CompanyMapper` / `ReferenceMapper` / `DashboardMapper` 接口负责数据访问，ServiceImpl 以 0..1 关联长期持有；"
             "Controller → Service 与 ServiceImpl → 异常类为临时调用依赖（虚线开箭头），ServiceImpl → Service 为实现（虚线空心三角）。"
             "失败处理：重名与引用冲突由 Service 抛业务异常映射 409（引用冲突携带 `referenceType`、`references`）；"
             "面板统计超时有快照返回 200 且 `cached=true`、`message=数据可能存在延迟`，无快照返回 503。\n")
    L.append("## 逐类与接口说明表\n")
    L.append("按《第13组-设计类说明表-示例与空表》逐项填写；未定义的继承、实现或事件填“无”并说明适用范围。\n")
    for c in CLASSES:
        kind = "接口" if c["kind"] == "interface" else "类"
        L.append(f"### {c['name']}（{kind}）\n")
        L.append("| 项目 | 内容 |")
        L.append("| --- | --- |")
        L.append(f"| 类名 | `{c['name']}` |")
        L.append(f"| 所属包 | `{c['pkg']}` |")
        L.append(f"| 继承 | {c['inherits']} |")
        L.append(f"| 实现 | {c['implements']} |")
        L.append(f"| 对应表字段 | {c['tables']} |")
        L.append(f"| 代码位置或目标包名 | {c['code']} |")
        L.append(f"| 图号与图名 | 图 2.2-1　医药公司管理与首页面板核心类图 |")
        L.append("| 建模路径 | `第13组核心类图 / 孙智攀-D01至D05核心类图`（待迁入 CodeArts 模型工程） |")
        L.append("")
        L.append("**属性**\n")
        L.append("| 名称 | 类型 | 默认值 | Pub/Prv/Pro |")
        L.append("| --- | --- | --- | --- |")
        if c["attrs"]:
            L.append(spec_line(c["attrs"]))
        else:
            L.append("| 无 | 接口不定义实例属性 | 无 | 适用范围：接口契约 |")
        L.append("")
        L.append("**方法**\n")
        L.append("| 名称 | 参数 | 返回值 | 异常 | 访问级别 | 描述 |")
        L.append("| --- | --- | --- | --- | --- | --- |")
        if c["methods"]:
            L.append(spec_line([(f"{acc} {mn}", pa if pa else "无", rt, ex, acc, desc)
                                for acc, mn, pa, rt, ex, desc in c["methods"]]))
        else:
            L.append("| 无 | 无 | 无 | 无 | 适用范围：纯 DTO/VO，仅承载字段 | 无业务方法 |")
        L.append("")
        L.append("**事件**\n")
        L.append("| 名称 | 条件 | 参数 | 目的 |")
        L.append("| --- | --- | --- | --- |")
        if c["events"]:
            L.append(spec_line(c["events"]))
        else:
            L.append("| 无 | 本类不发布事件 | 无 | 适用范围：同步请求/响应模型，无异步事件 |")
        L.append("")
        L.append(f"**正常路径**：{c['normal']}  \n**异常分支**：{c['error']}  \n**测试结果与提交号**：设计稿，待后端实现与联调验证；本版对应合稿 `cee26e0`。\n")
    L.append("## 辅助类型说明（被上述类引用）\n")
    L.append("| 类型 | 所属包 | 属性（Java 类型 / 默认值） | 用途 |")
    L.append("| --- | --- | --- | --- |")
    L.append("| `CompanyEntity` | `medical.company.entity` | `companyId: Long`（未赋值）、`companyName: String`（null）、`phone: String`（null）、`address: String`（null）、`introduction: String`（null） | Mapper 与 `drugcompany` 表映射 |")
    L.append("| `CountsVO` | `medical.dashboard.vo` | `doctor: long`（0L）、`company: long`（0L）、`drug: long`（0L）、`saleLocation: long`（0L） | D05 四项数量 |")
    L.append("| `GroupVO` | `medical.dashboard.vo` | `name: String`（null）、`count: long`（0L） | 职称柱状图与科室饼图分组 |")
    L.append("| `NewsVO` | `medical.dashboard.vo` | `source: String`（null）、`id: String`（十进制字符串）、`title: String`（null）、`publishDate: String`（null） | 两类政策合并资讯 |")
    L.append("| `DashboardSnapshot` | `medical.dashboard` | `counts: CountsVO`、`titles: List<GroupVO>`、`departments: List<GroupVO>`、`news: List<NewsVO>`、`snapshotTime: String` | 同一快照聚合结果，供缓存复用 |")
    L.append("| `DuplicateCompanyException` / `ReferenceConflictException` | `medical.company.exception` | 见上文逐类说明表 | 409 错误体与引用来源 |")
    L.append("")
    (OUT / "04-孙智攀-核心类图与类说明表.md").write_text("\n".join(L), encoding="utf-8")


if __name__ == "__main__":
    make_png()
    make_drawio()
    make_spec_md()
    print("generated:", OUT / "04-核心类图.png", OUT / "04-核心类图.drawio", OUT / "04-孙智攀-核心类图与类说明表.md")
