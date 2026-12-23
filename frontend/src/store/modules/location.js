import { http } from '../../api/request'
import { saleLocationApi } from '../../api/saleLocation'
import { locationTarget } from '../../utils/routeParse'

export const locations = saleLocationApi(http)
const text = value => typeof value === 'string' ? value.trim() : ''
const pageNumber = value => Number.isInteger(+value) && +value > 0 && +value <= 2147483647 ? +value : 1

export default {
  namespaced: true,
  state: () => ({
    cityCode: '', keyword: '', page: 1, pageSize: 10, selectedId: null, sequence: 0
  }),
  mutations: {
    query(state, query) {
      const cityCode = text(query.cityCode)
      const keyword = text(query.keyword)
      if (state.cityCode !== cityCode || state.keyword !== keyword) state.selectedId = null
      state.cityCode = cityCode
      state.keyword = keyword
      state.page = pageNumber(query.page)
      state.pageSize = [10, 20, 50, 100].includes(+query.pageSize) ? +query.pageSize : 10
    },
    select(state, id) { state.selectedId = id },
    invalidate(state) { state.sequence++ }
  }
}

export function message(error) {
  return error.response?.data?.message || '请求失败，请稍后重试'
}

// 两个页面只共用 C01 和城市下拉框。地图请求由管理员页发起。
export const locationPage = {
  data: () => ({
    rows: [], total: 0, cities: [], cityError: '', busy: false, problem: '',
    draft: '', city: ''
  }),
  computed: {
    filters() { return this.$store.state.location },
    mapMode() { return this.$route.name === 'locationMap' }
  },
  created() {
    this.loadCities()
    this.readRoute()
  },
  watch: {
    '$route.fullPath': 'readRoute'
  },
  beforeDestroy() {
    this.$store.commit('location/invalidate')
    this.$store.commit('location/select', null)
  },
  methods: {
    async loadCities() {
      this.cityError = ''
      const cities = []
      try {
        for (let page = 1; ; page++) {
          const { data } = await http.get('/api/cities', { params: { page, pageSize: 100 } })
          cities.push(...data.records)
          if (!data.records.length || cities.length >= data.total) break
        }
        this.cities = cities
      } catch {
        this.cityError = '城市列表加载失败'
      }
    },
    readRoute() {
      if (!['locations', 'locationMap'].includes(this.$route.name)) return
      this.$store.commit('location/query', this.$route.query)
      this.city = this.filters.cityCode
      this.draft = this.filters.keyword
      this.load()
    },
    navigate(query, map = this.mapMode) {
      const target = locationTarget(map, query)
      if (this.$router.resolve(target).route.fullPath === this.$route.fullPath) return this.load()
      return this.$router.replace(target)
    },
    search() {
      this.$store.commit('location/select', null)
      return this.navigate({ ...this.filters, page: 1, cityCode: this.city, keyword: this.draft.trim() })
    },
    reset() {
      this.city = this.draft = ''
      return this.search()
    },
    turn(page) { return this.navigate({ ...this.filters, page }) },
    async load() {
      this.$store.commit('location/invalidate')
      const { sequence, cityCode, keyword, page, pageSize } = this.filters
      const query = { cityCode, keyword, page, pageSize }
      this.busy = true
      this.problem = ''
      this.rows = []
      const markers = this.loadMarkers?.(query)
      try {
        const { data } = await locations.page(query)
        if (sequence !== this.filters.sequence) return
        const last = Math.max(1, Math.ceil(data.total / pageSize))
        if (page > last) return this.turn(last)
        this.rows = data.records
        this.total = data.total
        if (markers) {
          const result = await markers
          if (sequence !== this.filters.sequence) return
          if (result.error) return this.fallback(result.error)
          this.points = result.points
        }
      } catch (error) {
        if (sequence !== this.filters.sequence) return
        this.total = 0
        this.problem = message(error)
      } finally {
        if (sequence === this.filters.sequence) this.busy = false
      }
    }
  }
}
