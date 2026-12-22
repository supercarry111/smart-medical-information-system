# 慧医 · 药品、必备材料及销售地点

## 统一后端联调

1. 按 ../backend/统一后端.md 配置并启动 medical-app。JDK 17、MySQL 8、Node 22。管理员和医师使用各自的正式测试账号。
2. 在 frontend 目录执行 npm ci 和 npx vite --host 127.0.0.1。默认同源代理到本机 8080，其他端口需在启动 Vite 前设置 MED_PORT。部署时由 HTTPS 反向代理转发 /api 和 /uploads。
3. 打开 Vite 输出的地址，通过 /api/auth/login 登录，再由 /api/auth/menus 确定角色与可见入口。令牌保存在当前标签页的 sessionStorage 中，退出或收到 401 时清除。服务端负责权限复核。不要将令牌写入配置、截图或日志。
4. 自动复测前在 backend 执行 mvn package。确保命令行可用 java、mysqld、mysql、mysqladmin、Python 3、Node，且 Node 可加载 Playwright，已安装 Edge。在 frontend 执行 python -B tests/unified.py。脚本启动独立临时实例，使用四份建表脚本，自动创建测试账号并运行浏览器回归，结束后回收实例。仅在本机隔离环境运行。

## 正式页面

npm run build 生成 dist。药品和必备材料分别使用 #drugs 和 #materials。地图另需部署 amap-key 元数据及同源 /_AMapService 代理，禁止下发安全密钥。旧 start-catalog.cmd 使用独立测试身份，不支持当前统一登录流程。

B01–10 使用主源码中的控制器与 MyBatis。图片请求通过带身份的 HTTP 客户端读取 /uploads/drugs 下的文件，展示使用临时对象地址。正式服务需配置上传目录、大小限制和静态资源访问规则。前端直接对接 /api/companies、/api/insurance-policies、/api/cities、/api/sale-locations。测试环境由 src/test 下的 LocalReferences 提供所需字段和网点读写，未覆盖其他成员全部接口。列表按 10 条分页，点位不分页。网点使用 GCJ-02，先经后纬。

integration.py、local.mjs 及测试 Java 入口限本地联调。它们使用服务器指定的测试角色，不能替代团队登录、真实令牌、生产反向代理或正式权限验收。课程依赖版本较旧，仅在隔离环境运行。

## 规模测试

在仓库根目录的独立 PowerShell 窗口运行以下两行。需要与普通联调相同的环境。测试模式使用前端 18719、后端 18718 和独立构建目录 target/scale，不占用普通演示服务端口。

~~~powershell
$env:MED_SCALE='1'
.\start-catalog.cmd
~~~

等待页面就绪后，在配置了 Playwright 和 Edge 的另一个终端从仓库根目录执行。缺少测试依赖时可在 frontend 目录用 npm install --no-save --package-lock=false playwright 临时安装。

~~~powershell
node frontend/tests/catalog.cjs cold
node frontend/tests/catalog.cjs admin
~~~

cold 在独立浏览器上下文清 HTTP 缓存并直开地图五次。admin 会在测试库编辑样本、添加和删除边界记录，请勿用于正式数据。各项输出毫秒数，按最大值判定。首次启动需允许访问高德服务。关闭测试服务时按 Ctrl+C，再次运行将建立全新库。

验证医师时，在启动窗口保留 MED_SCALE=1，另设 $env:MED_LOCAL_ROLE='DOCTOR' 后重新启动，在另一终端执行 node frontend/tests/catalog.cjs doctor。普通演示建议另开干净终端启动，不设置上述变量。
