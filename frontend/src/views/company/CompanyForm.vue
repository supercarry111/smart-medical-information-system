<template>
  <form class="company-form" @submit.prevent="save">
    <h2>{{ record ? '编辑医药公司' : '新增医药公司' }}</h2>
    <label>公司名称<input v-model="form.companyName" required maxlength="100" :disabled="busy" /></label>
    <label>联系电话<input v-model="form.phone" required maxlength="32" :disabled="busy" /></label>
    <label>地址<input v-model="form.address" required maxlength="255" :disabled="busy" /></label>
    <label>简介<textarea v-model="form.introduction" :disabled="busy"></textarea></label>
    <p v-if="error" role="alert">{{ error }}</p>
    <button type="submit" :disabled="busy">{{ busy ? '保存中…' : '保存' }}</button>
    <button type="button" :disabled="busy" @click="$emit('cancel')">取消</button>
  </form>
</template>
<script>
import { companyApi } from '../../api/company'
export default {
  props: { record: { type: Object, default: null }, api: { type: Object, default: () => companyApi() } },
  data() {
    const source = this.record || {}
    return { form: { companyName: source.companyName || '', phone: source.phone || '', address: source.address || '', introduction: source.introduction || '' }, busy: false, error: '' }
  },
  methods: {
    async save() {
      if (this.busy) return
      if (['companyName', 'phone', 'address'].some(key => !this.form[key].trim())) { this.error = '公司名称、电话和地址不能为空'; return }
      this.busy = true
      this.error = ''
      try {
        if (this.record) await this.api.update(this.record.id, this.form)
        else await this.api.create(this.form)
        this.$emit('saved')
      } catch (error) {
        this.error = error.response && error.response.status === 409 ? '公司名称已存在，请修改后重试。' : '保存失败，请检查输入后重试。'
      } finally { this.busy = false }
    }
  }
}
</script>
<style scoped>
.company-form{padding:22px;border:1px solid #d2dfc7;border-radius:12px;background:white;color:#193828}.company-form label{display:block;margin:14px 0}.company-form input,.company-form textarea{display:block;box-sizing:border-box;width:100%;padding:10px;margin-top:6px;border:1px solid #b7c9a9;border-radius:6px;font:inherit}.company-form button{padding:8px 18px;margin-right:10px;border:1px solid #b7c9a9;border-radius:6px;background:#e7f4da;color:#193828;cursor:pointer}.company-form p{color:#8a4529}
</style>
