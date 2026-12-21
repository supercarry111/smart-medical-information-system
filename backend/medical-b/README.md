# 药品、必备材料、地图点位 B01–B10

本目录是独立编译的 Spring MVC / MyBatis 模块。公共应用启动类、令牌校验和页面路由由主工程提供。未创建额外登录入口。接入时扫描 medical.catalog 控制器及带 @Mapper 的接口，使用同一个数据源的事务管理器，保留 Java 参数名。请求进入前由统一鉴权层建立 principal 和 ADMIN / DOCTOR 角色，拒绝匿名请求。部署时按团队依赖管理统一版本。

配置 medical.upload-root 为专用、不可执行的本地目录，文件路径由服务器分配。容器须接受 multipart PUT，单文件上限至少 5 MiB，请求总上限需留出表单空间。解码前另设 2400 万像素保护阈值，属于实现限制，待团队评估。图片返回相对路径，ImageController 按登录角色提供受控读取。替换成功后清旧图，回滚清新图，提交状态未知时保留文件待核对。删除失败目前仅记录日志。

前端在 frontend/src/api/catalog.js 导出 catalogApi(http)。传入已处理令牌和错误的 Axios 实例，基地址不含 /api。编号一律传十进制字符串，药品表单用 JSON 部分与文件同传，不手工指定 multipart 边界。点位请求只传城市和关键词，不继承分页。原型 HTML 保留独立演示，Vue 联调见 frontend/README.md。

## 本地复验

1. 使用 JDK 17、Maven。在此目录运行 mvn test。默认仅测图片，未指定测试库时跳过数据库测试。
2. 集成测试只使用本机 127.0.0.1 的 3318 端口。新建名为 ltl_check_ 加十二位小写十六进制随机串的独立空库。优先按[主线四份脚本顺序](../../sql/整合验证/README.md)建表，再执行本模块 src/test/resources/seed.sql。只取建表脚本，不运行会填充其他样本的 verify.py，不叠加个人建表稿。每轮使用全新库。
3. 在当前进程注入 MED_TEST_DB、MED_TEST_USER、MED_TEST_PASS，再运行 mvn test。不要将登录信息提交到仓库。检查两个测试均运行且无跳过。测试会新增、编辑、删除测试记录，禁止使用业务库。
4. CatalogTest.routes 通过 MockMvc 和模拟身份访问真实 MySQL，检查分页、详情、上传、换图成功清旧图、回滚保留原图、销售引用拒删、材料增改删和跨页 11 个点位的城市及地址筛选。此范围不涵盖真实令牌、浏览器网络请求、反向代理和性能验收。
