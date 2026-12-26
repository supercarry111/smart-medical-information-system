const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { mkdirSync, existsSync } = require('node:fs')
const env = process.env
const hasDoctors = existsSync('src/views/identity/DoctorList.vue')

// Vite 只在测试时提供这个入口，不改主线登录页。
const entry = `
import Vue from 'vue'
import Vuex from 'vuex'
import '/src/style.css'
import 'element-ui/lib/theme-chalk/index.css'
import { createRouter } from '/src/router/index.js'
import WorkLayout from '/src/layout/index.vue'
import location from '/src/store/modules/location.js'
import { createStoreModules } from '/src/store/index.js'
import { http } from '/src/api/request.js'
Vue.use(Vuex)
const adminPage = () => import('/src/views/location/SaleLocationList.vue')
const label = title => ({ render: h => h('p', title) })
const views = {
  drugs: label('药品入口'), materials: label('材料入口'), dashboard: label('管理首页'),
  doctors: ${hasDoctors ? "() => import('/src/views/identity/DoctorList.vue')"
    : "{ props: ['initialTitle'], render(h) { return h('p', this.initialTitle) } }"},
  locations: adminPage, locationMap: adminPage,
  doctorLocations: () => import('/src/views/location/DoctorLocationList.vue')
}
http.get('/api/auth/menus').then(({data}) => {
  const { router, menus } = createRouter(data, views)
  const store = new Vuex.Store({ modules: createStoreModules({ location }) })
  new Vue({ router, store, render: h => h(WorkLayout, { props: { menus, role: data.role } }) }).$mount('#app')
})
`

function fakeMap() {
  class Map {
    constructor(canvas) { this.canvas = canvas }
    on(event, callback) {
      if (event === 'complete') queueMicrotask(callback)
      if (event === 'click') this.canvas.onclick = () => callback({
        lnglat: { getLng: () => 120.123456, getLat: () => 30.28 }
      })
    }
    setBounds() {}
    setZoomAndCenter() {}
    clearMap() { this.canvas.replaceChildren() }
    lngLatToContainer(p) { return p }
    add(pins) { for (const pin of pins) this.canvas.append(pin.content) }
    destroy() { this.canvas.onclick = null }
  }
  window.AMap = {
    Map, TileLayer: class {}, Bounds: class {}, Pixel: class {},
    Marker: class { constructor({ content }) { this.content = content } },
    LngLat: class { constructor(x, y) { this.x = x * 10000; this.y = y * 10000 } }
  }
}

