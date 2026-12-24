'use strict'

/*
 * 第四轮任务 4：Vue 2 工作台角色路由 / 菜单回归（独立模拟，不访问真实后端）
 *
 * - 浏览器脚本导出 runWorkbenchRouting({ page, base, backend, log })，可注入 Playwright page。
 * - 所有 /api/ 请求按 URL.pathname 精确模拟；/src/api/ 等源码请求必须 continue()。
 * - 所有账号、令牌、数据都是 mock 占位，不是真实凭据。
 * - 未安装 playwright / vite / 完整工程时只能运行 routing-selfcheck.cjs；浏览器场景标注未执行。
 */
const assert = require('node:assert/strict')
const path = require('node:path')

const MOCK_ACCOUNTS = Object.freeze({
  admin: Object.freeze({ username: 'mock-admin', password: 'mock-admin-pass', token: 'mock-admin-token' }),
  doctor: Object.freeze({ username: 'mock-doctor', password: 'mock-doctor-pass', token: 'mock-doctor-token' }),
  roleOfToken: Object.freeze({ 'mock-admin-token': 'ADMIN', 'mock-doctor-token': 'DOCTOR' })
})

// 顺序与 src/utils/routeParse.js 的 canonical menu 保持一致。
const ALL_MENUS = [
  'dashboard',
  'doctors',
  'drugs',
  'materials',
  'locations',
  'companies',
  'companyPolicies',
  'medicalPolicies',
  'cities'
]
const DOCTOR_MENUS = ['drugs', 'materials', 'locations', 'companies', 'companyPolicies', 'medicalPolicies', 'cities']

const ADMIN_LABELS = ['管理首页', '医师管理', '药品信息', '必备材料', '销售网点', '药品公司', '公司政策', '医保政策', '城市信息']
const DOCTOR_LABELS = ['药品信息', '必备材料', '销售网点', '药品公司', '公司政策', '医保政策', '城市信息']

const SALE_LOCATION_ROW = Object.freeze({
  id: '910000001',
  pharmacyName: '模拟药店',
  address: '模拟地址 1 号',
  cityCode: '210100',
  cityName: '模拟城市',
  phone: '000-0000-0000'
})

// 与 Dashboard.vue 的 load() 校验及 cards 键一致，避免真实接口依赖。
const DASHBOARD_SNAPSHOT = Object.freeze({
  counts: { doctor: 0, drug: 0, company: 0, saleLocation: 0 },
  titles: [],
  departments: [],
  news: [],
  snapshotTime: '2026-12-24 18:00:00',
  cached: false
})

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function json(status, body) {
  return { status, body }
}

function emptyPage(status = 200) {
  return json(status, { total: 0, records: [] })
}

/**
 * 纯数据 mock 后端。handle() 同步执行，不访问网络。
 */
function createRoutingBackend() {
  const calls = []
  const tokens = MOCK_ACCOUNTS.roleOfToken

  function handle({ method, pathname, query = {}, body = null, token = '' }) {
    const record = {
      method,
      pathname,
      query: Object.assign({}, query),
      token,
      body: body && typeof body === 'object' ? body : null
    }
    calls.push(record)

    if (pathname === '/api/auth/login') {
      if (method !== 'POST') return json(405, { message: '仅支持 POST' })
      const username = body && body.username
      const password = body && body.password
      if (username === MOCK_ACCOUNTS.admin.username && password === MOCK_ACCOUNTS.admin.password) {
        return json(200, { accessToken: MOCK_ACCOUNTS.admin.token })
      }
      if (username === MOCK_ACCOUNTS.doctor.username && password === MOCK_ACCOUNTS.doctor.password) {
        return json(200, { accessToken: MOCK_ACCOUNTS.doctor.token })
      }
      return json(401, { message: '账号或密码错误' })
    }

    const role = tokens[token]
    if (!role) return json(401, { message: '登录已过期，请重新登录' })

    if (pathname === '/api/auth/menus') {
      if (method !== 'GET') return json(405, { message: '仅支持 GET' })
      // 医师账号故意也返回全部 9 个菜单，用来证明前端 parseMenus 会过滤 adminOnly。
      return json(200, { role, menus: ALL_MENUS.slice() })
    }

    if (method !== 'GET') return json(405, { message: '模拟环境仅支持 GET' })

    switch (pathname) {
      case '/api/dashboard':
        return json(200, DASHBOARD_SNAPSHOT)
      case '/api/sale-locations':
        // 医师和地图页都会调用；第二页需要总数大于 20，返回一条记录验证医师表格。
        return json(200, { total: 21, records: [SALE_LOCATION_ROW] })
      case '/api/sale-locations/markers':
        return json(200, [])
      case '/api/drugs':
      case '/api/materials':
      case '/api/companies':
      case '/api/doctors':
      case '/api/company-policies':
      case '/api/insurance-policies':
      case '/api/cities':
        return emptyPage()
      default:
        return json(404, { message: '模拟接口不存在' })
    }
  }

  return { calls, handle, accounts: MOCK_ACCOUNTS }
}

