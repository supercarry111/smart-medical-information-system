<template>
  <div class="catalog-fields">
    <label><span>报销事项 <span class="catalog-required" aria-hidden="true">*</span></span>
      <input name="title" ref="title" placeholder="例如：普通门诊费用报销"
        :aria-invalid="!!errors.title" :aria-describedby="errors.title ? 'catalog-error-title' : null"
        :value="form.title" required maxlength="200" @input="set('title', $event)">
      <span v-if="errors.title" id="catalog-error-title"
        class="catalog-field-error" role="alert">{{ errors.title }}</span>
    </label>
    <label>
      <span class="material-content-heading">
        <span>材料正文 <span class="catalog-required" aria-hidden="true">*</span></span>
        <span class="catalog-help catalog-character-count">{{ contentLength }} / 4000</span>
      </span>
      <textarea name="content" ref="content" rows="9" required maxlength="8000"
        :aria-invalid="!!errors.content"
        :aria-describedby="errors.content ? 'material-content-guide catalog-error-content' : 'material-content-guide'"
        :placeholder="contentExample" :value="form.content" @input="set('content', $event)"></textarea>
      <span v-if="errors.content" id="catalog-error-content"
        class="catalog-field-error" role="alert">{{ errors.content }}</span>
    </label>
    <p id="material-content-guide" class="material-content-guide">
      <span aria-hidden="true">📝</span>
      按 1、2、3 逐项换行。若有原件、份数等要求，写在该项后面。补充说明可另起一行。
    </p>
  </div>
</template>

<script>
import { catalogValidation, requiredText } from './validation'

const validate = catalogValidation({
  title: requiredText('报销事项', 100),
  content: requiredText('材料正文', 4000, true),
})

export default {
  props: { form: Object },
  mixins: [validate],
  computed: {
    contentLength() { return Array.from(this.form.content || '').length },
    contentExample() {
      return [
        '格式示例（请按实际报销要求填写）',
        '1. 医疗收费票据（原件）',
        '2. 就诊费用明细（1 份）',
        '',
        '补充说明：如需核对原件，请在这里注明。',
      ].join('\n')
    },
  },
}
</script>
