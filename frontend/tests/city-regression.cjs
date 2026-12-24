'use strict'

/*
 * 城市管理专项回归（Playwright，可注入 page）。
 *
 * 设计约束：
 * 1. 只依赖 page.route 拦截 /api 路径，所有判断只看 URL.pathname，绝不用 /api/ 子串匹配，
 *    避免把前端源码请求 /src/api/*.js 当成接口。
 * 2. 未匹配到的 /api 请求返回 404 mock，不落到真实后端；非 /api 请求 continue。
 * 3. 所有账号/数据均为明显 mock，不读取真实凭据，不打印密码或令牌。
 * 4. 需要完整前端依赖（playwright、vite、element-ui 等）时才能运行浏览器场景；
 *    本包没有 node_modules，且缺少 views/location/form.html，因此浏览器场景在本轮未执行，
 *    只运行了 city-selfcheck.cjs 的纯 Node 自检。
 * 5. 真实后端差异：Java CityService.create 没有显式重复代码校验；这里的 409“城市代码已存在”
 *    是测试假设，真实接口可能返回 500 或由未提供的全局异常处理器转换，见文档 06。
 */

const assert = require('node:assert/strict')
const path = require('node:path')

const MOCK_ACCOUNTS = Object.freeze({
  admin: Object.freeze({ username: 'mock-admin', password: 'mock-admin-pass', token: 'mock-admin-token' }),
  doctor: Object.freeze({ username: 'mock-doctor', password: 'mock-doctor-pass', token: 'mock-doctor-token' })
})

const ALL_MENUS = Object.freeze([
  'dashboard', 'doctors', 'drugs', 'materials', 'locations',
  'companies', 'companyPolicies', 'medicalPolicies', 'cities'
])
const DOCTOR_MENUS = Object.freeze(['drugs', 'locations', 'cities'])
const TOKEN_ROLE = Object.freeze({
  'mock-admin-token': 'ADMIN',
  'mock-doctor-token': 'DOCTOR'
})

const HEADER_KEYS = ['dashboard', 'doctors', 'drugs', 'materials', 'locations', 'companies', 'companyPolicies', 'medicalPolicies', 'cities']
const MENU_KEYS = Object.freeze(ALL_MENUS)

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function isApiPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/')
}

function apiPathname(urlLike) {
  try {
    return new URL(String(urlLike), 'http://mock.local').pathname
  } catch {
    return ''
  }
}

function defaultRows() {
  const rows = [
    { cityCode: '00123', cityName: '前导零城', remark: '保留前导零' },
    { cityCode: '210100', cityName: '沈阳', remark: '被医师引用的城市' }
  ]
  for (let i = 1; i <= 12; i++) {
    rows.push({ cityCode: String(210200 + i), cityName: `分页城${String(i).padStart(2, '0')}`, remark: '分页用' })
  }
  return rows
}

function json(status, body) {
  return { kind: 'json', status, body }
}

function abort(mode) {
  return { kind: 'abort', mode }
}

function authRole(authorization) {
  const match = /^Bearer\s+(.+)$/i.exec(String(authorization || ''))
  return match ? (TOKEN_ROLE[match[1]] || '') : ''
}

function parseSearch(value) {
  const size = Number(value)
  return Number.isInteger(size) && size > 0 && size <= 100 ? size : 0
}

/**
 * 创建一个有状态的 mock 后端。
 * handle(req) 接收：{method, pathname, query: URLSearchParams, body, authorization}
 * 返回 {kind:'json'|'abort', status, body, mode}
 */
