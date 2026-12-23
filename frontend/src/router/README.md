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
