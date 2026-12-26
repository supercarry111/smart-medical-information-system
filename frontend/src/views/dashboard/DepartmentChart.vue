<template>
  <section class="department-chart">
    <div class="chart-heading"><h2>医师科室分布</h2><span>科室构成</span></div>
    <p v-if="!total">暂无科室人数</p>
    <div v-else class="department-body">
      <button class="department-ring" type="button" :style="{ background: gradient }" :aria-label="percentage ? '切换显示总人数' : '切换显示百分比'" @click="percentage = !percentage">
        <span>{{ percentage ? '100%' : total + ' 人' }}<small>{{ percentage ? '科室总占比' : '医师总人数' }}</small></span>
      </button>
      <ul>
        <li v-for="(row, index) in rows" :key="index"><i :style="{background: colors[index % colors.length]}"></i>
          <span>{{ row.label || '未填写' }}</span><strong>{{ percentage ? (row.count / total * 100).toFixed(1) + '%' : row.count + ' 人' }}</strong>
        </li>
      </ul>
    </div>
  </section>
</template>
<script>
export default {
  props: { rows: { type: Array, default: () => [] } },
  data: () => ({ percentage: false, colors: ['#a9c58d', '#e1bb76', '#cea38e', '#b9a8c9', '#879d78', '#dbcfb5'] }),
  computed: {
    total() { return this.rows.reduce((sum, row) => sum + row.count, 0) },
    gradient() {
      let position = 0
      const stops = this.rows.map((row, index) => {
        const start = position
        position += row.count / this.total * 100
        return this.colors[index % this.colors.length] + ' ' + start + '% ' + position + '%'
      })
      return 'conic-gradient(' + stops.join(',') + ')'
    }
  }
}
</script>
<style scoped>
.chart-heading{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:17px}.chart-heading h2{font-size:16px;font-weight:650;margin:0;color:#193828}.chart-heading>span{font-size:11px;color:#829077;white-space:nowrap}.department-chart>p{color:#7b8873;font-size:13px;padding:40px 0;text-align:center}.department-body{display:flex;align-items:center;justify-content:space-around;gap:20px;flex-wrap:wrap}.department-ring{width:153px;height:153px;border:0;border-radius:50%;padding:19px;flex-shrink:0;cursor:pointer}.department-ring>span{display:flex;height:100%;background:white;border-radius:50%;align-items:center;justify-content:center;flex-direction:column;font-family:inherit;font-weight:600;font-size:24px;line-height:1.3;color:#193828;font-variant-numeric:tabular-nums}.department-ring small{font-size:10px;font-weight:400;margin-top:5px;color:#819174}.department-ring:focus-visible{outline:3px solid #7c9c58;outline-offset:4px}.department-body ul{padding:0;list-style:none;max-height:156px;overflow:auto;flex:1;min-width:125px;margin:0}.department-body li{display:flex;align-items:center;gap:8px;margin:13px 0;font-size:12px;color:#627257}.department-body i{width:8px;height:8px;border-radius:3px;flex-shrink:0}.department-body li>span{overflow-wrap:anywhere}.department-body strong{margin-left:auto;white-space:nowrap;font-size:12px;font-weight:500;color:#36512c;font-variant-numeric:tabular-nums}
@media(max-width:1100px) and (min-width:761px){.department-ring{width:133px;height:133px;padding:17px}.department-body{gap:12px}.department-body ul{min-width:100px}}
@media(max-width:400px){.department-body{justify-content:center;gap:18px}.department-body ul{flex-basis:100%;min-width:0;max-height:170px}.department-ring{width:150px;height:150px}.chart-heading h2{font-size:15px}}
</style>
