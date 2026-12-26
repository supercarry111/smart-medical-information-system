<template>
  <main class="medical-dashboard">
    <header class="dashboard-heading"><div><h1>首页数据面板</h1><p v-if="snapshot">数据时间 {{ snapshot.snapshotTime }}</p></div><button type="button" :disabled="loading" @click="load">{{ loading ? '加载中…' : '刷新数据' }}</button></header>
    <p v-if="loading" role="status">正在获取面板快照…</p>
    <div v-else-if="error" class="dashboard-error" role="alert"><p>{{ error }}</p><button type="button" @click="load">重新加载</button></div>
    <template v-else-if="snapshot">
      <p v-if="snapshot.cached" class="dashboard-warning" role="status">{{ snapshot.message || '数据可能存在延迟' }}。当前展示缓存，数据时间 {{ snapshot.snapshotTime }}。</p>
      <section class="policy-carousel" aria-label="最新政策" @mouseenter="hovering=true; schedule()" @mouseleave="hovering=false; schedule()" @focusin="focused=true; schedule()" @focusout="leaveFocus">
        <template v-if="news.length">
          <div class="policy-cover" :class="current.sourceType === 'companyPolicy' ? 'company-cover' : 'insurance-cover'" aria-hidden="true"><span>{{ current.sourceType === 'companyPolicy' ? '公司政策' : current.sourceType === 'insurancePolicy' ? '医保政策' : '政策资讯' }}</span><b>{{ current.sourceType === 'companyPolicy' ? '企' : '医' }}</b></div>
          <div class="policy-copy" aria-live="off"><transition name="policy-fade" mode="out-in"><div :key="active"><small>{{ current.sourceType === 'companyPolicy' ? '公司政策' : '医保政策' }} · {{ current.publishDate }}</small><h2><button type="button" @click="openPolicy">{{ current.title }}</button></h2></div></transition>
            <div class="policy-controls"><button type="button" aria-label="上一条政策" @click="move(-1)">‹</button><button v-for="(item, index) in news" :key="index" type="button" :aria-label="'第' + (index+1) + '条政策'" :aria-current="index===active ? 'true' : undefined" @click="active=index">{{ index+1 }}</button><button type="button" aria-label="下一条政策" @click="move(1)">›</button><button type="button" @click="paused=!paused; schedule()">{{ paused ? '播放' : '暂停' }}</button></div>
          </div>
        </template>
        <p v-else>暂无已发布政策</p>
      </section>
      <section class="dashboard-counts" aria-label="四项统计"><article v-for="item in cards" :key="item.key"><span>{{ item.label }}</span><strong>{{ snapshot.counts[item.key] == null ? '—' : snapshot.counts[item.key] }}</strong></article></section>
      <div class="dashboard-charts"><TitleChart :rows="snapshot.titles || []" @select-title="$emit('select-title', $event)" /><DepartmentChart :rows="snapshot.departments || []" /></div>
    </template>
  </main>
</template>
<script>
import { dashboardApi } from '../../api/dashboard'
import TitleChart from './TitleChart.vue'
import DepartmentChart from './DepartmentChart.vue'

