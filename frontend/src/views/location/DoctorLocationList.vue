<template>
  <section class="doctor-locations">
    <h1>销售网点查询</h1>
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
    <p v-if="busy" role="status">正在查询…</p>
    <p v-else-if="problem" role="alert">{{ problem }} <button @click="load">重试</button></p>
    <p v-else-if="!rows.length" role="status">没有符合条件的网点</p>
    <div v-else class="scroll">
      <table>
        <thead><tr><th>药店名称</th><th>详细地址</th><th>城市</th><th>联系电话</th></tr></thead>
        <tbody>
          <tr v-for="(row, index) in rows" :key="index">
            <td>{{ row.pharmacyName }}</td><td>{{ row.address }}</td>
            <td>{{ row.cityName }}</td><td>{{ row.phone || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <footer v-if="!busy && !problem && total">
      共 {{ total }} 家
      <Pagination :page="filters.page" :page-size="filters.pageSize" :total="total" @change="turn" />
    </footer>
  </section>
</template>

<script>
import Pagination from '../../components/Pagination.vue'
import { locationPage } from '../../store/modules/location'

export default {
  name: 'DoctorLocationList',
  components: { Pagination },
  mixins: [locationPage]
}
</script>

<style scoped>
.doctor-locations { color: #193828; border-color: #dfeadc; }
h1, p { padding: 18px 24px 0; margin: 0; }
p { padding-bottom: 24px; }
th { color: #193828; background: #e7f4da; }
.submit { background: #38634a; color: white; }
footer { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; overflow: auto; color: #496750; }

footer ::v-deep .el-pagination.is-background .el-pager li:not(.disabled).active { background: #38634a; }
@media (max-width: 700px) {
  table, tbody { display: block; white-space: normal; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  tr { display: grid; padding: 12px 16px; gap: 4px 10px; border-top: 1px solid #dfeadc; }
  td { padding: 0; border: 0; overflow-wrap: anywhere; }
  td::before { color: #526b57; font-size: 13px; }
  tr { grid-template-columns: minmax(0, 1fr) auto; }
  td:first-child { font-weight: bold; }
  td:nth-child(3) { grid-area: 1 / 2; color: #38634a; }
  td:nth-child(2), td:nth-child(4) { grid-column: 1 / -1; }
  td:nth-child(2)::before { content: "地址　"; }
  td:nth-child(4)::before { content: "电话　"; }
}
</style>
