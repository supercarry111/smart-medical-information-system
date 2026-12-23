/*
 * 仅验证 doctor-regression.cjs 使用的内存模拟后端（非 UI 回归）。
 * 运行：node tests/doctor-mock.test.cjs
 */
'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { createMockDoctorApi, isPasswordValid } = require('./doctor-regression.cjs')

function req(method, path, query = {}, body = {}) {
  return { method, path, query, body }
}

test('模拟查询：分页、职称筛选、总数', async () => {
  const api = createMockDoctorApi()
  const first = await api.handle(req('GET', '/api/doctors', { page: '1', pageSize: '10' }))
  assert.equal(first.status, 200)
  assert.equal(first.body.total, 23)
  assert.equal(first.body.records.length, 10)

  const second = await api.handle(req('GET', '/api/doctors', { page: '3', pageSize: '10' }))
  assert.equal(second.body.records.length, 3)

  const filtered = await api.handle(req('GET', '/api/doctors', { title: '主任医师', page: '1', pageSize: '10' }))
  assert.equal(filtered.body.total, 5)
  assert.ok(filtered.body.records.every(row => row.title === '主任医师'))
})

test('模拟接口：登录、菜单、城市', async () => {
  const api = createMockDoctorApi()
  assert.equal((await api.handle(req('POST', '/api/auth/login', {}, { username: 'x', password: 'y' }))).status, 200)
  assert.equal((await api.handle(req('POST', '/api/auth/login', {}, { username: 'x' }))).status, 401)
  const menus = await api.handle(req('GET', '/api/auth/menus'))
  assert.deepEqual(menus.body.menus, ['doctors', 'drugs'])
  const cities = await api.handle(req('GET', '/api/cities'))
  assert.equal(cities.status, 200)
  assert.equal(cities.body.records.length, 2)
})

test('模拟新增/重复编号/更新/详情/删除，且不保存密码', async () => {
  const api = createMockDoctorApi()
  const body = {
    doctorNo: 'D-900', name: '模拟医师', gender: '男', phone: '13912345678',
    age: 35, cityCode: '110000', title: '医师', department: '内科',
    initialPassword: 'MockPassw0rd!23'
  }
  const created = await api.handle(req('POST', '/api/doctors', {}, body))
  assert.equal(created.status, 201)
  assert.equal(created.body.doctorNo, 'D-900')
  assert.ok(created.body.username)
  assert.equal(Object.prototype.hasOwnProperty.call(created.body, 'initialPassword'), false)
  const stored = api.state.doctors.find(doctor => doctor.doctorNo === 'D-900')
  assert.equal(Object.prototype.hasOwnProperty.call(stored, 'initialPassword'), false)

  const duplicate = await api.handle(req('POST', '/api/doctors', {}, body))
  assert.equal(duplicate.status, 409)

  const id = created.body.id
  const detail = await api.handle(req('GET', '/api/doctors/' + id))
  assert.equal(detail.body.name, '模拟医师')
  const updated = await api.handle(req('PUT', '/api/doctors/' + id, {}, Object.assign({}, body, { name: '模拟医师改', age: 36 })))
  assert.equal(updated.status, 200)
  assert.equal(updated.body.name, '模拟医师改')
  assert.equal(typeof updated.body.age, 'number')

  assert.equal((await api.handle(req('DELETE', '/api/doctors/' + id))).status, 204)
  assert.equal((await api.handle(req('GET', '/api/doctors/' + id))).status, 404)
  assert.equal(api.state.doctors.some(doctor => doctor.id === id), false)
})

test('模拟重置密码：只校验强度与目标存在性，不保存新密码', async () => {
  const api = createMockDoctorApi()
  const before = JSON.stringify(api.state.doctors)
  assert.equal((await api.handle(req('POST', '/api/doctors/1/password-reset', {}, { newPassword: 'short' }))).status, 400)
  const ok = await api.handle(req('POST', '/api/doctors/1/password-reset', {}, { newPassword: 'MockPassw0rd!23' }))
  assert.equal(ok.status, 204)
  assert.equal(api.state.resetCount, 1)
  assert.equal((await api.handle(req('POST', '/api/doctors/999/password-reset', {}, { newPassword: 'MockPassw0rd!23' }))).status, 404)
  assert.equal(JSON.stringify(api.state.doctors), before)

  assert.equal(isPasswordValid('MockPassw0rd!23'), true)
  assert.equal(isPasswordValid('short'), false)
  assert.equal(isPasswordValid('中'.repeat(25)), false) // 75 UTF-8 字节
  assert.equal(isPasswordValid('中'.repeat(24)), true) // 72 UTF-8 字节
})
