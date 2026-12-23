export default {
  namespaced: true,
  state: () => ({ snapshot: null }),
  mutations: {
    replace(state, snapshot) { state.snapshot = snapshot },
    clear(state) { state.snapshot = null }
  }
}
