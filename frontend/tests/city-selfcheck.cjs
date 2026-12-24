'use strict'

/*
 * 城市专项测试的纯 Node 自检。
 * 不依赖 playwright / vite / 浏览器：用假 page/route 验证：
 * - 拦截只看 pathname，不误拦 /src/api/*；
 * - 分页、前导零、长度边界、重复代码、403/409/404/204、断网/超时、延迟旧响应快照；
 * - runCityRegression 导出可注入接口。
 * 这不替代真实浏览器回归（浏览器场景未执行）。
 */

const test = require('node:test')
const assert = require('node:assert/strict')

const city = require('./city-regression.cjs')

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

const adminAuth = { authorization: 'Bearer mock-admin-token', 'content-type': 'application/json' }
const doctorAuth = { authorization: 'Bearer mock-doctor-token', 'content-type': 'application/json' }

test('pathname 判定：只拦截 /api 与 /api/，不拦截 /src/api、/apiary', () => {
  assert.equal(city.isApiPath('/api'), true)
  assert.equal(city.isApiPath('/api/cities'), true)
  assert.equal(city.isApiPath('/src/api/request.js'), false)
  assert.equal(city.isApiPath('/apiary/cities'), false)
  assert.equal(city.isApiPath('/x/api/cities'), false)
  assert.equal(city.apiPathname('http://127.0.0.1:5173/api/cities?x=1'), '/api/cities')
  assert.equal(city.apiPathname('/src/api/cities?x=1'), '/src/api/cities')
})

test('登录 mock、角色菜单与无令牌/无权限', async () => {
  const backend = city.createCityBackend()
  const login = await backend.handle({
    method: 'POST', pathname: '/api/auth/login', query: new URLSearchParams(),
    body: { username: 'mock-admin', password: 'mock-admin-pass' }, authorization: ''
  })
  assert.equal(login.status, 200)
  assert.equal(login.body.accessToken, 'mock-admin-token')

  const bad = await backend.handle({
    method: 'POST', pathname: '/api/auth/login', query: new URLSearchParams(),
    body: { username: 'mock-admin', password: 'wrong' }, authorization: ''
  })
  assert.equal(bad.status, 401)

  const menus = await backend.handle({
    method: 'GET', pathname: '/api/auth/menus', query: new URLSearchParams(),
    body: null, authorization: 'Bearer mock-admin-token'
  })
  assert.equal(menus.status, 200)
  assert.equal(menus.body.role, 'ADMIN')
  assert.deepEqual(menus.body.menus, [...city.ALL_MENUS])

  const doctorMenus = await backend.handle({
    method: 'GET', pathname: '/api/auth/menus', query: new URLSearchParams(),
    body: null, authorization: 'Bearer mock-doctor-token'
  })
  assert.equal(doctorMenus.body.role, 'DOCTOR')
  assert.deepEqual(doctorMenus.body.menus, ['drugs', 'locations', 'cities'])

  const noAuth = await backend.handle({
    method: 'GET', pathname: '/api/cities', query: new URLSearchParams(), body: null, authorization: ''
  })
  assert.equal(noAuth.status, 401)

  const doctorPost = await backend.handle({
    method: 'POST', pathname: '/api/cities', query: new URLSearchParams(),
    body: { cityCode: '009999', cityName: '医生不能建', remark: '' },
    authorization: 'Bearer mock-doctor-token'
  })
  assert.equal(doctorPost.status, 403)
  assert.equal(backend.rows().some(row => row.cityCode === '009999'), false)
})

test('城市查询：分页、关键字、前导零保留字符串', async () => {
  const backend = city.createCityBackend()
  const get = (keyword, page, pageSize, authorization = 'Bearer mock-admin-token') => backend.handle({
    method: 'GET', pathname: '/api/cities',
    query: new URLSearchParams({ keyword: keyword || '', page: String(page), pageSize: String(pageSize || 10) }),
    body: null, authorization
  })

  const all = await get('', 1, 10)
  assert.equal(all.status, 200)
  assert.equal(all.body.total, 14)
  assert.equal(all.body.records.length, 10)
  const allPage2 = await get('', 2, 10)
  assert.equal(allPage2.body.records.length, 4)

  const paged = await get('分页', 1, 10)
  assert.equal(paged.body.total, 12)
  assert.equal(paged.body.records.length, 10)
  const paged2 = await get('分页', 2, 10)
  assert.equal(paged2.body.records.length, 2)
  assert.equal(paged2.body.records[0].cityName, '分页城11')

  const leading = await get('00123', 1, 10)
  assert.equal(leading.body.records.length, 1)
  assert.equal(leading.body.records[0].cityCode, '00123')
  assert.equal(typeof leading.body.records[0].cityCode, 'string')

  const badSize = await get('', 1, 101)
  assert.equal(badSize.status, 400)
  const badPage = await get('', 0, 10)
  assert.equal(badPage.status, 400)
})

