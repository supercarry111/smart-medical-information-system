<template>
  <section class="locations">
    <div class="heading">
      <h1>销售网点</h1>
      <button type="button" @click="switchView(null)">{{ mapMode ? '返回列表' : '查看地图' }}</button>
      <button type="button" class="submit" :disabled="!cities.length" @click="add()">新增网点</button>
    </div>
    <form class="tools" @submit.prevent="search">
      <select v-model="city" aria-label="城市" @change="search">
        <option value="">全部城市</option>
        <option v-for="c in cities" :key="c.cityCode" :value="c.cityCode">{{ c.cityName }}</option>
      </select>
      <input v-model="draft" type="search" aria-label="药店名称或地址" placeholder="药店名称或地址">
      <button class="submit">查询</button>
      <button type="button" @click="reset">重置</button>
      <button v-if="cityError" type="button" @click="loadCities">{{ cityError }}，重试</button>
    </form>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="busy">正在查询…</p>
    <p v-else-if="problem" role="alert">{{ problem }} <button @click="load">重试</button></p>
    <SaleLocationMap v-else-if="mapMode" :points="points" :focus-id="filters.selectedId" :picking="picking"
      @toggle-picking="picking = !picking" @failed="fallback" @edit="edit" @pick="add" />
    <p v-else-if="!rows.length">没有符合条件的网点</p>
    <template v-else>
      <div class="scroll">
        <table>
          <thead><tr><th>编号</th><th>药店名称</th><th>城市</th><th>详细地址</th><th>联系电话</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td>{{ row.id }}</td><td>{{ row.pharmacyName }}</td><td>{{ row.cityName }}</td>
              <td>{{ row.address }}</td><td>{{ row.phone || '—' }}</td>
              <td class="actions">
                <button @click="switchView(row.id)">地图定位</button>
                <button :disabled="pending" @click="edit(row)">编辑</button>
                <button :disabled="pending" class="danger" @click="remove(row)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer>
        共 {{ total }} 家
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

<style scoped>
.locations { color: #193828; border-color: #dfeadc; }
.heading, footer { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.heading { padding: 20px 24px 0; }
h1 { margin: 0 auto 0 0; }
p { margin: 0; padding: 0 24px 16px; }
th { color: #193828; background: #e7f4da; }
.submit { background: #38634a; color: white; }
.actions button:not(.danger) { color: #226442; }
footer { color: #496750; overflow: auto; }
@media (max-width: 600px) {
  .heading { padding: 14px 14px 0; gap: 8px; }
  h1 { font-size: 20px; }
  .heading button { padding: 8px; }
}

footer ::v-deep .el-pagination.is-background .el-pager li:not(.disabled).active { background: #38634a; }
@media (max-width: 700px) {
  table, tbody { display: block; white-space: normal; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  tr { display: grid; padding: 12px 16px; gap: 4px 10px; border-top: 1px solid #dfeadc; }
  td { padding: 0; border: 0; overflow-wrap: anywhere; }
  td::before { color: #526b57; font-size: 13px; }
  tr { grid-template-columns: 1fr auto; }
  td:first-child { grid-area: 1 / 2; color: #526b57; }
  td:first-child::before { content: "#"; }
  td:nth-child(2) { font-weight: bold; }
  td:nth-child(n+3) { grid-column: 1 / -1; }
  td:nth-child(3)::before { content: "城市　"; }
  td:nth-child(4)::before { content: "地址　"; }
  td:nth-child(5)::before { content: "电话　"; }
  .actions { display: flex; justify-content: space-between; }
}
</style>
