<template>
  <dialog class="location-form" ref="modal" aria-labelledby="location-heading" @cancel.prevent="cancel">
    <form ref="form" novalidate @submit.prevent="save" @input="clearError" @change="clearError">
      <div class="drawer-head">
        <h2 id="location-heading">{{ draft.id ? '编辑网点' : '新增网点' }}</h2>
        <button type="button" aria-label="关闭网点表单" :disabled="saving" @click="cancel">×</button>
      </div>
      <div class="drawer-body">
        <fieldset :disabled="saving || uncertain">
          <h3>网点信息</h3>
          <label class="wide">药店名称
            <input name="pharmacyName" v-model="draft.pharmacyName" placeholder="请输入药店全称"
              maxlength="100" required autofocus :aria-invalid="invalidField === 'pharmacyName'">
          </label>
          <label>所属城市
            <select name="cityCode" v-model="draft.cityCode" required :aria-invalid="invalidField === 'cityCode'">
              <option disabled value="">请选择城市</option>
              <option v-for="c in cities" :key="c.cityCode" :value="c.cityCode">{{ c.cityName }}</option>
            </select>
          </label>
          <label>电话（选填）
            <input type="tel" name="phone" v-model="draft.phone" maxlength="32" placeholder="座机或手机号码"
              :aria-invalid="invalidField === 'phone'">
          </label>
          <label class="wide">
            <span>详细地址 <small>{{ draft.address.length }} / 255</small></span>
            <input name="address" v-model="draft.address" maxlength="255" required placeholder="街道、门牌号及楼层"
              :aria-invalid="invalidField === 'address'">
          </label>
          <p class="wide" v-if="draft.id && value.cityCode !== draft.cityCode">
            已换城市，请核对地址和经纬度。保存后网点将移到新城市。
          </p>
          <h3>地图定位（GCJ-02）</h3>
          <label>经度
            <input name="longitude" v-model.trim="draft.longitude" required inputmode="decimal"
              placeholder="-180 至 180" :aria-invalid="invalidField === 'longitude'">
          </label>
          <label>纬度
            <input name="latitude" v-model.trim="draft.latitude" required inputmode="decimal"
              placeholder="-90 至 90" :aria-invalid="invalidField === 'latitude'">
          </label>
          <div class="wide hint">使用高德地图坐标，保存时保留 6 位小数。</div>
        </fieldset>
      </div>
      <p v-if="issue" role="alert">{{ issue }}</p>
      <div class="end">
        <button type="button" :disabled="saving" @click="cancel">{{ uncertain ? '关闭并刷新' : '取消' }}</button>
        <button class="submit" :disabled="saving || uncertain">{{ saving ? '保存中…' : '保存' }}</button>
      </div>
    </form>
  </dialog>
</template>

<script>
import { locations, message } from '../../store/modules/location'

