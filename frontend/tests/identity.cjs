const test = require('node:test')
const assert = require('node:assert/strict')
const id = '9007199254740993'
const path = '/api/doctors/' + id
const stub = Object.fromEntries(['get','post','put','delete'].map(method => [method, (...args) => [method,...args]]))
let api
test.before(async () => { api = (await import('../src/api/identity.js')).identityApi(stub) })

test('A01–02 登录与菜单不接受客户端指定角色', () => {
  const credentials = { username:'G01', password:' example ' }
  assert.deepEqual(api.login({...credentials,role:'ADMIN'}), ['post','/api/auth/login',credentials])
  assert.deepEqual(api.menus(), ['get','/api/auth/menus'])
})
test('A03 五项条件和分页保留城市前导零', () => {
  const filters = { doctorNo:'G02', name:'甲', title:'医师', department:'内科', cityCode:'001' }
  assert.deepEqual(api.page({...filters,role:'ADMIN'}), ['get','/api/doctors',{params:{...filters,page:1,pageSize:10}}])
})
test('A04、07、08 路径保留长主键并拒绝非法值', () => {
  assert.deepEqual(api.detail(id), ['get',path])
  assert.deepEqual(api.remove(id), ['delete',path])
  assert.deepEqual(api.resetPassword(id,'sample'), ['post',path+'/password-reset',{newPassword:'sample'}])
  for (const bad of [0,1,'0','../1',null]) assert.throws(()=>api.remove(bad), TypeError)
})
test('A05–06 初始密码仅在创建时提交，年龄 0 和空值分开', () => {
  const profile = {doctorNo:'G01',name:'甲',gender:'女',phone:'13000000000',age:0,cityCode:'001',title:'医师',department:'内科'}
  const form = {...profile,id,role:'ADMIN',initialPassword:'example',username:'unchanged'}
  assert.deepEqual(api.create(form), ['post','/api/doctors',{...profile,initialPassword:'example'}])
  assert.deepEqual(api.update(id,{...form,age:''}), ['put',path,{...profile,age:null}])
})
