<template>
  <main class="company-page">
    <header class="company-heading"><div><h1>医药公司</h1><p>维护公司档案，查看关联政策</p></div><button v-if="canManage" class="company-add" type="button" @click="editing=null; formOpen=true"><span aria-hidden="true">＋</span>新增公司</button></header>
    <form class="company-search" @submit.prevent="search"><label>名称或编号<input v-model="keyword" maxlength="100" placeholder="输入公司名称或编号" /></label><button type="submit" class="company-query">查询</button><span class="company-total">共 <strong>{{ total }}</strong> 家公司</span></form>
    <CompanyForm v-if="formOpen && canManage" :record="editing" :api="api" @cancel="formOpen=false" @saved="formOpen=false; load()" />
    <p v-if="error" role="alert">{{ error }} <button type="button" @click="load">重试查询</button></p>
    <p v-if="references.length" role="alert">公司仍被引用，当前列表已保留。引用来源：{{ references.join('、') }}</p>
    <p v-if="loading" role="status">正在查询…</p>
    <div class="company-table"><table><thead><tr><th>编号</th><th>公司名称</th><th>电话</th><th>地址</th><th>操作</th></tr></thead><tbody>
      <tr v-for="row in records" :key="row.id"><td class="company-id">{{ row.id }}</td><td><div class="company-name"><span class="company-avatar" aria-hidden="true">{{ (row.companyName || '').slice(0,1) }}</span><strong>{{ row.companyName }}</strong></div></td><td class="company-phone">{{ row.phone }}</td><td class="company-address">{{ row.address }}</td><td class="company-actions"><button type="button" @click="$emit('open-company-policy', row.id)">公司政策<span aria-hidden="true"> ↗</span></button><template v-if="canManage"><button type="button" @click="editing=row; formOpen=true">编辑</button><button class="company-delete" type="button" :disabled="deleting!==null" @click="pending=row">删除</button></template></td></tr>
      <tr v-if="!loading && !records.length"><td colspan="5">暂无符合条件的公司</td></tr>
    </tbody></table></div>
    <nav aria-label="公司分页"><button type="button" :disabled="page===1 || loading" @click="page--; load()">上一页</button><span>第 {{ page }} 页，共 {{ total }} 条</span><button type="button" :disabled="page*pageSize>=total || loading" @click="page++; load()">下一页</button></nav>
    <div v-if="pending" class="company-confirm-backdrop"><section role="dialog" aria-modal="true" aria-label="确认删除公司" class="company-confirm"><span class="confirm-symbol" aria-hidden="true">!</span><h2>确认删除公司</h2><p>确认删除「{{ pending.companyName }}」？</p><p class="confirm-hint">公司仍被药品或政策引用时，系统会保留该记录。</p><div class="confirm-actions"><button type="button" :disabled="deleting!==null" @click="pending=null">取消</button><button class="confirm-delete" type="button" :disabled="deleting!==null" @click="remove">确认删除</button></div></section></div>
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
.company-page{max-width:1440px;margin:auto;padding:0;color:#193828}.company-heading{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:22px;padding:0;background:none;border:0;box-shadow:none;height:auto}.company-heading h1{font-size:25px;letter-spacing:-.5px;margin:0 0 5px}.company-heading p{margin:0;font-size:13px;color:#7b8872}
.company-page button{font:inherit;font-size:13px;border:1px solid #d4dfca;padding:9px 15px;border-radius:8px;color:#4d693d;background:#fff;cursor:pointer;white-space:nowrap}.company-page button:hover{background:#f0f6e8}.company-page button:disabled{opacity:.5;cursor:default}.company-page button:focus-visible{outline:3px solid #7c9c58;outline-offset:3px}.company-page .company-add,.company-page .company-query{background:#365f32;color:#fff;border-color:#365f32}.company-page .company-add:hover,.company-page .company-query:hover{background:#254d24}.company-add{display:inline-flex;align-items:center;gap:6px}.company-add>span{font-size:18px;line-height:1}
.company-search{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin:0;padding:18px 20px;background:#fff;border:1px solid #e1e8d9;border-radius:14px}.company-search label{display:block;margin:0;font-size:12px;color:#6c7c60;min-width:0}.company-search input{display:block;width:300px;max-width:100%;box-sizing:border-box;padding:10px 13px;margin-top:7px;border:1px solid #d5dfcb;border-radius:8px;font:inherit;font-size:13px;color:#193828;background:#fafcf7}.company-search input::placeholder{color:#a0aa96}.company-search input:focus{background:white;border-color:#8da877;outline:2px solid #dcebcf}.company-total{margin-left:auto;padding:10px 0;color:#8b9681;font-size:12px}.company-total strong{font-size:14px;color:#3e5e32;font-weight:600}
.company-page>p[role=alert]{padding:12px 16px;background:#fff5e6;border:1px solid #ebdbb8;border-radius:10px;font-size:13px;line-height:1.7;overflow-wrap:anywhere}.company-page>p[role=status]{font-size:13px;color:#7a896f;padding:12px}
.company-table{overflow:auto;margin:18px 0 0;border:1px solid #e0e7d9;border-radius:14px;background:#fff}.company-table table{min-width:800px;width:100%;border-collapse:collapse;text-align:left;font-size:13px}.company-table th{background:#f2f6ec;color:#77876a;font-weight:500;font-size:12px;white-space:nowrap;padding:14px 18px;border-bottom:1px solid #e1e8d9}.company-table td{padding:17px 18px;border-bottom:1px solid #edf1e7;color:#627456;vertical-align:middle}.company-table tbody tr:last-child td{border-bottom:0}.company-table tbody tr:hover{background:#fafcf7}.company-table .company-id{font-size:12px;color:#94a088;font-variant-numeric:tabular-nums;width:65px}.company-name{display:flex;align-items:center;gap:10px;min-width:160px}.company-name>strong{font-weight:550;color:#344f2d;line-height:1.6;overflow-wrap:anywhere}.company-avatar{display:grid;place-items:center;width:32px;height:32px;flex-shrink:0;border:1px solid #dce7d1;border-radius:9px;background:#eef5e6;color:#77935e;font-size:13px}.company-phone{font-variant-numeric:tabular-nums;white-space:nowrap}.company-address{max-width:260px;overflow-wrap:anywhere;line-height:1.65}.company-table .company-actions{white-space:nowrap}.company-actions button{margin:0 8px 0 0;padding:3px 0;border:0;border-radius:2px;background:none;color:#567946;font-size:12px}.company-actions button:hover{color:#244f28;background:none;text-decoration:underline;text-underline-offset:4px}.company-actions .company-delete{color:#ad6f54}.company-actions button:last-child{margin-right:0}
.company-page nav{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:14px;align-items:center;margin:0;padding:17px 2px;font-size:12px;color:#8a9780}.company-page nav button{padding:7px 13px;font-size:12px}
.company-confirm-backdrop{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:16px;box-sizing:border-box;background:#19382859;backdrop-filter:blur(3px)}.company-confirm{box-sizing:border-box;background:#fff;width:min(430px,100%);max-height:85vh;overflow:auto;padding:28px;border:1px solid #e2e8db;border-radius:18px;box-shadow:0 20px 80px #19382824}.confirm-symbol{display:grid;place-items:center;width:38px;height:38px;background:#fbefdf;border:1px solid #eed8b9;border-radius:12px;color:#ae8353;font-size:22px;font-weight:600}.company-confirm h2{margin:16px 0 10px;font-size:19px;color:#30482b}.company-confirm p{font-size:14px;line-height:1.7;overflow-wrap:anywhere}.company-confirm .confirm-hint{font-size:12px;color:#8b947f}.confirm-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:24px}.company-confirm .confirm-delete{background:#a46b50;color:white;border-color:#a46b50}
@media(max-width:640px){.company-heading{align-items:flex-start;gap:12px;margin-bottom:18px}.company-heading h1{font-size:22px}.company-heading p{font-size:11px}.company-page .company-add{padding:8px 11px;font-size:12px}.company-search{padding:15px;gap:10px}.company-search label{flex:1 1 100%}.company-search input{width:100%}.company-total{padding:8px 0}.company-table{margin-top:14px}.company-confirm{padding:22px}.company-page nav{gap:9px;justify-content:space-between}.company-page nav button{padding:7px 9px}}
</style>
