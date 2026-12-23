<template>
  <div>
    <div class="line strip">
      <span>{{ picking ? '请点击地图空白位置取点' : '高德地图 · 数字展开附近药店，单点编辑' }}　{{ points.length }} 个点位</span>
      <button type="button" @click="$emit('toggle-picking')">{{ picking ? '取消选点' : '选点新增' }}</button>
    </div>
    <point-map :focus-id="focusId" :points="points" :picking="picking"
      @failed="$emit('failed', $event)" @edit="$emit('edit', $event)" @pick="$emit('pick', $event)" />
  </div>
</template>

<script>
import PointMap from '../../point-map'

export default {
  components: { PointMap },
  props: { focusId: String, points: { type: Array, required: true }, picking: Boolean }
}
</script>

<style scoped>
.strip { background: #e7f4da; color: #193828; }
::v-deep .single-pin, ::v-deep .cluster { background: #38634a; box-shadow: 0 2px 8px #19382855; }
::v-deep .single-pin:hover, ::v-deep .cluster:hover { background: #193828; }
::v-deep .cluster { outline-color: #a6c38a66; }
</style>
