'use strict'

/*
 * 政策回归测试的纯 Node 自检。不依赖 playwright/vite/浏览器，
 * 验证 mock 数据、来源隔离、跨页目标、字符串大编号、筛选、旧请求快照和 pathname 拦截。
 * 浏览器场景仍以 policy-regression.cjs 为准，本轮未执行。
 */

const test = require('node:test')
const assert = require('node:assert/strict')

const policy = require('./policy-regression.cjs')

function makeFakePage() {
  const routes = []
  return {
    routes,
    async route(pattern, handler) { routes.push({ pattern, handler }) }
  }
}

function makeRequest({ url, method = 'GET', headers = {}, body = null }) {
  const data = body == null ? null : JSON.stringify(body)
  return {
    url: () => url,
    method: () => method,
    headers: () => headers,
    postData: () => data
  }
}

function makeRoute(request) {
  const calls = []
  return {
    calls,
    request: () => request,
    continue: async () => { calls.push({ kind: 'continue' }) },
    abort: async mode => { calls.push({ kind: 'abort', mode }) },
    fulfill: async response => {
      calls.push({ kind: 'fulfill', status: response.status, body: response.body, contentType: response.contentType })
    }
  }
}

const auth = { authorization: 'Bearer mock-admin-token', 'content-type': 'application/json' }

test('来源隔离：公司政策与医保政策是两套独立数据', async () => {
  const backend = policy.createPolicyBackend()
  const company = await backend.handle({
    method: 'GET', pathname: '/api/company-policies', query: new URLSearchParams({ page: '1', pageSize: '10' }),
    authorization: auth.authorization
  })
  assert.equal(company.status, 200)
  assert.equal(company.body.total, 16)
  assert.equal(company.body.records.length, 10)
  assert.equal(company.body.records.every(row => !String(row.title).includes('医保')), true)
  assert.ok(company.body.records.some(row => row.title === '公司专属政策'))

  const medical = await backend.handle({
    method: 'GET', pathname: '/api/insurance-policies', query: new URLSearchParams({ page: '1', pageSize: '10' }),
    authorization: auth.authorization
  })
  assert.equal(medical.status, 200)
  assert.equal(medical.body.total, 2)
  assert.equal(medical.body.records.every(row => String(row.title).includes('医保')), true)
  assert.equal(medical.body.records.some(row => String(row.title).includes('公司专属')), false)

  const companyTitles = backend.companyRows().map(row => row.title)
  const medicalTitles = backend.medicalRows().map(row => row.title)
  assert.equal(companyTitles.some(title => medicalTitles.includes(title)), false)
})

test('字符串大编号：相邻编号超过 IEEE-754 安全整数，接口返回仍是字符串', async () => {
  const backend = policy.createPolicyBackend()
  assert.equal(typeof policy.TARGET_ID, 'string')
  assert.equal(policy.TARGET_ID, '900719925474099312302')
  assert.equal(policy.ADJACENT_ID, '900719925474099312301')
  assert.equal(Number(policy.TARGET_ID), Number(policy.ADJACENT_ID))
  assert.notEqual(policy.TARGET_ID, policy.ADJACENT_ID)
  assert.ok(Number(policy.TARGET_ID) > Number.MAX_SAFE_INTEGER)

  const result = await backend.handle({
    method: 'GET', pathname: '/api/company-policies',
    query: new URLSearchParams({ page: '1', pageSize: '10', keyword: '同名政策' }),
    authorization: auth.authorization
  })
  assert.equal(result.status, 200)
  assert.equal(result.body.records.every(row => typeof row.id === 'string'), true)
  const secondPage = await backend.handle({
    method: 'GET', pathname: '/api/company-policies',
    query: new URLSearchParams({ page: '2', pageSize: '10', keyword: '同名政策' }),
    authorization: auth.authorization
  })
  assert.ok(secondPage.body.records.some(row => row.id === policy.ADJACENT_ID))
  assert.ok(secondPage.body.records.some(row => row.id === policy.TARGET_ID))
  assert.ok(backend.companyRows().every(row => typeof row.id === 'string'))
  assert.equal(backend.companyRows().some(row => row.companyId === policy.BIG_COMPANY_ID), true)
  assert.equal(typeof backend.companyRows().find(row => row.title === '公司专属政策').companyId, 'string')
})

test('同名政策跨页：12 条分两页，目标唯一编号位于第 2 页', async () => {
  const backend = policy.createPolicyBackend()
  const get = page => backend.handle({
    method: 'GET', pathname: '/api/company-policies',
    query: new URLSearchParams({ keyword: '同名政策', page: String(page), pageSize: '10' }),
    authorization: auth.authorization
  })
  const first = await get(1)
  const second = await get(2)
  assert.equal(first.body.total, 12)
  assert.equal(first.body.records.length, 10)
  assert.equal(second.body.records.length, 2)
  assert.equal(first.body.records.some(row => row.id === policy.TARGET_ID), false)
  const targetRow = second.body.records.find(row => row.id === policy.TARGET_ID)
  assert.ok(targetRow)
  assert.equal(targetRow.title, '同名政策')
  assert.equal(targetRow.message, policy.TARGET_MESSAGE)
  // 相邻大编号在 Number 下相同，只有字符串精确比较才能唯一定位
  assert.equal(second.body.records.some(row => row.id === policy.ADJACENT_ID), true)
  assert.equal(second.body.records.filter(row => Number(row.id) === Number(policy.TARGET_ID)).length, 2)
  const allIds = [...first.body.records, ...second.body.records].map(row => row.id)
  assert.equal(new Set(allIds).size, 12)

  const missing = await backend.handle({
    method: 'GET', pathname: '/api/company-policies',
    query: new URLSearchParams({ keyword: '同名政策', page: '1', pageSize: '10' }),
    authorization: auth.authorization
  })
  assert.equal(missing.body.records.some(row => row.id === '999999999999'), false)
})