function createCityBackend(options = {}) {
  const records = (options.rows || defaultRows()).map(row => ({
    cityCode: String(row.cityCode),
    cityName: String(row.cityName),
    remark: row.remark == null ? '' : String(row.remark)
  }))
  const calls = []
  const holds = new Map()
  const failures = []
  const duplicateStatus = options.duplicateStatus == null ? 409 : options.duplicateStatus
  let nextSeq = 1

  function rowsSnapshot() {
    return records.map(row => ({ ...row }))
  }

  function matchKeyword(row, keyword) {
    return !keyword ||
      String(row.cityName).includes(keyword) ||
      String(row.cityCode).includes(keyword)
  }

  function snapshotFor(page, pageSize, keyword) {
    const matched = records.filter(row => matchKeyword(row, keyword))
    const start = (page - 1) * pageSize
    return { total: matched.length, records: matched.slice(start, start + pageSize) }
  }

  function takeFailure(method, pathname) {
    const index = failures.findIndex(entry => entry.method === method && entry.pathname === pathname)
    if (index < 0) return null
    return failures.splice(index, 1)[0]
  }

  const backend = {
    rows: () => rowsSnapshot(),
    calls,
    holds,
    failures,
    hold(keyword) {
      const gate = { released: false }
      gate.promise = new Promise(resolve => { gate.unblock = resolve })
      holds.set(keyword, gate)
      let waiter
      const back = {
        waitForRequest: (timeout = 3000) => {
          if (!waiter) {
            waiter = (async () => {
              const deadline = Date.now() + timeout
              while (Date.now() < deadline) {
                const hit = calls.some(call => call.method === 'GET' && call.pathname === '/api/cities' &&
                  String(call.query.keyword || '') === keyword)
                if (hit) return true
                await delay(20)
              }
              throw new Error(`等待慢查询请求超时：keyword=${keyword}`)
            })()
          }
          return waiter
        },
        release: () => {
          if (gate.released) return
          gate.released = true
          gate.unblock()
          if (holds.get(keyword) === gate) holds.delete(keyword)
        }
      }
      return back
    },
    releaseAll() {
      for (const gate of holds.values()) {
        if (!gate.released) { gate.released = true; gate.unblock() }
      }
      holds.clear()
    },
    failNext(method, pathname, mode = 'internetdisconnected') {
      failures.push({ method: String(method).toUpperCase(), pathname: String(pathname), mode })
    },
    callsTo(method, pathname) {
      return calls.filter(call => call.method === String(method).toUpperCase() && call.pathname === pathname)
    },
    async handle(req) {
      const method = String(req.method || 'GET').toUpperCase()
      const pathname = String(req.pathname || '')
      const query = req.query || new URLSearchParams()
      const body = req.body == null ? null : req.body
      const call = {
        method,
        pathname,
        query: query instanceof URLSearchParams ? Object.fromEntries(query.entries()) : { ...query },
        body: body == null ? null : JSON.parse(JSON.stringify(body))
      }
      calls.push(call)

      // 登录
      if (pathname === '/api/auth/login') {
        if (method !== 'POST') return json(405, { message: '方法不允许' })
        const username = body && body.username
        const password = body && body.password
        const account = Object.values(MOCK_ACCOUNTS).find(item => item.username === username && item.password === password)
        if (!account) return json(401, { message: '账号或密码错误' })
        return json(200, { accessToken: account.token })
      }

      // 所有其他 /api 请求都要求一个明显的 mock Bearer 令牌
      const role = authRole(req.authorization)
      if (!role) return json(401, { message: '未登录或会话已过期' })

      if (pathname === '/api/auth/menus') {
        return json(200, { role, menus: role === 'ADMIN' ? [...ALL_MENUS] : [...DOCTOR_MENUS] })
      }

      if (pathname === '/api/dashboard') {
        return json(200, {
          counts: { doctor: 0, drug: 0, company: 0, saleLocation: 0 },
          titles: [], departments: [], news: [], snapshotTime: '2026-01-01 00:00', cached: false
        })
      }

      if (['/api/drugs', '/api/materials', '/api/companies', '/api/doctors',
        '/api/sale-locations', '/api/company-policies', '/api/insurance-policies'].includes(pathname)) {
        if (method !== 'GET') return json(403, { message: '模拟接口只读' })
        return json(200, { total: 0, records: [] })
      }
      if (pathname === '/api/sale-locations/markers' && method === 'GET') return json(200, [])

      if (pathname === '/api/cities') {
        if (method === 'GET') {
          const page = Number(query.get('page') || 1)
          const pageSize = parseSearch(query.get('pageSize') || 10)
          if (!Number.isInteger(page) || page < 1 || !pageSize) return json(400, { message: '分页参数不正确' })
          const keyword = String(query.get('keyword') || '').trim()
          const snapshot = snapshotFor(page, pageSize, keyword)
          const failure = takeFailure(method, pathname)
          if (failure) return abort(failure.mode)
          const gate = holds.get(keyword)
          if (gate && !gate.released) await gate.promise
          return json(200, snapshot)
        }
        if (method === 'POST') {
          if (role !== 'ADMIN') return json(403, { message: '无权维护城市' })
          const failure = takeFailure(method, pathname)
          if (failure) return abort(failure.mode)
          const cityCode = body && body.cityCode
          const cityName = body && body.cityName
          const remark = body ? body.remark : null
          const valid = typeof cityCode === 'string' && /^[0-9]{1,12}$/.test(cityCode) &&
            typeof cityName === 'string' && cityName.trim().length > 0 && cityName.trim().length <= 80 &&
            (remark == null || String(remark).length <= 255)
          if (!valid) return json(400, { message: '城市字段无效' })
          if (records.some(row => row.cityCode === cityCode)) {
            return json(duplicateStatus, { message: '城市代码已存在' })
          }
          records.unshift({
            cityCode,
            cityName: cityName.trim(),
            remark: remark == null ? '' : String(remark)
          })
          return json(201, { cityCode })
        }
        return json(405, { message: '方法不允许' })
      }

      const cityPrefix = '/api/cities/'
      if (pathname.startsWith(cityPrefix)) {
        const rawCode = pathname.slice(cityPrefix.length)
        if (!rawCode || rawCode.includes('/')) return json(404, { message: '记录不存在' })
        let cityCode
        try { cityCode = decodeURIComponent(rawCode) } catch { cityCode = rawCode }
        if (method !== 'DELETE') return json(405, { message: '方法不允许' })
        const failure = takeFailure(method, pathname)
        if (failure) return abort(failure.mode)
        if (role !== 'ADMIN') return json(403, { message: '无权维护城市' })
        if (!/^[0-9]{1,12}$/.test(cityCode)) return json(400, { message: '城市代码无效' })
        const index = records.findIndex(row => row.cityCode === cityCode)
        if (index < 0) return json(404, { message: '记录不存在' })
        if (cityCode === '210100') return json(409, { message: '城市仍被引用：doctor' })
        records.splice(index, 1)
        return json(204, null)
      }

      return json(404, { message: `mock 未提供接口：${method} ${pathname}` })
    }
  }

  assert.ok(nextSeq === 1)
  return backend
}

