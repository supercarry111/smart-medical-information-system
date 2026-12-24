'use strict'

/*
 * 第四轮任务 4 的 Node 自检（不替代浏览器实测）。
 * 运行方式：
 *   1) 将 tests 复制到 frontend/tests（与 src 同级），或设置 ROUTE_PARSE_PATH 指向 src/utils/routeParse.js；
 *   2) 在 frontend/tests 执行：node routing-selfcheck.cjs
 * 注意：本沙箱里 node --test 会因 child_process spawn EPERM 失败，直接用 node 运行本文件即可。
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const routing = require('./workbench-routing.cjs')

function locateRouteParse() {
  const explicit = process.env.ROUTE_PARSE_PATH
  const candidates = [
    explicit,
    path.resolve(__dirname, '../src/utils/routeParse.js')
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error('找不到 src/utils/routeParse.js：请把 tests 复制到 frontend/tests，或设置 ROUTE_PARSE_PATH')
}

let routeParsePromise
function loadRouteParse() {
  if (!routeParsePromise) {
    routeParsePromise = import(pathToFileURL(locateRouteParse()).href + '?selfcheck=' + Date.now())
  }
  return routeParsePromise
}

const EXPECTED_ADMIN = [
  { key: 'dashboard', title: '管理首页', path: '/dashboard' },
  { key: 'doctors', title: '医师管理', path: '/doctors' },
  { key: 'drugs', title: '药品信息', path: '/drugs' },
  { key: 'materials', title: '必备材料', path: '/materials' },
  { key: 'locations', title: '销售网点', path: '/locations' },
  { key: 'companies', title: '药品公司', path: '/companies' },
  { key: 'companyPolicies', title: '公司政策', path: '/companyPolicies' },
  { key: 'medicalPolicies', title: '医保政策', path: '/medicalPolicies' },
  { key: 'cities', title: '城市信息', path: '/cities' }
]

const EXPECTED_DOCTOR = EXPECTED_ADMIN.filter(item => item.key !== 'dashboard' && item.key !== 'doctors')

test('parseMenus：管理员全量菜单按固定顺序返回 9 项（含 adminOnly）', async () => {
  const { parseMenus } = await loadRouteParse()
  const menus = parseMenus({ role: 'ADMIN', menus: routing.ALL_MENUS.slice() })
  assert.deepEqual(menus, EXPECTED_ADMIN)
  assert.equal(menus.length, 9)
  assert.deepEqual(routing.ADMIN_LABELS, EXPECTED_ADMIN.map(item => item.title))
})

test('parseMenus：医师即使拿到 9 个菜单也只返回非 adminOnly 的 7 项', async () => {
  const { parseMenus } = await loadRouteParse()
  const menus = parseMenus({ role: 'DOCTOR', menus: routing.ALL_MENUS.slice() })
  assert.deepEqual(menus, EXPECTED_DOCTOR)
  assert.equal(menus.length, 7)
  assert.deepEqual(routing.DOCTOR_LABELS, EXPECTED_DOCTOR.map(item => item.title))
  assert.ok(!menus.some(item => item.key === 'dashboard' || item.key === 'doctors'))
})

test('parseMenus：医师菜单按固定顺序排列，忽略未知菜单与越权/畸形输入', async () => {
  const { parseMenus } = await loadRouteParse()
  // 输入顺序打乱且带越权/未知键，输出仍按 canonical 顺序 locations → cities。
  assert.deepEqual(parseMenus({
    role: 'DOCTOR',
    menus: ['cities', 'locations', 'dashboard', 'doctors', 'unknown', 'cities']
  }), [
    { key: 'locations', title: '销售网点', path: '/locations' },
    { key: 'cities', title: '城市信息', path: '/cities' }
  ])

  assert.deepEqual(parseMenus({ role: 'ADMIN', menus: ['dashboard', 'cities'] }), [
    { key: 'dashboard', title: '管理首页', path: '/dashboard' },
    { key: 'cities', title: '城市信息', path: '/cities' }
  ])

  for (const invalid of [
    null,
    undefined,
    {},
    { role: 'ADMIN' },
    { role: 'ADMIN', menus: 'dashboard' },
    { role: 'ADMIN', menus: { dashboard: true } },
    { role: 'guest', menus: routing.ALL_MENUS.slice() },
    { role: 'admin', menus: routing.ALL_MENUS.slice() },
    { menus: routing.ALL_MENUS.slice() }
  ]) {
    assert.deepEqual(parseMenus(invalid), [], '非法输入应返回空菜单：' + JSON.stringify(invalid))
  }
})

test('locationTarget：地图/列表模式返回正确路由 name 与完整 query', async () => {
  const { locationTarget } = await loadRouteParse()
  const query = { cityCode: '210100', keyword: 'abc', page: 2, pageSize: 20 }
  assert.deepEqual(locationTarget(true, query), { name: 'locationMap', query })
  assert.deepEqual(locationTarget(false, query), { name: 'locations', query })
  const emptyQuery = { cityCode: undefined, keyword: undefined, page: undefined, pageSize: undefined }
  assert.deepEqual(locationTarget(true, undefined), { name: 'locationMap', query: emptyQuery })
  assert.deepEqual(locationTarget(false, {}), { name: 'locations', query: emptyQuery })
})

test('mock 后端：占位登录、按 token 返回角色与全部菜单、未登录 401', () => {
  const backend = routing.createRoutingBackend()

  const adminLogin = backend.handle({
    method: 'POST',
    pathname: '/api/auth/login',
    body: { username: routing.MOCK_ACCOUNTS.admin.username, password: routing.MOCK_ACCOUNTS.admin.password }
  })
  assert.equal(adminLogin.status, 200)
  assert.equal(adminLogin.body.accessToken, 'mock-admin-token')

  const doctorLogin = backend.handle({
    method: 'POST',
    pathname: '/api/auth/login',
    body: { username: routing.MOCK_ACCOUNTS.doctor.username, password: routing.MOCK_ACCOUNTS.doctor.password }
  })
  assert.equal(doctorLogin.status, 200)
  assert.equal(doctorLogin.body.accessToken, 'mock-doctor-token')

  const badLogin = backend.handle({
    method: 'POST',
    pathname: '/api/auth/login',
    body: { username: 'nobody', password: 'wrong-placeholder' }
  })
  assert.equal(badLogin.status, 401)

  assert.equal(backend.handle({ method: 'GET', pathname: '/api/auth/menus' }).status, 401)

  const adminMenus = backend.handle({ method: 'GET', pathname: '/api/auth/menus', token: 'mock-admin-token' })
  assert.equal(adminMenus.status, 200)
  assert.equal(adminMenus.body.role, 'ADMIN')
  assert.deepEqual(adminMenus.body.menus, routing.ALL_MENUS)

  const doctorMenus = backend.handle({ method: 'GET', pathname: '/api/auth/menus', token: 'mock-doctor-token' })
  assert.equal(doctorMenus.status, 200)
  assert.equal(doctorMenus.body.role, 'DOCTOR')
  // 关键：mock 故意给医生全部 9 个菜单，前端 parseMenus 必须过滤掉 adminOnly。
  assert.deepEqual(doctorMenus.body.menus, routing.ALL_MENUS)
})

test('mock 后端：面板快照形状、网点只读行、404/405 与请求记录', () => {
  const snapshot = routing.DASHBOARD_SNAPSHOT
  assert.ok(snapshot && snapshot.counts && typeof snapshot.counts === 'object')
  assert.equal(typeof snapshot.counts.doctor, 'number')
  assert.ok(Array.isArray(snapshot.titles) && Array.isArray(snapshot.departments) && Array.isArray(snapshot.news))

  const backend = routing.createRoutingBackend()
  const token = 'mock-admin-token'
  const dashboard = backend.handle({ method: 'GET', pathname: '/api/dashboard', token })
  assert.equal(dashboard.status, 200)
  assert.deepEqual(dashboard.body.counts, { doctor: 0, drug: 0, company: 0, saleLocation: 0 })

  const locations = backend.handle({ method: 'GET', pathname: '/api/sale-locations', token, query: { cityCode: '210100', page: '2', pageSize: '20' } })
  assert.equal(locations.status, 200)
  assert.equal(locations.body.total, 21)
  assert.equal(locations.body.records.length, 1)
  assert.equal(locations.body.records[0].pharmacyName, '模拟药店')
  assert.deepEqual(backend.handle({ method: 'GET', pathname: '/api/sale-locations/markers', token }).body, [])

  assert.equal(backend.handle({ method: 'GET', pathname: '/api/not-exist', token }).status, 404)
  assert.equal(backend.handle({ method: 'POST', pathname: '/api/dashboard', token }).status, 405)

  const last = backend.calls[backend.calls.length - 1]
  assert.equal(last.pathname, '/api/dashboard')
  assert.equal(last.method, 'POST')
  const locationCall = backend.calls.find(call => call.pathname === '/api/sale-locations')
  assert.equal(locationCall.query.cityCode, '210100')
})

function makeFakePage() {
  let routeHandler = null
  return {
    async route(pattern, handler) {
      assert.equal(pattern, '**/*')
      routeHandler = handler
    },
    get handler() {
      return routeHandler
    }
  }
}

