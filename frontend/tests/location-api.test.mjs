import test from 'node:test'
import assert from 'node:assert/strict'
import { saleLocationApi } from '../src/api/saleLocation.js'
import { catalogApi } from '../src/api/catalog.js'

const http = Object.fromEntries(['get','post','put','delete'].map(method => [method, (...args) => [method,...args]]))
const api = saleLocationApi(http)
const root = '/api/sale-locations'
const id = '9007199254740993'
const filters = { cityCode: '001020', keyword: '示例路' }

test('C01 与 B10 共用筛选值，分页只传给列表', () => {
  const q = { ...filters, page: 2, pageSize: 10 }
  assert.deepEqual(api.page(q), ['get',root,{params:q}])
  assert.deepEqual(catalogApi(http).markers(q), ['get',root+'/markers',{params:filters}])
  assert.equal(api.page()[2].params.page, 1)
})

test('C02、C05 保留字符串编号，拒绝错误路径', () => {
  assert.deepEqual(api.detail(id), ['get',root+'/'+id])
  assert.deepEqual(api.remove(id), ['delete',root+'/'+id])
  for (const bad of [1,'0','../1','markers']) assert.throws(() => api.remove(bad), TypeError)
})

test('C03、C04 仅提交六个表单字段，电话可以清空', () => {
  const form = { pharmacyName:'示例药房', address:'示例路', cityCode:'330100', phone:null, longitude:120.17, latitude:30.23 }
  const row = { ...form, id, cityName:'杭州', phone:' ' }
  assert.deepEqual(api.create(row), ['post',root,form])
  assert.deepEqual(api.update(id,row), ['put',root+'/'+id,form])
})
