<template>
  <section class="title-chart">
    <div class="chart-heading"><h2>医师职称分布</h2><span>按职称查看</span></div>
    <p v-if="!rows.length">暂无职称数据</p>
    <div v-for="(row, index) in rows" :key="index" class="title-row">
      <button type="button" :aria-label="'筛选职称：' + row.label" @click="$emit('select-title', row.label)">
        {{ row.label || '未填写' }}
      </button>
      <div class="title-track"><span :style="{ width: maximum ? (row.count / maximum * 100) + '%' : '0%' }"></span></div>
      <strong>{{ row.count }} 人</strong>
    </div>
    <small v-if="rows.length">人数从 0 起算，点击职称筛选医师名单</small>
  </section>
</template>
<script>
export default {
  props: { rows: { type: Array, default: () => [] } },
  computed: { maximum() { return Math.max(0, ...this.rows.map(row => row.count)) } }
}
</script>
<style scoped>
.chart-heading{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:18px}.chart-heading h2{font-size:16px;font-weight:650;margin:0;color:#193828}.chart-heading>span{font-size:11px;color:#829077;white-space:nowrap}.title-chart>p{color:#7b8873;font-size:13px;padding:40px 0;text-align:center}
.title-row{display:grid;grid-template-columns:94px minmax(0,1fr) 48px;gap:12px;align-items:center;margin:14px 0}.title-row button{font:inherit;font-size:13px;background:transparent;border:0;text-align:left;color:#465f3d;cursor:pointer;padding:5px 0;overflow-wrap:anywhere;text-underline-offset:4px}.title-row button:hover{color:#1c4e27;text-decoration:underline}.title-row button:focus-visible{outline:2px solid #7c9c58;outline-offset:3px;border-radius:3px}.title-track{height:12px;background:#f0f4e9;border-radius:0 5px 5px 0;border-left:1px solid #b6c8a5}.title-track>span{display:block;height:100%;background:#a6c58b;border-radius:0 5px 5px 0}.title-row strong{font-size:12px;color:#576c48;text-align:right;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums}.title-chart>small{display:block;font-size:11px;color:#88947f;margin-top:17px;line-height:1.6}
@media(max-width:400px){.title-row{grid-template-columns:80px minmax(0,1fr) 40px;gap:8px}.chart-heading{gap:8px}.chart-heading h2{font-size:15px}}
</style>
