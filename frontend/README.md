# 慧医 · 药品、必备材料及销售地点

## 本机运行

1. 启动本机实训 MySQL 8.0.18（127.0.0.1，端口 3318）。启动脚本使用 MED_HOME 下的 JDK 17、Maven、MySQL 客户端及 private/client.ini。默认目录为 E:/MedLab02。需 Python 3、Node.js 22.13 以上和 npm。首次构建需要网络。
2. 高德配置沿用仓库根目录已忽略的 .env.amap.local。AMAP_KEY 为 Web 端 Key，AMAP_JSCODE 仅由本地代理使用。无配置仍可使用列表。不要把实际值写入源码、日志或截图。
3. 双击根目录 start-catalog.cmd。浏览器访问 http://127.0.0.1:18709/ 。Java 测试服务在 18708 监听回环地址，启动时生成临时会话。默认管理员。要复查只读角色，可在启动前设置环境变量 MED_LOCAL_ROLE 为 DOCTOR，重新运行。
4. 每次启动新建 ltl_check_ 加 12 位随机字符的独立 MySQL 库。仅供联调，记录在同一会话刷新后保留。按 Ctrl+C 正常停止时清理本次库；不要在里面录入正式数据。强行关闭窗口可能留下临时库。演示库 med13_litianle_design 不参与启动和清理。

## 正式页面与集成边界

Vue 2.6.11、Element UI 2.4.5 按课程技术栈。进入 frontend 后 npm ci、npm run build 生成 dist。页面使用 #drugs、#materials、#locations。切换角色由宿主完成，不在页面提供提权入口。公共应用接入时在加载模块前注入 window.medicalHttp（已处理鉴权的 Axios 实例，返回完整响应）和 catalog-role 元数据（ADMIN 或 DOCTOR）。服务器统一鉴权，前端角色只控制可见性。部署时提供 amap-key 元数据及同源 /_AMapService 代理，切勿下发安全密钥。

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