function makeFakeRoute(url, options = {}) {
  const state = { continued: 0, fulfilled: null }
  return {
    state,
    route: {
      request() {
        return {
          url: () => url,
          method: () => options.method || 'GET',
          headers: () => options.headers || {},
          postDataJSON: () => options.body
        }
      },
      async continue() {
        state.continued += 1
        return 'continued'
      },
      async fulfill(response) {
        state.fulfilled = response
        return 'fulfilled'
      }
    }
  }
}

test('installRoutingMocks：只拦 /api/，/src/api/ 源码请求必须 continue；未知 /api 返回 404', async () => {
  const backend = routing.createRoutingBackend()
  const page = makeFakePage()
  await routing.installRoutingMocks(page, backend)
  assert.equal(typeof page.handler, 'function')

  const sourceRequest = makeFakeRoute('http://127.0.0.1:5173/src/api/policy.js')
  await page.handler(sourceRequest.route)
  assert.equal(sourceRequest.state.continued, 1)
  assert.equal(sourceRequest.state.fulfilled, null)

  const loginRoute = makeFakeRoute('http://127.0.0.1:5173/api/auth/login', {
    method: 'POST',
    body: { username: 'mock-admin', password: 'mock-admin-pass' }
  })
  await page.handler(loginRoute.route)
  assert.equal(loginRoute.state.fulfilled.status, 200)
  assert.equal(JSON.parse(loginRoute.state.fulfilled.body).accessToken, 'mock-admin-token')

  const menusRoute = makeFakeRoute('http://127.0.0.1:5173/api/auth/menus', {
    headers: { authorization: 'Bearer mock-admin-token' }
  })
  await page.handler(menusRoute.route)
  assert.equal(menusRoute.state.fulfilled.status, 200)
  assert.equal(JSON.parse(menusRoute.state.fulfilled.body).role, 'ADMIN')

  const unknownRoute = makeFakeRoute('http://127.0.0.1:5173/api/not-exist', {
    headers: { authorization: 'Bearer mock-admin-token' }
  })
  await page.handler(unknownRoute.route)
  assert.equal(unknownRoute.state.fulfilled.status, 404)
})

test('浏览器脚本静态核对：包含全部关键场景且未访问真实地址', () => {
  const source = fs.readFileSync(path.join(__dirname, 'workbench-routing.cjs'), 'utf8')
  for (const needle of [
    "pathname.startsWith('/api/')",
    '#/locations/map?cityCode=210100&keyword=abc&page=2&pageSize=20',
    "waitHashPath(page, '/locations/map')",
    "waitHashPath(page, '/drugs')",
    "setHash(page, '#/dashboard')",
    "setHash(page, '#/doctors')",
    'page.goBack()',
    '.login-success__stage',
    'mock-admin-token',
    'mock-doctor-token',
    'window.AMap'
  ]) {
    assert.ok(source.includes(needle), 'workbench-routing.cjs 缺少关键片段：' + needle)
  }
  assert.ok(!/https?:\/\/(?!127\.0\.0\.1|webapi\.amap\.com)/.test(source), '浏览器脚本不应包含外部真实服务地址')
})
