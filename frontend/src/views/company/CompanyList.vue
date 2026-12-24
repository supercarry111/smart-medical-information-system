<template>
  <main class="company-page">
    <h1>医药公司</h1>
    <form class="company-search" @submit.prevent="search"><label>名称或编号<input v-model="keyword" maxlength="100" /></label><button type="submit">查询</button><button v-if="canManage" type="button" @click="editing=null; formOpen=true">新增公司</button></form>
    <CompanyForm v-if="formOpen && canManage" :record="editing" :api="api" @cancel="formOpen=false" @saved="formOpen=false; load()" />
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="load">重试查询</button></p>
    <p v-if="references.length" role="alert">公司仍被引用，当前列表已保留。引用来源：{{ references.join('、') }}</p>
    <p v-if="loading" role="status">正在查询…</p>
    <div class="company-table"><table><thead><tr><th>编号</th><th>公司名称</th><th>电话</th><th>地址</th><th>操作</th></tr></thead><tbody>
      <tr v-for="row in records" :key="row.id"><td>{{ row.id }}</td><td>{{ row.companyName }}</td><td>{{ row.phone }}</td><td>{{ row.address }}</td><td><button type="button" @click="$emit('open-company-policy', row.id)">公司政策</button><template v-if="canManage"><button type="button" @click="editing=row; formOpen=true">编辑</button><button type="button" :disabled="deleting!==null" @click="pending=row">删除</button></template></td></tr>
      <tr v-if="!loading && !records.length"><td colspan="5">暂无符合条件的公司</td></tr>
    </tbody></table></div>
    <nav aria-label="公司分页"><button type="button" :disabled="page===1 || loading" @click="page--; load()">上一页</button><span>第 {{ page }} 页，共 {{ total }} 条</span><button type="button" :disabled="page*pageSize>=total || loading" @click="page++; load()">下一页</button></nav>
    <section v-if="pending" role="dialog" aria-modal="true" aria-label="确认删除公司" class="company-confirm"><p>确认删除「{{ pending.companyName }}」？</p><button type="button" :disabled="deleting!==null" @click="remove">确认删除</button><button type="button" :disabled="deleting!==null" @click="pending=null">取消</button></section>
  </main>
</template>
<script>
import { companyApi } from '../../api/company'
import CompanyForm from './CompanyForm.vue'
export default {
  components: { CompanyForm },
  props: { role: { type: String, default: '' }, api: { type: Object, default: () => companyApi() } },
  data: () => ({ keyword: '', applied: '', page: 1, pageSize: 10, records: [], total: 0, loading: false, sequence: 0, error: '', references: [], pending: null, deleting: null, editing: null, formOpen: false }),
  computed: { canManage() { return this.role === 'ADMIN' } },
  mounted() { this.load() },
  beforeDestroy() { this.sequence++; this.records = [] },
  methods: {
    search() { this.applied = this.keyword.trim(); this.page = 1; this.load() },
    async load() {
      const request = ++this.sequence
      this.loading = true
      this.error = ''
      try {
        const { data } = await this.api.page({ keyword: this.applied, page: this.page, pageSize: this.pageSize })
        if (request !== this.sequence) return
        this.records = data.records
        this.total = data.total
      } catch (error) {
        if (request === this.sequence) this.error = '公司查询失败，请重试。'
      } finally { if (request === this.sequence) this.loading = false }
    },
    async remove() {
      if (!this.canManage || !this.pending || this.deleting !== null) return
      this.deleting = this.pending.id
      this.references = []
      this.error = ''
      try {
        await this.api.remove(this.pending.id)
        this.pending = null
        if (this.records.length === 1 && this.page > 1) this.page--
        await this.load()
      } catch (error) {
        const response = error.response || {}
        if (response.status === 409) {
          this.references = (response.data && response.data.references) || []
          this.error = (response.data && response.data.message) || '公司仍被引用，无法删除。'
        } else this.error = '删除失败，请稍后重试。'
        this.pending = null
      } finally { this.deleting = null }
    }
  }
}
</script>
<style scoped>
.company-page{padding:24px;color:#193828}.company-search{display:flex;gap:12px;align-items:end;flex-wrap:wrap}.company-search input{display:block;padding:8px;margin-top:5px;border:1px solid #bdcfaf;border-radius:6px}.company-page button{padding:7px 12px;border:1px solid #bdcfaf;background:#e7f4da;color:#193828;border-radius:6px;cursor:pointer}.company-table{overflow:auto;margin:20px 0}.company-table table{min-width:760px;width:100%;border-collapse:collapse;text-align:left}.company-table td,.company-table th{padding:12px;border-bottom:1px solid #dfe8d9}.company-table button{margin:3px;white-space:nowrap}.company-page nav{display:flex;gap:12px;align-items:center}.company-confirm{position:fixed;top:30%;left:50%;transform:translateX(-50%);padding:30px;background:white;border:2px solid #bdcfaf;border-radius:12px;box-shadow:0 8px 50px #19382844;z-index:30}
@media (max-width: 640px) {
  .company-page {padding: 12px}
  .company-search label {flex: 1 1 100%}
  .company-search input {box-sizing: border-box;width: 100%}
  .company-confirm {left: 12px;right: 12px;top: 15%;transform: none;max-width: none;max-height: 80vh;overflow: auto;padding: 18px}
  .company-confirm p {overflow-wrap: anywhere}
}
</style>
