<template>
  <main class="medical-dashboard">
    <header class="dashboard-heading"><div><h1>首页数据面板</h1><p>掌握业务概况，连接医师与政策资讯</p></div><div class="dashboard-update"><time v-if="snapshot" :datetime="snapshot.snapshotTime">数据时间 {{ formatTime(snapshot.snapshotTime) }}</time><button type="button" :disabled="loading" @click="load"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 3M18 18A8 8 0 0 1 5 15"/></svg>{{ loading ? '加载中…' : '刷新数据' }}</button></div></header>
    <p v-if="loading" role="status">正在获取面板快照…</p>
    <div v-else-if="error" class="dashboard-error" role="alert"><p>{{ error }}</p><button type="button" @click="load">重新加载</button></div>
    <template v-else-if="snapshot">
      <p v-if="snapshot.cached" class="dashboard-warning" role="status">{{ snapshot.message || '数据可能存在延迟' }}。当前展示缓存，数据时间 {{ snapshot.snapshotTime }}。</p>
      <section class="policy-carousel" aria-label="最新政策" @mouseenter="hovering=true; schedule()" @mouseleave="hovering=false; schedule()" @focusin="focused=true; schedule()" @focusout="leaveFocus">
        <template v-if="news.length">
          <div class="policy-cover" :class="current.sourceType === 'companyPolicy' ? 'company-cover' : 'insurance-cover'" aria-hidden="true"><svg viewBox="0 0 400 220" fill="none"><circle cx="295" cy="70" r="46" fill="#fff9e4"/><path d="M0 220Q90 55 215 112T420 78V220" fill="#cce3b9"/><path d="M35 220Q175 120 270 160T410 115V220" fill="#9bbb83"/><path d="M120 220Q220 160 400 188V220" fill="#70985f"/><g stroke="#567c49" stroke-width="2"><path d="M337 184V111m0 37-17-16m17 2 18-21"/><path d="M62 180v-55m0 29-13-13m13-1 14-15"/></g><g v-if="current.sourceType==='companyPolicy'" transform="translate(196 40) rotate(-8 50 60)"><rect width="98" height="122" rx="12" fill="#fff" stroke="#78946b" stroke-width="2"/><path d="M23 35h51M23 53h51M23 71h35M23 92h42" stroke="#78946b" stroke-width="5" stroke-linecap="round"/></g><g v-else transform="translate(191 42) rotate(-28 50 60)"><rect x="15" y="4" width="68" height="132" rx="34" fill="#fff" stroke="#78946b" stroke-width="2"/><path d="M15 70h68v32a34 34 0 0 1-68 0Z" fill="#bdd5a8"/><path d="M32 30q0-10 10-13" stroke="white" stroke-width="5" stroke-linecap="round"/></g></svg></div>
          <div class="policy-copy" aria-live="off"><transition name="policy-fade" mode="out-in"><div :key="active"><div class="policy-meta"><span class="policy-badge">最新政策</span><small>{{ current.sourceType === 'companyPolicy' ? '公司政策' : '医保政策' }} · {{ current.publishDate }}</small></div><h2><button type="button" :title="current.title" @click="openPolicy">{{ current.title }}</button></h2></div></transition>
            <div class="policy-controls"><button type="button" aria-label="上一条政策" @click="move(-1)">‹</button><button v-for="(item, index) in news" :key="index" type="button" :aria-label="'第' + (index+1) + '条政策'" :aria-current="index===active ? 'true' : undefined" @click="active=index">{{ index+1 }}</button><button type="button" aria-label="下一条政策" @click="move(1)">›</button><button type="button" @click="paused=!paused; schedule()">{{ paused ? '播放' : '暂停' }}</button></div>
          </div>
        </template>
        <p v-else>暂无已发布政策</p>
      </section>
      <section class="dashboard-counts" aria-label="四项统计"><article v-for="item in cards" :key="item.key"><div class="metric-icon" :class="'metric-'+item.key"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon"/></svg></div><div><span>{{ item.label }}</span><strong>{{ snapshot.counts[item.key] == null ? '—' : snapshot.counts[item.key] }}</strong></div></article></section>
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
    cards: [{ key: 'doctor', label: '医师人数', icon: 'M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M3 21v-2q0-5 9-5t9 5v2M8 15l4 5 4-5' }, { key: 'drug', label: '药品数量', icon: 'M5 11l6-6a5 5 0 0 1 8 8l-6 6a5 5 0 0 1-8-8M8 8l8 8' }, { key: 'company', label: '医药公司', icon: 'M3 21V3h12v18M15 9h6v12H2M7 8h4M7 12h4M7 16h4' }, { key: 'saleLocation', label: '销售地点', icon: 'M12 22Q-4 5 12 2Q28 5 12 22M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0' }]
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
    formatTime(value) {
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(date).replace(/\//g,'-')
    },
    async load() {
      const request = ++this.sequence
      clearInterval(this.timer)
      this.loading = true
      this.error = ''
      this.snapshot = null
      try {
        const { data } = await this.api.overview()
        if (request !== this.sequence) return
        const hasCounts = data && data.counts
        const hasLists = data && [data.titles, data.departments, data.news].every(Array.isArray)
        if (!hasCounts || !hasLists) throw new Error('面板响应格式错误')
        this.snapshot = data
        this.active = 0
      } catch (error) {
        if (request !== this.sequence) return
        const status = error.response && error.response.status
        if (status === 503) {
          this.error = '统计暂不可用，当前没有可用快照，请稍后重试。'
        } else if (status === 403) {
          this.error = '仅管理员可以查看首页数据面板。'
        } else {
          this.error = '面板加载失败，请重试。'
        }
      } finally {
        if (request === this.sequence) { this.loading = false; this.schedule() }
      }
    },
    visibility() { this.hidden = document.hidden; this.schedule() },
    motionChanged(event) { this.reduced = event.matches; this.schedule() },
    leaveFocus(event) { this.focused = event.currentTarget.contains(event.relatedTarget); this.schedule() },
    schedule() {
      clearInterval(this.timer)
      const interactionPaused = this.paused || this.hovering || this.focused
      const pageInactive = this.hidden || this.reduced || this.loading
      if (this.news.length < 2 || interactionPaused || pageInactive || this.error) return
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
.medical-dashboard{color:#193828;font-family:inherit;max-width:1440px;margin:auto;padding:0}
.dashboard-heading{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:0 0 18px;padding:0;background:none;border:0;box-shadow:none;height:auto}
.dashboard-heading h1{font-size:25px;letter-spacing:-.5px;margin:0 0 5px;font-weight:700}.dashboard-heading p{font-size:13px;margin:0;color:#74816f}
.dashboard-update{display:flex;align-items:center;gap:14px}.dashboard-update time{font-size:11px;color:#74816f;font-variant-numeric:tabular-nums}
.medical-dashboard button{font:inherit;cursor:pointer}.medical-dashboard button:focus-visible{outline:3px solid #7c9c58;outline-offset:3px}
.dashboard-heading button,.dashboard-error button{display:inline-flex;gap:7px;align-items:center;justify-content:center;background:#fff;border:1px solid #d4e0cb;color:#365c32;border-radius:9px;padding:9px 14px;font-size:13px;white-space:nowrap}
.dashboard-heading button:hover{background:#e7f4da}.dashboard-heading svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round}
.dashboard-warning{padding:12px 16px;margin:0 0 16px;background:#fff4da;border:1px solid #eedbb3;border-radius:12px;font-size:13px;line-height:1.7;overflow-wrap:anywhere}
.dashboard-error{padding:32px;background:#fff8e9;border:1px solid #eadfc7;border-radius:16px}.medical-dashboard>[role=status]{padding:28px;background:#fff;border:1px solid #e0e8da;border-radius:16px;color:#657660}
.policy-carousel{position:relative;isolation:isolate;display:flex;min-height:174px;background:#e7f4da;border:1px solid #dce8cf;border-radius:18px;overflow:hidden;margin:0 0 18px}
.policy-cover{position:absolute;inset:0 0 0 auto;width:35%;z-index:-1;pointer-events:none}.policy-cover svg{width:100%;height:100%;object-fit:cover}.company-cover{background:#f1ecd8}
.policy-copy{padding:22px 28px;width:75%;min-width:0;box-sizing:border-box}.policy-meta{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.policy-badge{font-size:11px;font-weight:600;letter-spacing:1px;color:#426c35;background:#fff9;border:1px solid #cedfbd;padding:3px 8px;border-radius:5px}.policy-copy small{font-size:12px;color:#65765b}
.policy-copy h2{font-size:25px;font-weight:650;line-height:1.45;letter-spacing:.2px;margin:9px 0 14px}.policy-copy h2 button{background:none;border:0;padding:0;color:#193828;text-align:left;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.policy-copy h2 button:hover{color:#4f7438}.policy-controls{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.policy-controls button{display:grid;place-items:center;min-width:25px;min-height:25px;padding:2px 8px;font-size:11px;border:1px solid #c8d8b9;border-radius:6px;color:#49633b;background:#ffffffe0}.policy-controls button:hover{background:#fff}.policy-controls button[aria-current=true]{background:#446c38;border-color:#446c38;color:#fff}.policy-controls button:last-child{margin-left:4px}
.policy-carousel>p{padding:34px;margin:0;color:#718166}
.dashboard-counts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:0 0 18px;padding:0;border:0;background:none;box-shadow:none;overflow:visible;border-radius:0}
.dashboard-counts article{display:flex;gap:15px;align-items:center;padding:18px 20px;background:#fff;border:1px solid #e1e8d9;border-radius:14px;box-shadow:0 3px 14px #28431c03;min-width:0}
.dashboard-counts span{display:block;font-size:12px;color:#718069;white-space:nowrap}.dashboard-counts strong{display:block;font-size:31px;line-height:1.15;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.5px;margin-top:6px}
.metric-icon{display:grid;place-items:center;flex:0 0 43px;height:43px;border-radius:12px;background:#eaf3e0;color:#63864d}.metric-icon svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.metric-drug{background:#f1f3de;color:#84924b}.metric-company{background:#fff2dc;color:#b38b43}.metric-saleLocation{background:#f8ebe2;color:#ba8164}
.dashboard-charts{display:grid;grid-template-columns:1.1fr 1fr;gap:18px}.dashboard-charts>section{margin:0;padding:20px 22px;border:1px solid #e1e8d9;background:#fff;border-radius:16px;min-width:0;box-shadow:0 3px 14px #28431c03}
.policy-fade-enter-active,.policy-fade-leave-active{transition:opacity .18s ease}.policy-fade-enter,.policy-fade-leave-to{opacity:0}
@media(min-width:1000px) and (max-height:810px){.dashboard-heading{margin-bottom:14px}.policy-carousel{min-height:160px;margin-bottom:14px}.policy-copy{padding:17px 25px}.policy-copy h2{font-size:23px;margin:7px 0 10px}.dashboard-counts{margin-bottom:14px}.dashboard-counts article{padding:15px 18px}.dashboard-charts>section{padding:16px 20px}}
@media(max-width:1000px){.dashboard-update{flex-direction:column;align-items:flex-end;gap:5px}.dashboard-counts article{padding:16px 14px;gap:10px}.metric-icon{flex-basis:36px;height:36px}.dashboard-counts strong{font-size:27px}}
@media(max-width:760px){.dashboard-heading{align-items:flex-start;gap:10px;flex-wrap:wrap}.dashboard-heading h1{font-size:22px}.dashboard-heading p{font-size:12px}.dashboard-update{flex-direction:row-reverse;align-items:center;justify-content:space-between;flex:1 1 100%;gap:8px}.dashboard-update time{font-size:10px}.dashboard-heading button{padding:7px 10px;font-size:12px}.policy-carousel{min-height:190px;border-radius:14px}.policy-copy{padding:18px;width:100%}.policy-cover{width:45%;opacity:.15}.policy-copy h2{font-size:21px;line-height:1.5;min-height:63px;margin:10px 0 14px}.policy-copy h2 button{-webkit-line-clamp:3}.policy-copy small{font-size:11px}.policy-controls{gap:5px}.policy-controls button{min-height:28px;padding:3px 8px}.dashboard-counts{grid-template-columns:1fr 1fr;gap:10px}.dashboard-counts article{padding:15px 12px;gap:10px}.dashboard-counts strong{font-size:28px}.metric-icon{flex-basis:32px;height:34px;border-radius:9px}.metric-icon svg{width:20px;height:20px}.dashboard-charts{grid-template-columns:1fr;gap:14px}.dashboard-charts>section{padding:18px 16px}}
@media(max-width:360px){.metric-icon{display:none}.policy-copy{padding:16px}.policy-meta{gap:7px}.policy-controls{gap:4px}.policy-controls button{padding:3px 7px}.dashboard-counts article{padding:14px}.dashboard-update time{max-width:180px;line-height:1.6}}
@media(prefers-reduced-motion:reduce){.policy-fade-enter-active,.policy-fade-leave-active{transition:none}}
</style>
