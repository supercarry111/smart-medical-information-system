<template>
  <dialog ref="modal" aria-labelledby="location-heading" @cancel.prevent="cancel">
    <form ref="form" @submit.prevent="save" @input="issue = ''" @change="issue = ''">
      <h2 id="location-heading">{{ draft.id ? '编辑网点' : '新增网点' }}</h2>
      <fieldset :disabled="saving || uncertain">
        <label>药店名称<input name="pharmacyName" v-model.trim="draft.pharmacyName" maxlength="100" required autofocus></label>
        <div class="pair">
          <label>所属城市
            <select name="cityCode" v-model="draft.cityCode" required>
              <option disabled value="">请选择城市</option>
              <option v-for="c in cities" :key="c.cityCode" :value="c.cityCode">{{ c.cityName }}</option>
            </select>
          </label>
          <label>电话（选填）<input name="phone" v-model.trim="draft.phone" maxlength="32"></label>
        </div>
        <label>详细地址<input name="address" v-model.trim="draft.address" maxlength="255" required></label>
        <div class="pair">
          <label>经度 · GCJ-02<input name="longitude" v-model.trim="draft.longitude" required></label>
          <label>纬度 · GCJ-02<input name="latitude" v-model.trim="draft.latitude" required></label>
        </div>
      </fieldset>
      <p v-if="draft.id && value.cityCode !== draft.cityCode">已换城市，请核对地址和经纬度。保存后网点将移到新城市。</p>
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
      issue: '', saving: false, uncertain: false
    }
  },
  mounted() { this.$refs.modal.showModal() },
  methods: {
    cancel() {
      if (!this.saving) this.$emit('cancel', this.uncertain)
    },
    invalid(field, reason) {
      this.issue = reason
      this.$nextTick(() => this.$refs.form?.elements.namedItem(field)?.focus())
    },
    async save() {
      if (this.saving || this.uncertain) return
      const f = this.draft
      if (!f.pharmacyName.trim()) return this.invalid('pharmacyName', '请填写药店名称')
      if (!f.address.trim()) return this.invalid('address', '请填写详细地址')
      for (const [field, limit, name] of [['longitude', 180, '经度'], ['latitude', 90, '纬度']]) {
        if (!/^-?\d+(\.\d+)?$/.test(f[field]) || Math.abs(Number(f[field])) > limit) {
          return this.invalid(field, name + '应在 -' + limit + ' 到 ' + limit + ' 之间')
        }
      }
      const body = { ...f, longitude: Number(f.longitude), latitude: Number(f.latitude) }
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
dialog { color: #193828; max-height: 90vh; overflow: auto; }
h2 { margin: 0 0 16px; }
fieldset { display: grid; gap: 14px; margin: 0; padding: 0; border: 0; min-width: 0; }
label { display: grid; gap: 6px; min-width: 0; }
input, select { width: 100%; min-width: 0; }
.end { justify-content: flex-end; margin-top: 20px; }
.submit { color: white; background: #38634a; }
p { color: #854922; }
[role=alert] { color: #a53e29; }
</style>
