# 孙智攀第三轮：统一入口真实接口复测

2026-12-24，个人分支 `design/sun-round3`，基准为华为云 master `3f2dd17`。本目录的 `results.json` 是实际运行结果，11 组检查全部通过。此次使用本机统一 Vue 入口、真实 Spring 后端和独立临时 MySQL，不代表云端部署或性能验收。

## 复现

前置：JDK 17、Maven、Node、Python、MySQL 8 的 mysql/mysqld、Playwright 和 Edge。`java`、`mysql`、`mysqld` 在 PATH 中，Playwright 可由 Node 解析（独立安装时设置 NODE_PATH）。先在根目录执行 `mvn -f backend/pom.xml package -DskipTests`，在 frontend 执行 `npm ci --no-audit --no-fund`，回到根目录执行 `python frontend/tests/company-dashboard-real.py`。

Python 调用 backend/smoke.py 启动独立 MySQL，校验实际 datadir 为临时目录，使用随机 g13_smoke_* 数据库、随机管理员口令和随机令牌密钥；启动真实 jar，再由 JS 启动 Vite 和 Edge。结束后停止进程并清理临时库。写锁与模拟数据库故障只在该临时库执行，不可对正式数据库手工照做。

## 操作、预期与实测

|检查|操作|预期与实测|接口及截图|
|---|---|---|---|
|D01|准备 23 公司，逐页下一页；按名称、编号检索|200；三页 10/10/3，总数 23，编号降序且无重复；两种检索命中|GET /api/companies；D01-分页第二页.png；编号见 results.json|
|D02|页面新增；接口并发提交同名；提交无效字段|新增 201；并发 201/409；无效 400|POST /api/companies|
|D03|原名保存；改成重名；页面改为合法新名称|排除自身 200；重名 409 保留表单；无效 400；合法修改成功|PUT /api/companies/{id}；D03-重名保留表单.png、D03-修改成功.png|
|公司到政策|为公司建立真实政策，从公司页跳转政策页，展开正文|companyId 全程字符串；筛选对应公司，展示实际政策正文|POST /api/company-policies；GET /api/company-policies；公司到政策-真实联动.png|
|D04|取消删除；建立单、双来源引用后删除；解除引用再删|取消零 DELETE；409 返回 company_policy 或 drug+company_policy，列表保留；解除后 204|DELETE /api/companies/{id}；D04-引用拒删保留列表.png|
|D05 正常|管理员进入正式面板|200；渲染真实 counts、snapshotTime；初始 company=23|GET /api/dashboard；D05-真实面板.png|
|D05 缓存|同一管理员先成功读取，再用独立连接锁 doctor 表，重新请求|真实查询超时后 200 cached=true，counts 与原 snapshotTime 不变|GET /api/dashboard；D05-真实锁等待缓存200.png|
|D05 503/重试|无缓存的新管理员在锁存在时进入面板，然后解锁并点击重试|503，展示失败与重试，不填示例数字；解锁后恢复真实 200|GET /api/dashboard；D05-真实锁等待无缓存503.png、D05-解除故障重试恢复.png|
|D05 非超时错误|临时库暂时重命名 doctor 表，请求后 finally 恢复|即使已有缓存仍返回 500，不把其他数据库错误当成超时|GET /api/dashboard；results.json|
|角色|医师会话重新加载统一入口，直达面板和公司页；直接请求面板 API|路由阻止面板请求；直接 API 403；公司页只读无写操作|GET /api/dashboard；D01-医师只读及面板拦截.png|

## 发现的问题与修复

首次真实写锁复测时，面板超时返回 500。后端现场异常为 `TransactionSystemException: JDBC rollback failed`，内部为 `java.sql.SQLException: Connection is closed`。查询超时使 JDBC 连接失效，事务回滚的异常包装了原始超时，原来的两个异常 catch 未覆盖此路径。

在 `backend/medical-app/src/main/java/medical/dashboard/DashboardController.java` 中补充从 TransactionSystemException 的 originalException 及 cause 链识别查询超时。只有原始异常为 QueryTimeoutException、TransactionTimedOutException 或 SQLTimeoutException 时使用缓存或 503；其他错误继续抛出。修复后用真实锁等待重复验证通过，并增加“非超时错误保留 500”的反例检查。503 的真实失败页面见本目录截图；不保留先前脚本角色切换未重新加载造成的误报截图。

## 其他验证和文档

- 后端 Maven package、前端 npm run build 通过；现有 `frontend/tests/unified.py` 真实接口回归通过，覆盖医师账户操作、药品入库与修改、医师只读和越权、网点取消删除及会话恢复/失效。
- 第二轮 `company-dashboard.cjs` 为模拟响应组件测试；本次 `company-dashboard-real.py/.cjs` 为真实接口测试，证据分别保留。
- 第二章第三轮稿已在 WPS 导出 PDF 并检查全部 44 页：八幅图、61 张原生表格，无空白页和越界文字；WPS 保存副本与源稿 1328 个单元格内容一致。重复页码已修正，PDF 正文保持不变。
- C 图及逐类表来自林岳韬 `da7acd2`；合稿图 2.2-3 已替换。后续已收到尤天朗 `e0ef331` 的 E 修订图，图 2.2-6 已回填并补齐城市分层类说明，当前使用合稿目录“第三轮回填稿”。WPS 导出并核对 48 页、8 幅图、70 张原生表格，详见[回填说明](../../合稿/第二章第三轮回填说明.md)。前一条 44 页记录对应回填前版本。

## 提交范围与交接

本轮提交 D 面板异常修复、回归脚本/证据、第二章合稿及 C、E 作者修订材料、D 追踪记录和个人日志。公共入口、路由注册未改。刘畅可从个人分支审查后合入；C、E 修订图回填现已完成，仍由组长审查整章，不标为全组最终运行验收。真实高德底图、云端性能和部署按原分工另验。
