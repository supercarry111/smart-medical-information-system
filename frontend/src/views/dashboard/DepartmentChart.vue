<template>
  <section class="department-chart">
    <h2>医师科室分布</h2>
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
.department-chart h2{font-size:18px;margin:0 0 18px;color:#193828}.department-body{display:flex;align-items:center;gap:20px;flex-wrap:wrap}.department-ring{width:155px;height:155px;border:0;border-radius:50%;padding:21px;flex-shrink:0;cursor:pointer}.department-ring>span{display:flex;height:100%;background:white;border-radius:50%;align-items:center;justify-content:center;flex-direction:column;font-size:22px;color:#193828}.department-ring small{font-size:11px;margin-top:5px}.department-body ul{padding:0;list-style:none;max-height:195px;overflow:auto;flex:1;min-width:145px}.department-body li{display:flex;align-items:center;gap:8px;margin:13px 0;font-size:13px}.department-body i{width:9px;height:9px;border-radius:50%;flex-shrink:0}.department-body strong{margin-left:auto;white-space:nowrap}
</style>
