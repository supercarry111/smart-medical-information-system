/*
 * 会话回归：管理员登录、刷新不重复动画、退出后浏览器后退、医师重新登录、
 * 直接输入首页/地图地址、会话过期。
 *
 * 浏览器约定沿用 unified.cjs：Vite 起站、chromium.launch({channel:'msedge'})、
 * page.locator/getByRole、#login/.work-layout、#df-* 表单与 sessionStorage 键。
 *
 * 运行（在 frontend 目录，与 unified.cjs 相同环境）：
 *   使用 unified.py 创建一次性测试库
 *   python -B tests/unified.py --session
 * 可选环境变量：
 *   E2E_USERNAME（默认 catalogtest，与 unified.cjs 一致）、PW_CHANNEL（默认 msedge）、
 *   ADMIN_ONLY_API_REGEX（逗号分隔的额外“仅管理员”请求路径正则）。
 * 管理员测试账号密码只从环境变量读取，脚本不会打印密码或令牌。
 *
 * 也可由上层测试注入已打开的 Playwright page 与 base：
 *   await runSessionRegression({ page, base:'http://127.0.0.1:5173/' })
 */
'use strict'

const assert = require('node:assert/strict')
const crypto = require('node:crypto')

const SESSION_KEY = 'medical.accessToken'
const DEFAULT_ADMIN_ONLY = [
  /^\/api\/doctors(?:\/|$)/,
  /^\/api\/dashboard(?:\/|$)/,
  /^\/api\/doctor-dashboard(?:\/|$)/,
  /^\/api\/statistics(?:\/|$)/,
  /^\/api\/sale-locations\/markers(?:\/|$)/,
  /^\/api\/markers(?:\/|$)/,
  /^\/api\/map(?:\/|$)/
]

function adminOnlyPatterns() {
  const extra = (process.env.ADMIN_ONLY_API_REGEX || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)
    .map(item => new RegExp(item))
  return DEFAULT_ADMIN_ONLY.concat(extra)
}

function ensureSlash(url) {
  return url.endsWith('/') ? url : url + '/'
}

function tokenOf(page) {
  return page.evaluate(key => sessionStorage.getItem(key), SESSION_KEY)
}

async function loadChromium() {
  try {
    return require('playwright').chromium
  } catch (_) {
    return require('playwright-core').chromium
  }
}

