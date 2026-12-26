/*
 * 医师管理回归（浏览器约定同 unified.cjs：Vite + Page）。
 *
 * 默认使用 Playwright page.route 拦截全部 /api/**，不连接真实后端、不使用真实账号。
 * 可注入：
 *   const page = await browser.newPage()
 *   await runDoctorRegression({ page, base: 'http://127.0.0.1:5173/' })
 * 或自定义某些接口的模拟响应：
 *   await runDoctorRegression({
 *     page, base,
 *     mockHandlers: {
 *       async create({ req }) {
 *         if (req.body.doctorNo === 'D-409') {
 *           return { status: 409, body: { message: '医师编号已存在' } }
 *         }
 *         return undefined // 交回内置模拟实现
 *       }
 *     }
 *   })
 * mockHandlers 的键：login/menus/cities/list/create/detail/update/remove/resetPassword。
 * handler 返回 { status, body, delay?, abort? }；返回 undefined 时使用内置模拟数据。
 * 所有模拟账号/密码/令牌均为测试常量，不是真实凭据；日志与调用记录会脱敏密码。
 *
 * 运行（在 frontend 目录，依赖安装完整后）：
 *   node tests/doctor-regression.cjs
 * 覆盖：职称筛选、分页/每页条数、清空重置、表单本地校验、重复提交、
 *       400 field、409、网络超时（axios 18s，真实等待）、过期响应、取消重置密码。
 * 说明：未执行时请在交付文档中明确标为“未执行”，不要用 doctor-mock.test.cjs 的通过代替本文件。
 */
'use strict'

const assert = require('node:assert/strict')

const SESSION_KEY = 'medical.accessToken'
const MOCK_ACCOUNT = { username: 'mock-admin', password: 'mock-not-a-real-credential' }
const MOCK_TOKEN = 'mock-access-token'
const MOCK_UNAUTHORIZED = 'mock-admin'

function defaultCities() {
  return [
    { cityCode: '110000', cityName: '北京市' },
    { cityCode: '310000', cityName: '上海市' }
  ]
}

function defaultDoctors() {
  const titles = ['主任医师', '副主任医师', '主治医师', '住院医师', '医师']
  const departments = ['内科', '外科', '儿科', '妇产科', '急诊科', '口腔科', '眼科', '其他']
  const rows = []
  for (let i = 1; i <= 23; i += 1) {
    const n = String(i).padStart(2, '0')
    rows.push({
      id: String(i),
      doctorNo: 'M' + String(i).padStart(4, '0'),
      name: '测试医师' + n,
      gender: i % 2 ? '男' : '女',
      phone: '1380000' + String(i).padStart(4, '0'),
      age: 28 + (i % 20),
      cityCode: i % 2 ? '110000' : '310000',
      title: titles[(i - 1) % titles.length],
      department: departments[(i - 1) % departments.length],
      username: 'doctor' + n
    })
  }
  return rows
}

function utf8Length(value) {
  return new TextEncoder().encode(value).length
}

function isPasswordValid(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length >= 12 &&
    value.length <= 64 &&
    utf8Length(value) <= 72
  )
}

function normalizeDoctorBody(body) {
  const record = {
    doctorNo: body.doctorNo,
    name: body.name,
    gender: body.gender,
    phone: body.phone,
    age: body.age === '' || body.age === null || body.age === undefined ? null : Number(body.age),
    cityCode: body.cityCode === null || body.cityCode === undefined ? '' : String(body.cityCode),
    title: body.title,
    department: body.department
  }
  Object.keys(record).forEach(key => {
    if (record[key] === undefined) record[key] = ''
  })
  return record
}

/**
 * 内存模拟后端（无真实凭据、不保存初始密码）。
 * 返回 { state, handle(req) }；req = { method, path, query, body }。
 */
