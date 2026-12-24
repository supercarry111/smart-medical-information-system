<template>
  <section class="city-page">
    <h1>城市信息</h1>
    <form @submit.prevent="search">
      <input type="search" v-model.trim="draft" placeholder="城市代码或名称" aria-label="城市代码或名称">
      <button class="primary" :disabled="saving">查询</button>
      <button type="button" @click="draft='';search()" :disabled="saving">清空</button>
      <button type="button" v-if="admin" @click="adding=!adding" :disabled="saving">{{adding?'取消新增':'新增城市'}}</button>
    </form>
    <form v-if="admin && adding" @submit.prevent="create">
      <label>城市代码<input v-model.trim="code" required pattern="[0-9]{1,12}" maxlength="12" inputmode="numeric"></label>
      <label>城市名称<input v-model.trim="name" required maxlength="80"></label>
      <label>备注<input v-model="remark" maxlength="255"></label>
      <button class="primary" :disabled="saving || !name || !code">保存城市</button>
    </form>
    <p role="status">{{busy?'正在查询…':notice}}</p>
    <div class="sheet">
      <table>
        <thead><tr><th>城市代码</th><th>城市名称</th><th>备注</th><th v-if="admin">操作</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.cityCode">
            <td>{{row.cityCode}}</td><td>{{row.cityName}}</td><td>{{row.remark || '—'}}</td>
            <td v-if="admin"><button class="danger" :disabled="saving || busy" @click="remove(row)">删除</button></td>
          </tr>
          <tr v-if="!busy && !rows.length && !notice"><td :colspan="admin?4:3">暂无匹配城市</td></tr>
        </tbody>
      </table>
    </div>
    <footer>共 {{total}} 条 <Pagination :page="page" :total="total" @change="load"/></footer>
    <ConfirmDialog ref="confirm" title="删除城市" :message="question"/>
  </section>
</template>
<script>
import {http} from '../../api/request'
import Pagination from '../../components/Pagination.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
export default {
  components:{Pagination,ConfirmDialog},
  props:{admin:Boolean},
  data:()=>({draft:'',keyword:'',page:1,total:0,rows:[],seq:0,busy:false,saving:false,
    adding:false,code:'',name:'',remark:'',notice:'',question:''}),
  mounted(){this.load(1)},
  beforeDestroy(){this.seq++},
  methods:{
    search(){this.keyword=this.draft;this.load(1)},
    async load(page){
      const seq=++this.seq
      this.busy=true
      this.notice=''
      try{
        const {data}=await http.get('/api/cities',{params:{keyword:this.keyword,page,pageSize:10}})
        if(seq!==this.seq)return
        if(!data.records.length && page>1)return this.load(Math.max(1,Math.ceil(data.total/10)))
        this.page=page
        this.total=data.total
        this.rows=data.records
      }catch(e){
        if(seq!==this.seq)return
        this.rows=[]
        this.total=0
        this.notice='查询失败，请重新查询'
      }finally{if(seq===this.seq)this.busy=false}
    },
    async create(){
      if(!this.admin || this.saving || !this.name)return
      this.saving=true
      try{
        await http.post('/api/cities',{cityCode:this.code,cityName:this.name,remark:this.remark})
        this.draft=this.keyword=this.code
        this.adding=false
        this.code=this.name=this.remark=''
        await this.load(1)
      }catch(e){this.notice=e.response?.data?.message || '保存结果未知，请先查询核对'}
      finally{this.saving=false}
    },
    async remove(row){
      if(!this.admin || this.saving)return
      this.question='确认删除「'+row.cityName+'」？'
      this.saving=true
      try{
        await this.$nextTick()
        if(!await this.$refs.confirm.confirm())return
        await http.delete('/api/cities/'+encodeURIComponent(row.cityCode))
        await this.load(this.page)
      }catch(e){this.notice=e.response?.status===409?'该城市仍被引用，不能删除':e.response?.data?.message || '删除结果未知，请先查询核对'}
      finally{this.saving=false}
    }
  }
}
</script>
<style scoped>
.city-page{background:white;border:1px solid #dceade;border-radius:16px;padding:clamp(14px,3vw,32px);color:#193828}
h1{margin:0 0 20px}
form,footer{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:14px 0}
label{display:grid;gap:4px}
input{padding:10px;border:1px solid #bad3c1;border-radius:8px;max-width:100%}
.sheet{overflow:auto}
table{width:100%;text-align:left;min-width:480px}
td,th{padding:12px;overflow-wrap:anywhere;border-bottom:1px solid #edf3ee}
th{background:#edf8ef}
footer{justify-content:space-between}
</style>