async function runSessionRegression(options = {}) {
  assert.match(process.env.TEST_DB || '', /^g13_smoke_[a-f0-9]+$/, '请通过 python -B tests/unified.py --session 在临时库运行')
  const adminUsername = process.env.E2E_USERNAME || 'catalogtest'
  const adminPassword = process.env.TEST_PASSWORD
  assert.ok(adminPassword, '需要设置环境变量 TEST_PASSWORD（管理员测试账号密码）')

  let server = null
  let browser = null
  let ownPage = false
  let page = options.page || null
  const channel = process.env.PW_CHANNEL || 'msedge'

  if (!page) {
    const vite = await import('vite')
    server = await vite.createServer({ server: { host: '127.0.0.1', port: 0 } })
    await server.listen()
    const chromium = options.chromium || await loadChromium()
    browser = await chromium.launch({ channel })
    page = await browser.newPage()
    ownPage = true
  }
  const base = ensureSlash(options.base || (server && server.resolvedUrls.local[0]) || '')
  assert.ok(/^https?:\/\//.test(base), '注入 page 时必须提供 base')

  page.setDefaultTimeout(options.defaultTimeout || 8000)
  const apiUrl = path => new URL(path, base).href
  const btn = name => page.getByRole('button', { name, exact: true }).click()
  const fill = (name, value) => page.locator('[name=' + name + ']').fill(value)
  const patterns = adminOnlyPatterns()

  async function login(username, password) {
    await page.locator('#login:visible').waitFor()
    await fill('username', username)
    await fill('password', password)
    await btn('登录')
    await page.locator('.work-layout').waitFor({ state: 'visible' })
  }

  async function logout() {
    await btn('退出登录')
    await page.locator('#login:visible').waitFor()
    assert.equal(await page.locator('.work-layout').count(), 0, '退出后不应残留工作区')
  }

  let doctorId = null
  let cleaned = false
  let recording = false
  const doctorRequests = []
  const onRequest = request => {
    if (!recording) return
    let pathname = ''
    try { pathname = new URL(request.url()).pathname } catch (_) { return }
    if (!pathname.startsWith('/api/') && !pathname.startsWith('/uploads/')) return
    doctorRequests.push({ method: request.method(), path: pathname })
  }
  page.on('request', onRequest)

  try {
    // 1. 管理员从登录页进入
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('#login:visible').waitFor()
    assert.equal(await page.locator('.work-layout').count(), 0)
    await login(adminUsername, adminPassword)
    assert.ok(await tokenOf(page), '管理员登录后应有会话令牌')
    assert.equal((await page.locator('.work-header .role').innerText()).trim(), '管理员')

    // 2. 刷新后会话恢复，但不出现登录成功动画 DOM
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.work-layout').waitFor({ state: 'visible' })
    assert.equal(await page.locator('#login').count(), 0, '刷新恢复后不应闪回登录表单')
    assert.equal(await page.locator('.login-success').count(), 0, '刷新不应重复登录成功动画')
    assert.ok(await tokenOf(page))

    // 3. 为医师重新登录准备一个随机测试账号（不走真实账号）
    const adminToken = await tokenOf(page)
    const citiesRes = await page.request.get(apiUrl('api/cities?page=1&pageSize=1'), {
      headers: { Authorization: 'Bearer ' + adminToken }
    })
    assert.equal(citiesRes.status(), 200, '管理员应能读取城市列表')
    const cities = await citiesRes.json()
    assert.ok(Array.isArray(cities.records) && cities.records.length, '城市列表为空，无法创建医师')

    const suffix = Date.now().toString(36) + crypto.randomBytes(3).toString('hex')
    const doctorNo = ('S' + suffix).slice(0, 32)
    const doctorName = '会话回归' + suffix.slice(-6)
    const doctorPhone = '139' + String(crypto.randomInt(0, 1e8)).padStart(8, '0')
    const doctorPassword = crypto.randomBytes(12).toString('hex')
    const createdRes = await page.request.post(apiUrl('api/doctors'), {
      headers: { Authorization: 'Bearer ' + adminToken },
      data: {
        doctorNo, name: doctorName, gender: '女', phone: doctorPhone, age: 30,
        cityCode: String(cities.records[0].cityCode), title: '医师', department: '内科',
        initialPassword: doctorPassword
      }
    })
    assert.equal(createdRes.status(), 201, '创建随机回归医师应返回 201')
    const created = await createdRes.json()
    const doctorUsername = typeof created === 'string' ? created : created.username
    assert.ok(doctorUsername, '创建医师响应缺少登录名')
    doctorId = created && typeof created === 'object' ? (created.id ?? created.doctorId) : null

    // 4. 直接输入地址：管理员首页展示、直接进入 /locations/map
    await page.goto(base + '#/dashboard', { waitUntil: 'domcontentloaded' })
    await page.locator('.dashboard-counts').waitFor({ state: 'visible' })
    assert.equal(new URL(page.url()).hash, '#/dashboard')
    await page.goto(base + '#/locations/map', { waitUntil: 'domcontentloaded' })
    await page.locator('.locations').waitFor({ state: 'visible' })
    assert.ok(
      ['#/locations/map', '#/locations'].includes(new URL(page.url()).hash),
      '管理员直接输入地图地址应进入地图或按既有逻辑回退列表'
    )
    await page.goto(base + '#/doctors', { waitUntil: 'domcontentloaded' })
    await page.locator('.doctor-list').waitFor({ state: 'visible' })

    // 5. 退出后浏览器后退仍为登录页，不恢复工作区
    await logout()
    assert.equal(await tokenOf(page), null, '退出后令牌必须清空')
    await page.goBack().catch(() => {})
    await page.locator('#login:visible').waitFor()
    assert.equal(await page.locator('.work-layout').count(), 0, '浏览器后退不应恢复工作区')
    assert.equal(await tokenOf(page), null)

    // 6. 医师重新登录；从这里开始记录请求，断言无管理按钮/面板/地图请求
    doctorRequests.length = 0
    recording = true
    await login(String(doctorUsername), doctorPassword)
    assert.equal((await page.locator('.work-header .role').innerText()).trim(), '医师')
    assert.equal(await page.locator('a[href="#/doctors"]').count(), 0, '医师看不到医师管理入口')
    assert.equal(await page.locator('a[href="#/dashboard"]').count(), 0, '医师看不到管理首页入口')
    assert.equal(await page.getByRole('button', { name: '新增医师', exact: true }).count(), 0)
    assert.equal(await page.locator('.doctor-list').count(), 0, '医师不应渲染医师管理组件')

    await page.click('a[href="#/drugs"]')
    await page.locator('.shell').waitFor({ state: 'visible' })
    await page.click('a[href="#/locations"]')
    await page.locator('.doctor-locations').waitFor({ state: 'visible' })
    assert.equal(await page.locator('.locations').count(), 0, '医师不应渲染管理员网点组件')
    assert.equal(await page.getByRole('button', { name: /新增网点|地图展示|删除/ }).count(), 0, '医师网点页不应有管理按钮')
    assert.equal(await page.locator('.doctor-locations .doctor-list').count(), 0)

    // 7. 医师直接输入首页与地图地址：分别回退到医师首页、医师网点查询
    await page.goto(base + '#/dashboard', { waitUntil: 'domcontentloaded' })
    await page.locator('.shell').waitFor({ state: 'visible' })
    assert.equal(new URL(page.url()).hash, '#/drugs', '医师直接输入首页地址应回到医师首页')
    assert.equal(await page.locator('.doctor-list').count(), 0)
    await page.goto(base + '#/locations/map', { waitUntil: 'domcontentloaded' })
    await page.locator('.doctor-locations').waitFor({ state: 'visible' })
    assert.equal(new URL(page.url()).hash, '#/locations', '医师直接输入地图地址应回到销售网点查询')
    assert.equal(await page.locator('.locations').count(), 0)

    // 等一帧/少量请求落定后核对请求日志；只打印路径，不输出令牌/密码
    await page.waitForTimeout(300)
    const forbidden = doctorRequests.filter(item => patterns.some(pattern => pattern.test(item.path)))
    assert.deepEqual(forbidden, [], '医师会话不应发出医师管理/面板/地图请求')
    const writes = doctorRequests.filter(item => item.method !== 'GET' && item.path.startsWith('/api/') && !(item.method === 'POST' && item.path === '/api/auth/login'))
    assert.deepEqual(writes, [], '医师只读流程不应发出写请求')
    recording = false
    page.off('request', onRequest)

    // 8. 管理员清理随机医师
    await logout()
    await login(adminUsername, adminPassword)
    const freshToken = await tokenOf(page)
    const deleteRes = await page.request.delete(apiUrl('api/doctors/' + encodeURIComponent(String(doctorId))), {
      headers: { Authorization: 'Bearer ' + freshToken }
    })
    assert.ok([200, 204, 404].includes(deleteRes.status()), '清理随机医师应成功或已不存在')
    cleaned = true

    // 9. 会话过期：写入失效令牌刷新后回到登录页并清空令牌
    await page.evaluate(key => sessionStorage.setItem(key, 'invalid'), SESSION_KEY)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('#login:visible').waitFor({ timeout: 12000 })
    assert.equal(await tokenOf(page), null, '401 后失效令牌必须清除')
    assert.equal(await page.locator('.work-layout').count(), 0, '会话过期后不应保留工作区')
    assert.equal(await page.locator('.login-success').count(), 0, '过期回登录不应播放成功动画')

    return {
      passed: [
        '管理员登录', '刷新不重复动画', '退出后浏览器后退', '医师重新登录',
        '直接输入首页与地图地址', '会话过期', '医师无管理按钮且无管理/地图请求'
      ]
    }
  } finally {
    recording = false
    page.off('request', onRequest)
    if (doctorId !== null && !cleaned) {
      // 失败兜底清理：尽力回到登录页用管理员删除随机医师，不掩盖原始错误。
      try {
        await page.evaluate(key => sessionStorage.removeItem(key), SESSION_KEY).catch(() => {})
        await page.goto(base, { waitUntil: 'domcontentloaded' })
        await page.locator('#login:visible').waitFor({ timeout: 5000 })
        await login(adminUsername, adminPassword)
        const token = await tokenOf(page)
        await page.request.delete(apiUrl('api/doctors/' + encodeURIComponent(String(doctorId))), {
          headers: { Authorization: 'Bearer ' + token }
        })
      } catch (_) {
        console.warn('警告：失败兜底清理未完成，随机测试医师可能残留：', String(doctorId))
      }
    }
    if (ownPage) await page.close().catch(() => {})
    if (browser) await browser.close().catch(() => {})
    if (server) await server.close().catch(() => {})
  }
}

if (require.main === module) {
  runSessionRegression()
    .then(result => {
      console.log('session-regression PASS:', result.passed.join(' / '))
    })
    .catch(error => {
      console.error('session-regression FAIL:', error && error.message ? error.message : error)
      process.exit(1)
    })
}

module.exports = { runSessionRegression }