function createMockDoctorApi(options = {}) {
  const cities = (options.cities || defaultCities()).map(city => Object.assign({}, city))
  const doctors = (options.doctors || defaultDoctors()).map(doctor => Object.assign({}, doctor))
  const state = {
    cities,
    doctors,
    nextId: doctors.reduce((max, doctor) => {
      const value = Number(doctor.id)
      return Number.isInteger(value) && value > max ? value : max
    }, 0) + 1,
    resetCount: 0
  }

  function json(status, body) {
    return { status, body }
  }

  function findDoctor(id) {
    return state.doctors.find(doctor => String(doctor.id) === String(id))
  }

  function list(query) {
    const page = Math.max(1, Number(query.page) || 1)
    const pageSize = Number(query.pageSize) || 10
    const filtered = state.doctors.filter(doctor => {
      if (query.doctorNo && !String(doctor.doctorNo || '').includes(String(query.doctorNo))) return false
      if (query.name && !String(doctor.name || '').includes(String(query.name))) return false
      if (query.title && doctor.title !== query.title) return false
      if (query.department && doctor.department !== query.department) return false
      if (query.cityCode && String(doctor.cityCode) !== String(query.cityCode)) return false
      return true
    })
    return json(200, {
      records: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      pageSize
    })
  }

  async function handle(req) {
    const method = req.method
    const path = req.path
    const query = req.query || {}
    const body = req.body || {}

    if (method === 'POST' && path === '/api/auth/login') {
      if (!body.username || !body.password) return json(401, { message: '账号或密码错误' })
      return json(200, { accessToken: MOCK_TOKEN, role: 'ADMIN', username: String(body.username) })
    }
    if (method === 'GET' && path === '/api/auth/menus') {
      return json(200, { role: 'ADMIN', menus: ['doctors', 'drugs'] })
    }
    if (method === 'GET' && path === '/api/cities') {
      return json(200, { records: state.cities, total: state.cities.length })
    }
    if (method === 'GET' && path === '/api/doctors') return list(query)
    if (method === 'POST' && path === '/api/doctors') {
      if (state.doctors.some(doctor => doctor.doctorNo === body.doctorNo)) {
        return json(409, { message: '医师编号已存在' })
      }
      const record = normalizeDoctorBody(body)
      const id = state.nextId
      state.nextId += 1
      const created = Object.assign({ id: String(id), username: 'doctor' + id }, record)
      state.doctors.unshift(created)
      // 响应中不回传初始密码，状态中也不保存密码。
      return json(201, Object.assign({}, created))
    }

    const resetMatch = /^\/api\/doctors\/([^/]+)\/password-reset$/.exec(path)
    if (method === 'POST' && resetMatch) {
      if (!findDoctor(resetMatch[1])) return json(404, { message: '医师不存在' })
      if (!isPasswordValid(body.newPassword)) {
        return json(400, { message: '密码须为12到64个字符，最多72字节' })
      }
      state.resetCount += 1
      return json(204, undefined)
    }

    const detailMatch = /^\/api\/doctors\/([^/]+)$/.exec(path)
    if (detailMatch) {
      const doctor = findDoctor(detailMatch[1])
      if (!doctor) return json(404, { message: '医师不存在' })
      if (method === 'GET') return json(200, Object.assign({}, doctor))
      if (method === 'PUT') {
        const record = normalizeDoctorBody(body)
        Object.assign(doctor, record)
        return json(200, Object.assign({}, doctor))
      }
      if (method === 'DELETE') {
        state.doctors = state.doctors.filter(item => String(item.id) !== String(detailMatch[1]))
        return json(204, undefined)
      }
    }

    return json(404, { message: '模拟接口未定义：' + method + ' ' + path })
  }

  return { state, handle }
}

function sanitizeBody(value) {
  const sensitive = new Set(['password', 'initialPassword', 'newPassword', 'confirmPassword', 'accessToken', 'token'])
  if (Array.isArray(value)) return value.map(item => sanitizeBody(item))
  if (value && typeof value === 'object') {
    const clone = {}
    Object.keys(value).forEach(key => {
      clone[key] = sensitive.has(key) ? '[redacted]' : sanitizeBody(value[key])
    })
    return clone
  }
  return value
}

function parseQuery(url) {
  const query = {}
  new URL(url).searchParams.forEach((value, key) => {
    query[key] = value
  })
  return query
}

