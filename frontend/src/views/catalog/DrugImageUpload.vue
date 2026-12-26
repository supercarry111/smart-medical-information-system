<template>
  <div class="catalog-upload">
    <label for="catalog-drug-file">药品图片 <span class="catalog-help">（选填）</span></label>
    <img v-if="preview" :src="preview" alt="药品图片" :class="{zoomed}" @click="zoomed=!zoomed" title="点击切换图片大小">
    <sample-carton v-else />
    <input id="catalog-drug-file" type="file" :disabled="checking" accept="image/jpeg,image/png"
      aria-describedby="catalog-upload-help" @change="$emit('choose', $event)">
    <p class="catalog-help" id="catalog-upload-help">JPG / PNG，最大 5 MiB、2400 万像素。不选文件时保留原图，无图时显示示例。</p>
  </div>
</template>

<script>
import SampleCarton from './SampleCarton.vue'
export default {
  components: { SampleCarton },
  props: { preview: String, checking: Boolean },
  data: () => ({ zoomed: false })
}
</script>
