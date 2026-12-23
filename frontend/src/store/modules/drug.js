export default {
  namespaced: true,
  state: () => ({ records: [], total: 0 }),
  mutations: {
    replace(state, { records, total }) {
      state.records = records
      state.total = total
    }
  }
}
