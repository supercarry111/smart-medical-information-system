<template>
  <div class="catalog-fields">
    <label>药品名称<output>{{ drug.drugName }}</output></label>
    <div class="pair">
      <label>规格<output>{{ drug.specification }}</output></label>
      <label>价格（元）<output>{{ drug.price == null ? '价格未收录' : Number(drug.price).toFixed(2) }}</output></label>
    </div>
    <div class="pair">
      <label>所属公司<output>{{ drug.companyName }}</output></label>
      <label>医保政策<output>{{ drug.insurancePolicyName || '—' }}</output></label>
    </div>
    <img v-if="preview" :src="preview" alt="药品图片" :class="{zoomed}" @click="zoomed=!zoomed" title="点击切换图片大小">
    <sample-carton v-else-if="!drug.imagePath" />
    <p v-else class="catalog-help">照片暂不可用</p>
  </div>
</template>

<script>
import SampleCarton from './SampleCarton.vue'
export default {
  components: { SampleCarton },
  props: { drug: { type: Object, required: true }, preview: String },
  data: () => ({ zoomed: false })
}
</script>

<style scoped>
output {
  display: block;
  padding: 10px 12px;
  margin-top: 5px;
  background: #f4f8f6;
  border: 1px solid #dde9e3;
  border-radius: 6px;
  color: #254b3d;
  font-weight: 400;
  line-height: 1.5;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
</style>