function handlerKey(req) {
  if (req.method === 'POST' && req.path === '/api/auth/login') return 'login'
  if (req.method === 'GET' && req.path === '/api/auth/menus') return 'menus'
  if (req.method === 'GET' && req.path === '/api/cities') return 'cities'
  if (req.path === '/api/doctors') {
    if (req.method === 'GET') return 'list'
    if (req.method === 'POST') return 'create'
  }
  if (req.method === 'POST' && /^\/api\/doctors\/[^/]+\/password-reset$/.test(req.path)) return 'resetPassword'
  if (/^\/api\/doctors\/[^/]+$/.test(req.path)) {
    if (req.method === 'GET') return 'detail'
    if (req.method === 'PUT') return 'update'
    if (req.method === 'DELETE') return 'remove'
  }
  return 'unknown'
}

function installDoctorApiMocks(page, options = {}) {
  const api = createMockDoctorApi(options)
  const calls = []
  const handlers = Object.assign({}, options.handlers || {})
  let closed = false

  const apiMatcher = url => url.pathname.startsWith('/api/')
  const routeHandler = async route => {
    if (closed) return route.continue().catch(() => {})
    const request = route.request()
    let body = {}
    try {
      body = request.postDataJSON() || {}
    } catch (_) {
      body = {}
    }
    const req = {
      method: request.method(),
      path: new URL(request.url()).pathname,
      query: parseQuery(request.url()),
      body
    }
    const key = handlerKey(req)
    // 记录脱敏后的调用，便于断言请求参数和次数；不打印、不落盘。
    calls.push({
      key,
      method: req.method,
      path: req.path,
      query: Object.assign({}, req.query),
      body: sanitizeBody(body),
      hasAuthorization: !!request.headers().authorization
    })

    let descriptor
    try {
      if (typeof handlers[key] === 'function') descriptor = await handlers[key]({ req, api })
      if (!descriptor && typeof handlers['*'] === 'function') descriptor = await handlers['*']({ req, api })
      if (!descriptor) descriptor = await api.handle(req)
    } catch (error) {
      descriptor = { status: 500, body: { message: 'mock handler error' } }
    }

    if (descriptor.delay) await new Promise(resolve => setTimeout(resolve, descriptor.delay))
    if (descriptor.abort) {
      await route.abort().catch(() => {})
      return
    }
    const status = descriptor.status || 200
    const response = { status, contentType: 'application/json' }
    if (descriptor.body !== undefined && status !== 204) response.body = JSON.stringify(descriptor.body)
    await route.fulfill(response).catch(() => {})
  }

  return page.route(apiMatcher, routeHandler).then(() => ({
    api,
    calls,
    handlers,
    close: async () => {
      closed = true
      await page.unroute(apiMatcher, routeHandler).catch(() => {})
    }
  }))
}