test('城市写入：长度边界、前导零、重复代码、引用删除 409、404、204', async () => {
  const backend = city.createCityBackend()
  const post = (body, authorization = 'Bearer mock-admin-token') => backend.handle({
    method: 'POST', pathname: '/api/cities', query: new URLSearchParams(), body, authorization
  })
  const del = (code, authorization = 'Bearer mock-admin-token') => backend.handle({
    method: 'DELETE', pathname: `/api/cities/${code}`, query: new URLSearchParams(), body: null, authorization
  })

  assert.equal((await post({ cityCode: '000321', cityName: '前导零新建城', remark: '保留 000321' })).status, 201)
  assert.ok(backend.rows().some(row => row.cityCode === '000321'))
  assert.equal((await post({ cityCode: '000321', cityName: '再来一次' })).status, 409)
  assert.equal((await post({ cityCode: '1234567890123', cityName: '超界' })).status, 400)
  assert.equal((await post({ cityCode: '123', cityName: '名'.repeat(81) })).status, 400)
  assert.equal((await post({ cityCode: '123', cityName: '长度备注', remark: '注'.repeat(256) })).status, 400)
  assert.equal((await post({ cityCode: '', cityName: '空代码' })).status, 400)
  assert.equal((await post({ cityCode: '123', cityName: '   ' })).status, 400)

  const boundary = await post({
    cityCode: '123456789012',
    cityName: '名'.repeat(80),
    remark: '注'.repeat(255)
  })
  assert.equal(boundary.status, 201)
  assert.ok(backend.rows().some(row => row.cityCode === '123456789012'))

  assert.equal((await del('210100')).status, 409)
  assert.equal((await del('999999')).status, 404)
  assert.equal((await del('abc')).status, 400)
  assert.equal((await del('000321', 'Bearer mock-doctor-token')).status, 403)

  const remove = await del('000321')
  assert.equal(remove.status, 204)
  assert.equal(backend.rows().some(row => row.cityCode === '000321'), false)
})

test('failNext：断网/超时只消费一次，返回 abort mode', async () => {
  const backend = city.createCityBackend()
  backend.failNext('GET', '/api/cities', 'internetdisconnected')
  backend.failNext('POST', '/api/cities', 'timedout')

  const first = await backend.handle({
    method: 'GET', pathname: '/api/cities', query: new URLSearchParams({ keyword: '', page: '1', pageSize: '10' }),
    body: null, authorization: 'Bearer mock-admin-token'
  })
  assert.equal(first.kind, 'abort')
  assert.equal(first.mode, 'internetdisconnected')

  const second = await backend.handle({
    method: 'GET', pathname: '/api/cities', query: new URLSearchParams({ keyword: '', page: '1', pageSize: '10' }),
    body: null, authorization: 'Bearer mock-admin-token'
  })
  assert.equal(second.kind, 'json')
  assert.equal(second.status, 200)

  const post = await backend.handle({
    method: 'POST', pathname: '/api/cities', query: new URLSearchParams(),
    body: { cityCode: '000999', cityName: '超时未保存城', remark: '' },
    authorization: 'Bearer mock-admin-token'
  })
  assert.equal(post.kind, 'abort')
  assert.equal(post.mode, 'timedout')
  assert.equal(backend.rows().some(row => row.cityCode === '000999'), false)
})

