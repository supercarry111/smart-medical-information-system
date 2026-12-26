<template>
  <section class="doctor-locations">
    <div class="heading">
      <h1>销售网点查询</h1>
      <div class="summary">
        <span v-if="!busy && !problem">{{ selectedCity }} · {{ total }} 家药店</span>
        <span class="readonly">医师只读</span>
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
      <div class="view-picker" role="group" aria-label="显示方式">
        <button type="button" :aria-pressed="!cards" @click="cards = false">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12M2 8h12M2 13h12"/></svg>列表
        </button>
        <button type="button" :aria-pressed="cards" @click="cards = true">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h4v4H2zM10 2h4v4h-4zM2 10h4v4H2zM10 10h4v4h-4z"/></svg>名片
        </button>
      </div>
      <button v-if="cityError" type="button" @click="loadCities">{{ cityError }}，重试</button>
    </form>
    <p v-if="busy" role="status">正在查询…</p>
    <p v-else-if="problem" role="alert">{{ problem }} <button @click="load">重试</button></p>
    <p v-else-if="!rows.length" role="status" class="no-results">没有符合条件的网点<small>请换个关键词，或重置筛选条件</small></p>
    <ul v-else-if="cards" class="directory">
      <li v-for="(row, index) in rows" :key="index">
        <div class="store-title">
          <svg aria-hidden="true" viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="10" fill="#e3f5ef"/>
            <path d="M8 15h20v13H8z" fill="#76c7b3"/>
            <path d="M10 8h16l4 8H6zM15 20h6v8h-6z" fill="#11836d"/>
            <path d="M18 9v6m-3-3h6" stroke="white" stroke-width="2"/>
          </svg>
          <strong>{{ row.pharmacyName }}</strong>
        </div>
        <div class="store-address"><span class="el-icon-location-outline" aria-hidden="true"></span>{{ row.cityName }} · {{ row.address }}</div>
        <div class="contact"><span class="el-icon-phone" aria-hidden="true"></span>{{ row.phone || '暂未登记电话' }}</div>
      </li>
    </ul>
    <div v-else class="scroll">
      <table>
        <thead><tr><th>药店名称</th><th>详细地址</th><th>城市</th><th>联系电话</th></tr></thead>
        <tbody>
          <tr v-for="(row, index) in rows" :key="index">
            <td class="pharmacy">{{ row.pharmacyName }}</td><td class="address">{{ row.address }}</td>
            <td class="city"><span>{{ row.cityName }}</span></td><td class="phone"><span v-if="row.phone" class="el-icon-phone" aria-hidden="true"></span>{{ row.phone || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <footer v-if="!busy && !problem && total">
      <span>共 {{ total }} 家</span>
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
  data: () => ({ cards: false }),
  computed: {
    selectedCity() {
      const code = this.filters.cityCode
      const selected = this.cities.find(item => item.cityCode === code)
      return code ? selected?.cityName || code : '全部城市'
    }
  },
  mixins: [locationPage]
}
</script>

<style scoped src="./location-list.css"></style>

<style scoped>
.view-picker { display: flex; margin-left: auto; padding: 3px; background: #f0f5f4; border-radius: 9px; }
.view-picker button { display: flex; gap: 6px; align-items: center; justify-content: center; height: 32px; border: 0; color: #516862; background: transparent; }
.view-picker button[aria-pressed=true] { color: #086955; background: white; box-shadow: 0 1px 4px #123b2b22; font-weight: 600; }
.view-picker svg { width: 15px; height: 15px; stroke: currentColor; stroke-width: 1.5; fill: none; }
.directory {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 16px;
  margin: 0;
  padding: 4px 24px 16px;
  list-style: none;
}
.directory li { display: flex; flex-direction: column; padding: 18px; border: 1px solid #dce9e5; border-radius: 12px; overflow-wrap: anywhere; }
.directory li:hover { border-color: #74bfab; box-shadow: 0 4px 14px #136d5710; }
.store-title { display: flex; align-items: center; gap: 10px; }
.store-title svg { width: 36px; flex-shrink: 0; }
.store-title strong { font-size: 16px; letter-spacing: 0; }
.store-address, .contact { font-size: 14px; color: #526762; }
.store-address { flex: 1; margin: 16px 0; }
.contact { padding-top: 12px; border-top: 1px dashed #d8e7e2; }
.directory span { color: #24866e; margin-right: 8px; }
@media (max-width: 920px) {
  .directory { padding: 0 16px; }
  .view-picker { width: 100%; }
  .view-picker button { flex: 1; }
}
</style>