function ensureSlash(url) {
  return url.endsWith('/') ? url : url + '/'
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function loadChromium() {
  try {
    return require('playwright').chromium
  } catch (_) {
    return require('playwright-core').chromium
  }
}

async function runDoctorRegression(options = {}) {
  let server = null
  let browser = null
  let page = options.page || null
  let ownPage = false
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

  let mocks = null
  const pageErrors = []
  const onPageError = error => pageErrors.push(error && error.message ? error.message : String(error))
  page.on('pageerror', onPageError)

  const waitFor = async (predicate, message, timeoutMs = 8000) => {
    const started = Date.now()
    let lastError = null
    while (Date.now() - started < timeoutMs) {
      try {
        if (await predicate()) return
      } catch (error) {
        lastError = error
      }
      await sleep(50)
    }
    throw new Error((message || '等待条件超时') + (lastError ? '：' + lastError.message : ''))
  }

  const passed = []
  try {
    mocks = await installDoctorApiMocks(page, {
      cities: options.cities,
      doctors: options.doctors,
      handlers: options.mockHandlers
    })
    const state = mocks.api.state
    const listCalls = () => mocks.calls.filter(call => call.key === 'list')
    const createCalls = () => mocks.calls.filter(call => call.key === 'create')
    const resetCalls = () => mocks.calls.filter(call => call.key === 'resetPassword')
    const initialTotal = state.doctors.length
    const initialTitleTotal = state.doctors.filter(doctor => doctor.title === '主任医师').length

    const tableBusy = () => page.evaluate(() => {
      const wrap = document.querySelector('.table-wrap')
      return !!wrap && wrap.getAttribute('aria-busy') === 'true'
    })
    const waitListIdle = async () => {
      await waitFor(async () => !(await tableBusy()), '列表仍在加载')
    }
    const waitListAfter = async (previousCount, message) => {
      await waitFor(() => listCalls().length > previousCount, message || '未发出列表请求')
      await waitListIdle()
      await waitFor(async () => (await page.locator('.table tbody tr').count()) > 0, '列表没有渲染行')
    }
    const rowsText = () => page.locator('.table tbody').innerText()
    const pagerText = () => page.locator('.pager-info').innerText()

    // 登录（仅使用模拟账号）/ 进入医师管理
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('#login-username').fill(MOCK_ACCOUNT.username)
    await page.locator('#login-password').fill(MOCK_ACCOUNT.password)
    await page.locator('#login button[type=submit]').click()
    await page.click('a[href="#/doctors"]')
    await page.locator('.doctor-list').waitFor({ state: 'visible' })
    await page.locator('.login-success__stage').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {})
    await waitListAfter(0, '登录后未加载医师列表')
    assert.equal(initialTotal, 23, '默认种子应有 23 位医师')

    // 1. 职称筛选：查询参数、结果列、总数核对
    {
      const before = listCalls().length
      await page.selectOption('#filter-title', '主任医师')
      await waitListAfter(before, '职称筛选未发出请求')
      const query = listCalls()[listCalls().length - 1].query
      assert.equal(query.title, '主任医师')
      assert.equal(query.page, '1')
      const titles = (await page.locator('.table tbody tr td:nth-child(3)').allInnerTexts()).map(text => text.trim())
      assert.ok(titles.length > 0, '职称筛选结果不应为空')
      assert.ok(titles.every(title => title === '主任医师'), '列表结果应只含主任医师')
      assert.ok((await pagerText()).includes('共 ' + initialTitleTotal + ' 条'), '筛选总数应一致')
      passed.push('职称筛选')
    }

    // 2. 直接输入带 title 的地址：初始筛选生效
    {
      await page.goto(base + '#/doctors?title=' + encodeURIComponent('主治医师'), { waitUntil: 'domcontentloaded' })
      await page.locator('.doctor-list').waitFor({ state: 'visible' })
      await waitFor(() => listCalls().some(call => call.query.title === '主治医师'), '初始职称未带入查询')
      await waitListIdle()
      assert.equal(await page.locator('#filter-title').inputValue(), '主治医师')
      const titles = (await page.locator('.table tbody tr td:nth-child(3)').allInnerTexts()).map(text => text.trim())
      assert.ok(titles.length > 0 && titles.every(title => title === '主治医师'))
      passed.push('直接地址初始职称筛选')
    }

    // 3. 清空重置
    {
      const before = listCalls().length
      await page.getByRole('button', { name: '清空', exact: true }).click()
      await waitListAfter(before, '清空未发出请求')
      assert.equal(await page.locator('#filter-title').inputValue(), '')
      assert.ok((await pagerText()).includes('共 ' + initialTotal + ' 条'))
      passed.push('清空筛选')
    }

    // 4. 分页与每页条数
    {
      let before = listCalls().length
      await page.getByRole('button', { name: '下一页', exact: true }).click()
      await waitListAfter(before, '下一页未发出请求')
      assert.equal(listCalls()[listCalls().length - 1].query.page, '2')
      assert.ok((await pagerText()).includes('第 2 / 3 页'))
      assert.equal(await page.locator('.table tbody tr').count(), 10)

      before = listCalls().length
      await page.getByRole('button', { name: '下一页', exact: true }).click()
      await waitListAfter(before, '第二页下一页未发出请求')
      assert.ok((await pagerText()).includes('第 3 / 3 页'))
      assert.equal(await page.locator('.table tbody tr').count(), 3)
      assert.equal(await page.getByRole('button', { name: '下一页', exact: true }).isDisabled(), true)

      before = listCalls().length
      await page.locator('select[aria-label="每页条数"]').selectOption('20')
      await waitListAfter(before, '切换每页条数未发出请求')
      const last = listCalls()[listCalls().length - 1].query
      assert.equal(last.page, '1')
      assert.equal(last.pageSize, '20')
      assert.ok((await pagerText()).includes('第 1 / 2 页'))
      assert.equal(await page.locator('.table tbody tr').count(), 20)

      before = listCalls().length
      await page.locator('select[aria-label="每页条数"]').selectOption('10')
      await waitListAfter(before, '恢复每页 10 条未发出请求')
      assert.ok((await pagerText()).includes('第 1 / 3 页'))
      passed.push('分页与每页条数')
    }

    // 5. 组合查询后清空
    {
      await page.locator('#filter-doctorNo').fill('M0001')
      await page.locator('#filter-name').fill('测试医师01')
      await page.selectOption('#filter-department', '内科')
      await page.selectOption('#filter-city', '110000')
      const before = listCalls().length
      await page.getByRole('button', { name: '查询', exact: true }).click()
      await waitListAfter(before, '组合查询未发出请求')
      const query = listCalls()[listCalls().length - 1].query
      assert.equal(query.doctorNo, 'M0001')
      assert.equal(query.name, '测试医师01')
      assert.equal(query.department, '内科')
      assert.equal(query.cityCode, '110000')
      assert.equal(query.page, '1')
      assert.equal(await page.locator('.table tbody tr').count(), 1)
      assert.ok((await pagerText()).includes('共 1 条'))

      const beforeReset = listCalls().length
      await page.getByRole('button', { name: '清空', exact: true }).click()
      await waitListAfter(beforeReset, '清空组合条件未发出请求')
      assert.equal(await page.locator('#filter-doctorNo').inputValue(), '')
      assert.equal(await page.locator('#filter-name').inputValue(), '')
      assert.equal(await page.locator('#filter-department').inputValue(), '')
      assert.equal(await page.locator('#filter-city').inputValue(), '')
      const last = listCalls()[listCalls().length - 1].query
      assert.equal(last.doctorNo, undefined)
      assert.equal(last.name, undefined)
      assert.equal(last.department, undefined)
      assert.equal(last.cityCode, undefined)
      assert.ok((await pagerText()).includes('共 ' + initialTotal + ' 条'))
      passed.push('组合筛选后清空')
    }

    // 6. 新增表单：本地校验、400 field、409、重复提交
    const adminCreateCallsBefore = createCalls().length
    {
      await page.getByRole('button', { name: '新增医师', exact: true }).click()
      await page.locator('#doctor-form-title').waitFor({ state: 'visible' })
      assert.equal((await page.locator('#doctor-form-title').innerText()).trim(), '新增医师')

      // 6.1 空表单提交：本地校验且不发请求
      await page.locator('form.df-form button[type=submit]').click()
      await waitFor(async () => (await page.locator('.df-error').count()) >= 8, '空表单未显示全部必填错误')
      const localErrors = await page.locator('.df-error').allInnerTexts()
      const expectedErrors = [
        '医师编号不能为空', '姓名不能为空', '请选择性别', '手机号无效',
        '请选择城市', '请选择职称', '请选择科室', '密码须为12到64个字符，最多72字节'
      ]
      expectedErrors.forEach(text => {
        assert.ok(localErrors.some(item => item.includes(text)), '缺少本地校验提示：' + text)
      })
      assert.equal(await page.locator('#df-doctorNo').getAttribute('aria-invalid'), 'true')
      await waitFor(async () => (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'df-doctorNo', '首个错误字段未获得焦点')
      assert.equal(createCalls().length, adminCreateCallsBefore, '本地校验失败不应发送新增请求')

      // 6.2 单项格式错误
      await page.fill('#df-doctorNo', 'D-LOCAL')
      await page.fill('#df-name', '本地校验')
      await page.locator('.gender-options button').getByText('男').click()
      await page.fill('#df-phone', '123')
      await page.fill('#df-age', '-1')
      await page.selectOption('#df-city', '110000')
      await page.selectOption('#df-title', '医师')
      await page.selectOption('#df-department', '内科')
      await page.fill('#df-initialPassword', 'short')
      assert.ok(await page.locator('form.df-form button[type=submit]').isDisabled())
      await waitFor(async () => {
        const text = (await page.locator('.df-mask').innerText())
        return text.includes('11 位手机号') && text.includes('年龄须为 0–120 的整数') && text.includes('密码须为12到64个字符，最多72字节')
      }, '格式错误提示未显示')
      assert.equal(createCalls().length, adminCreateCallsBefore, '格式校验失败不应发送新增请求')

      // 6.3 服务端 400 field：定位字段、提示、焦点
      await page.fill('#df-doctorNo', 'D-DUP')
      await page.fill('#df-name', '接口校验')
      await page.fill('#df-phone', '13912345678')
      await page.fill('#df-age', '35')
      await page.fill('#df-initialPassword', 'MockPassw0rd!23')
      await page.fill('#df-confirmPassword', 'MockPassw0rd!23')
      mocks.handlers.create = async ({ req }) => {
        const doctorNo = req.body && req.body.doctorNo
        if (doctorNo === 'D-DUP') {
          return { status: 400, body: { field: 'doctorNo', message: '医师编号已存在' } }
        }
        if (doctorNo === 'D-409') {
          return { status: 409, body: { message: '医师编号重复，请更换' } }
        }
        return undefined
      }
      let before = createCalls().length
      await page.locator('form.df-form button[type=submit]').click()
      await waitFor(() => createCalls().length > before, '400 场景未发出新增请求')
      await waitFor(async () => (await page.locator('.df-mask').innerText()).includes('医师编号已存在'), '400 field 提示未显示')
      assert.equal(await page.locator('#df-doctorNo').getAttribute('aria-invalid'), 'true')
      await waitFor(async () => (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'df-doctorNo', '400 field 后未聚焦出错字段')
      assert.equal(await page.locator('form.df-form button[type=submit]').isDisabled(), false, '400 后应可修改重试')

      // 6.4 409：表单级错误保留，可修改重试
      await page.fill('#df-doctorNo', 'D-409')
      before = createCalls().length
      await page.locator('form.df-form button[type=submit]').click()
      await waitFor(() => createCalls().length > before, '409 场景未发出新增请求')
      await waitFor(async () => (await page.locator('.df-alert').innerText()).includes('医师编号重复，请更换'), '409 提示未显示')
      assert.equal(await page.locator('#doctor-form-title').isVisible(), true, '409 后表单不应关闭')

      // 6.5 重复提交：请求挂起时禁用保存并防止第二次请求
      await page.fill('#df-doctorNo', 'D-NEW')
      let releaseGate
      let gateReached
      const gate = new Promise(resolve => { releaseGate = resolve })
      const reached = new Promise(resolve => { gateReached = resolve })
      mocks.handlers.create = async ({ req }) => {
        if (req.body && req.body.doctorNo === 'D-NEW') {
          gateReached()
          await gate
        }
        return undefined
      }
      // 延长 D-NEW 的等待：通过包装 handler 让默认处理器在 gate 释放后才返回。
      before = createCalls().length
      await page.locator('form.df-form button[type=submit]').click()
      await waitFor(() => createCalls().length > before, '正常新增未发出请求')
      await Promise.race([
        reached,
        sleep(2000).then(() => { throw new Error('等待 D-NEW 进入挂起状态超时') })
      ])
      const save = page.locator('form.df-form button[type=submit]')
      assert.equal(await save.isDisabled(), true, '提交中保存按钮应禁用')
      assert.equal(await save.getAttribute('aria-busy'), 'true')
      assert.ok((await page.locator('.df-mask').innerText()).includes('正在提交，请稍候…'))
      await page.locator('form.df-form').evaluate(form => {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
      })
      await sleep(100)
      assert.equal(
        createCalls().filter(call => call.body && call.body.doctorNo === 'D-NEW').length,
        1,
        '提交中再次 submit 不应生成第二个新增请求'
      )
      const submitted = createCalls().find(call => call.body && call.body.doctorNo === 'D-NEW')
      assert.equal(submitted.body.initialPassword, '[redacted]', '调用记录应脱敏密码')
      assert.equal(submitted.body.age, 35)
      assert.equal(submitted.body.username, undefined, '新增表单不应提交 username')
      releaseGate()
      await waitFor(async () => (await page.locator('.df-mask').count()) === 0, '新增成功后表单未关闭')
      await waitFor(async () => (await page.locator('.notice').innerText()).includes('医师创建成功，登录名为：'), '新增成功提示未显示')
      await waitListIdle()
      await waitFor(async () => (await rowsText()).includes('D-NEW'), '新增后列表未刷新出新医师')
      assert.equal(state.doctors.length, initialTotal + 1)
      assert.equal(
        state.doctors.some(doctor => doctor.doctorNo === 'D-NEW'),
        true
      )
      assert.equal(
        state.doctors.some(doctor => Object.prototype.hasOwnProperty.call(doctor, 'initialPassword')),
        false,
        '模拟状态不应残留初始密码'
      )
      passed.push('表单本地校验')
      passed.push('400 field 定位')
      passed.push('409 处理')
      passed.push('重复提交防护')
      passed.push('新增成功后列表刷新')
    }

    // 7. 网络超时：axios 全局 timeout=18000，真实等待；结果不确定时不自动重发
    {
      await page.getByRole('button', { name: '新增医师', exact: true }).click()
      await page.locator('#doctor-form-title').waitFor({ state: 'visible' })
      await page.fill('#df-doctorNo', 'D-TIMEOUT')
      await page.fill('#df-name', '超时校验')
      await page.locator('.gender-options button').getByText('女').click()
      await page.fill('#df-phone', '13912345679')
      await page.fill('#df-age', '31')
      await page.selectOption('#df-city', '310000')
      await page.selectOption('#df-title', '医师')
      await page.selectOption('#df-department', '外科')
      await page.fill('#df-initialPassword', 'MockPassw0rd!24')
      await page.fill('#df-confirmPassword', 'MockPassw0rd!24')
      mocks.handlers.create = async ({ req }) => {
        if (req.body && req.body.doctorNo === 'D-TIMEOUT') {
          await sleep(19000)
          return { abort: true }
        }
        return undefined
      }
      const before = createCalls().length
      const startedAt = Date.now()
      await page.locator('form.df-form button[type=submit]').click()
      await waitFor(
        async () => (await page.locator('.df-alert').count()) > 0 &&
          (await page.locator('.df-alert').innerText()).includes('请求超时，结果未确认，请刷新列表回查，系统不会自动重发'),
        '超时提示未显示',
        26000
      )
      const elapsed = Date.now() - startedAt
      assert.ok(elapsed >= 15000, '超时提示出现过早，疑似未走真实 axios 超时')
      assert.equal(await page.locator('#doctor-form-title').isVisible(), true, '超时后表单应保留')
      assert.equal(await page.locator('form.df-form button[type=submit]').isDisabled(), false, '超时后应允许重试')
      await sleep(1500)
      const timeouts = createCalls().filter(call => call.body && call.body.doctorNo === 'D-TIMEOUT')
      assert.equal(timeouts.length, 1, '超时后不应自动重发请求')
      assert.equal(createCalls().length, before + 1)
      await page.getByRole('button', { name: '取消', exact: true }).click()
      await page.locator('.df-mask').waitFor({ state: 'detached' })
      passed.push('网络超时与不自动重发（真实等待约 18 秒）')
    }

    // 8. 过期响应：先发的慢请求晚到，不能覆盖后发的新结果
    {
      let releaseStale
      let staleStarted
      let staleResponded
      const staleGate = new Promise(resolve => { releaseStale = resolve })
      const staleStartedPromise = new Promise(resolve => { staleStarted = resolve })
      const staleRespondedPromise = new Promise(resolve => { staleResponded = resolve })
      const staleRow = {
        id: '999', doctorNo: 'STALE-ROW', name: '过期数据', gender: '男', phone: '13900000000',
        age: 40, cityCode: '110000', title: '主任医师', department: '内科', username: 'stale'
      }
      const freshRow = {
        id: '998', doctorNo: 'FRESH-ROW', name: '新数据', gender: '女', phone: '13900000001',
        age: 30, cityCode: '310000', title: '副主任医师', department: '外科', username: 'fresh'
      }
      mocks.handlers.list = async ({ req }) => {
        if (req.query.title === '主任医师') {
          staleStarted()
          await staleGate
          staleResponded()
          return { status: 200, body: { records: [staleRow], total: 1, page: 1, pageSize: 10 } }
        }
        if (req.query.title === '副主任医师') {
          return { status: 200, body: { records: [freshRow], total: 1, page: 1, pageSize: 10 } }
        }
        return undefined
      }
      await page.selectOption('#filter-title', '主任医师')
      await Promise.race([
        staleStartedPromise,
        sleep(2000).then(() => { throw new Error('慢请求未发出') })
      ])
      await page.selectOption('#filter-title', '副主任医师')
      await waitFor(async () => (await rowsText()).includes('FRESH-ROW'), '新请求结果未显示')
      assert.ok((await pagerText()).includes('共 1 条'))
      assert.equal((await rowsText()).includes('STALE-ROW'), false)
      releaseStale()
      await staleRespondedPromise
      await sleep(300)
      assert.ok((await rowsText()).includes('FRESH-ROW'), '过期响应覆盖了新结果')
      assert.equal((await rowsText()).includes('STALE-ROW'), false, '过期响应不应写入列表')
      assert.ok((await pagerText()).includes('共 1 条'), '过期响应的 total 不应覆盖新结果')
      assert.ok((await pagerText()).includes('第 1 / 1 页'))
      mocks.handlers.list = null
      const before = listCalls().length
      await page.getByRole('button', { name: '清空', exact: true }).click()
      await waitListAfter(before, '过期响应测试后清空未发出请求')
      passed.push('过期响应不覆盖')
    }

    // 9. 取消重置密码：校验失败不发请求，取消关闭且不调用接口
    {
      await waitListIdle()
      const before = resetCalls().length
      await page.locator('.table tbody tr').first().getByRole('button', { name: '重置密码', exact: true }).click()
      await page.locator('.rp-mask').waitFor({ state: 'visible' })
      await page.fill('#rp-new-password', 'MockNewPassw0rd!25')
      await page.fill('#rp-confirm-password', 'MockNewPassw0rd!26')
      await page.locator('.rp-btn--primary').click()
      await waitFor(async () => (await page.locator('.rp-mask').innerText()).includes('两次输入的密码不一致'), '重置密码本地校验未显示')
      assert.equal(resetCalls().length, before, '确认密码不一致不应调用重置接口')
      await waitFor(async () => (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'rp-confirm-password', '重置密码错误字段未聚焦')
      await page.fill('#rp-confirm-password', 'MockNewPassw0rd!25')
      await page.locator('.rp-mask').getByRole('button', { name: '取消', exact: true }).click()
      await page.locator('.rp-mask').waitFor({ state: 'detached' })
      assert.equal(resetCalls().length, before, '取消重置密码不应调用接口')
      assert.equal((await page.locator('.notice').innerText()).includes('登录密码已重置'), false)
      passed.push('取消重置密码')
    }

    assert.deepEqual(pageErrors, [], '页面运行期间出现未捕获错误')
    return { passed }
  } finally {
    page.off('pageerror', onPageError)
    if (mocks) await mocks.close()
    if (ownPage) await page.close().catch(() => {})
    if (browser) await browser.close().catch(() => {})
    if (server) await server.close().catch(() => {})
  }
}

if (require.main === module) {
  runDoctorRegression()
    .then(result => {
      console.log('doctor-regression PASS:', result.passed.join(' / '))
    })
    .catch(error => {
      console.error('doctor-regression FAIL:', error && error.message ? error.message : error)
      process.exit(1)
    })
}

module.exports = {
  runDoctorRegression,
  installDoctorApiMocks,
  createMockDoctorApi,
  isPasswordValid,
  MOCK_ACCOUNT,
  SESSION_KEY
}
