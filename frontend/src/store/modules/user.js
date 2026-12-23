// 用户授权快照：只保存由 /api/auth/menus 派生出的角色与菜单，
// 不保存 accessToken、密码或过期时间。令牌的唯一来源仍是
// api/request.js 使用的 sessionStorage(sessionKey)。
export function createUserState() {
  return { role: '', menus: [], ready: false, epoch: 0 }
}

export function normalizeMenus(menus) {
  if (!Array.isArray(menus)) return []
  return menus
    .map(item => (typeof item === 'string' ? item : item && item.key))
    .filter(key => typeof key === 'string' && key)
}

export default {
  namespaced: true,
  state: createUserState,
  getters: {
    // 供组件只读判断，不改变请求层对令牌的唯一管理。
    isAdmin: state => state.role === 'ADMIN'
  },
  mutations: {
    setSession(state, session) {
      const role = session && typeof session.role === 'string' ? session.role : ''
      const menus = normalizeMenus(session && session.menus)
      const hadSession = state.ready
      const changed = hadSession && (state.role !== role || state.menus.join('\u0000') !== menus.join('\u0000'))
      if (changed) state.epoch += 1
      state.role = role
      state.menus = menus
      state.ready = true
    },
    clear(state) {
      if (state.ready || state.role || state.menus.length) state.epoch += 1
      state.role = ''
      state.menus = []
      state.ready = false
    }
  }
}
