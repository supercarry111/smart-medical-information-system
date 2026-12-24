# 图 2.2-6　城市与政策管理类图 · 第三轮

尤天朗　2026-12-24　主线 3f2dd17　对应孙智攀 2569430 第二章待替换图。

[单页 draw.io](../05-尤天朗-2.2-E-城市与政策管理.drawio) · [高清 PNG](E-实际类图.png)

将图 2.2-6 替换为本目录 PNG，保持原始比例，建议宽 16 cm。替换后核对图题、页码与首页待补说明。

如图 2.2-6 所示，PolicyController 统一接收城市及政策请求。E01～E03 通过 CityService 调用 CityMapper，删除前锁定城市并依次检查医师、销售地点和地区医保政策引用。E04～E11 由 PolicyService 处理，公司政策和医保政策按类型区分。CityMapper 与 PolicyService 各自注入 JdbcTemplate。

控制器、PolicyService、PolicyForm 同在 medical/policy/PolicyController.java。城市六个类型分别属于 service、mapper、dto、param、entity、vo。CityMapper 是具体类。实线指向被持有的对象，目标端多重性为 1。虚线表示参数、返回值或局部变量依赖。图中展示 21 个公开业务操作，省略构造器、SQL 常量、私有辅助方法和 record 自动访问器。未操作在线模型。

下方旧试验、Java ZIP 及 12 月 23 日个人逐类稿属于旧基线，第三轮使用上方新图及第二章统一后端核对稿。

## 历史试验 · 374b35a

单页图见上级 05-尤天朗-2.2-E-城市与政策管理.drawio，导出图为 E-实际类图.png。旧版六类图仅为早期方案。正式工程尚未操作。

## 独立试验

在个人测试空间选择 Java 源码逆向导入，使用 E-Java逆向试验.zip。压缩包内按 medical/policy 放置四个源文件。保留 6 个控制器操作、5 个服务操作、构造器与两个 record，省略 SQL 常量、内部校验、注解及方法实现。只供逆向，不能接入工程。JDK 17 本地语法检查使用临时 JdbcTemplate 类型占位，未打包该占位类。

|核对项|期望|在线结果|
|---|---|---|
|类型|PolicyController、PolicyService、CityForm、PolicyForm，外部 JdbcTemplate 可能需手工补节点|待验证|
|属性与方法|service、db 各 1 个，表单分别 3、8 个组件。展开类框核对泛型、long 与 Long|待验证|
|单向关联|控制器指向服务、服务指向 JdbcTemplate，目标端各 1|待验证|
|依赖|控制器与服务分别指向两个表单，共四条虚线，不标多重性|待验证|
|布局|上控制器、下服务、右侧两个表单和外部类型|待验证|

先保存原始导入截图。缺线时从源类连接柄拖至目标类，按上表选择 Association 或 Dependency，核对箭头和关联目标端多重性。手工补线后另存截图，区分自动导入与人工补齐。若 record 无法识别，登记缺失项。XMI 兼容性未验证。工程名、入口、图号、路径与导出日期待实际操作后填写。
