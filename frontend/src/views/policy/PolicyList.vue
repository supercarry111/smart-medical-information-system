<template>
  <article class="policy-view" :aria-busy="busy">
    <div class="heading">
      <h1>{{ config.label }}</h1>
      <button v-if="admin" class="find" :disabled="busy" @click="editing={}">新增政策</button>
    </div>
    <PolicyEditor v-if="admin && editing" :source="source" :row="editing" :company-id="companyId"
      @close="editing=null" @saved="refresh" />
    <p v-if="companyId">当前公司编号 {{ companyId }} <router-link to="/companyPolicies">查看全部公司政策</router-link></p>
    <form @submit.prevent="load(1)">
      <input v-model.trim="keyword" type="search" aria-label="关键词"
        :placeholder="company ? '标题或正文' : '城市代码、城市名称、标题或正文'">
      <select v-model="category" aria-label="分类">
        <option value="">全部分类</option>
        <option v-for="item in config.categories" :key="item">{{item}}</option>
      </select>
      <button class="find">查询</button>
      <button type="button" @click="reset">重置</button>
    </form>
    <p role="status">{{busy ? '正在查询…' : notice}}</p>
    <div class="sheet">
      <table>
        <thead><tr><th>政策标题</th><th>{{company?'所属公司':'适用城市'}}</th><th>分类</th><th>发布日期</th><th>操作</th></tr></thead>
        <tbody>
          <template v-for="r in rows">
            <tr :key="r.id" :class="{chosen:expanded===r.id}">
              <td>{{r.title}}</td><td>{{company?r.companyName:(r.cityName || '不限地区')}}</td>
              <td>{{r.category}}</td><td>{{r.publishDate}}</td>
              <td><button type="button" :aria-expanded="expanded===r.id" @click="expanded=expanded===r.id?null:r.id">{{expanded===r.id?'收起正文':'展开正文'}}</button>
                <template v-if="admin">
                  <button :disabled="busy" @click="editing=r">编辑</button>
                  <button class="danger" :disabled="busy" @click="remove(r)">删除</button>
                </template>
              </td>
            </tr>
            <tr v-if="expanded===r.id" :key="'body-'+r.id" class="detail">
              <td colspan="5"><b v-if="!company">报销比例 {{r.reimbursementRate}}%　生效日期 {{r.effectiveDate}}</b><div>{{r.message}}</div></td>
            </tr>
          </template>
          <tr v-if="!rows.length && !busy && !notice"><td colspan="5">暂无匹配记录，请调整筛选条件。</td></tr>
        </tbody>
      </table>
    </div>
    <div class="pager">共 {{total}} 条
      <button :disabled="busy || page<=1" @click="load(page-1,null,applied)">上一页</button>
      第 {{page}} 页
      <button :disabled="busy || page*size>=total" @click="load(page+1,null,applied)">下一页</button>
    </div>
  </article>
</template>

<script>
import PolicyEditor from './PolicyEditor.vue'
import {sources,queryPolicy,deletePolicy} from '../../api/policy'
export default {
  components:{PolicyEditor},
  props:{admin:Boolean,source:{type:String,required:true},target:Object,companyId:String},
  data:()=>({editing:null,keyword:'',category:'',applied:{},page:1,size:10,total:0,rows:[],expanded:null,busy:false,notice:''}),
  computed:{
    config(){return sources[this.source]},
    company(){return this.source==='companyPolicy'}
  },
  watch:{target:{immediate:true,handler(value){value?this.locate(value):this.reset()}}},
  beforeDestroy(){this.pending?.abort()},
  methods:{
    async refresh(action){
      this.editing=null
      this.expanded=null
      const previous=this.rows.length===1 && action==='删除'
      const page=action==='新增'?1:Math.max(1,this.page-(previous?1:0))
      await this.load(page,null,this.applied)
      if(!this.notice)this.notice=action+'成功，已按当前筛选刷新。'
      else this.notice=action+'成功。'+this.notice
    },
    async remove(row){
      if(!this.admin || this.busy || !window.confirm('确认删除“'+row.title+'”？'))return
      this.busy=true
      try{
        await deletePolicy(this.source,row.id)
        await this.refresh('删除')
      }catch(e){
        const status=e.response?.status
        this.notice=status===409?'政策仍被引用，无法删除。':status===404?'政策已不存在，请刷新列表。':
          status===403?'无权删除政策。':'删除未确认，请刷新核对。'
      }finally{this.busy=false}
    },
    reset(){this.keyword='';this.category='';return this.load(1)},
    locate(target){
      this.pending?.abort()
      this.expanded=null
      if(target.sourceType!==this.source || typeof target.id!=='string' ||
        !/^[0-9]+$/.test(target.id) || typeof target.title!=='string' || !target.title.trim()){
        this.notice='政策来源或编号无效，请刷新首页。'
        this.busy=false
        return
      }
      this.keyword=target.title.trim()
      this.category=''
      return this.load(1,target.id)
    },
    async load(page,id=null,filters={keyword:this.keyword,category:this.category}){
      this.pending?.abort()
      const task=this.pending=new AbortController()
      this.busy=true
      this.notice=''
      try{
        let first, result, found=false, limit=1
        // 固定首次查询的页数上界，避免并发新增导致无限翻页。
        for(;;page++){
          result=await queryPolicy(this.source,{...filters,...(this.companyId ? {companyId:this.companyId} : {}),page,pageSize:this.size},task.signal)
          if(task.signal.aborted)return
          if(!first){first=result;limit=Math.ceil(first.total/this.size)}
          found=id!==null && result.records.some(r=>r.id===id)
          if(!id || found || !result.records.length || page>=limit)break
        }
        if(id && !found){
          page=1
          result=first
          this.notice='政策已更新或删除，请刷新首页。'
        }
        this.applied=filters
        this.rows=result.records
        this.total=result.total
        this.page=page
        this.expanded=found?id:null
        if(found)this.$nextTick(()=>this.$el.querySelector('.chosen')?.scrollIntoView({block:'nearest'}))
      }catch(error){
        if(task.signal.aborted)return
        if(error.response?.status===403){
          this.rows=[]
          this.total=0
          this.expanded=null
          this.notice='无权查看该政策。'
        }else this.notice='政策查询失败，请重试。'
      }finally{
        if(!task.signal.aborted)this.busy=false
      }
    }
  }
}
</script>

<style scoped>
.heading{display:flex;align-items:center;justify-content:space-between}
.danger{color:#a02a26}
td:last-child button{margin:2px}
.policy-view{max-width:1180px;margin:28px auto;padding:24px;background:white;color:#193e34;border:1px solid #d5e6de;border-radius:12px}
h1{font-size:22px}
form,.pager{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-top:18px}
input,select,button{font:inherit;padding:8px 14px;border:1px solid #b7d1c6;border-radius:6px;background:white;color:#145d46;max-width:100%}
input{width:320px}
button{cursor:pointer}
button:disabled{opacity:.5;cursor:default}
.find{background:var(--huiyi-green);color:white}
.sheet{overflow:auto}
table{width:100%;min-width:710px;border-collapse:collapse}
td,th{white-space:normal;overflow-wrap:anywhere;padding:12px;text-align:left;border-bottom:1px solid #deebe4}
th,.detail,.chosen{background:#edf8f2}
.detail div{max-width:min(990px,75vw);white-space:pre-wrap;overflow-wrap:anywhere}
.pager{justify-content:flex-end}
p{color:#974019}
@media(max-width:640px){
  .policy-view{margin:8px;padding:12px}
  .policy-view input{box-sizing:border-box;width:100%}
}
</style>
