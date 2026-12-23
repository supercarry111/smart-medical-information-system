import { http } from './request'

export const sources = Object.freeze({
  companyPolicy: { menu:'companyPolicies', url:'/api/company-policies',
    label:'公司政策', categories:['价格政策','合作政策','返利政策','其他'] },
  insurancePolicy: { menu:'medicalPolicies', url:'/api/insurance-policies',
    label:'医保政策', categories:['甲类','乙类','丙类','自费'] }
})

export async function queryPolicy(source, params, signal) {
  if (!Object.prototype.hasOwnProperty.call(sources, source)) throw new Error('未知政策来源')
  const { data } = await http.get(sources[source].url, { params, signal })
  if (!Array.isArray(data.records) || !Number.isSafeInteger(data.total) || data.total < 0 ||
      data.records.some(row => typeof row.id !== 'string' || !row.id)) {
    throw new Error('政策响应格式不正确')
  }
  return data
}
