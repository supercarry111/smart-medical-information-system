<template>
  <dialog ref="modal" aria-labelledby="policy-edit-title" @cancel.prevent="close">
    <form @submit.prevent="submit">
      <h2 id="policy-edit-title">{{ action }}{{ config.label }}</h2>
      <fieldset :disabled="saving">
        <label class="wide">政策标题<input name="title" v-model.trim="form.title" maxlength="255" required autofocus></label>
        <label>分类<select name="category" v-model="form.category" required>
          <option value="" disabled>请选择分类</option>
          <option v-for="x in config.categories" :key="x">{{x}}</option>
        </select></label>
        <label>发布日期<input name="publishDate" v-model="form.publishDate" type="date" required></label>
        <label v-if="company" class="wide">所属公司<select name="companyId" v-model="form.companyId" required>
          <option value="" disabled>请选择公司</option>
          <option v-for="c in options" :key="c.id" :value="c.id">{{c.companyName}} · {{c.id}}</option>
        </select></label>
        <template v-else>
          <label>报销比例（%）<input name="rate" v-model="form.reimbursementRate" type="number" min="0" max="100" step="0.01" required></label>
          <label>生效日期<input name="effectiveDate" v-model="form.effectiveDate" type="date" required></label>
          <label class="wide">适用城市<select name="cityCode" v-model="form.cityCode">
            <option value="">不限地区</option>
            <option v-for="c in options" :key="c.cityCode" :value="c.cityCode">{{c.cityName}} · {{c.cityCode}}</option>
          </select></label>
        </template>
        <label class="wide">政策正文<textarea name="message" v-model.trim="form.message" rows="5" required></textarea></label>
      </fieldset>
      <p role="alert">{{ error }}</p>
      <div class="buttons">
        <button type="button" @click="close" :disabled="saving">取消</button>
        <button class="save" :disabled="saving || !ready">{{saving?'保存中…':'保存'}}</button>
      </div>
    </form>
  </dialog>
</template>
<script>
import {sources,policyOptions,savePolicy} from '../../api/policy'
export default {
  props:{source:String,row:Object,companyId:String},
  data(){
    const r=this.row
    return {options:[],ready:false,saving:false,error:'',form:{
      title:r.title||'',message:r.message||'',category:r.category||'',publishDate:r.publishDate||'',
      companyId:r.companyId||this.companyId||'',cityCode:r.cityCode||'',
      reimbursementRate:r.reimbursementRate??'',effectiveDate:r.effectiveDate||''
    }}
  },
  computed:{
    company(){return this.source==='companyPolicy'},
    config(){return sources[this.source]},
    action(){return this.row.id?'编辑':'新增'}
  },
  async mounted(){
    this.$refs.modal.showModal()
    this.task=new AbortController()
    try{
      this.options=await policyOptions(this.company,this.task.signal)
      this.ready=true
    }catch{this.error='选项加载失败，请关闭后重试。'}
  },
  beforeDestroy(){this.task?.abort()},
  methods:{
    close(){if(!this.saving)this.$emit('close')},
    async submit(){
      if(this.saving||!this.ready)return
      const {title,message,category,publishDate,companyId,cityCode,reimbursementRate,effectiveDate}=this.form
      if(!title.trim()||!message.trim())return this.error='标题和正文不能为空。'
      if(new TextEncoder().encode(message).length>65535)return this.error='正文超过 65535 字节。'
      const body={title,message,category,publishDate}
      if(this.company){
        if(!this.options.some(c=>c.id===companyId))return this.error='请重新选择公司。'
        body.companyId=companyId
      }else{
        if(cityCode&&!this.options.some(c=>c.cityCode===cityCode))return this.error='请重新选择城市。'
        if(!/^\d+(?:\.\d{1,2})?$/.test(String(reimbursementRate))||Number(reimbursementRate)>100)
          return this.error='报销比例须为 0～100，最多两位小数。'
        Object.assign(body,{cityCode:cityCode||null,reimbursementRate:Number(reimbursementRate),effectiveDate})
      }
      this.saving=true
      try{
        await savePolicy(this.source,this.row.id,body)
        this.$emit('saved',this.action)
      }catch(e){
        this.error=({400:'请检查政策字段和关联信息。',403:'无权保存政策。',404:'记录已删除，请刷新列表。',409:'数据冲突，请检查关联信息。'})[e.response?.status]||'保存未确认，请刷新核对。'
      }finally{this.saving=false}
    }
  }
}
</script>
<style scoped>
dialog{width:min(580px,95vw);max-height:90vh;padding:22px;border:1px solid #cde3d8;border-radius:14px;color:#193e34}
dialog::backdrop{background:#102a2590}
form{display:block;margin:0}
fieldset{display:grid;grid-template-columns:1fr 1fr;gap:14px;border:none;padding:0;margin:18px 0;min-width:0}
label{min-width:0;display:grid;gap:5px}
.wide{grid-column:1/-1}
input,select,textarea,button{font:inherit;min-width:0;padding:8px 12px;background:white;border:1px solid #b7d1c6;border-radius:6px;color:inherit}
.buttons{display:flex;justify-content:flex-end;gap:10px}
.save{background:#176349;color:white}
button{cursor:pointer}
button:disabled{opacity:.55}
p{color:#982d24}
@media(max-width:500px){fieldset{grid-template-columns:1fr}}
</style>