/**
 * 安装到 Playwright page 的 mock 路由。返回 backend。
 */
async function installCityMocks(page, backend = createCityBackend()) {
  assert.ok(page && typeof page.route === 'function', '需要注入 Playwright page')
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (!isApiPath(url.pathname)) {
      await route.continue()
      return
    }
    let body = null
    try {
      const raw = typeof request.postData === 'function' ? request.postData() : null
      body = raw ? JSON.parse(raw) : null
    } catch {
      body = null
    }
    let headers = {}
    try { headers = typeof request.headers === 'function' ? request.headers() : {} } catch { headers = {} }
    const result = await backend.handle({
      method: request.method(),
      pathname: url.pathname,
      query: url.searchParams,
      body,
      authorization: headers.authorization || headers.Authorization || ''
    })
    if (result.kind === 'continue') {
      await route.continue()
      return
    }
    if (result.kind === 'abort') {
      await route.abort(result.mode)
      return
    }
    try {
      await route.fulfill({
        status: result.status,
        contentType: 'application/json',
        body: result.status === 204 ? '' : JSON.stringify(result.body)
      })
    } catch {
      // 页面已取消/中止 fetch 时，补全响应可能失败；这是模拟迟到的正常情况。
    }
  })
  return backend
}

async function waitForBinding(page, fn, options = {}) {
  const timeout = options.timeout || 5000
  const interval = options.interval || 50
  const deadline = Date.now() + timeout
  let lastError
  for (;;) {
    try {
      const value = await fn()
      if (value) return value
    } catch (error) {
      lastError = error
    }
    if (Date.now() >= deadline) {
      throw new Error(`${options.message || 'waitForBinding 超时'}${lastError ? `（${lastError.message}）` : ''}`)
    }
    await delay(interval)
  }
}

