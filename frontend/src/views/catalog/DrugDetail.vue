<template>
  <div>
    <label>药品名称<input :value="drug.drugName"></label>
    <div class="pair">
      <label>规格<input :value="drug.specification"></label>
      <label>价格（元）<input :value="drug.price"></label>
    </div>
    <div class="pair">
      <label>所属公司<input :value="drug.companyName"></label>
      <label>医保政策<input :value="drug.insurancePolicyName"></label>
    </div>
    <img v-if="preview" :src="preview" alt="药品图片" :class="{zoomed}" @click="zoomed=!zoomed" title="点击切换图片大小">
    <span v-else>暂无图片</span>
  </div>
</template>

<script>
export default {
  props: { drug: { type: Object, required: true }, preview: String },
  data: () => ({ zoomed: false })
}
</script>
