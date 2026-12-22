# 李添乐 · B 组交付索引

软件 2501 第 13 组，20254690。负责人李添乐。第 4 版任务书 cee26e0，代码及模块实测依据 339602d，导出日期 2026-12-22。全组正式需求 V1.0 不改动。本次提交号由本目录 git log -1 查询。

- [可编辑说明书](02-李添乐-模块交互与设计类说明.docx) · [PDF 预览](02-李添乐-模块交互与设计类说明.pdf)。第 1～3 页为 2.1，第 4～11 页为 2.2，第 12 页供合稿核对。
- [图 2.1-2 药品新增及图片上传](B-药品新增时序图.png) · [可编辑源图](B-药品新增时序图.drawio) · [矢量版](B-药品新增时序图.svg)
- [图 2.2-B 药品、材料及点位类图](B-模块类图.png) · [可编辑源图](B-模块类图.drawio) · [矢量版](B-模块类图.svg)
- [概要 3.4～3.6 与目标分层差异](../../../02-概要设计/分模块/02-李添乐-药品材料与高德地图.md)

工程 smart-medical-information-system。模型源路径为本目录两份 drawio。图号 2.2-B 待孙智攀、刘畅统一。尚未迁入 CodeArts 软件建模，仓库附件不代表在线建模完成。12 月 23 日按第 4 版再核对 03、04、05、06B 原型，未重画页面。

## 需求与测试追踪

方法位于 backend/medical-b/src/main/java/medical/catalog/CatalogController.java，SQL 见同包 CatalogMapper.java。测试依据为 backend/medical-b/src/test/java/medical/catalog/CatalogTest.java、frontend/tests/catalog.cjs、upload.cjs、navigation.cjs 与 map-visible.cjs。前端请求见 frontend/src/api/catalog.js 及 frontend/src/main.js。以下为此前模块实测与待办，未签认全链路。

|接口|正式需求|概要与页面|请求与角色|入口|字段|检查与结果|
|---|---|---|---|---|---|---|
|B01 李添乐|UC-02 第11–12、18、20、22、24页|3.4–3.5 / 03 列表与04 编辑|GET /api/drugs 双方|CatalogController.page|drug.drug_name|按名称筛选并检查翻页，规模库查询通过|
|B02 李添乐|UC-02 第11–12、18、20、22、24页|3.4–3.5 / 03 列表与04 编辑|GET /api/drugs/{id} 双方|CatalogController.detail|drug.image_path|无图返回 null，带图回读路径与文件存在性通过|
|B03 李添乐|UC-02 第11–12、18、20、22、24页|3.4–3.5 / 03 列表与04 编辑|POST /api/drugs 管理员|CatalogController.addDrug|drug.company_id、insurance_policy_id、image_path|formats 验证恰好 5 MiB 和超限，routes 验证插入。完整 HTTP 边界上传待验|
|B04 李添乐|UC-02 第11–12、18、20、22、24页|3.4–3.5 / 03 列表与04 编辑|PUT /api/drugs/{id} 管理员|CatalogController.editDrug|drug.image_path|失效公司触发 400，原文件仍存在；换图成功清旧图。回滚后浏览器读旧图待复验|
|B05 李添乐|UC-02 第11–12、18、20、22、24页|3.4–3.5 / 03 列表与04 编辑|DELETE /api/drugs/{id} 管理员|CatalogController.deleteDrug|sale_record.drug_id|引用拒删 409，无引用删除 204 并清图|
|B06 李添乐|UC-11 第13、20、22、24页|3.4–3.5 / 05 材料|GET /api/materials 双方|CatalogController.page|required_material.title、content|标题分页及全文展示，测试身份查询通过|
|B07 李添乐|UC-11 第13、20、22、24页|3.4–3.5 / 05 材料|POST /api/materials 管理员|CatalogController.addMaterial|required_material.id|管理员新增成功，医师写入 403|
|B08 李添乐|UC-11 第13、20、22、24页|3.4–3.5 / 05 材料|PUT /api/materials/{id} 管理员|CatalogController.editMaterial|required_material.content|更新返回新正文，跨账号读回待验|
|B09 李添乐|UC-11 第13、20、22、24页|3.4–3.5 / 05 材料|DELETE /api/materials/{id} 管理员|CatalogController.deleteMaterial|required_material.id|取消不发请求，删除后再删 404；跨表前后快照待补|
|B10 李添乐|UC-03 第14–16、20–22页|3.6 / 06B 地图|GET /api/sale-locations/markers 管理员|CatalogController.markers|sale_location.city_code、longitude、latitude|同城 11 点及关键词筛选通过。C02、B10 医师拒绝已做本机抽查，正式 C03、C04 联验待做|
