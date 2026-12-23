/* 运行：在含 package.json(type=module) 的 frontend 目录执行 node --test tests/store.test.cjs */
const test = require('node:test')
const assert = require('node:assert/strict')

const load = () => Promise.all([
  import('../src/store/modules/user.js'),
  import('../src/store/modules/doctor.js'),
  import('../src/store/index.js')
])

function plain(value) {
  return JSON.parse(JSON.stringify(value))
}

test('模块为 namespaced，state 为工厂且每次返回独立对象', async () => {
  const [{ default: user }, { default: doctor }] = await load()
  assert.equal(user.namespaced, true)
  assert.equal(doctor.namespaced, true)
  const a = doctor.state()
  const b = doctor.state()
  a.filters.title = '医师'
  a.records.push({ id: '1' })
  assert.equal(b.filters.title, '')
  assert.equal(b.records.length, 0)
  const ua = user.state()
  const ub = user.state()
  ua.menus.push('doctors')
  assert.equal(ub.menus.length, 0)
})

test('user：只收角色与菜单，不存令牌/密码；会话变化才递增 epoch', async () => {
  const [{ default: user }] = await load()
  const state = user.state()
  assert.deepEqual(Object.keys(state).sort(), ['epoch', 'menus', 'ready', 'role'])
  user.mutations.setSession(state, { role: 'ADMIN', menus: ['dashboard', 'doctors'], accessToken: 'should-not-be-stored' })
  assert.equal(state.role, 'ADMIN')
  assert.deepEqual(state.menus, ['dashboard', 'doctors'])
  assert.equal(state.ready, true)
  assert.equal(state.epoch, 0)
  assert.equal('accessToken' in state, false)
  assert.equal(JSON.stringify(state).includes('should-not-be-stored'), false)

  user.mutations.setSession(state, { role: 'ADMIN', menus: ['dashboard', 'doctors'] })
  assert.equal(state.epoch, 0, '同角色同菜单不视为切换账号')

  user.mutations.setSession(state, { role: 'DOCTOR', menus: [{ key: 'drugs' }, { key: 'locations' }] })
  assert.equal(state.role, 'DOCTOR')
  assert.deepEqual(state.menus, ['drugs', 'locations'])
  assert.equal(state.epoch, 1)

  user.mutations.clear(state)
  assert.equal(state.role, '')
  assert.deepEqual(state.menus, [])
  assert.equal(state.ready, false)
  assert.equal(state.epoch, 2)
  user.mutations.clear(state)
  assert.equal(state.epoch, 2, '已清空时再次清空不再递增 epoch')
})

test('doctor：筛选、分页、加载/错误与 reset 序列号', async () => {
  const [, { default: doctor }] = await load()
  const state = doctor.state()
  doctor.mutations.setQuery(state, { title: ' 医师 ', cityCode: ' 210100 ', page: '2', pageSize: '20' })
  assert.equal(state.filters.title, '医师')
  assert.equal(state.filters.cityCode, '210100')
  assert.equal(state.pageSize, 20)
  assert.equal(state.page, 1, '筛选变化时回到第一页')

  doctor.mutations.setQuery(state, { title: '医师', cityCode: '210100', page: '2', pageSize: '20' })
  assert.equal(state.page, 2, '筛选未变时允许翻页')
  doctor.mutations.setQuery(state, { title: '医师', cityCode: '210100', page: '9999999999', pageSize: '7' })
  assert.equal(state.page, 2, '非法页码忽略')
  assert.equal(state.pageSize, 20, '非法 pageSize 保持原值')

  doctor.mutations.begin(state)
  assert.equal(state.sequence, 1)
  assert.equal(state.loading, true)
  doctor.mutations.replace(state, { records: [{ id: '9007199254740993' }], total: '25' })
  assert.equal(state.loaded, true)
  assert.equal(state.total, 25)
  assert.equal(doctor.getters.totalPages(state), 2)
  doctor.mutations.setLoading(state, false)
  assert.equal(state.loading, false)

  doctor.mutations.setError(state, '加载医师列表失败')
  assert.equal(state.error, '加载医师列表失败')
  assert.equal(state.records.length, 0)
  assert.equal(state.total, 0)

  doctor.mutations.reset(state)
  assert.equal(state.records.length, 0)
  assert.equal(state.total, 0)
  assert.equal(state.page, 1)
  assert.equal(state.pageSize, 10)
  assert.equal(state.loading, false)
  assert.equal(state.sequence, 2, 'reset 后旧请求序列号失效')
})

