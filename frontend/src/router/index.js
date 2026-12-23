import Vue from 'vue'
import VueRouter from 'vue-router'
import { parseMenus } from '../utils/routeParse.js'

Vue.use(VueRouter)

// 会话恢复完成后再挂载。页面由根组件提供，A02 只决定哪些页面可以进入。
export function createRouter(session, views, mode = 'hash') {
  const admin = session?.role === 'ADMIN'
  const menus = parseMenus(session).filter(({ key }) =>
    key === 'locations' && !admin ? views.doctorLocations : views[key])
  const routes = menus.map(({ key, title, path }) => ({
    name: key, path, meta: { title, menu: key },
    props: key === 'doctors'
      ? route => ({ initialTitle: typeof route.query.title === 'string' ? route.query.title : '' })
      : false,
    component: key === 'locations' && !admin ? views.doctorLocations : views[key]
  }))
  const hasList = menus.some(item => item.key === 'locations')
  if (admin && hasList && views.locationMap) {
    routes.push({
      name: 'locationMap', path: '/locations/map', component: views.locationMap,
      meta: { title: '网点地图', menu: 'locations' }
    })
  }
  const home = menus.find(item => item.key === (admin ? 'dashboard' : 'drugs')) || menus[0]
  const router = new VueRouter({ mode, routes })
  router.beforeEach((to, from, next) => {
    if (!home) return next(false)
    if (to.matched.length) return next()
    if (hasList && to.path === '/locations/map') {
      return next({ name: 'locations', query: to.query, replace: true })
    }
    next({ path: home.path, replace: true })
  })
  return { router, menus }
}
