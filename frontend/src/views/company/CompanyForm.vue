<template>
  <dialog ref="drawer" class="company-drawer" aria-labelledby="company-form-title" @cancel.prevent="cancel">
  <form class="company-form" @submit.prevent="save">
    <header class="company-form-heading"><div><h2 id="company-form-title">{{ record ? '编辑医药公司' : '新增医药公司' }}</h2><p>完善公司信息，便于统一管理与政策关联</p></div><button class="drawer-close" type="button" aria-label="关闭公司表单" :disabled="busy" @click="cancel">×</button></header>
    <div class="company-form-fields">
    <label>公司名称<input v-model="form.companyName" required maxlength="100" :disabled="busy" /></label>
    <label>联系电话<input v-model="form.phone" required maxlength="32" :disabled="busy" /></label>
    <label>地址<input v-model="form.address" required maxlength="255" :disabled="busy" /></label>
    <label>简介<textarea v-model="form.introduction" :disabled="busy"></textarea></label>
    <p v-if="error" class="company-form-error" role="alert">{{ error }}</p>
    </div>
    <footer class="company-form-footer"><button type="button" :disabled="busy" @click="cancel">取消</button><button class="company-save" type="submit" :disabled="busy">{{ busy ? '保存中…' : '保存' }}</button></footer>
  </form>
  </dialog>
</template>
<script>
import { companyApi } from '../../api/company'
export default {
  props: { record: { type: Object, default: null }, api: { type: Object, default: () => companyApi() } },
  data() {
    const source = this.record || {}
    return { form: { companyName: source.companyName || '', phone: source.phone || '', address: source.address || '', introduction: source.introduction || '' }, busy: false, error: '' }
  },
  mounted() {
    this.returnFocus = document.activeElement
    this.$refs.drawer.showModal()
    this.$nextTick(() => this.$el.querySelector('input')?.focus())
  },
  beforeDestroy() {
    this.$refs.drawer?.close()
    if (this.returnFocus?.isConnected) this.returnFocus.focus()
  },
  methods: {
    cancel() { if (!this.busy) this.$emit('cancel') },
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
.company-drawer{box-sizing:border-box;position:fixed;inset:0 0 0 auto;width:min(520px,100%);height:100%;max-height:100%;max-width:100%;margin:0;border:0;border-left:1px solid #dde6d4;border-radius:18px 0 0 18px;padding:0;background:#fff;color:#193828;box-shadow:-15px 0 70px #1938281c}.company-drawer::backdrop{background:#19382859;backdrop-filter:blur(3px)}
.company-form{display:flex;flex-direction:column;min-height:100%;margin:0;padding:0;color:#193828;background:#fff;border:0;border-radius:0}.company-form-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;padding:26px 28px;border-bottom:1px solid #e7eddf;background:#fafcf7;height:auto;box-shadow:none}.company-form h2{font-size:21px;font-weight:650;margin:0 0 7px;letter-spacing:-.3px}.company-form-heading p{margin:0;font-size:12px;color:#87937c;line-height:1.7}.company-form button{font:inherit;font-size:13px;border:1px solid #d1dec4;padding:10px 20px;border-radius:8px;color:#536f43;background:#fff;cursor:pointer}.company-form button:disabled{opacity:.55;cursor:default}.company-form .drawer-close{padding:0;width:29px;height:29px;flex-shrink:0;font-size:23px;background:none;border:0;color:#8a967e;line-height:1}.company-form button:focus-visible{outline:3px solid #7c9c58;outline-offset:3px}.company-form-fields{padding:10px 28px 26px;flex:1}.company-form label{display:block;margin:22px 0 0;font-size:13px;font-weight:500;color:#4e653f}.company-form input,.company-form textarea{display:block;box-sizing:border-box;width:100%;padding:11px 13px;margin-top:9px;border:1px solid #d6dfcd;border-radius:8px;font:inherit;font-size:14px;color:#193828;background:#fff;line-height:1.6}.company-form textarea{min-height:125px;resize:vertical}.company-form input:focus,.company-form textarea:focus{border-color:#8da877;outline:2px solid #e3efd9}.company-form-footer{display:flex;justify-content:flex-end;gap:10px;position:sticky;bottom:0;padding:18px 28px;margin-top:auto;background:#fff;border-top:1px solid #e7eddf;width:auto}.company-form .company-save{color:#fff;background:#365f32;border-color:#365f32}.company-form .company-form-error{background:#fff3e8;border:1px solid #eed6c1;color:#a47050;padding:11px 13px;border-radius:8px;margin-top:20px;font-size:12px;line-height:1.7}
@media(max-width:540px){.company-drawer{width:100%;border-radius:0}.company-form-heading{padding:22px 20px}.company-form-fields{padding:0 20px 22px}.company-form-footer{padding:16px 20px}.company-form h2{font-size:20px}}
</style>
