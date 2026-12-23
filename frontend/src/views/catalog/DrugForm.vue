<template>
  <div>
    <label>药品名称<input name="drugName" :value="form.drugName" required maxlength="100" @input="set('drugName', $event)"></label>
    <div class="pair">
      <label>规格<input name="specification" :value="form.specification" required maxlength="100" @input="set('specification', $event)"></label>
      <label>价格（元）<input name="price" :value="form.price" inputmode="decimal" required @input="set('price', $event)"></label>
    </div>
    <div class="pair">
      <label>所属公司<select name="companyId" :value="form.companyId" required @change="set('companyId', $event)">
        <option disabled value="">请选择公司</option>
        <option v-for="item in companies" :key="item.id" :value="item.id">{{ item.companyName }}</option>
      </select></label>
      <label>医保政策<select name="insurancePolicyId" :value="form.insurancePolicyId" required @change="set('insurancePolicyId', $event)">
        <option disabled value="">请选择政策</option>
        <option v-for="item in policies" :key="item.id" :value="item.id">{{ item.title }}</option>
      </select></label>
    </div>
    <drug-image-upload :preview="preview" :checking="checking" @choose="$emit('choose', $event)" />
  </div>
</template>

<script>
import DrugImageUpload from './DrugImageUpload.vue'

export default {
  components: { DrugImageUpload },
  props: { form: Object, companies: Array, policies: Array, preview: String, checking: Boolean },
  methods: {
    set(field, event) { this.$emit('field', field, event.target.value) }
  }
}
</script>