test('公司编号筛选：精确字符串过滤，重置参数可由请求复现，清空后回全量', async () => {
  const backend = policy.createPolicyBackend()
  const get = query => backend.handle({
    method: 'GET', pathname: '/api/company-policies', query: new URLSearchParams(query), authorization: auth.authorization
  })

  const filtered = await get({ companyId: policy.BIG_COMPANY_ID, page: '1', pageSize: '10' })
  assert.equal(filtered.status, 200)
  assert.equal(filtered.body.total, 2)
  assert.deepEqual(filtered.body.records.map(row => row.title).sort(), ['公司专属政策', '同公司第二政策'].sort())
  assert.equal(filtered.body.records.some(row => row.title === '其他公司政策'), false)

  // 与超大编号差 1 的公司编号不能误匹配
  const collision = await get({ companyId: '1234567890123456788', page: '1', pageSize: '10' })
  assert.equal(collision.body.total, 0)

  const combined = await get({
    companyId: policy.BIG_COMPANY_ID, keyword: '公司', category: '合作政策', page: '1', pageSize: '10'
  })
  assert.equal(combined.body.total, 1)
  assert.equal(combined.body.records[0].title, '公司专属政策')

  const reset = await get({
    companyId: policy.BIG_COMPANY_ID, keyword: '', category: '', page: '1', pageSize: '10'
  })
  assert.equal(reset.body.total, 2)

  const cleared = await get({ keyword: '', category: '', page: '1', pageSize: '10' })
  assert.equal(cleared.body.total, 16)
  assert.equal(cleared.body.records.some(row => row.title === '其他公司政策') || cleared.body.records.length === 10, true)
  const secondPage = await get({ keyword: '', category: '', page: '2', pageSize: '10' })
  const allTitles = [...cleared.body.records, ...secondPage.body.records].map(row => row.title)
  assert.ok(allTitles.includes('其他公司政策'))
  assert.equal(allTitles.some(title => title === '医保专属政策'), false)
})

test('旧请求迟到：挂起旧查询时的新查询不受影响，旧快照保持旧结果', async () => {
  const backend = policy.createPolicyBackend()
  const gate = backend.hold('旧查询')
  const slowQuery = backend.handle({
    method: 'GET', pathname: '/api/company-policies',
    query: new URLSearchParams({ keyword: '旧查询', page: '1', pageSize: '10' }),
    authorization: auth.authorization
  })
  await gate.waitForRequest(1000)
  assert.equal(backend.callsTo('GET', '/api/company-policies').length, 1)

  const fastQuery = await backend.handle({
    method: 'GET', pathname: '/api/company-policies',
    query: new URLSearchParams({ keyword: '公司专属', page: '1', pageSize: '10' }),
    authorization: auth.authorization
  })
  assert.equal(fastQuery.status, 200)
  assert.equal(fastQuery.body.total, 1)
  assert.equal(fastQuery.body.records[0].title, '公司专属政策')

  gate.release()
  const slowResult = await slowQuery
  assert.equal(slowResult.status, 200)
  assert.equal(slowResult.body.total, 1)
  assert.equal(slowResult.body.records[0].title, '旧响应政策')
})

test('接口校验与只读：401、400、405、未知 /api 返回 404，不写数据', async () => {
  const backend = policy.createPolicyBackend()
  const before = backend.companyRows().length
  const noAuth = await backend.handle({
    method: 'GET', pathname: '/api/company-policies', query: new URLSearchParams(), authorization: ''
  })
  assert.equal(noAuth.status, 401)
  const badPage = await backend.handle({
    method: 'GET', pathname: '/api/company-policies', query: new URLSearchParams({ page: '0' }),
    authorization: auth.authorization
  })
  assert.equal(badPage.status, 400)
  assert.equal(badPage.body.message, '分页参数不正确')
  const post = await backend.handle({
    method: 'POST', pathname: '/api/company-policies', query: new URLSearchParams(),
    body: { title: '不应写入' }, authorization: auth.authorization
  })
  assert.equal(post.status, 405)
  assert.equal(backend.companyRows().length, before)
})

test('page.route：只拦 /api，/src/api 源码 continue，未知 /api 404', async () => {
  const backend = policy.createPolicyBackend()
  const page = makeFakePage()
  await policy.installPolicyMocks(page, backend)
  const handler = page.routes[0].handler

  const sourceRoute = makeRoute(makeRequest({ url: 'http://127.0.0.1:5173/src/api/policy.js?t=1' }))
  await handler(sourceRoute)
  assert.equal(sourceRoute.calls[0].kind, 'continue')

  const unknownRoute = makeRoute(makeRequest({ url: 'http://127.0.0.1:5173/api/nope', headers: auth }))
  await handler(unknownRoute)
  assert.equal(unknownRoute.calls[0].kind, 'fulfill')
  assert.equal(unknownRoute.calls[0].status, 404)

  const policyRoute = makeRoute(makeRequest({
    url: 'http://127.0.0.1:5173/api/company-policies?keyword=%E5%90%8C%E5%90%8D%E6%94%BF%E7%AD%96&page=2&pageSize=10',
    headers: auth
  }))
  await handler(policyRoute)
  assert.equal(policyRoute.calls[0].status, 200)
  const body = JSON.parse(policyRoute.calls[0].body)
  assert.equal(body.total, 12)
  assert.equal(body.records.length, 2)
  assert.ok(body.records.some(row => row.id === policy.TARGET_ID))
  assert.equal(typeof policy.runPolicyRegression, 'function')
})
