export default {
  namespaced: true,
  state: () => ({ records: [], total: 0, expanded: null }),
  mutations: {
    replace(state, { records, total }) {
      state.records = records
      state.total = total
      state.expanded = null
    },
    expand(state, id) { state.expanded = id }
  }
}
