<template>
  <div class="location-map-panel">
    <div class="map-toolbar" :class="{ 'map-toolbar--picking': picking }">
      <div class="map-caption">
        <span class="map-heading-icon" aria-hidden="true">🗺️</span>
        <div class="map-heading-text">
          <h2>网点地图</h2>
          <span class="map-count">{{ points.length }} 个点位</span>
        </div>
      </div>
      <button class="map-pick" type="button" :aria-pressed="picking" @click="$emit('toggle-picking')">
        <span aria-hidden="true">{{ picking ? '✕' : '📍' }}</span>
        {{ picking ? '取消选点' : '选点新增' }}
      </button>
    </div>
    <div class="map-guide">
      <span class="map-key"><span class="map-key-pin" aria-hidden="true">+</span>网点</span>
      <span class="map-key"><span class="map-key-group" aria-hidden="true">3</span>附近网点数量</span>
      <span class="map-hint" role="status">{{ picking ? '点击地图空白处取点' : '点网点编辑，点数字展开附近药店。' }}</span>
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
.location-map-panel { margin: 0 16px 16px; border: 1px solid #ccded7; border-radius: 12px; overflow: hidden; }
.map-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 18px;
  padding: 14px 16px;
  color: #1b503f;
  background:
    radial-gradient(ellipse at 78% 110%, transparent 0 105px, #ffffff68 106px 107px, transparent 108px 129px, #ffffff68 130px 131px, transparent 132px),
    linear-gradient(100deg, #e3f5ee, #c7e9df);
}
.map-toolbar--picking { background: #f8ecdc; }
.map-caption { display: flex; align-items: center; gap: 11px; }
.map-heading-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid #ffffffa6;
  border-radius: 10px;
  background: #fff9;
  font: 22px/1 "Segoe UI Emoji", "Apple Color Emoji", sans-serif;
}
.map-heading-text { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 11px; }
.map-heading-text h2 { font-size: 18px; letter-spacing: .02em; }
.map-count { color: #336d5e; font-size: 13px; font-variant-numeric: tabular-nums; }
.map-pick {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid #216449;
  border-radius: 7px;
  padding: 7px 12px;
  background: #216449;
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.map-pick:hover { background: #184c38; }
.map-pick[aria-pressed="true"] { color: #714c27; border-color: #d3b090; background: #fff9ef; }
.map-pick:focus-visible { outline: 2px solid #216449; outline-offset: 2px; }

.map-guide {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px 14px;
  padding: 8px 16px;
  border-block: 1px solid #d7e7e1;
  background: #fff;
  color: #3d675a;
  font-size: 12px;
}
.map-key { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.map-key-pin, .map-key-group { display: inline-grid; place-items: center; width: 17px; height: 17px; color: #fff; font-weight: 700; }
.map-key-pin { border-radius: 5px 5px 5px 2px; background: #1d7b64; }
.map-key-group { border-radius: 50%; color: #653d17; background: #f1c885; }
.map-hint { margin-inline-start: auto; color: #496a60; }

::v-deep .single-pin, ::v-deep .cluster { box-shadow: 0 2px 7px #12392f54; }
::v-deep .single-pin { background: #1d7b64; border-radius: 9px 9px 9px 3px; font-size: 19px; }
::v-deep .single-pin:hover { background: #0f5544; }
::v-deep .cluster { color: #633e1e; background: #f1c885; outline-color: #d999493d; }
::v-deep .cluster:hover { background: #e8b168; }
::v-deep .point-card {
  width: min(278px, calc(100% - 20px));
  padding: 13px 13px 12px;
  border: 1px solid #cfdfd7;
  border-radius: 11px;
  color: #1c4b3e;
  background: #fff;
}
::v-deep .point-card-heading { display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 2px 8px; padding-right: 17px; }
::v-deep .point-card-heading > .point-card-icon {
  grid-row: span 2;
  display: grid;
  align-self: start;
  place-items: center;
  height: 32px;
  border-radius: 7px;
  background: #e6f3eb;
  font-size: 17px;
}
::v-deep .point-card-heading b { color: #1c4b3e; }
::v-deep .point-card .point-coordinate { padding: 5px 8px; border-radius: 5px; background: #f0f6f3; color: #386356; font-variant-numeric: tabular-nums; }
::v-deep .point-card button { white-space: normal; overflow-wrap: anywhere; }
::v-deep .point-card .point-group-item { padding: 5px 8px; border: 1px solid #d5e5dd; border-radius: 6px; color: #215745; background: #f8fcfa; text-align: left; }
::v-deep .point-card .point-edit { padding: 5px 8px; border: 1px solid #216449; border-radius: 6px; color: #fff; background: #216449; }
@media (max-width: 730px) {
  .location-map-panel { margin: 0 8px 8px; }
  .map-toolbar, .map-guide { padding-inline: 10px; }
  .map-hint { margin-inline-start: 0; }
}
</style>
