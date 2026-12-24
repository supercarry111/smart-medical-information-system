'use strict'

/*
 * 政策列表独立模拟回归（Playwright，可注入 page）。
 *
 * 覆盖：公司与医保来源隔离、同名政策跨页定位、删除/不存在后定位、
 * 字符串大编号、公司编号筛选/清空/重置、旧请求迟到。
 * 只拦截 URL.pathname 以 /api 开头的请求；非 /api 请求继续，不碰 /src/api。
 * 全部为 mock 数据，不访问真实接口，不打印凭据。浏览器场景本轮未执行（无依赖、缺文件）。
 */

const assert = require('node:assert/strict')
const path = require('node:path')

const MOCK_ACCOUNTS = Object.freeze({
  admin: Object.freeze({ username: 'mock-admin', password: 'mock-admin-pass', token: 'mock-admin-token' })
})
const ALL_MENUS = Object.freeze([
  'dashboard', 'doctors', 'drugs', 'materials', 'locations',
  'companies', 'companyPolicies', 'medicalPolicies', 'cities'
])
const TOKEN_ROLE = Object.freeze({ 'mock-admin-token': 'ADMIN' })
const BIG_COMPANY_ID = '1234567890123456789'
const TARGET_INDEX = 2 // 1..12 中的第 2 条，按发布日期倒序后位于第 2 页
const TARGET_ID = `9007199254740993${12300 + TARGET_INDEX}`
const TARGET_MESSAGE = `跨页目标正文-${String(TARGET_INDEX).padStart(2, '0')}`
const ADJACENT_ID = `9007199254740993${12300 + 1}`

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function isApiPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/')
}

function json(status, body) {
  return { kind: 'json', status, body }
}

function authRole(authorization) {
  const match = /^Bearer\s+(.+)$/i.exec(String(authorization || ''))
  return match ? (TOKEN_ROLE[match[1]] || '') : ''
}

function defaultCompanyRows() {
  const rows = []
  // 12 条同名政策，id 均为相邻的超大整数字符串（Number 会丢失精度）
  for (let i = 1; i <= 12; i++) {
    rows.push({
      id: `9007199254740993${12300 + i}`,
      title: '同名政策',
      message: `跨页目标正文-${String(i).padStart(2, '0')}`,
      category: i % 2 === 0 ? '合作政策' : '价格政策',
      publishDate: `2026-01-${String(i).padStart(2, '0')}`,
      companyId: '101',
      companyName: '示例医药'
    })
  }
  rows.push(
    {
      id: '101', title: '公司专属政策', message: '公司专属正文',
      category: '合作政策', publishDate: '2026-01-20',
      companyId: BIG_COMPANY_ID, companyName: '鼎新医药'
    },
    {
      id: '102', title: '同公司第二政策', message: '同公司第二正文',
      category: '价格政策', publishDate: '2026-01-19',
      companyId: BIG_COMPANY_ID, companyName: '鼎新医药'
    },
    {
      id: '201', title: '其他公司政策', message: '其他公司正文',
      category: '合作政策', publishDate: '2026-01-18',
      companyId: '202', companyName: '别家公司'
    },
    {
      id: '301', title: '旧响应政策', message: '旧查询响应正文',
      category: '其他', publishDate: '2026-01-17',
      companyId: '101', companyName: '示例医药'
    }
  )
  return rows
}

function defaultMedicalRows() {
  return [
    {
      id: '800719925474099300001', title: '医保专属政策', message: '医保正文',
      category: '甲类', publishDate: '2026-01-10',
      cityCode: '210100', cityName: '沈阳', reimbursementRate: 80, effectiveDate: '2026-02-01'
    },
    {
      id: '800719925474099300002', title: '另一医保政策', message: '另一医保正文',
      category: '乙类', publishDate: '2026-01-09',
      cityCode: '210200', cityName: '大连', reimbursementRate: 65, effectiveDate: '2026-03-01'
    }
  ]
}

