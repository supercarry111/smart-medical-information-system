<template>
  <section class="locations">
    <div class="heading">
      <h1>销售网点</h1>
      <div class="summary">
        <span v-if="!busy && !problem">{{ selectedCity }} · {{ total }} 家药店</span>
      </div>
    </div>
    <form class="tools" role="search" @submit.prevent="search">
      <label class="city-filter">城市
        <select v-model="city" aria-label="城市" @change="search">
          <option value="">全部城市</option>
          <option v-for="c in cities" :key="c.cityCode" :value="c.cityCode">{{ c.cityName }}</option>
        </select>
      </label>
      <input v-model="draft" type="search" maxlength="255" aria-label="药店名称或地址" placeholder="药店名称或地址">
      <button class="submit"><span class="el-icon-search" aria-hidden="true"></span>查询</button>
      <button type="button" @click="reset">重置</button>
      <div class="view-actions">
        <button type="button" @click="switchView(null)"><span aria-hidden="true" :class="mapMode ? 'el-icon-tickets' : 'el-icon-location-outline'"></span>{{ mapMode ? '返回列表' : '查看地图' }}</button>
        <button type="button" class="submit" :disabled="!cities.length" @click="add()"><span aria-hidden="true" class="el-icon-plus"></span>新增网点</button>
      </div>
      <button v-if="cityError" type="button" @click="loadCities">{{ cityError }}，重试</button>
    </form>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="busy">正在查询…</p>
    <p v-else-if="problem" role="alert">{{ problem }} <button @click="load">重试</button></p>
    <SaleLocationMap v-else-if="mapMode" :points="points" :focus-id="filters.selectedId" :picking="picking"
      @toggle-picking="picking = !picking" @failed="fallback" @edit="edit" @pick="add" />
    <p v-else-if="!rows.length" class="no-results">没有符合条件的网点<small>请换个关键词，或重置筛选条件</small></p>
    <template v-else>
      <div class="scroll">
        <table>
          <thead><tr><th>编号</th><th>药店名称</th><th>城市</th><th>详细地址</th><th>联系电话</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td class="number">{{ row.id }}</td><td class="pharmacy">{{ row.pharmacyName }}</td><td class="city"><span>{{ row.cityName }}</span></td>
              <td class="address">{{ row.address }}</td><td class="phone"><span v-if="row.phone" class="el-icon-phone" aria-hidden="true"></span>{{ row.phone || '—' }}</td>
              <td class="actions">
                <button @click="switchView(row.id)"><span aria-hidden="true" class="el-icon-location-outline"></span>地图定位</button>
                <button :disabled="pending" @click="edit(row)"><span aria-hidden="true" class="el-icon-edit"></span>编辑</button>
                <button :disabled="pending" class="danger" @click="remove(row)"><span aria-hidden="true" class="el-icon-delete"></span>删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer>
        <span>共 {{ total }} 家</span>
        <Pagination :page="filters.page" :page-size="filters.pageSize" :total="total" @change="turn" />
      </footer>
    </template>
    <SaleLocationForm v-if="editing" :value="editing" :cities="cities" @cancel="close" @saved="saved" />
    <ConfirmDialog ref="confirm" title="删除网点" :message="confirmation" />
  </section>
</template>

<script>
import Pagination from '../../components/Pagination.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import SaleLocationForm from './SaleLocationForm.vue'
import { catalogApi } from '../../api/catalog'
import { http } from '../../api/request'
import { locationPage, locations, message } from '../../store/modules/location'

const catalog = catalogApi(http)

export default {
  name: 'SaleLocationList',
  computed: {
    selectedCity() {
      const code = this.filters.cityCode
      const selected = this.cities.find(item => item.cityCode === code)
      return code ? selected?.cityName || code : '全部城市'
    }
  },
  mixins: [locationPage],
  components: {
    Pagination, ConfirmDialog, SaleLocationForm,
    SaleLocationMap: () => import('./SaleLocationMap.vue')
  },
  data: () => ({
    points: [], picking: false, editing: null, pending: false, notice: '', confirmation: ''
  }),
  methods: {
    loadMarkers(query) {
      this.picking = false
      this.points = []
      if (this.mapMode) {
        return catalog.markers(query).then(({ data }) => ({ points: data }), error => ({ error: message(error) }))
      }
    },
    switchView(id) {
      this.notice = ''
      this.$store.commit('location/select', id)
      return this.navigate(this.filters, !this.mapMode)
    },
    fallback(reason) {
      this.notice = reason + '，已返回列表，可手填坐标。'
      return this.navigate(this.filters, false)
    },
    add(coords = {}) {
      if (this.pending || this.editing) return
      this.notice = ''
      this.picking = false
      this.editing = { cityCode: this.filters.cityCode, ...coords }
    },
    async edit(row) {
      if (this.pending || this.editing) return
      const sequence = this.filters.sequence
      this.pending = true
      this.notice = ''
      try {
        const { data } = await locations.detail(row.id)
        if (sequence === this.filters.sequence) this.editing = data
      } catch (error) {
        if (sequence === this.filters.sequence) this.notice = message(error)
      } finally {
        this.pending = false
      }
    },
    close(refresh) {
      this.editing = null
      if (refresh) this.load()
    },
    saved(id, created) {
      this.editing = null
      this.$store.commit('location/select', id)
      this.notice = '网点 ' + id + ' 已保存'
      if (created) this.turn(1)
      else this.load()
    },
    async remove(row) {
      if (this.pending) return
      const sequence = this.filters.sequence
      this.pending = true
      this.notice = ''
      this.confirmation = '确认删除「' + row.pharmacyName + '」？删除后无法恢复。'
      try {
        if (!await this.$refs.confirm.confirm() || sequence !== this.filters.sequence) return
        await locations.remove(row.id)
        if (sequence !== this.filters.sequence) return
        this.notice = '已删除网点 ' + row.id
        await this.load()
      } catch (error) {
        if (sequence !== this.filters.sequence) return
        this.notice = error.response?.data?.referenceType === 'sale_record'
          ? '网点 ' + row.id + ' 仍被销售记录引用，不能删除。' : message(error)
      } finally {
        this.pending = false
      }
    }
  }
}
</script>

<style scoped src="./location-list.css"></style>