test('createStoreModules：注册 user/doctor，保留现有模块且不让外部覆盖内置模块', async () => {
  const [, , { createStoreModules }] = await load()
  const drug = { namespaced: true, state: () => ({}), mutations: {} }
  const modules = createStoreModules({ drug, user: { namespaced: false } })
  assert.deepEqual(Object.keys(modules).sort(), ['doctor', 'drug', 'user'])
  assert.equal(modules.user.namespaced, true)
  assert.equal(modules.doctor.namespaced, true)
  assert.equal(modules.drug, drug)
})

test('switchAccount 清空全部现有业务缓存，signOut 清会话并清缓存', async () => {
  const [, , { createStoreModules, createRootModule, cacheResetCommits }] = await load()
  const modules = createStoreModules({
    drug: { namespaced: true, state: () => ({}), mutations: {} },
    material: { namespaced: true, state: () => ({}), mutations: {} },
    marker: { namespaced: true, state: () => ({}), mutations: {} },
    location: { namespaced: true, state: () => ({}), mutations: {} }
  })
  const root = createRootModule(modules)
  const commits = []
  const context = { commit: (type, payload) => commits.push([type, payload]) }
  root.actions.switchAccount(context, { role: 'ADMIN', menus: ['doctors'] })
  assert.deepEqual(commits[0], ['user/setSession', { role: 'ADMIN', menus: ['doctors'] }])
  assert.deepEqual(commits.slice(1).map(item => item[0]), [
    'doctor/reset', 'drug/replace', 'material/replace', 'marker/replace',
    'location/invalidate', 'location/select', 'location/query'
  ])
  assert.deepEqual(commits.find(item => item[0] === 'drug/replace')[1], { records: [], total: 0 })
  assert.deepEqual(commits.find(item => item[0] === 'material/replace')[1], { records: [], total: 0 })
  assert.deepEqual(commits.find(item => item[0] === 'marker/replace')[1], [])
  assert.equal(commits.some(item => item[0] === 'user/setSession' && JSON.stringify(item[1]).includes('accessToken')), false)

  commits.length = 0
  root.actions.signOut(context)
  assert.deepEqual(commits[0], ['user/clear', undefined])
  assert.equal(commits.filter(item => item[0] === 'doctor/reset').length, 1)

  // 只注册部分模块时不提交不存在的 mutation。
  const onlyUserDoctor = createStoreModules({})
  const resets = cacheResetCommits(Object.keys(onlyUserDoctor))
  assert.deepEqual(resets.map(item => item.type), ['doctor/reset'])
})

test('createAppStore：按现有模块注册，入口只需传入 Vuex 与既有模块', async () => {
  const [, , { createAppStore }] = await load()
  let received = null
  class FakeStore {
    constructor(options) {
      received = options
      this.options = options
    }
  }
  const drug = { namespaced: true, state: () => ({}), mutations: {} }
  const store = createAppStore({ Store: FakeStore }, { drug })
  assert.ok(store instanceof FakeStore)
  assert.deepEqual(Object.keys(received.modules).sort(), ['doctor', 'drug', 'user'])
  assert.equal(typeof received.actions.switchAccount, 'function')
  assert.equal(typeof received.actions.signOut, 'function')
  assert.throws(() => createAppStore(null), TypeError)
})

test('缓存结构不含凭据：doctor 与 user 状态键检查', async () => {
  const [{ default: user }, { default: doctor }] = await load()
  const userKeys = Object.keys(plain(user.state()))
  const doctorKeys = Object.keys(plain(doctor.state()))
  for (const key of ['token', 'accessToken', 'password', 'initialPassword', 'Authorization']) {
    assert.equal(userKeys.includes(key), false)
    assert.equal(doctorKeys.includes(key), false)
  }
})
