<template>
  <section class="title-chart">
    <h2>医师职称分布</h2>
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
.title-chart h2{font-size:18px;margin:0 0 18px;color:#193828}.title-row{display:grid;grid-template-columns:100px 1fr 70px;gap:10px;align-items:center;margin:13px 0}.title-row button{background:transparent;border:0;text-align:left;color:#193828;cursor:pointer;text-decoration:underline;padding:6px 0}.title-track{height:15px;background:#f0f4ed;border-left:1px solid #52674e}.title-track span{display:block;height:100%;background:#c7dba9;border-radius:0 5px 5px 0}.title-row strong{font-size:13px;text-align:right}.title-chart small{color:#596b54}
</style>
