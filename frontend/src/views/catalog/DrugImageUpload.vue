<template>
  <div>
    <label>药品图片 · JPG / PNG，最大 5 MiB、2400 万像素，留空保留原图
      <input type="file" :disabled="checking" accept="image/jpeg,image/png" @change="$emit('choose', $event)">
    </label>
    <img v-if="preview" :src="preview" alt="药品图片" :class="{zoomed}" @click="zoomed=!zoomed" title="点击切换图片大小">
  </div>
</template>

<script>
export default {
  props: { preview: String, checking: Boolean },
  data: () => ({ zoomed: false })
}
</script>