async function runCityRegression(options = {}) {
  const { page, base, backend = createCityBackend() } = options
  assert.ok(page && typeof page.route === 'function', '需要注入 Playwright page')
  assert.ok(base, '需要 base URL')
  await installCityMocks(page, backend)
  await page.goto(base)

  const passed = []
  function step(name) { passed.push(name) }
  const log = options.log || (() => {})
  const button = name => page.getByRole('button', { name, exact: true })
  const status = page.locator('.city-page p[role="status"]')
  const rows = page.locator('.city-page tbody tr')

  async function login(account) {
    await page.locator('#login-username').waitFor()
    await page.locator('#login-username').fill(account.username)
    await page.locator('#login-password').fill(account.password)
    await button('登录').click()
    await page.locator('.work-layout').waitFor()
  }

  async function logout() {
    await button('退出登录').click()
    await page.locator('#login').waitFor()
    assert.equal(await page.evaluate(() => sessionStorage.getItem('medical.accessToken')), null)
  }

  async function openCities() {
    await page.locator('a[href="#/cities"]').click()
    await page.locator('.city-page').waitFor()
    await waitForBinding(page, async () => (await status.innerText()) !== '正在查询…', { message: '城市页初始加载未完成' })
  }

  async function search(keyword, wait = true) {
    const searchInput = page.locator('.city-page input[type="search"]')
    await searchInput.fill(keyword)
    await button('查询').click()
    if (!wait) return
    await waitForBinding(page, async () => (await status.innerText()) !== '正在查询…', { message: '搜索未完成' })
  }

  async function openCreateForm() {
    if (await button('新增城市').count()) await button('新增城市').click()
    await page.locator('.city-page form').nth(1).waitFor()
  }

  async function fillCreate(code, name, remark) {
    await page.getByLabel('城市代码', { exact: true }).fill(code)
    await page.getByLabel('城市名称', { exact: true }).fill(name)
    await page.getByLabel('备注', { exact: true }).fill(remark)
  }

  async function closeCreateForm() {
    if (await button('取消新增').count()) await button('取消新增').click()
  }

  // 1. 管理员登录、前置零显示、前导零创建
  await login(MOCK_ACCOUNTS.admin)
  assert.equal((await page.locator('.work-header .role').innerText()).trim(), '管理员')
  await openCities()
  await search('00123')
  await waitForBinding(page, async () => {
    const text = await rows.first().innerText().catch(() => '')
    return text.includes('00123') && text.includes('前导零城')
  }, { message: '未显示前导零种子城市' })
  assert.equal(await page.locator('.city-page tbody tr td').first().innerText(), '00123')
  step('前导零种子代码按字符串原样显示')

  await openCreateForm()
  await fillCreate('000321', '前导零新建城', '保留 000321')
  await button('保存城市').click()
  await page.locator('.city-page').getByText('前导零新建城', { exact: true }).waitFor()
  assert.equal(await page.locator('.city-page input[type="search"]').inputValue(), '000321')
  await waitForBinding(page, async () => (await rows.count()) === 1)
  assert.equal((await rows.first().innerText()).includes('000321'), true)
  step('创建前导零代码 000321 并按代码回查')

  // 2. 长度边界：UI maxlength 截断 + 后端边界值接受/超界值拒绝
  await openCreateForm()
  const codeInput = page.getByLabel('城市代码', { exact: true })
  const nameInput = page.getByLabel('城市名称', { exact: true })
  const remarkInput = page.getByLabel('备注', { exact: true })
  assert.equal(await codeInput.getAttribute('maxlength'), '12')
  assert.equal(await nameInput.getAttribute('maxlength'), '80')
  assert.equal(await remarkInput.getAttribute('maxlength'), '255')

  await codeInput.fill('1234567890123')
  await nameInput.fill('边'.repeat(81))
  await remarkInput.fill('注'.repeat(256))
  assert.equal((await codeInput.inputValue()).length, 12)
  assert.equal((await nameInput.inputValue()).length, 80)
  assert.equal((await remarkInput.inputValue()).length, 255)
  step('UI maxlength 12/80/255 对超长输入截断')

  const boundaryCode = '123456789012'
  const boundaryName = `边界城${'名'.repeat(77)}` // 共 80 个字符
  const boundaryRemark = '注'.repeat(255)
  assert.equal(boundaryName.length, 80)
  await fillCreate(boundaryCode, boundaryName, boundaryRemark)
  await button('保存城市').click()
  await page.locator('.city-page').getByText(boundaryName, { exact: true }).waitFor()
  assert.equal(await page.locator('.city-page input[type="search"]').inputValue(), boundaryCode)
  await waitForBinding(page, async () => {
    const text = await rows.first().innerText()
    return text.includes(boundaryCode) && text.includes(boundaryName) && text.includes(boundaryRemark)
  }, { message: '边界长度城市未保存成功' })
  step('恰好 12/80/255 长度边界创建成功')

  const overLimit = await page.evaluate(async () => {
    const token = sessionStorage.getItem('medical.accessToken')
    const response = await fetch('/api/cities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ cityCode: '1234567890123', cityName: '超界城', remark: '' })
    })
    return { status: response.status, body: await response.json() }
  })
  assert.equal(overLimit.status, 400)
  assert.equal(overLimit.body.message, '城市字段无效')
  step('服务端 400 拒绝 13 位代码（mock 与 Java CityForm 规则一致）')

  // 3. 重复代码
  await openCreateForm()
  await fillCreate('00123', '重复城市', '重复测试')
  await button('保存城市').click()
  await waitForBinding(page, async () => (await status.innerText()).includes('城市代码已存在'), {
    message: '重复代码提示未出现'
  })
  assert.equal(await page.getByLabel('城市名称', { exact: true }).inputValue(), '重复城市')
  await waitForBinding(page, async () => await button('保存城市').isEnabled(), { message: '保存按钮未恢复可用' })
  await closeCreateForm()
  step('重复城市代码显示 409 mock 提示且表单仍保留（真实后端是否 409 见文档）')

  // 4. 医师只读：没有新增/删除/操作列
  await logout()
  await login(MOCK_ACCOUNTS.doctor)
  assert.equal((await page.locator('.work-header .role').innerText()).trim(), '医师')
  await openCities()
  assert.equal(await button('新增城市').count(), 0)
  assert.equal(await button('保存城市').count(), 0)
  assert.equal(await button('删除').count(), 0)
  const headers = await page.locator('.city-page thead th').allInnerTexts()
  assert.equal(headers.includes('操作'), false)
  await waitForBinding(page, async () => (await rows.count()) > 0, { message: '医师查看城市列表无数据' })
  step('医师登录后城市页无新增/保存/删除按钮与操作列')

  // 5. 分页：搜索“分页”应 12 条，两页 10 + 2
  await logout()
  await login(MOCK_ACCOUNTS.admin)
  await openCities()
  await search('分页')
  await waitForBinding(page, async () => (await rows.count()) === 10, { message: '分页第 1 页行数不是 10' })
  assert.equal((await page.locator('.city-page footer').innerText()).replace(/\s+/g, ' ').includes('共 12 条'), true)
  await page.locator('.city-page .el-pagination .btn-next').click()
  await waitForBinding(page, async () => (await rows.count()) === 2, { message: '分页第 2 页行数不是 2' })
  assert.equal((await page.locator('.city-page .el-pager li.active').innerText()).trim(), '2')
  const pageTwoText = await page.locator('.city-page tbody').innerText()
  assert.equal(pageTwoText.includes('分页城11'), true)
  assert.equal(pageTwoText.includes('分页城12'), true)
  step('城市列表分页 12 条 = 10 + 2')

  // 6. 延迟旧响应：慢查询挂起，快速查询先完成，释放旧响应后不能覆盖新结果
  const slow = backend.hold('慢查询')
  await search('慢查询', false)
  await slow.waitForRequest()
  await search('前导零')
  await waitForBinding(page, async () => {
    const text = await page.locator('.city-page tbody').innerText()
    return text.includes('前导零城') && !text.includes('正在查询') && !text.includes('暂无匹配城市')
  }, { message: '快速查询未显示前导零城' })
  await waitForBinding(page, async () => (await status.innerText()) === '', { message: '快速查询状态未结束' })
  slow.release()
  await delay(200)
  const afterSlow = await page.locator('.city-page tbody').innerText()
  assert.equal(afterSlow.includes('前导零城'), true, '旧响应把新结果覆盖掉了')
  assert.equal(afterSlow.includes('慢查询'), false)
  assert.equal((await status.innerText()).includes('正在查询'), false)
  assert.ok(backend.callsTo('GET', '/api/cities').some(call => call.query.keyword === '慢查询'))
  step('延迟旧响应不覆盖较新的查询结果')

  // 7. 删除取消：取消后行仍在且不发 DELETE
  await search('沈阳')
  await waitForBinding(page, async () => (await rows.count()) === 1, { message: '搜索沈阳未得到一行' })
  const shenyangRow = rows.filter({ hasText: '沈阳' })
  await shenyangRow.getByRole('button', { name: '删除', exact: true }).click()
  const dialog = page.locator('dialog.catalog-confirm')
  await dialog.waitFor()
  assert.equal((await dialog.innerText()).includes('确认删除「沈阳」？'), true)
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await dialog.waitFor({ state: 'detached' })
  await waitForBinding(page, async () => (await rows.count()) === 1)
  assert.equal(backend.callsTo('DELETE', '/api/cities/210100').length, 0)
  step('删除取消：保留行且未发出 DELETE')

  // 8. 409 引用拒删
  await shenyangRow.getByRole('button', { name: '删除', exact: true }).click()
  await dialog.waitFor()
  await dialog.getByRole('button', { name: '确认删除', exact: true }).click()
  await waitForBinding(page, async () => (await status.innerText()).includes('该城市仍被引用，不能删除'), {
    message: '409 提示未出现'
  })
  assert.equal((await rows.count()) === 1, true)
  assert.ok(backend.callsTo('DELETE', '/api/cities/210100').length >= 1)
  assert.ok(backend.rows().some(row => row.cityCode === '210100'))
  step('409 引用拒删：提示固定文案且行保留')

  // 9. 断网：查询失败提示、列表清空、共 0 条
  backend.failNext('GET', '/api/cities', 'internetdisconnected')
  await search('断网')
  await waitForBinding(page, async () => (await status.innerText()).includes('查询失败，请重新查询'), {
    message: '断网提示未出现'
  })
  assert.equal(await rows.count(), 0)
  assert.equal((await page.locator('.city-page footer').innerText()).replace(/\s+/g, ' ').includes('共 0 条'), true)
  step('断网：显示查询失败并清空列表/总数')

  // 10. 保存超时：保留表单、恢复按钮、结果未知提示、没有写入
  backend.failNext('POST', '/api/cities', 'timedout')
  await openCreateForm()
  await fillCreate('000999', '超时未保存城', '不落库')
  await button('保存城市').click()
  await waitForBinding(page, async () => (await status.innerText()).includes('保存结果未知，请先查询核对'), {
    message: '保存超时提示未出现'
  })
  assert.equal(await page.getByLabel('城市代码', { exact: true }).inputValue(), '000999')
  assert.equal(await page.getByLabel('城市名称', { exact: true }).inputValue(), '超时未保存城')
  await waitForBinding(page, async () => await button('保存城市').isEnabled(), { message: '超时后保存按钮未恢复' })
  assert.ok(backend.callsTo('POST', '/api/cities').some(call => call.body && call.body.cityCode === '000999'))
  assert.equal(backend.rows().some(row => row.cityCode === '000999'), false)
  step('保存超时：提示结果未知、保留表单、按钮恢复且未写入')

  log(`city-regression: ${passed.length} scenarios executed`)
  return { passed, backend }
}

async function standalone() {
  const { chromium } = require('playwright')
  const { createServer } = await import('vite')
  const root = path.resolve(__dirname, '..')
  const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 } })
  await server.listen()
  const base = (server.resolvedUrls && server.resolvedUrls.local && server.resolvedUrls.local[0]) || 'http://127.0.0.1:5173/'
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' })
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
    page.setDefaultTimeout(5000)
    const result = await runCityRegression({ page, base, log: line => console.log(line) })
    console.log(`PASS city-regression: ${result.passed.length} scenarios`)
  } finally {
    await browser.close().catch(() => {})
    await server.close().catch(() => {})
  }
}

module.exports = {
  MOCK_ACCOUNTS,
  ALL_MENUS,
  DOCTOR_MENUS,
  HEADER_KEYS,
  MENU_KEYS,
  isApiPath,
  apiPathname,
  createCityBackend,
  installCityMocks,
  runCityRegression
}

if (require.main === module) {
  standalone().catch(error => {
    console.error('FAIL city-regression:', error && error.stack ? error.stack : error)
    process.exitCode = 1
  })
}
