'use strict'

/*
 * A 组迁移自检：验证 doctor.js 迁移 mutation、会话重置与 DoctorList.vue 静态迁移形态。
 * 运行方式：
 *   1) 在 frontend 副本的根目录执行 git apply .../doctor-store-migration.patch；
 *   2) 把本文件复制到该副本的 frontend/tests/（与 src 同级）；
 *   3) 在 frontend/tests/ 执行 node doctor-migration-selfcheck.cjs
 *      也可设置 HUIYI_SRC 指向包含 store/modules/doctor.js 的 src 目录。
 * 限制：没有 vuex / vue 依赖，不能运行真实 Vuex store 或挂载组件；本脚本只验证纯 mutation 与源码形态。
 * 本沙箱 node --test 会因 child_process spawn EPERM 失败，直接用 node 运行本文件。
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const SRC = process.env.HUIYI_SRC ? path.resolve(process.env.HUIYI_SRC) : path.resolve(__dirname, '../src')
const DOCTOR_FILE = path.join(SRC, 'store/modules/doctor.js')
const STORE_INDEX_FILE = path.join(SRC, 'store/index.js')
const DOCTOR_LIST_FILE = path.join(SRC, 'views/identity/DoctorList.vue')

let modulesPromise
function loadModules() {
  if (!modulesPromise) {
    for (const file of [DOCTOR_FILE, STORE_INDEX_FILE, DOCTOR_LIST_FILE]) {
      if (!fs.existsSync(file)) {
        throw new Error('找不到 ' + file + '：请先把 doctor-store-migration.patch 应用到 frontend 副本，并在 frontend/tests 运行（或设置 HUIYI_SRC）')
      }
    }
    modulesPromise = Promise.all([
      import(pathToFileURL(DOCTOR_FILE).href),
      import(pathToFileURL(STORE_INDEX_FILE).href)
    ]).then(([doctorNamespace, index]) => ({
      doctor: doctorNamespace.default,
      createDoctorState: doctorNamespace.createDoctorState,
      index
    }))
  }
  return modulesPromise
}

function emptyState() {
  return {
    records: [],
    total: 0,
    page: 1,
    pageSize: 10,
    filters: { doctorNo: '', name: '', title: '', department: '', cityCode: '' },
    loading: false,
    error: '',
    loaded: false,
    sequence: 0
  }
}

test('doctor 模块：工厂初始状态、过滤/分页 mutation 与边界校验', async () => {
  const { doctor, createDoctorState } = await loadModules()
  const state = createDoctorState()
  assert.deepEqual(state, emptyState())
  assert.deepEqual(createDoctorState(), emptyState())

  // 工厂必须每次返回全新对象，避免模块间/测试间共享引用。
  const other = createDoctorState()
  other.filters.name = '外部修改'
  assert.equal(state.filters.name, '')
  assert.notEqual(state.filters, other.filters)

  doctor.mutations.setQuery(state, {
    doctorNo: ' D001 ',
    name: ' 张 ',
    title: ' 主任医师 ',
    department: ' 内科 ',
    cityCode: ' 210100 ',
    pageSize: '20',
    page: 5
  })
  assert.deepEqual(state.filters, { doctorNo: 'D001', name: '张', title: '主任医师', department: '内科', cityCode: '210100' })
  assert.equal(state.pageSize, 20)
  assert.equal(state.page, 1, '筛选/每页条数变化后应回到第 1 页')

  // setPage / setFilter / setPageSize 是本次迁移新增的写入口。
  doctor.mutations.setPage(state, 3)
  assert.equal(state.page, 3)
  for (const invalid of [0, -1, 1.5, 'abc', 2147483648, null]) {
    doctor.mutations.setPage(state, invalid)
    assert.equal(state.page, 3, '非法页码应被忽略：' + String(invalid))
  }
  doctor.mutations.setPage(state, '2')
  assert.equal(state.page, 2)

  const oldFilters = state.filters
  doctor.mutations.setFilter(state, { key: 'name', value: '  李四  ' })
  assert.equal(state.filters.name, '李四')
  assert.equal(state.page, 1, '筛选变化后回到第 1 页')
  assert.notEqual(state.filters, oldFilters, '应替换 filters 对象，保持不可变更新语义')
  assert.equal(state.filters.doctorNo, 'D001', '只变更目标字段，其他筛选保留')

  doctor.mutations.setPage(state, 2)
  doctor.mutations.setFilter(state, { key: 'name', value: '李四' })
  assert.equal(state.page, 2, '值未变化时不应重置页码')
  doctor.mutations.setFilter(state, { key: 'unknown', value: 'x' })
  assert.equal(state.filters.unknown, undefined, '未知筛选键必须忽略')
  doctor.mutations.setFilter(state, { key: 'cityCode', value: null })
  assert.equal(state.filters.cityCode, '')

  doctor.mutations.setPageSize(state, '50')
  assert.equal(state.pageSize, 50)
  assert.equal(state.page, 1)
  doctor.mutations.setPage(state, 2)
  doctor.mutations.setPageSize(state, 30)
  assert.equal(state.pageSize, 50, '非法每页条数应忽略')
  assert.equal(state.page, 2, '非法每页条数不应改动页码')
  doctor.mutations.setPageSize(state, 50)
  assert.equal(state.page, 2, '每页条数未变化时不重置页码')
  doctor.mutations.setPageSize(state, 10)
  assert.equal(state.pageSize, 10)
  assert.equal(state.page, 1)
})

test('doctor 模块：begin/replace/setError/setLoading 与过期响应令牌', async () => {
  const { doctor, createDoctorState } = await loadModules()
  const state = createDoctorState()

  doctor.mutations.begin(state)
  const token1 = state.sequence
  assert.equal(token1, 1)
  assert.equal(state.loading, true)
  assert.equal(state.error, '')
  assert.equal(state.loaded, false)

  // 第二次 begin 使旧请求令牌失效（组件将 token !== state.sequence 视为过期）。
  doctor.mutations.setError(state, '旧错误')
  doctor.mutations.begin(state)
  const token2 = state.sequence
  assert.equal(token2, 2)
  assert.equal(state.error, '')
  assert.notEqual(token1, token2)

  doctor.mutations.replace(state, { records: [{ id: '1' }, { id: '2' }], total: '3' })
  assert.equal(state.records.length, 2)
  assert.equal(state.total, 3)
  assert.equal(state.loaded, true)
  assert.equal(state.error, '')
  doctor.mutations.setLoading(state, false)
  assert.equal(state.loading, false)

  doctor.mutations.setLoading(state, 1)
  assert.equal(state.loading, true)
  doctor.mutations.setError(state, '加载医师列表失败')
  assert.equal(state.error, '加载医师列表失败')
  assert.deepEqual(state.records, [])
  assert.equal(state.total, 0)
  doctor.mutations.setError(state, null)
  assert.equal(state.error, '')

  doctor.mutations.replace(state, { records: 'not-array', total: -5 })
  assert.deepEqual(state.records, [])
  assert.equal(state.total, 0)
  doctor.mutations.replace(state, { records: [], total: 12 })
  assert.equal(state.total, 12)

  const getter = doctor.getters.totalPages
  assert.equal(getter({ total: 0, pageSize: 10 }), 1)
  assert.equal(getter({ total: 21, pageSize: 10 }), 3)
  assert.equal(getter({ total: '21', pageSize: 20 }), 2)
  assert.equal(getter({ total: 0, pageSize: 20 }), 1)
})

test('doctor 模块：reset 清空状态且保留递增 sequence，使旧请求继续过期', async () => {
  const { doctor, createDoctorState } = await loadModules()
  const state = createDoctorState()
  doctor.mutations.setQuery(state, { doctorNo: 'D1', name: '张', pageSize: 20, page: 2 })
  doctor.mutations.begin(state)
  doctor.mutations.replace(state, { records: [{ id: '1' }], total: 1 })
  const before = state.sequence

  doctor.mutations.reset(state)
  assert.deepEqual(state, Object.assign(emptyState(), { sequence: before + 1 }))
  assert.equal(state.sequence, before + 1)
  assert.equal(state.loading, false)
  assert.equal(state.loaded, false)
  assert.deepEqual(state.filters, { doctorNo: '', name: '', title: '', department: '', cityCode: '' })
})

test('store 公共入口：doctor 模块注册、缓存清理与切账号/退出动作（无需 Vuex 依赖）', async () => {
  const { doctor, createDoctorState, index } = await loadModules()
  const { createStoreModules, cacheResetCommits, createRootModule, createAppStore } = index

  const modules = createStoreModules({ fake: { namespaced: true } })
  assert.equal(modules.doctor, doctor, 'createStoreModules 应注册本次迁移的 doctor 模块')
  assert.ok(modules.user)
  assert.ok(modules.fake)

  const commits = cacheResetCommits(['doctor', 'drug', 'material', 'marker', 'location', 'not-a-module'])
  const types = commits.map(item => item.type)
  assert.ok(types.includes('doctor/reset'))
  assert.ok(types.includes('drug/replace'))
  assert.ok(types.includes('material/replace'))
  assert.ok(types.includes('marker/replace'))
  assert.ok(types.includes('location/invalidate'))
  assert.ok(types.includes('location/select'))
  assert.ok(types.includes('location/query'))
  assert.equal(types.filter(type => type === 'doctor/reset').length, 1, 'doctor/reset 只应提交一次')
  assert.ok(!types.some(type => type.includes('not-a-module')))
  assert.deepEqual(commits.find(item => item.type === 'location/query').payload,
    { cityCode: '', keyword: '', page: 1, pageSize: 10 })

  const root = createRootModule(modules)
  assert.equal(typeof root.actions.switchAccount, 'function')
  assert.equal(typeof root.actions.signOut, 'function')

  // 用真实 doctor 状态承接 doctor/reset，确认切换账号/退出确实会清列表并推进 sequence。
  const state = createDoctorState()
  doctor.mutations.setQuery(state, { name: '张', page: 2 })
  doctor.mutations.begin(state)
  doctor.mutations.replace(state, { records: [{ id: '1' }], total: 1 })
  const before = state.sequence

  const switchCommits = []
  root.actions.switchAccount({
    commit(type, payload) {
      switchCommits.push(type)
      if (type === 'doctor/reset') doctor.mutations.reset(state, payload)
    }
  }, { role: 'ADMIN', menus: ['dashboard', 'cities'] })
  assert.equal(switchCommits[0], 'user/setSession')
  assert.ok(switchCommits.includes('doctor/reset'))
  assert.deepEqual(state, Object.assign(emptyState(), { sequence: before + 1 }))

  doctor.mutations.setQuery(state, { name: '李', page: 2 })
  doctor.mutations.begin(state)
  doctor.mutations.replace(state, { records: [{ id: '2' }], total: 1 })
  const beforeSignOut = state.sequence
  const signOutCommits = []
  root.actions.signOut({
    commit(type, payload) {
      signOutCommits.push(type)
      if (type === 'doctor/reset') doctor.mutations.reset(state, payload)
    }
  })
  assert.equal(signOutCommits[0], 'user/clear')
  assert.ok(signOutCommits.includes('doctor/reset'))
  assert.deepEqual(state, Object.assign(emptyState(), { sequence: beforeSignOut + 1 }))

  class FakeVuexStore {
    constructor(options) {
      this.options = options
    }
  }
  const fakeStore = createAppStore({ Store: FakeVuexStore }, { drug: { namespaced: true } })
  assert.ok(fakeStore instanceof FakeVuexStore)
  assert.equal(fakeStore.options.modules.doctor, doctor)
  assert.equal(typeof fakeStore.options.actions.switchAccount, 'function')
  assert.equal(typeof fakeStore.options.actions.signOut, 'function')
  assert.throws(() => createAppStore(null), /Vuex/)
})

test('DoctorList.vue 迁移静态核对：列表状态只从 doctor 模块读取，无本地副本/令牌', async () => {
  const { doctor } = await loadModules()
  const source = fs.readFileSync(DOCTOR_LIST_FILE, 'utf8')

  // 迁移后的 doctor 模块必须提供这些写入口。
  for (const mutation of ['setFilter', 'setPage', 'setPageSize', 'begin', 'replace', 'setError', 'setLoading', 'reset']) {
    assert.equal(typeof doctor.mutations[mutation], 'function', 'doctor.js 缺少 mutation ' + mutation)
  }

  for (const needle of [
    "import { mapState, mapGetters } from 'vuex';",
    "...mapState('doctor', {",
    "...mapGetters('doctor', ['totalPages'])",
    "doctor/setFilter",
    "doctor/setQuery",
    "doctor/setPage",
    "doctor/setPageSize",
    "doctor/begin",
    "doctor/replace",
    "doctor/setError",
    "doctor/setLoading",
    "this.$store.state.doctor.sequence",
    "this.$store.state.doctor"
  ]) {
    assert.ok(source.includes(needle), 'DoctorList.vue 缺少迁移片段：' + needle)
  }

  for (const forbidden of [
    'requestSeq',
    'v-model="filters.',
    'v-model.number="pageSize"',
    'this.records =',
    'this.total =',
    'this.page =',
    'this.pageSize =',
    'this.filters =',
    'this.filters.title =',
    "listError: ''",
    "filters: {",
    'page: 1,',
    'pageSize: 10,'
  ]) {
    assert.ok(!source.includes(forbidden), 'DoctorList.vue 仍存在本地状态或旧写法：' + forbidden)
  }

  // 模板里对 store 的写入只能通过 mutation/commit，不允许直接改 state。
  assert.ok(!/this\.\$store\.state\.doctor\.(filters|page|pageSize|records|total|loading|error)\s*=/.test(source))
  assert.ok(!/this\.\$store\.state\.doctor\.filters\[[^\]]+\]\s*=/.test(source))
})