async function check(browser, base, role) {
  const admin = role === 'ADMIN'
  const page = await browser.newPage({ viewport: admin ? { width: 1366, height: 768 } : { width: 375, height: 812 } })
  page.setDefaultTimeout(12000)
  const errors = [], requests = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400 && !(response.status() === 409 && response.request().method() === 'DELETE')) {
      errors.push(response.status() + ' ' + new URL(response.url()).pathname)
    }
  })
  page.on('request', req => requests.push(req.url()))
  await page.addInitScript(({ origin, token }) => {
    if (window.location.origin === origin) sessionStorage.setItem('medical.accessToken', token)
  }, { origin: base, token: env['BC_' + role] })
  const go = async hash => {
    await page.goto(base + '/check.html#' + hash)
    await page.locator('header.work-header').waitFor()
  }
  const shot = async name => {
    if (!env.LOCATION_SHOTS) return
    mkdirSync(env.LOCATION_SHOTS, { recursive: true })
    await page.screenshot({ path: env.LOCATION_SHOTS + '/' + name + '.png', fullPage: true })
  }
  const button = name => page.getByRole('button', { name, exact: true })
  const field = name => page.locator('dialog [name="' + name + '"]')
  const city = page.getByLabel('城市', { exact: true })
  const row = text => page.locator('tbody tr').filter({ hasText: text })
  const open = async hash => {
    await page.goto('about:blank')
    await go(hash)
  }
  if (!admin) {
    for (const hash of ['doctors?title=主任医师', 'dashboard']) {
      await open(hash)
      await page.getByText('药品入口').waitFor()
      assert.equal(await page.locator('nav a[href*="doctors"],nav a[href*="dashboard"]').count(), 0)
    }
    await open('/locations/map?cityCode=330100')
    await row('清和药店 11 店').waitFor()
    assert.equal(await page.locator('th').count(), 4)
    assert.equal(await page.locator('tbody button, .map').count(), 0)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert(await page.locator('.scroll').evaluate(el => el.scrollWidth <= el.clientWidth))
    await shot('07-mobile')
    await page.getByRole('searchbox').fill('不存在的药店')
    await button('查询').click()
    await page.getByText('没有符合条件的网点').waitFor()
    assert(!requests.some(url => /\/api\/(doctors|dashboard|sale-locations\/)|amap\.com|SaleLocationMap\.vue/.test(url)))
    assert.deepEqual(errors, [])
    return
  }

  for (const [hash, title] of [['drugs', '药品入口'], ['materials', '材料入口']]) {
    await open(hash)
    await page.getByText(title).waitFor()
  }
  if (hasDoctors) {
    const filtered = page.waitForRequest(req => req.url().includes('/api/doctors?') &&
      new URL(req.url()).searchParams.get('title') === '主任医师')
    await open('doctors?title=主任医师')
    await filtered
    await page.locator('#filter-title').waitFor()
    assert.equal(await page.locator('#filter-title').inputValue(), '主任医师')
    await button('清空').click()
    assert.equal(await page.locator('#filter-title').inputValue(), '')
  } else {
    await open('doctors?title=主任医师')
    await page.getByText('主任医师', { exact: true }).waitFor()
    console.log('仅检查职称传参，当前分支还没有 DoctorList.vue')
  }

  await open('locations')
  await city.selectOption('330100')
  await row('清和药店 11 店').waitFor()
  await shot('06A-list')
  await page.setViewportSize({ width: 375, height: 812 })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert(await page.locator('.scroll').evaluate(el => el.scrollWidth <= el.clientWidth))
  await shot('06A-mobile')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.locator('.btn-next').click()
  await row('清和药店 1 店').waitFor()
  await button('查看地图').click()
  await page.getByText(/已返回列表/).waitFor()
  await row('清和药店 1 店').waitFor()
  assert.equal(await city.inputValue(), '330100')
  await shot('06A-fallback')
  await button('删除').click()
  await button('确认删除').click()
  await page.getByText(/仍被销售记录引用/).waitFor()
  await shot('06A-refused')

  await page.evaluate(fakeMap)
  await button('查看地图').click()
  await page.locator('.map[data-count="11"][data-ready="true"]').waitFor()
  const pick = async () => {
    await button('选点新增').click()
    await page.locator('.map-content').click({ position: { x: 200, y: 170 } })
    assert.equal(await field('longitude').inputValue(), '120.123456')
    assert.equal(await field('latitude').inputValue(), '30.280000')
  }
  await pick()
  const before = requests.length
  await button('取消').click()
  assert(!requests.slice(before).some(url => url.includes('/api/sale-locations')))
  await pick()
  await field('pharmacyName').fill('选点复测药店')
  await field('address').fill('杭州示例路')
  await field('longitude').fill('180.1')
  await button('保存').click()
  await page.locator('dialog [role=alert]').filter({ hasText: '经度' }).waitFor()
  await field('longitude').fill('120.123456')
  assert.equal(await page.locator('dialog [role=alert]').count(), 0)
  await button('保存').click()
  await page.locator('.map[data-count="12"]').waitFor()
  await button('编辑网点').click()
  await field('cityCode').selectOption('330200')
  await field('address').fill('宁波示例路')
  await field('longitude').fill('121.55')
  await field('latitude').fill('29.87')
  await shot('06A-move')
  await button('保存').click()
  await page.locator('.map[data-count="11"]').waitFor()
  await city.selectOption('330200')
  await page.locator('.map[data-count="2"]').waitFor()
  await button('返回列表').click()
  await row('选点复测药店').getByText('删除').click()
  await button('确认删除').click()
  await page.getByText(/已删除网点/).waitFor()
  await row('宁波示例药房').waitFor()
  assert.equal(await row('选点复测药店').count(), 0)

  // 暂扣杭州的返回包，等宁波先显示后再放行。
  let release, arrived
  const held = new Promise(resolve => { release = resolve })
  const received = new Promise(resolve => { arrived = resolve })
  await button('查看地图').click()
  await page.locator('.map[data-count="1"]').waitFor()
  await page.route('**/api/sale-locations/markers?*', async route => {
    if (!route.request().url().includes('330100')) return route.continue()
    const response = await route.fetch()
    arrived()
    await held
    await route.fulfill({ response })
  })
  await city.selectOption('330100')
  await received
  await city.selectOption('330200')
  await page.locator('.map[data-count="1"]').waitFor()
  const late = page.waitForResponse(r => r.url().includes('markers?') && r.url().includes('330100'))
  release()
  await late
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.equal(await page.locator('.map').getAttribute('data-count'), '1')
  await button('返回列表').click()
  await row('宁波示例药房').waitFor()
  assert.equal(await row('宁波示例药房').count(), 1)
  assert.equal(await row('清和药店').count(), 0)
  assert.deepEqual(errors, [])
}

async function run() {
  assert(/^bc_it_[0-9a-f]{12}$/.test(env.BC_DB) && env.BC_DB === env.BC_WRITE && /^\d+$/.test(env.MED_PORT))
  const vite = await import('vite')
  const entryUrl = '/location-check.js'
  const server = await vite.createServer({
    optimizeDeps: { include: ['vue', 'vuex', 'vue-router', 'axios', 'element-ui/lib/pagination'] },
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'location-check',
      resolveId(id) { if (id === entryUrl) return id },
      load(id) { if (id === entryUrl) return entry },
      configureServer(s) {
        s.middlewares.use('/check.html', (_, res) => {
          res.setHeader('Content-Type', 'text/html; charset=UTF-8')
          res.end(`<!doctype html><meta name="viewport" content="width=device-width"><div id="app"></div><script type="module" src="${entryUrl}"></script>`)
        })
      }
    }]
  })
  let browser
  try {
    await server.listen()
    browser = await chromium.launch({ channel: 'msedge' })
    for (const role of ['ADMIN', 'DOCTOR']) {
      await check(browser, 'http://127.0.0.1:' + server.httpServer.address().port, role)
      console.log('PASS: workbench routes and locations', role)
    }
  } finally {
    await browser?.close()
    await server.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
