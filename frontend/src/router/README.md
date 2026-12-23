# 工作台入口

现有 main.js 仍走原登录页。接入单文件组件时，在登录或恢复会话、拿到 A02 后再挂载布局。

~~~js
import WorkLayout from '../layout/index.vue'
import { createRouter } from './index.js'

const { router, menus } = createRouter(session, views)
new Vue({
  router,
  render: h => h(WorkLayout, { props: { role: session.role, menus } })
}).$mount('#app')
~~~

session 取 A02 的响应体，views 由根组件传入本地页面组件或懒加载函数。未接入的页面不显示。A02 失败时保留登录页，退出沿用 api/request.js 的 logout，重新登录后重建路由。

| A02 | views 键 | 入口 |
| --- | --- | --- |
| dashboard、doctors | 同名 | 管理首页、医师管理，仅管理员 |
| drugs、materials | 同名 | 药品、必备材料 |
| companies、companyPolicies | 同名 | 公司、公司政策 |
| medicalPolicies、cities | 同名 | 医保政策、城市 |
| locations | 管理员用 locations，医师用 doctorLocations | 销售网点 |
| locations 且为管理员 | locationMap | /locations/map，按需加载地图 |

老书签 #drugs、#materials、#locations 仍可用。管理员默认进入管理首页，医师默认进入药品页。地图组件用懒加载函数传入，SDK 在组件挂载后加载。医师直达地图时回到查询列表，接口权限仍由后端校验。

列表和地图切换时调用 router.push(locationTarget(是否进入地图, 当前筛选))。locationTarget 从 utils/routeParse.js 引入，保留 cityCode、keyword、page、pageSize。B10 查询不带页码。切换城市时由列表页把页码重置为 1。

## 第二轮联调（基准 771f93b）

Vue Router 的 hash 模式会给旧书签补上斜杠。用 A02 筛过菜单后再创建路由。

| 旧书签 | 工作台地址 | 验证 |
| --- | --- | --- |
| #drugs | #/drugs | 药品导航选中 |
| #materials | #/materials | 材料导航选中 |
| #locations | #/locations | 管理员能维护，医师只看名称、地址、城市、电话 |
| #doctors?title=主任医师 | #/doctors?title=主任医师 | 管理员首屏按职称查询，清空后恢复全部。医师回药品页，无医师管理请求 |

根组件注册 Vuex 模块 location（store/modules/location.js），将 views.locations 和 views.locationMap 都指向 SaleLocationList.vue，views.doctorLocations 指向 DoctorLocationList.vue。地图页由同一个父组件按路由名加载 SaleLocationMap.vue。医师访问 #/locations/map 时转回查询页。views.doctors 指向 DoctorList.vue，路由给它传 initialTitle。

本地打包后端后，从仓库根目录运行 python -B tests/locations/local.py --write --components。脚本只使用本机新建的临时库。需安装前端依赖、Playwright 和 Edge。独立测试入口挂载工作台，药品和材料用占位页检查路由，地图用模拟点击检查回填。真实底图性能和统一入口另测。
