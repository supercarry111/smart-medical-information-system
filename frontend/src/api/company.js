import { http } from './request'

function resource(id) {
  if (typeof id !== 'string' || !/^[1-9][0-9]*$/.test(id)) throw new TypeError('公司编号须为十进制正整数字符串')
  return '/api/companies/' + id
}

export function companyApi(client = http) {
  const fields = form => ({
    companyName: form.companyName.trim(), phone: form.phone.trim(),
    address: form.address.trim(), introduction: form.introduction || ''
  })
  return {
    page: ({ keyword = '', page = 1, pageSize = 10 } = {}) => client.get('/api/companies', { params: { keyword, page, pageSize } }),
    create: form => client.post('/api/companies', fields(form)),
    update: (id, form) => client.put(resource(id), fields(form)),
    remove: id => client.delete(resource(id))
  }
}
