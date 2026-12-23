// C01–C05。由调用者传入带统一认证的 Axios 实例。B10 仍由 catalogApi 提供。
const root = '/api/sale-locations'

function resource(id) {
  if (typeof id !== 'string' || !/^[1-9][0-9]*$/.test(id)) {
    throw new TypeError('网点编号应为十进制正整数字符串')
  }
  return root + '/' + id
}

function payload({ pharmacyName, address, cityCode, phone, longitude, latitude }) {
  return { pharmacyName, address, cityCode, phone: phone?.trim() || null, longitude, latitude }
}

export function saleLocationApi(http) {
  return {
    page: ({ cityCode, keyword, page = 1, pageSize = 10 } = {}) =>
      http.get(root, { params: { cityCode, keyword, page, pageSize } }),
    detail: id => http.get(resource(id)),
    create: form => http.post(root, payload(form)),
    update: (id, form) => http.put(resource(id), payload(form)),
    remove: id => http.delete(resource(id))
  }
}