function createPolicyBackend(options = {}) {
  const companyRows = (options.companyRows || defaultCompanyRows()).map(row => ({ ...row }))
  const medicalRows = (options.medicalRows || defaultMedicalRows()).map(row => ({ ...row }))
  const calls = []
  const holds = new Map()

  function snapshot(pathname, query) {
    const isCompany = pathname === '/api/company-policies'
    const page = Number(query.get('page') || 1)
    const pageSize = Number(query.get('pageSize') || 10)
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return json(400, { message: '分页参数不正确' })
    }
    const keyword = String(query.get('keyword') || '').trim()
    const category = String(query.get('category') || '')
    const companyId = String(query.get('companyId') || '')
    let rows = (isCompany ? companyRows : medicalRows).map(row => ({ ...row }))
    rows = rows.filter(row => {
      if (isCompany && companyId && row.companyId !== companyId) return false
      if (keyword) {
        const haystack = isCompany
          ? `${row.title || ''} ${row.message || ''}`
          : `${row.title || ''} ${row.message || ''} ${row.cityCode || ''} ${row.cityName || ''}`
        if (!haystack.includes(keyword)) return false
      }
      if (category && row.category !== category) return false
      return true
    })
    rows.sort((a, b) =>
      String(b.publishDate || '').localeCompare(String(a.publishDate || '')) ||
      String(b.id || '').localeCompare(String(a.id || '')))
    return json(200, {
      total: rows.length,
      records: rows.slice((page - 1) * pageSize, page * pageSize)
    })
  }

  const backend = {
    companyRows: () => companyRows.map(row => ({ ...row })),
    medicalRows: () => medicalRows.map(row => ({ ...row })),
    calls,
    callsTo(method, pathname) {
      return calls.filter(call => call.method === String(method).toUpperCase() && call.pathname === pathname)
    },
    hold(keyword) {
      const gate = { released: false }
      gate.promise = new Promise(resolve => { gate.unblock = resolve })
      holds.set(keyword, gate)
      let waiter
      return {
        waitForRequest: (timeout = 3000) => {
          if (!waiter) {
            waiter = (async () => {
              const deadline = Date.now() + timeout
              while (Date.now() < deadline) {
                const hit = calls.some(call => call.method === 'GET' &&
                  (call.pathname === '/api/company-policies' || call.pathname === '/api/insurance-policies') &&
                  String(call.query.keyword || '') === keyword)
                if (hit) return true
                await delay(20)
              }
              throw new Error(`等待政策慢查询请求超时：keyword=${keyword}`)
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
    },
    releaseAll() {
      for (const gate of holds.values()) {
        if (!gate.released) { gate.released = true; gate.unblock() }
      }
      holds.clear()
    },
    async handle(req) {
      const method = String(req.method || 'GET').toUpperCase()
      const pathname = String(req.pathname || '')
      const query = req.query || new URLSearchParams()
      const body = req.body == null ? null : req.body
      calls.push({
        method,
        pathname,
        query: query instanceof URLSearchParams ? Object.fromEntries(query.entries()) : { ...query }
      })

      if (pathname === '/api/auth/login') {
        if (method !== 'POST') return json(405, { message: '方法不允许' })
        const account = Object.values(MOCK_ACCOUNTS)
          .find(item => item.username === body?.username && item.password === body?.password)
        return account ? json(200, { accessToken: account.token }) : json(401, { message: '账号或密码错误' })
      }
      const role = authRole(req.authorization)
      if (!role) return json(401, { message: '未登录或会话已过期' })

      if (pathname === '/api/auth/menus') return json(200, { role, menus: [...ALL_MENUS] })
      if (pathname === '/api/dashboard') {
        return json(200, {
          counts: { doctor: 0, drug: 0, company: 0, saleLocation: 0 },
          titles: [], departments: [], news: [], snapshotTime: '2026-01-01 00:00', cached: false
        })
      }
      if (pathname === '/api/cities' && method === 'GET') return json(200, { total: 0, records: [] })
      if (['/api/drugs', '/api/materials', '/api/companies', '/api/doctors',
        '/api/sale-locations', '/api/cities'].includes(pathname)) {
        return method === 'GET' ? json(200, { total: 0, records: [] }) : json(403, { message: '模拟接口只读' })
      }
      if (pathname === '/api/sale-locations/markers' && method === 'GET') return json(200, [])

      if (pathname === '/api/company-policies' || pathname === '/api/insurance-policies') {
        if (method !== 'GET') return json(405, { message: '模拟接口只读' })
        const result = snapshot(pathname, query)
        if (result.kind !== 'json' || result.status !== 200) return result
        const keyword = String(query.get('keyword') || '').trim()
        const gate = holds.get(keyword)
        if (gate && !gate.released) await gate.promise
        return result
      }
      return json(404, { message: `mock 未提供接口：${method} ${pathname}` })
    }
  }
  return backend
}

async function installPolicyMocks(page, backend = createPolicyBackend()) {
  assert.ok(page && typeof page.route === 'function', '需要注入 Playwright page')
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (!isApiPath(url.pathname)) {
      await route.continue()
      return
    }
    let headers = {}
    try { headers = typeof request.headers === 'function' ? request.headers() : {} } catch { headers = {} }
    const result = await backend.handle({
      body: request.postData() ? request.postDataJSON() : null,
      method: request.method(),
      pathname: url.pathname,
      query: url.searchParams,
      authorization: headers.authorization || headers.Authorization || ''
    })
    if (result.kind === 'continue') {
      await route.continue()
      return
    }
    try {
      await route.fulfill({
        status: result.status,
        contentType: 'application/json',
        body: result.status === 204 ? '' : JSON.stringify(result.body)
      })
    } catch {
      // 旧请求被 AbortController 中止后 fulfill 可能抛错，属于“迟到响应”的正常路径。
    }
  })
  return backend
}

async function waitFor(fn, options = {}) {
  const timeout = options.timeout || 5000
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
      throw new Error(`${options.message || '等待超时'}${lastError ? `（${lastError.message}）` : ''}`)
    }
    await delay(50)
  }
}

