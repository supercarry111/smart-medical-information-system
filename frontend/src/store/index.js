// 显式扩展名：既适配 Vite，也让 Node 原生 ESM 单元测试可直接导入。
import user from './modules/user.js'
import doctor from './modules/doctor.js'

export { user, doctor }

// 与现有 drug/material/marker/location 模块同形：namespaced + 工厂 state。
// 现有模块由入口以参数注入，store/index.js 不复制、不改写它们。
export function createStoreModules(extraModules = {}) {
  const extra = extraModules && typeof extraModules === 'object' ? extraModules : {}
  return Object.assign({}, extra, { user, doctor })
}

// 账号边界必须清掉的只是业务缓存；user/doctor 总由本文件提供。
export function cacheResetCommits(moduleKeys) {
  const keys = new Set(moduleKeys)
  const commits = []
  if (keys.has('doctor')) commits.push({ type: 'doctor/reset' })
  if (keys.has('drug')) commits.push({ type: 'drug/replace', payload: { records: [], total: 0 } })
  if (keys.has('material')) commits.push({ type: 'material/replace', payload: { records: [], total: 0 } })
  if (keys.has('marker')) commits.push({ type: 'marker/replace', payload: [] })
  if (keys.has('location')) {
    commits.push({ type: 'location/invalidate' })
    commits.push({ type: 'location/select', payload: null })
    commits.push({ type: 'location/query', payload: { cityCode: '', keyword: '', page: 1, pageSize: 10 } })
  }
  return commits
}

export function createRootModule(modules) {
  const resets = cacheResetCommits(Object.keys(modules))
  const clearCaches = commit => resets.forEach(({ type, payload }) => commit(type, payload))
  return {
    actions: {
      // 登录成功、刷新恢复成功时调用；同一会话重复调用也不会留下旧缓存。
      switchAccount({ commit }, session) {
        commit('user/setSession', session)
        clearCaches(commit)
      },
      signOut({ commit }) {
        commit('user/clear')
        clearCaches(commit)
      }
    }
  }
}

// 入口最小接入：createAppStore(Vuex, { drug: drugStore, material: materialStore, marker: markerStore, location: locationStore })
export function createAppStore(Vuex, extraModules = {}) {
  if (!Vuex || typeof Vuex.Store !== 'function') {
    throw new TypeError('createAppStore 需要传入 Vuex')
  }
  const modules = createStoreModules(extraModules)
  return new Vuex.Store(Object.assign({ modules }, createRootModule(modules)))
}
