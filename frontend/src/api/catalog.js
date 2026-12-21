// Inject the team's authenticated Axios instance. Paths include the /api prefix.
export function catalogApi(http) {
  const drugs = '/api/drugs'
  const materials = '/api/materials'
  function resource(path, id) {
    if (typeof id !== 'string' || !/^[1-9][0-9]*$/.test(id)) {
      throw new TypeError('请使用十进制字符串编号')
    }
    return path + '/' + id
  }
  function drugBody({ drugName, specification, price, companyId, insurancePolicyId }, file) {
    const data = new FormData()
    const fields = { drugName, specification, price, companyId, insurancePolicyId }
    data.append('drug', new Blob([JSON.stringify(fields)], { type: 'application/json' }))
    if (file) data.append('file', file)
    return data
  }
  return {
    drugs: params => http.get(drugs, { params }),
    drug: id => http.get(resource(drugs, id)),
    createDrug: (form, file) => http.post(drugs, drugBody(form, file)),
    editDrug: (id, form, file) => http.put(resource(drugs, id), drugBody(form, file)),
    deleteDrug: id => http.delete(resource(drugs, id)),
    materials: params => http.get(materials, { params }),
    createMaterial: ({ title, content }) => http.post(materials, { title, content }),
    editMaterial: (id, { title, content }) => http.put(resource(materials, id), { title, content }),
    deleteMaterial: id => http.delete(resource(materials, id)),
    markers: ({ cityCode, keyword } = {}) =>
      http.get('/api/sale-locations/markers', { params: { cityCode, keyword } })
  }
}