/**
 * 安装 page.route('** / *')：只拦截 pathname 以 /api/ 开头的请求，其余（含 /src/api/）继续。
 */
async function installRoutingMocks(page, backend = createRoutingBackend()) {
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const pathname = url.pathname
    if (!pathname.startsWith('/api/')) return route.continue()

    let body = null
    try {
      body = request.postDataJSON()
    } catch (error) {
      body = null
    }
    const authorization = request.headers()['authorization'] || ''
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
    const query = {}
    for (const [key, value] of url.searchParams.entries()) query[key] = value

    try {
      const response = backend.handle({
        method: request.method(),
        pathname,
        query,
        body,
        token
      })
      await route.fulfill({
        status: response.status,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(response.body)
      })
    } catch (error) {
      const message = String(error && error.message ? error.message : error)
      if (/already (handled|aborted)|Target (closed|page)/i.test(message)) return
      try {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'mock route error' })
        })
      } catch (ignored) {
        // 页面关闭后浏览器会放弃挂起的 fulfill，忽略即可。
      }
    }
  })
  return backend
}

async function waitUntil(check, message, timeout = 7000) {
  const deadline = Date.now() + timeout
  let lastError
  while (Date.now() < deadline) {
    try {
      if (await check()) return
    } catch (error) {
      lastError = error
    }
    await sleep(50)
  }
  throw new Error('等待超时：' + message + (lastError ? '（' + String(lastError.message || lastError) + '）' : ''))
}