export default {
  components: { TitleChart, DepartmentChart },
  props: { api: { type: Object, default: () => dashboardApi() } },
  data: () => ({
    snapshot: null, loading: false, error: '', active: 0, paused: false,
    hovering: false, focused: false, hidden: false, reduced: false,
    timer: null, sequence: 0,
    cards: [{ key: 'doctor', label: '医师人数' }, { key: 'drug', label: '药品数量' }, { key: 'company', label: '医药公司' }, { key: 'saleLocation', label: '销售地点' }]
  }),
  computed: {
    news() { return this.snapshot && Array.isArray(this.snapshot.news) ? this.snapshot.news.slice(0, 5) : [] },
    current() { return this.news[this.active] || {} }
  },
  mounted() {
    this.hidden = document.hidden
    this.motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.reduced = this.motion.matches
    document.addEventListener('visibilitychange', this.visibility)
    this.motion.addEventListener('change', this.motionChanged)
    this.load()
  },
  beforeDestroy() {
    this.sequence++
    clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.visibility)
    this.motion.removeEventListener('change', this.motionChanged)
    this.snapshot = null
  },
  methods: {
    async load() {
      const request = ++this.sequence
      clearInterval(this.timer)
      this.loading = true
      this.error = ''
      this.snapshot = null
      try {
        const { data } = await this.api.overview()
        if (request !== this.sequence) return
        if (!data || !data.counts || !Array.isArray(data.titles) || !Array.isArray(data.departments) || !Array.isArray(data.news)) throw new Error('面板响应格式错误')
        this.snapshot = data
        this.active = 0
      } catch (error) {
        if (request !== this.sequence) return
        const status = error.response && error.response.status
        this.error = status === 503 ? '统计暂不可用，当前没有可用快照，请稍后重试。' : status === 403 ? '仅管理员可以查看首页数据面板。' : '面板加载失败，请重试。'
      } finally {
        if (request === this.sequence) { this.loading = false; this.schedule() }
      }
    },
    visibility() { this.hidden = document.hidden; this.schedule() },
    motionChanged(event) { this.reduced = event.matches; this.schedule() },
    leaveFocus(event) { this.focused = event.currentTarget.contains(event.relatedTarget); this.schedule() },
    schedule() {
      clearInterval(this.timer)
      if (this.news.length < 2 || this.paused || this.hovering || this.focused || this.hidden || this.reduced || this.loading || this.error) return
      this.timer = setInterval(() => this.move(1), 6000)
    },
    move(direction) { this.active = (this.active + direction + this.news.length) % this.news.length },
    openPolicy() {
      const { sourceType, id, title } = this.current
      if (!['insurancePolicy', 'companyPolicy'].includes(sourceType) || typeof id !== 'string') return
      this.$emit('select-policy', { sourceType, id, title })
    }
  }
}
</script>
<style scoped>
.policy-fade-enter-active,.policy-fade-leave-active{transition:opacity .18s ease}.policy-fade-enter,.policy-fade-leave-to{opacity:0}@media(prefers-reduced-motion:reduce){.policy-fade-enter-active,.policy-fade-leave-active{transition:none}}
.medical-dashboard{color:#193828;font-family:inherit;padding:20px;max-width:1400px;margin:auto}.dashboard-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}.dashboard-heading h1{font-size:24px;margin:0 0 6px}.dashboard-heading p{font-size:12px;margin:0;color:#596b54}.medical-dashboard button{font:inherit;cursor:pointer}.medical-dashboard button:focus-visible{outline:2px solid #84672b;outline-offset:3px}.dashboard-heading button,.dashboard-error button,.policy-controls button{border:1px solid #cad8bd;background:#fff;padding:6px 12px;border-radius:7px;color:#193828}.dashboard-warning{padding:10px 16px;background:#fff4da;border-radius:8px}.dashboard-error{padding:32px;background:#fff4da}.policy-carousel{display:flex;min-height:155px;background:#eef5e8;border-radius:16px;overflow:hidden;margin-bottom:18px}.policy-carousel>p{padding:20px}.policy-cover{width:190px;flex-shrink:0;padding:18px;background:linear-gradient(135deg,#d3e5b9,#edf4e6);display:flex;align-items:center;justify-content:space-between;box-sizing:border-box}.company-cover{background:linear-gradient(135deg,#ead5bd,#f4ebdf)}.policy-cover b{font-size:66px;opacity:.38}.policy-cover span{writing-mode:vertical-rl;letter-spacing:6px}.policy-copy{padding:20px 28px;min-width:0}.policy-copy small{color:#596b54}.policy-copy h2{font-size:20px;margin:10px 0 14px}.policy-copy h2 button{background:none;border:0;color:#193828;text-align:left;overflow-wrap:anywhere}.policy-controls{display:flex;gap:6px}.policy-controls button{padding:3px 9px;font-size:12px}.policy-controls [aria-current=true]{background:#d3e5b9}.dashboard-counts{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:18px}.dashboard-counts article{background:#fff;border:1px solid #e0e8d9;border-radius:12px;padding:16px 20px}.dashboard-counts span{display:block;font-size:13px}.dashboard-counts strong{display:block;font-size:30px;margin-top:6px}.dashboard-charts{display:grid;grid-template-columns:1fr 1fr;gap:18px}.dashboard-charts>section{padding:20px;border:1px solid #e0e8d9;background:#fff;border-radius:12px;min-width:0}@media(max-width:760px){.medical-dashboard{padding:12px}.dashboard-counts{grid-template-columns:1fr 1fr;gap:8px}.dashboard-charts{grid-template-columns:1fr}.policy-cover{display:none}.policy-copy{padding:16px}.dashboard-heading h1{font-size:20px}.dashboard-heading{gap:8px}.dashboard-counts article{padding:12px}}
.policy-controls{flex-wrap:wrap}
</style>
