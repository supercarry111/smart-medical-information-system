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

## 沈阳药房地图专项复测

沿用统一联调环境。每位组员在仓库根目录被忽略的 .env.amap.local 配置 AMAP_KEY 和 AMAP_JSCODE。前者为 JS API 网页 Key，后者仅供本机回环代理使用。团队部署时由管理员在服务端配置安全密钥，不在群里分发。测试代理仅用于本机。

在 frontend 运行 npm run build，再运行 python -B tests/unified.py --shenyang。通过高德 PlaceSearch 以沈阳 210100 及药房 090601 检索并去重，未采集电话。需取得 100 个有效地点，禁止用生成坐标补足。主工程以管理员身份写入临时库，按网点编号对照数据库、十页 C01 和全量 B10。另配 100 名禁用测试医师、500 条测试药品满足规模要求。门店营业和医保定点资格须另行核实。

输出目录含 frames.json 和逐帧截图。冷启动使用五个独立 Edge 进程，每次清 HTTP 缓存。仅测冷启动时设置 COLD_ONLY=1。PROFILE_MAP=1 仅用于单次诊断，验收前须移除。预热组先完整打开一次再刷新五次。未清系统 DNS。以导航起点至首张 pins 为真且底图完整的截图计时，检查路网、标注、聚合点和空白瓦片。计时含截图开销。若该帧不完整，顺延到完整帧或记失败。按各组最大值分别判定。

## Vue 单文件组件构建

前端保留 Vue 2.6.11、Element UI 2.4.5 和 Vite 6。锁文件配套使用 vue-template-compiler 2.6.11、Vue Router 3.6.5、Vuex 3.6.2 和 ECharts 5.6.0。原入口的内联模板继续使用 Vue 的完整构建。

Vue 2.6 单文件组件由 vite-plugin-vue2 2.0.3 编译。该插件原声明的 Vite 范围截至 4.x，package.json 仅对该插件的 Vite 依赖使用显式 override，保留本项目的 Vite 6。这里的兼容结论限于锁文件和以下实测范围。升级 Vite、插件或模板编译器后应重新执行回归。

在 frontend 下以 Node 22 和 npm 执行：

~~~powershell
npm ci
npm run build
node tests/sfc-compat.cjs
node --test tests/identity.cjs tests/location-api.test.mjs
python -B tests/unified.py
~~~

SFC 试件使用独立临时入口，在 Edge 对生产包验证哈希路由、Vuex 状态更新、ECharts SVG 渲染和 scoped CSS。所需 Playwright 和 Edge 与统一后端回归一致。试件的图表包体提示单独出现，业务页面仍走现有入口。药品、材料、销售地点及登录权限用统一后端和隔离 MySQL 回归，需先按上文打包后端。

## B 组首轮页面组件

药品列表、详情、表单和图片、必备材料列表及表单位于 src/views/catalog。06B 地图包装组件位于 src/views/location/SaleLocationMap.vue，继续使用 point-map.js 和现有 B10。分页与确认框位于 src/components，药品、材料、点位状态由 src/store/modules 对应模块提供。

分支提交只含 B 组文件。公共入口由刘畅在合入组件后注册并接线，组内交接附 main.js、page.html 的独立补丁。入口接线后仍使用既有哈希、统一请求和鉴权。隔离环境已覆盖真实高德选点、跨城编辑、点位与分页列表对应、脚本异常回退、丢弃过期 C01/B10 响应以及切换页面撤销确认。沈阳百点计时等待正式验收环境。
