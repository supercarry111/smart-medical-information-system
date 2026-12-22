# 页面归属

现有页面入口是 ../main.js 和 ../page.html，地图组件在 ../point-map.js。拆分页面时按下表归档，路由切换后仍使用统一的请求实例。

|目录|页面|接口|
|---|---|---|
|identity|登录、菜单、医师档案与重置密码|A01～A08|
|catalog|药品和必备材料|B01～B09|
|location|06A 管理、06B 地图、07 医师查询|C01～C05、B10|
|company|公司维护|D01～D04|
|dashboard|管理员面板|D05|
|policy|城市、公司政策和医保政策|E01～E11|

组件以业务名开头，如 SaleLocationList.vue 和 SaleLocationForm.vue。页面按功能逐个迁移，同一页面只保留一个入口。