function hashPath(hash) {
  const noHash = String(hash || '').replace(/^#/, '')
  return noHash.split('?')[0] || '/'
}

function hashSearch(hash) {
  const raw = String(hash || '')
  const index = raw.indexOf('?')
  return new URLSearchParams(index >= 0 ? raw.slice(index + 1) : '')
}

async function currentHash(page) {
  return page.evaluate(() => window.location.hash)
}

async function waitHashPath(page, expected, timeout = 7000) {
  await waitUntil(async () => {
    return hashPath(await currentHash(page)) === expected
  }, `地址 hash 路径应为 ${expected}，当前 ${await currentHash(page)}`, timeout)
}

async function waitLoginAnimationDone(page) {
  await waitUntil(async () => (await page.locator('.login-success').count()) === 0, '登录成功动画应在约 850ms 内结束并从 DOM 移除', 5000)
}

async function login(page, account) {
  await page.locator('#login-username').waitFor({ state: 'visible' })
  await page.locator('#login-username').fill(account.username)
  await page.locator('#login-password').fill(account.password)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await page.locator('.work-layout').waitFor({ state: 'visible' })
  await waitLoginAnimationDone(page)
}

async function logout(page) {
  await page.getByRole('button', { name: '退出登录', exact: true }).click()
  await page.locator('#login-username').waitFor({ state: 'visible' })
  await waitUntil(async () => (await page.locator('.work-layout').count()) === 0, '退出登录后工作台应卸载')
}

async function setHash(page, hash) {
  await page.evaluate(value => {
    window.location.hash = value
  }, hash)
}

async function readRole(page) {
  return (await page.locator('.work-header .role').innerText()).trim()
}

async function readMenuLabels(page) {
  return (await page.locator('nav[aria-label="业务导航"] a').allInnerTexts()).map(text => text.trim()).filter(Boolean)
}

async function readMenuHrefs(page) {
  return (await page.locator('nav[aria-label="业务导航"] a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))).filter(Boolean)
}

async function readToken(page) {
  return page.evaluate(() => window.sessionStorage.getItem('medical.accessToken'))
}

/**
 * 在页面内注入最小 AMap 假实现，避免点地图页面因未配置 key 触发 failed 后回退到列表。
 * 仅假实现，不下载任何高德资源。
 */
async function installAMapStub(page) {
  await page.evaluate(() => {
    class Map {
      on(event, callback) {
        if (event === 'complete') queueMicrotask(() => callback())
        return this
      }
      setBounds() {}
      setZoomAndCenter() {}
      clearMap() {}
      lngLatToContainer() {
        return { x: 120, y: 80 }
      }
      getZoom() {
        return 11
      }
      add() {}
      destroy() {}
    }
    class LngLat {
      constructor(lng, lat) {
        this.lng = Number(lng)
        this.lat = Number(lat)
      }
      getLng() {
        return this.lng
      }
      getLat() {
        return this.lat
      }
    }
    class Bounds {
      constructor() {}
    }
    class Pixel {
      constructor(x, y) {
        this.x = x
        this.y = y
      }
    }
    class Marker {
      constructor(options) {
        this.options = options
      }
    }
    class TileLayer {
      constructor() {}
    }
    window.AMap = { Map, LngLat, Bounds, Pixel, Marker, TileLayer }
  })
}

function callsSince(backend, mark, pathname) {
  return backend.calls.slice(mark).filter(call => !pathname || call.pathname === pathname)
}

/**
 * 可注入 page 的浏览器回归。page 应指向已启动的 Vue 应用（或 about:blank 时自动 goto base）。
 * 返回 { ok: true, checks, calls }。
 */
async function runWorkbenchRouting(options = {}) {
  const page = options.page
  assert.ok(page, '必须注入 Playwright page')
  const base = options.base || 'http://127.0.0.1:5173/'
  const backend = options.backend || createRoutingBackend()
  if (typeof page.url === 'function' && page.url() === 'about:blank') await page.goto(base)
  if (options.installMocks !== false) await installRoutingMocks(page, backend)

  const checks = []
  const log = options.log === undefined ? message => console.log('  ✓ ' + message) : options.log
  function ok(message) {
    checks.push(message)
    if (typeof log === 'function') log(message)
  }

  // ---------- 1. 管理员登录、默认首页、菜单顺序 ----------
  await login(page, MOCK_ACCOUNTS.admin)
  await waitHashPath(page, '/dashboard')
  await page.locator('.medical-dashboard .dashboard-counts').waitFor({ state: 'visible' })
  assert.equal(await readRole(page), '管理员', '管理员角色文案')
  assert.deepEqual(await readMenuLabels(page), ADMIN_LABELS, '管理员应看到全部 9 个菜单且顺序符合 routeParse')
  assert.equal(await readToken(page), MOCK_ACCOUNTS.admin.token, '登录后 token 写入 sessionStorage')
  ok('管理员登录成功：默认 #/dashboard、角色“管理员”、9 个菜单顺序正确')

  // ---------- 2. 刷新：不重复登录/不重播动画、仍在工作台 ----------
  await page.reload()
  await page.locator('.work-layout').waitFor({ state: 'visible' })
  await page.locator('.medical-dashboard .dashboard-counts').waitFor({ state: 'visible' })
  assert.equal(await page.locator('.login-success__stage').count(), 0, '刷新后不应显示登录成功动画')
  assert.equal(await page.locator('.login-success').count(), 0, '刷新后登录成功遮罩应不存在')
  await waitHashPath(page, '/dashboard')
  assert.equal(await readRole(page), '管理员', '刷新后角色')
  assert.deepEqual(await readMenuLabels(page), ADMIN_LABELS, '刷新后菜单')
  ok('刷新工作台：会话从 sessionStorage 恢复、不重播动画、默认页与菜单保持')

  // ---------- 3. 未知地址：管理员回到管理首页 ----------
  await setHash(page, '#/nope')
  await waitHashPath(page, '/dashboard')
  await page.locator('.medical-dashboard').waitFor({ state: 'visible' })
  ok('管理员访问未知 hash 地址 → 重定向 #/dashboard')

  // ---------- 4. 管理员地图直达、侧栏跳转后浏览器后退回地图 ----------
  await installAMapStub(page)
  const mapMark = backend.calls.length
  await setHash(page, '#/locations/map')
  await waitHashPath(page, '/locations/map')
  await page.locator('.locations').waitFor({ state: 'visible' })
  await page.locator('.locations .map[data-ready="true"]').waitFor({ state: 'visible' })
  assert.equal(await page.locator('.doctor-locations').count(), 0, '管理员地图页不应渲染医师查询页')
  assert.ok(
    callsSince(backend, mapMark, '/api/sale-locations/markers').length > 0,
    '管理员地图页应请求 /api/sale-locations/markers'
  )
  ok('管理员直达 #/locations/map 保留地址并渲染地图组件')

  await page.locator('nav[aria-label="业务导航"] a[href="#/drugs"]').click()
  await waitHashPath(page, '/drugs')
  await page.locator('.shell').waitFor({ state: 'visible' })
  await page.goBack()
  await waitHashPath(page, '/locations/map')
  await page.locator('.locations').waitFor({ state: 'visible' })
  await page.locator('.locations .map[data-ready="true"]').waitFor({ state: 'visible' })
  ok('管理员 地图 → #/drugs → 浏览器后退 → 回到 #/locations/map 且地图重新就绪')

  // ---------- 5. 管理员退出：后退不能回到工作台 ----------
  await logout(page)
  await waitUntil(async () => (await readToken(page)) === null, '退出登录后 sessionStorage token 应被清空')
  await page.goBack()
  await page.locator('#login-username').waitFor({ state: 'visible' })
  await sleep(150)
  assert.equal(await page.locator('.work-layout').count(), 0, '退出后浏览器后退不应重新挂载工作台')
  assert.equal(await page.locator('.medical-dashboard').count(), 0, '退出后浏览器后退不应显示管理面板')
  assert.equal(await page.locator('.locations').count(), 0, '退出后浏览器后退不应显示地图/网点')
  assert.equal(await readToken(page), null, '退出后浏览器后退不得恢复 token')
  ok('管理员退出后 goBack 仍停留在登录页，无工作台/面板/地图与 token')

  // 重置历史与 hash，确保医生登录从干净入口开始。
  await page.goto(base)
  await page.locator('#login-username').waitFor({ state: 'visible' })

  // ---------- 6. 医师登录：即使接口给了全部菜单，前端也只显示允许项 ----------
  const doctorMark = backend.calls.length
  await login(page, MOCK_ACCOUNTS.doctor)
  await waitHashPath(page, '/drugs')
  await page.locator('.shell').waitFor({ state: 'visible' })
  assert.equal(await readRole(page), '医师', '医师角色文案')
  assert.deepEqual(await readMenuLabels(page), DOCTOR_LABELS, '医师只能看到 7 个非 adminOnly 菜单')
  const doctorHrefs = await readMenuHrefs(page)
  assert.ok(!doctorHrefs.includes('#/dashboard'), '医师菜单不应包含管理首页链接')
  assert.ok(!doctorHrefs.includes('#/doctors'), '医师菜单不应包含医师管理链接')
  const doctorLoginCalls = callsSince(backend, doctorMark)
  assert.ok(!doctorLoginCalls.some(call => call.pathname === '/api/dashboard'), '医师登录后不应请求 /api/dashboard')
  assert.ok(!doctorLoginCalls.some(call => call.pathname === '/api/doctors'), '医师登录后不应请求 /api/doctors')
  ok('医师登录：默认 #/drugs，仅 7 个菜单，无管理首页/医师管理入口与请求')

  // ---------- 7. 医师直接输入管理地址与未知地址：均回默认药品页 ----------
  const guardMark = backend.calls.length
  await setHash(page, '#/dashboard')
  await waitHashPath(page, '/drugs')
  await sleep(150)
  assert.equal(await page.locator('.medical-dashboard').count(), 0, '医师直达 #/dashboard 不应渲染管理面板')
  await setHash(page, '#/doctors')
  await waitHashPath(page, '/drugs')
  await sleep(150)
  assert.equal(await page.locator('.doctor-list').count(), 0, '医师直达 #/doctors 不应渲染医师管理')
  const guardCalls = callsSince(backend, guardMark)
  assert.ok(!guardCalls.some(call => call.pathname === '/api/dashboard'), '医师直达 #/dashboard 不应发出面板请求')
  assert.ok(!guardCalls.some(call => call.pathname === '/api/doctors'), '医师直达 #/doctors 不应发出医师请求')
  ok('医师直达 #/dashboard、#/doctors 均重定向 #/drugs，未渲染管理组件也未发出对应管理请求')

  // ---------- 8. 医师点击销售网点：只渲染只读查询组件，无写按钮/操作列 ----------
  await page.locator('nav[aria-label="业务导航"] a[href="#/locations"]').click()
  await waitHashPath(page, '/locations')
  await page.locator('.doctor-locations').waitFor({ state: 'visible' })
  await page.locator('.doctor-locations table').waitFor({ state: 'visible' })
  const headers = (await page.locator('.doctor-locations thead th').allInnerTexts()).map(text => text.trim())
  assert.deepEqual(headers, ['药店名称', '详细地址', '城市', '联系电话'], '医师网点表格仅 4 个只读列，无“操作”列')
  assert.equal(await page.locator('.locations').count(), 0, '医师不应渲染管理用 SaleLocationList')
  assert.equal(await page.getByRole('button', { name: '新增网点', exact: true }).count(), 0, '医师不应看到新增网点')
  assert.equal(await page.getByRole('button', { name: '删除', exact: true }).count(), 0, '医师不应看到删除网点')
  assert.equal(await page.getByRole('button', { name: '编辑', exact: true }).count(), 0, '医师不应看到编辑网点')
  const doctorLocCalls = callsSince(backend, guardMark)
  assert.ok(!doctorLocCalls.some(call => call.pathname === '/api/sale-locations/markers'), '医师网点查询不应请求地图 markers')
  ok('医师进入 #/locations：仅 .doctor-locations 只读查询表格（4 列），无新增/编辑/删除按钮与 markers 请求')

  // ---------- 9. 医师直接访问地图地址：重定向列表并保留 query，不发地图请求 ----------
  const redirectMark = backend.calls.length
  await setHash(page, '#/locations/map?cityCode=210100&keyword=abc&page=2&pageSize=20')
  await waitUntil(async () => hashPath(await currentHash(page)) === '/locations', '医师 /locations/map 应重定向到 /locations')
  const redirectedHash = await currentHash(page)
  const search = hashSearch(redirectedHash)
  assert.equal(search.get('cityCode'), '210100', '重定向后保留 cityCode')
  assert.equal(search.get('keyword'), 'abc', '重定向后保留 keyword')
  assert.equal(search.get('page'), '2', '重定向后保留 page')
  assert.equal(search.get('pageSize'), '20', '重定向后保留 pageSize')
  await page.locator('.doctor-locations table').waitFor({ state: 'visible' })
  assert.equal(await page.locator('.locations').count(), 0, '医师地图重定向后不应渲染管理员列表')
  assert.equal(await page.locator('.map').count(), 0, '医师不应看到地图组件')
  await waitUntil(() => callsSince(backend, redirectMark, '/api/sale-locations').some(call =>
    call.query.cityCode === '210100' && call.query.keyword === 'abc' &&
    call.query.page === '2' && call.query.pageSize === '20'
  ), '重定向后 /api/sale-locations 应带上原 query')
  const redirectCalls = callsSince(backend, redirectMark)
  assert.ok(!redirectCalls.some(call => call.pathname === '/api/sale-locations/markers'), '医师地图地址重定向后不应请求 markers')
  assert.ok(!redirectCalls.some(call => call.pathname === '/api/dashboard' || call.pathname === '/api/doctors'), '医师不应触发管理请求')
  ok('医师直达 #/locations/map?... → 重定向 #/locations 且保留全部 query，按 query 查询且无 markers 请求')

  // ---------- 10. 退出医师、切换管理员：入口与菜单恢复 ----------
  await logout(page)
  await waitUntil(async () => (await readToken(page)) === null, '医师退出后 token 应清空')
  await page.goto(base)
  await page.locator('#login-username').waitFor({ state: 'visible' })
  await login(page, MOCK_ACCOUNTS.admin)
  await waitHashPath(page, '/dashboard')
  await page.locator('.medical-dashboard .dashboard-counts').waitFor({ state: 'visible' })
  assert.equal(await readRole(page), '管理员', '切换账号后角色应为管理员')
  assert.deepEqual(await readMenuLabels(page), ADMIN_LABELS, '切换账号后菜单应恢复为管理员 9 项')
  assert.equal(await readToken(page), MOCK_ACCOUNTS.admin.token, '切换后 token 为管理员 mock token')
  ok('医师退出后重新登录管理员：角色/9 项菜单/默认 #/dashboard 均恢复')

  return { ok: true, checks, calls: backend.calls.slice() }
}

async function standalone() {
  const { chromium } = require('playwright')
  const { createServer } = await import('vite')
  let server
  let browser
  try {
    server = await createServer({
      root: path.resolve(__dirname, '..'),
      logLevel: 'error',
      server: { host: '127.0.0.1', port: 0 }
    })
    await server.listen()
    const base = (server.resolvedUrls && server.resolvedUrls.local && server.resolvedUrls.local[0]) || 'http://127.0.0.1:5173/'
    browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    await page.goto(base)
    const result = await runWorkbenchRouting({ page, base })
    console.log(`通过：${result.checks.length} 项检查，共记录 ${result.calls.length} 个 /api 请求（全部为 mock）`)
  } finally {
    if (browser) await browser.close()
    if (server) await server.close()
  }
}

module.exports = {
  MOCK_ACCOUNTS,
  ALL_MENUS,
  DOCTOR_MENUS,
  ADMIN_LABELS,
  DOCTOR_LABELS,
  SALE_LOCATION_ROW,
  DASHBOARD_SNAPSHOT,
  createRoutingBackend,
  installRoutingMocks,
  runWorkbenchRouting,
  standalone
}

if (require.main === module) {
  standalone().catch(error => {
    console.error(error && error.stack ? error.stack : error)
    process.exitCode = 1
  })
}