test('延迟旧响应：挂起期间的新写入不会改变旧请求已取得的快照', async () => {
  const backend = city.createCityBackend()
  const gate = backend.hold('慢查询')
  const slowQuery = backend.handle({
    method: 'GET', pathname: '/api/cities', query: new URLSearchParams({ keyword: '慢查询', page: '1', pageSize: '10' }),
    body: null, authorization: 'Bearer mock-admin-token'
  })
  await gate.waitForRequest(1000)
  assert.equal(backend.callsTo('GET', '/api/cities').length, 1)

  await backend.handle({
    method: 'POST', pathname: '/api/cities', query: new URLSearchParams(),
    body: { cityCode: '000777', cityName: '慢查询新建城', remark: '' },
    authorization: 'Bearer mock-admin-token'
  })
  const fastQuery = await backend.handle({
    method: 'GET', pathname: '/api/cities', query: new URLSearchParams({ keyword: '000777', page: '1', pageSize: '10' }),
    body: null, authorization: 'Bearer mock-admin-token'
  })
  assert.equal(fastQuery.status, 200)
  assert.equal(fastQuery.body.total, 1)
  assert.equal(fastQuery.body.records[0].cityCode, '000777')

  gate.release()
  const slowResult = await slowQuery
  assert.equal(slowResult.status, 200)
  assert.equal(slowResult.body.total, 0)
  assert.deepEqual(slowResult.body.records, [])
})

test('page.route：/src/api 源码请求 continue，未匹配 /api 返回 404，不落到真实后端', async () => {
  const backend = city.createCityBackend()
  const page = makeFakePage()
  await city.installCityMocks(page, backend)
  assert.equal(page.routes.length, 1)
  const handler = page.routes[0].handler

  const sourceReq = makeRequest({ url: 'http://127.0.0.1:5173/src/api/request.js?t=1' })
  const sourceRoute = makeRoute(sourceReq)
  await handler(sourceRoute)
  assert.equal(sourceRoute.calls.length, 1)
  assert.equal(sourceRoute.calls[0].kind, 'continue')
  assert.equal(backend.calls.length, 0)

  const unknownReq = makeRequest({ url: 'http://127.0.0.1:5173/api/not-exist', headers: adminAuth })
  const unknownRoute = makeRoute(unknownReq)
  await handler(unknownRoute)
  assert.equal(unknownRoute.calls.length, 1)
  assert.equal(unknownRoute.calls[0].kind, 'fulfill')
  assert.equal(unknownRoute.calls[0].status, 404)

  const corsLikeReq = makeRequest({ url: 'http://127.0.0.1:5173/medical/api/cities' })
  const corsLikeRoute = makeRoute(corsLikeReq)
  await handler(corsLikeRoute)
  assert.equal(corsLikeRoute.calls[0].kind, 'continue')
})

test('page.route：mock 响应、POST 写回、204 空响应与 abort 透传', async () => {
  const backend = city.createCityBackend()
  const page = makeFakePage()
  await city.installCityMocks(page, backend)
  const handler = page.routes[0].handler

  const getReq = makeRequest({
    url: 'http://127.0.0.1:5173/api/cities?keyword=00123&page=1&pageSize=10',
    headers: adminAuth
  })
  const getRoute = makeRoute(getReq)
  await handler(getRoute)
  assert.equal(getRoute.calls[0].status, 200)
  const body = JSON.parse(getRoute.calls[0].body)
  assert.equal(body.total, 1)
  assert.equal(body.records[0].cityCode, '00123')

  const postReq = makeRequest({
    url: 'http://127.0.0.1:5173/api/cities',
    method: 'POST',
    headers: adminAuth,
    body: { cityCode: '000321', cityName: '前导零新建城', remark: '' }
  })
  const postRoute = makeRoute(postReq)
  await handler(postRoute)
  assert.equal(postRoute.calls[0].status, 201)

  const delReq = makeRequest({
    url: 'http://127.0.0.1:5173/api/cities/000321',
    method: 'DELETE',
    headers: adminAuth
  })
  const delRoute = makeRoute(delReq)
  await handler(delRoute)
  assert.equal(delRoute.calls[0].status, 204)
  assert.equal(delRoute.calls[0].body, '')

  backend.failNext('GET', '/api/cities', 'internetdisconnected')
  const failRoute = makeRoute(makeRequest({ url: 'http://127.0.0.1:5173/api/cities', headers: adminAuth }))
  await handler(failRoute)
  assert.equal(failRoute.calls[0].kind, 'abort')
  assert.equal(failRoute.calls[0].mode, 'internetdisconnected')

  assert.equal(typeof city.runCityRegression, 'function')
})

test('自检里使用的 mock 凭据均为明显占位值，不会输出到断言消息', () => {
  assert.equal(city.MOCK_ACCOUNTS.admin.username, 'mock-admin')
  assert.equal(city.MOCK_ACCOUNTS.doctor.username, 'mock-doctor')
})
