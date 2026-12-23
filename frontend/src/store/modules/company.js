export default {
  namespaced: true,
  state: () => ({ keyword: '', page: 1, records: [], total: 0, selected: null }),
  mutations: {
    filter(state, keyword) { state.keyword = keyword; state.page = 1 },
    replace(state, { records, total }) { state.records = records; state.total = total },
    select(state, id) { state.selected = id }
  }
}
