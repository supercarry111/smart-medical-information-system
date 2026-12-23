const doctors = '/api/doctors'

function resource(id) {
  if (typeof id !== 'string' || !/^[1-9][0-9]*$/.test(id)) {
    throw new TypeError('医师主键须为十进制正整数字符串')
  }
  return doctors + '/' + id
}

// 只提交档案字段，账号角色和密码不随编辑请求写入。
function profile({ doctorNo, name, gender, phone, age, cityCode, title, department }) {
  return { doctorNo, name, gender, phone, age: age === '' ? null : age ?? null, cityCode, title, department }
}

export function identityApi(http) {
  return {
    login: ({ username, password }) => http.post('/api/auth/login', { username, password }),
    menus: () => http.get('/api/auth/menus'),
    page: ({ doctorNo, name, title, department, cityCode, page = 1, pageSize = 10 } = {}) =>
      http.get(doctors, { params: { doctorNo, name, title, department, cityCode, page, pageSize } }),
    detail: id => http.get(resource(id)),
    create: form => http.post(doctors, { ...profile(form), initialPassword: form.initialPassword }),
    update: (id, form) => http.put(resource(id), profile(form)),
    remove: id => http.delete(resource(id)),
    resetPassword: (id, newPassword) => http.post(resource(id) + '/password-reset', { newPassword })
  }
}