export default {
  name: 'SaleLocationForm',
  props: { value: { type: Object, required: true }, cities: { type: Array, required: true } },
  data() {
    return {
      draft: { pharmacyName: '', address: '', cityCode: '', phone: '', longitude: '', latitude: '', ...this.value },
      issue: '', invalidField: '', saving: false, uncertain: false
    }
  },
  mounted() { this.$refs.modal.showModal() },
  methods: {
    cancel() {
      if (!this.saving) this.$emit('cancel', this.uncertain)
    },
    clearError(event) {
      if (!this.invalidField || this.invalidField === event.target.name) {
        this.issue = ''
        this.invalidField = ''
      }
    },
    invalid(field, reason) {
      this.issue = reason
      this.invalidField = field || ''
      this.$nextTick(() => this.$refs.form?.elements.namedItem(field)?.focus())
    },
    async save() {
      if (this.saving || this.uncertain) return
      const f = this.draft
      for (const [field, name, max] of [['pharmacyName', '药店名称', 100], ['address', '详细地址', 255]]) {
        const text = f[field].trim()
        if (!text) return this.invalid(field, '请填写' + name)
        if (text.length > max) return this.invalid(field, name + '最多 ' + max + ' 个字符')
        if (/[<>\p{Cc}]/u.test(text)) return this.invalid(field, name + '不能含有尖括号或控制字符')
      }
      if (!/^[0-9]{1,12}$/.test(f.cityCode)) return this.invalid('cityCode', '请选择所属城市')
      const phone = f.phone?.trim() || ''
      if (phone.length > 32 || (phone && (!/^[+＋]?[0-9()（） #转-]+$/.test(phone) || !/[0-9]/.test(phone)))) {
        return this.invalid('phone', '电话最多 32 个字符，请使用数字、区号或分机号，例如 024-12345678 转 123')
      }
      for (const [field, limit, name] of [['longitude', 180, '经度'], ['latitude', 90, '纬度']]) {
        const raw = String(f[field])
        if (!/^-?\d+(\.\d+)?$/.test(raw) || Math.abs(Number(raw)) > limit) {
          return this.invalid(field, name + '应在 -' + limit + ' 到 ' + limit + ' 之间')
        }
      }
      const body = {
        ...f, pharmacyName: f.pharmacyName.trim(), address: f.address.trim(),
        longitude: Number(f.longitude), latitude: Number(f.latitude)
      }
      this.saving = true
      try {
        const { data } = f.id ? await locations.update(f.id, body) : await locations.create(body)
        this.$emit('saved', data.id, !f.id)
      } catch (error) {
        this.uncertain = !error.response || [502, 504].includes(error.response.status)
        if (this.uncertain) this.issue = '保存结果未知，请关闭后先查询网点，避免重复提交。'
        else this.invalid(error.response.data?.field, message(error))
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style scoped>
.location-form {
  position: fixed;
  inset: 0 0 0 auto;
  margin: 0;
  width: min(620px, 100%);
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  padding: 0;
  border: 0;
  border-radius: 0;
  overflow: hidden;
  background: white;
  color: #193828;
  box-shadow: 0 18px 48px #19382838;
}
.location-form::backdrop { background: #12372c4d; backdrop-filter: blur(2px); }
@media (prefers-reduced-motion: no-preference) {
  .location-form[open] { animation: drawer-in .32s cubic-bezier(.2,.75,.28,1); }
}
@keyframes drawer-in { from { transform: translateX(100%); } to { transform: translateX(0); } }
form { height: 100%; display: flex; flex-direction: column; }
.drawer-head, .end { flex: none; display: flex; align-items: center; gap: 10px; }
.drawer-head { padding: 21px 28px; justify-content: space-between; border-bottom: 1px solid #dfe9e2; }
h2 { margin: 0; font-size: 21px; }
.drawer-body { flex: 1; overflow: auto; padding: 4px 28px 22px; }
fieldset { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 16px 20px; margin: 0; padding: 0; border: 0; min-width: 0; }
.wide, h3 { grid-column: 1 / -1; }
h3 { display: flex; align-items: center; gap: 12px; font-size: 14px; color: #17644a; margin: 18px 0 0; }
h3::after { content: ''; height: 1px; flex: 1; background: #dfe9e2; }
label { margin: 0; display: grid; gap: 6px; min-width: 0; font-size: 14px; font-weight: 500; color: #41564e; }
small, .hint { color: #607469; font-size: 13px; font-weight: 400; }
small { float: right; }
input, select, button {
  font: inherit;
  padding: 0 12px;
  border: 1px solid #19382838;
  border-radius: 6px;
  color: #193828;
  background: white;
}
input, select { width: 100%; min-width: 0; height: 42px; }
input::placeholder { color: #87948d; }
input:focus, select:focus { outline: 3px solid #d8efe6; border-color: #226442; }
[aria-invalid=true] { border-color: #af4032; }
.end { justify-content: flex-end; padding: 16px 28px; border-top: 1px solid #dfe9e2; }
button { cursor: pointer; min-width: 90px; height: 38px; font-size: 14px; font-weight: 600; border-radius: 10px; }
.drawer-head button { min-width: 34px; height: 34px; padding: 0; border: none; font-size: 24px; color: #506559; }
button:hover { background: #e7f4da; }
.submit { color: white; background: #226442; border-color: #226442; }
.submit:hover { background: #1b5236; }
button:disabled { cursor: not-allowed; opacity: .48; }
p { margin: 0; padding: 10px 12px; background: #fbf1ea; color: #854922; font-size: 14px; border-radius: 6px; overflow-wrap: anywhere; }
[role=alert] { margin: 0 28px 12px; color: #a13f1c; max-height: 20vh; overflow: auto; }
@media (max-width: 520px) {
  fieldset { grid-template-columns: 1fr; }
  .drawer-body { padding-inline: 18px; }
}
</style>
