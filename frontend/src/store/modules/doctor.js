const FILTER_KEYS = ['doctorNo', 'name', 'title', 'department', 'cityCode']
const PAGE_SIZES = [10, 20, 50, 100]

export function createDoctorState() {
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

function text(value) {
  return value === null || value === undefined ? '' : String(value).trim()
}

function pageNumber(value, fallback = 1) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 && number <= 2147483647 ? number : fallback
}

function pageSizeNumber(value, fallback = 10) {
  const number = Number(value)
  return PAGE_SIZES.includes(number) ? number : fallback
}

export default {
  namespaced: true,
  state: createDoctorState,
  getters: {
    totalPages: state => Math.max(1, Math.ceil((Number(state.total) || 0) / state.pageSize))
  },
  mutations: {
    setQuery(state, query = {}) {
      const next = {}
      let changed = false
      FILTER_KEYS.forEach(key => {
        const value = key === 'cityCode' ? text(query[key]) : text(query[key])
        if (state.filters[key] !== value) changed = true
        next[key] = value
      })
      const size = pageSizeNumber(query.pageSize, state.pageSize)
      if (size !== state.pageSize) changed = true
      state.filters = next
      state.pageSize = size
      state.page = changed ? 1 : pageNumber(query.page, state.page)
    },
    // 迁移用：模板不再直接改写 state.filters；变更筛选后回到第 1 页。
    setFilter(state, payload = {}) {
      const key = payload.key
      if (!FILTER_KEYS.includes(key)) return
      const value = text(payload.value)
      if (state.filters[key] === value) return
      state.filters = Object.assign({}, state.filters, { [key]: value })
      state.page = 1
    },
    setPage(state, page) {
      const next = Number(page)
      if (!Number.isInteger(next) || next < 1 || next > 2147483647) return
      state.page = next
    },
    setPageSize(state, size) {
      const next = Number(size)
      if (!PAGE_SIZES.includes(next) || next === state.pageSize) return
      state.pageSize = next
      state.page = 1
    },
    begin(state) {
      state.sequence += 1
      state.loading = true
      state.error = ''
    },
    replace(state, { records, total } = {}) {
      state.records = Array.isArray(records) ? records : []
      const number = Number(total)
      state.total = Number.isFinite(number) && number > 0 ? number : 0
      state.loaded = true
      state.error = ''
    },
    setLoading(state, loading) {
      state.loading = !!loading
    },
    setError(state, message) {
      state.error = typeof message === 'string' ? message : ''
      state.records = []
      state.total = 0
    },
    // 保留并递增 sequence，使切换账号前发出的旧响应继续被判为过期。
    reset(state) {
      const sequence = state.sequence + 1
      Object.assign(state, createDoctorState())
      state.sequence = sequence
    }
  }
}