async function runPolicyRegression(options = {}) {
  const { page, base, backend = createPolicyBackend() } = options
  assert.ok(page && typeof page.route === 'function', '需要注入 Playwright page')
  assert.ok(base, '需要 base URL')
  await installPolicyMocks(page, backend)
  await page.goto(base)

  const passed = []
  const step = name => passed.push(name)
  const log = options.log || (() => {})
  const button = name => page.getByRole('button', { name, exact: true })
  const status = page.locator('.policy-view p[role="status"]')
  const tbody = page.locator('.policy-view tbody')
  const keywordInput = page.locator('.policy-view input[aria-label="关键词"]')
  const categorySelect = page.locator('.policy-view select[aria-label="分类"]')

  async function login() {
    await page.locator('#login-username').waitFor()
    await page.locator('#login-username').fill(MOCK_ACCOUNTS.admin.username)
    await page.locator('#login-password').fill(MOCK_ACCOUNTS.admin.password)
    await button('登录').click()
    await page.locator('.work-layout').waitFor()
    assert.equal((await page.locator('.work-header .role').innerText()).trim(), '管理员')
  }

  async function settled() {
    await waitFor(async () => !(await status.innerText()).includes('正在查询'), { message: '政策查询未结束' })
  }

  async function openPolicy(menuHref, label) {
    await page.locator(`a[href="${menuHref}"]`).click()
    await page.locator('.policy-view h1').filter({ hasText: label }).waitFor()
    await settled()
  }

  async function search(text) {
    await keywordInput.fill(text)
    await button('查询').click()
  }

  async function lastPolicyCall(mark = 0) {
    return backend.calls.slice(mark).filter(call =>
      call.method === 'GET' &&
      (call.pathname === '/api/company-policies' || call.pathname === '/api/insurance-policies')
    ).pop()
  }

  await login()

  // 1. 来源隔离：公司页只请求公司接口，不出现医保数据
  await openPolicy('#/companyPolicies', '公司政策')
  await waitFor(async () => (await tbody.innerText()).includes('公司专属政策'), { message: '公司政策首页未加载' })
  assert.equal((await page.locator('.policy-view').innerText()).includes('医保专属政策'), false)
  assert.equal((await page.locator('.policy-view').innerText()).includes('公司专属政策'), true)
  assert.equal(backend.calls.some(call => call.pathname === '/api/insurance-policies'), false)
  assert.ok(backend.callsTo('GET', '/api/company-policies').length >= 1)
  step('公司政策页只使用 /api/company-policies，无医保数据')

  // 2. 切换到医保页：只请求医保接口，不出现公司政策
  const medicalMark = backend.calls.length
  await openPolicy('#/medicalPolicies', '医保政策')
  await waitFor(async () => (await tbody.innerText()).includes('医保专属政策'), { message: '医保政策未加载' })
  assert.equal((await page.locator('.policy-view').innerText()).includes('公司专属政策'), false)
  const medicalCalls = backend.calls.slice(medicalMark).filter(call =>
    call.pathname === '/api/company-policies' || call.pathname === '/api/insurance-policies')
  assert.ok(medicalCalls.length >= 1)
  assert.equal(medicalCalls.every(call => call.pathname === '/api/insurance-policies'), true)
  step('医保政策页只使用 /api/insurance-policies，无公司政策数据')

  // 3. 同名政策 + 字符串大编号跨页定位
  await openPolicy('#/companyPolicies', '公司政策')
  const targetMark = backend.calls.length
  await page.evaluate(hash => { window.location.hash = hash }, `#/companyPolicies?id=${TARGET_ID}&title=${encodeURIComponent('同名政策')}`)
  await waitFor(async () => {
    const text = await page.locator('.policy-view').innerText().catch(() => '')
    return text.includes('跨页目标正文-02') && (await page.locator('.policy-view tr.chosen').count()) === 1
  }, { message: '同名政策跨页目标未定位到第 2 页' })
  const detailText = await page.locator('.policy-view tr.detail').innerText()
  assert.equal(detailText.includes(TARGET_MESSAGE), true)
  assert.equal((await page.locator('.policy-view tr.chosen').innerText()).includes('同名政策'), true)
  assert.equal((await page.locator('.policy-view .pager').innerText()).replace(/\s+/g, ' ').includes('第 2 页'), true)
  const targetCalls = backend.calls.slice(targetMark).filter(call =>
    call.method === 'GET' && call.pathname === '/api/company-policies' && call.query.keyword === '同名政策')
  assert.deepEqual(targetCalls.map(call => call.query.page), ['1', '2'])
  assert.equal(TARGET_ID, '900719925474099312302')
  assert.equal(ADJACENT_ID, '900719925474099312301')
  assert.equal(Number(TARGET_ID), Number(ADJACENT_ID), '相邻编号必须超过 IEEE-754 安全整数，才能证明不能按 Number 比较')
  step('同名政策按字符串大编号逐页定位：第 1 页 → 第 2 页并展开唯一正文')

  // 4. 删除/不存在：遍历后回第 1 页，给出刷新提示，无展开行
  const missingMark = backend.calls.length
  await page.evaluate(hash => { window.location.hash = hash }, `#/companyPolicies?id=999999999999&title=${encodeURIComponent('同名政策')}`)
  await waitFor(async () => (await status.innerText()).includes('政策已更新或删除，请刷新首页。'), {
    message: '删除后定位提示未出现'
  })
  assert.equal((await page.locator('.policy-view tr.detail').count()), 0)
  assert.equal((await page.locator('.policy-view tr.chosen').count()), 0)
  assert.equal((await page.locator('.policy-view .pager').innerText()).replace(/\s+/g, ' ').includes('第 1 页'), true)
  const missingCalls = backend.calls.slice(missingMark).filter(call =>
    call.method === 'GET' && call.pathname === '/api/company-policies' &&
    call.query.keyword === '同名政策' && call.query.page)
  assert.deepEqual(missingCalls.map(call => call.query.page), ['1', '2'])
  step('目标不存在：翻页查完回到第 1 页并显示“政策已更新或删除”')

  // 5. 公司编号筛选、保留公司筛选重置、查看全部公司政策清空筛选
  const companyMark = backend.calls.length
  await page.evaluate(hash => { window.location.hash = hash }, `#/companyPolicies?companyId=${BIG_COMPANY_ID}`)
  await waitFor(async () => {
    const text = await page.locator('.policy-view').innerText().catch(() => '')
    return text.includes(`当前公司编号 ${BIG_COMPANY_ID}`) && text.includes('公司专属政策') && text.includes('同公司第二政策')
  }, { message: '公司编号筛选未生效' })
  assert.equal((await page.locator('.policy-view').innerText()).includes('其他公司政策'), false)
  const filtered = await lastPolicyCall(companyMark)
  assert.equal(filtered.query.companyId, BIG_COMPANY_ID)
  assert.equal(filtered.query.keyword || '', '')

  // 输入关键词 + 选择分类后查询：companyId 必须保留
  await keywordInput.fill('公司')
  await categorySelect.selectOption('合作政策')
  const queryMark = backend.calls.length
  await button('查询').click()
  await waitFor(async () => {
    const text = await tbody.innerText().catch(() => '')
    return text.includes('公司专属政策') && !text.includes('同公司第二政策')
  }, { message: '公司编号下关键词+分类筛选未生效' })
  const filteredQuery = await lastPolicyCall(queryMark)
  assert.equal(filteredQuery.query.companyId, BIG_COMPANY_ID)
  assert.equal(filteredQuery.query.keyword, '公司')
  assert.equal(filteredQuery.query.category, '合作政策')

  // 重置清空关键词/分类，但不丢当前 companyId
  const resetMark = backend.calls.length
  await button('重置').click()
  await waitFor(async () => {
    const text = await tbody.innerText().catch(() => '')
    return text.includes('公司专属政策') && text.includes('同公司第二政策') && !text.includes('其他公司政策')
  }, { message: '重置后公司范围未恢复' })
  const afterReset = await lastPolicyCall(resetMark)
  assert.equal(afterReset.query.companyId, BIG_COMPANY_ID)
  assert.equal(afterReset.query.keyword || '', '')
  assert.equal(afterReset.query.category || '', '')

  // 清空公司筛选：新组件不再携带 companyId，恢复全量并可看到其他公司
  const clearMark = backend.calls.length
  await page.locator('.policy-view a', { hasText: '查看全部公司政策' }).click()
  await waitFor(async () => {
    const text = await page.locator('.policy-view').innerText().catch(() => '')
    return text.includes('其他公司政策') && !text.includes('当前公司编号')
  }, { message: '查看全部公司政策后未恢复全量' })
  await settled()
  const afterClear = await lastPolicyCall(clearMark)
  assert.equal(afterClear.query.companyId || '', '')
  step('公司编号筛选：查询与重置保留 id，查看全部后清空 id 并恢复全量')

  // 6. 旧请求迟到：挂起“旧查询”，新查询先返回，释放后仍显示新结果
  const slow = backend.hold('旧查询')
  await search('旧查询')
  await slow.waitForRequest()
  await search('公司专属')
  await waitFor(async () => {
    const text = await tbody.innerText().catch(() => '')
    const pager = await page.locator('.policy-view .pager').innerText().catch(() => '')
    return text.includes('公司专属政策') && !text.includes('旧响应政策') && pager.includes('共 1 条')
  }, { message: '新查询未显示公司专属政策' })
  await settled()
  slow.release()
  await delay(250)
  const afterSlow = await tbody.innerText()
  assert.equal(afterSlow.includes('公司专属政策'), true, '迟到旧响应覆盖了新结果')
  assert.equal(afterSlow.includes('旧响应政策'), false)
  assert.equal((await status.innerText()).includes('正在查询'), false)
  assert.ok(backend.calls.some(call => call.pathname === '/api/company-policies' && call.query.keyword === '旧查询'))
  step('旧查询迟到（AbortController）：释放后仍显示新结果、不显示旧响应')

  log(`policy-regression: ${passed.length} scenarios executed`)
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
    const result = await runPolicyRegression({ page, base, log: line => console.log(line) })
    console.log(`PASS policy-regression: ${result.passed.length} scenarios`)
  } finally {
    await browser.close().catch(() => {})
    await server.close().catch(() => {})
  }
}

module.exports = {
  MOCK_ACCOUNTS,
  ALL_MENUS,
  BIG_COMPANY_ID,
  TARGET_ID,
  TARGET_MESSAGE,
  ADJACENT_ID,
  isApiPath,
  createPolicyBackend,
  installPolicyMocks,
  runPolicyRegression
}

if (require.main === module) {
  standalone().catch(error => {
    console.error('FAIL policy-regression:', error && error.stack ? error.stack : error)
    process.exitCode = 1
  })
}
