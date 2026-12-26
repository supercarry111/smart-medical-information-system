<template>
  <div class="catalog-fields catalog-drug-form">
    <div class="catalog-drug-data">
      <div class="catalog-field-legend">
        <p class="catalog-field-group">药品资料</p>
        <span class="catalog-help"><span class="catalog-required" aria-hidden="true">*</span> 为必填项</span>
      </div>
      <label><span>药品名称 <span class="catalog-required" aria-hidden="true">*</span></span>
        <input name="drugName" ref="drugName"
          :aria-invalid="!!errors.drugName" :aria-describedby="errors.drugName ? 'catalog-error-drugName' : null"
          :value="form.drugName" required maxlength="200" @input="set('drugName', $event)">
        <span v-if="errors.drugName" id="catalog-error-drugName"
          class="catalog-field-error" role="alert">{{ errors.drugName }}</span>
      </label>
      <div class="pair">
        <label><span>规格 <span class="catalog-required" aria-hidden="true">*</span></span>
          <input name="specification" ref="specification"
            :aria-invalid="!!errors.specification" :aria-describedby="errors.specification ? 'catalog-error-specification' : null"
            :value="form.specification" required maxlength="200" @input="set('specification', $event)">
          <span v-if="errors.specification" id="catalog-error-specification"
            class="catalog-field-error" role="alert">{{ errors.specification }}</span>
        </label>
        <label><span>价格（元） <span class="catalog-required" aria-hidden="true">*</span></span>
          <input name="price" ref="price"
            :aria-invalid="!!errors.price" :aria-describedby="errors.price ? 'catalog-error-price' : null"
            :value="form.price" inputmode="decimal" maxlength="16" required @input="setPrice">
          <span v-if="errors.price" id="catalog-error-price"
            class="catalog-field-error" role="alert">{{ errors.price }}</span>
        </label>
      </div>
      <div class="pair">
        <label><span>所属公司 <span class="catalog-required" aria-hidden="true">*</span></span>
          <select name="companyId" ref="companyId"
            :aria-invalid="!!errors.companyId" :aria-describedby="errors.companyId ? 'catalog-error-companyId' : null"
            :value="form.companyId" required @change="set('companyId', $event)">
            <option disabled value="">请选择公司</option>
            <option v-for="item in companies" :key="item.id" :value="item.id">{{ item.companyName }}</option>
          </select>
          <span v-if="errors.companyId" id="catalog-error-companyId"
            class="catalog-field-error" role="alert">{{ errors.companyId }}</span>
        </label>
        <label><span>医保政策 <span class="catalog-required" aria-hidden="true">*</span></span>
          <select name="insurancePolicyId" ref="insurancePolicyId"
            :aria-invalid="!!errors.insurancePolicyId" :aria-describedby="errors.insurancePolicyId ? 'catalog-error-insurancePolicyId' : null"
            :value="form.insurancePolicyId" required @change="set('insurancePolicyId', $event)">
            <option disabled value="">请选择政策</option>
            <option v-for="item in policies" :key="item.id" :value="item.id">{{ item.title }}</option>
          </select>
          <span v-if="errors.insurancePolicyId" id="catalog-error-insurancePolicyId"
            class="catalog-field-error" role="alert">{{ errors.insurancePolicyId }}</span>
        </label>
      </div>
    </div>
    <drug-image-upload :preview="preview" :checking="checking" @choose="$emit('choose', $event)" />
  </div>
</template>

<script>
import DrugImageUpload from './DrugImageUpload.vue'
import { catalogValidation, requiredText } from './validation'

function priceError(value) {
  const price = String(value ?? '')
  if (!price) return '请填写价格'
  return /^[0-9]{1,8}(\.[0-9]{1,2})?$/.test(price)
    ? '' : '请输入 0–9 的半角数字，允许小数点，最多 8 位整数和 2 位小数。'
}

const validate = catalogValidation({
  drugName: requiredText('药品名称', 100),
  specification: requiredText('规格', 100),
  price: priceError,
  companyId: value => value ? '' : '请选择所属公司',
  insurancePolicyId: value => value ? '' : '请选择医保政策',
})

export default {
  components: { DrugImageUpload },
  props: { form: Object, companies: Array, policies: Array, preview: String, checking: Boolean },
  mixins: [validate],
  methods: {
    setPrice(event) {
      const error = priceError(event.target.value)
      this.set('price', event)
      this.$set(this.errors, 'price', error)
    },
  },
}
</script>
