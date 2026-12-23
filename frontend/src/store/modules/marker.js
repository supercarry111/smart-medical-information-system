export default {
  namespaced: true,
  state: () => ({ points: [] }),
  mutations: {
    replace(state, points) { state.points = points }
  }
}
