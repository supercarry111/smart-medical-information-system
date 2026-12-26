<template>
  <div class="catalog-upload">
    <label for="catalog-drug-file">药品图片 <span class="catalog-help">（选填）</span></label>
    <img v-if="preview" :src="preview" alt="药品图片" :class="{zoomed}" @click="zoomed=!zoomed" title="点击切换图片大小">
    <div v-else class="catalog-upload-empty"><span aria-hidden="true">＋</span>暂无图片</div>
    <input id="catalog-drug-file" type="file" :disabled="checking" accept="image/jpeg,image/png"
      aria-describedby="catalog-upload-help" @change="$emit('choose', $event)">
    <p class="catalog-help" id="catalog-upload-help">JPG / PNG，最大 5 MiB、2400 万像素。留空保留原图。</p>
  </div>
</template>

<script>
export default {
  props: { preview: String, checking: Boolean },
  data: () => ({ zoomed: false })
}
</script>
