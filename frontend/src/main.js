import Vue from 'vue'
import axios from 'axios'
import Pagination from 'element-ui/lib/pagination'
import Message from 'element-ui/lib/message'
import MessageBox from 'element-ui/lib/message-box'
import 'element-ui/lib/theme-chalk/index.css'
import './style.css'
import {catalogApi} from './api/catalog'
import PointMap from './point-map'
import {saleLocationApi} from './api/saleLocation'
import locationForm from './views/location/form.html?raw'
import shell from './page.html?raw'
const template=shell.replace('<!-- location-form -->',locationForm)

Vue.use(Pagination)
const http=axios.create({timeout:18000})
const sessionKey='medical.accessToken'
function logout(){
  sessionStorage.removeItem(sessionKey)
  location.reload()
}
http.interceptors.request.use(config=>{
  const token=sessionStorage.getItem(sessionKey)
  if(token && config.url!=='/api/auth/login') config.headers.Authorization='Bearer '+token
  return config
})
http.interceptors.response.use(r=>r,e=>{
  if(e.response?.status===401 && sessionStorage.getItem(sessionKey)) logout()
  return Promise.reject(e)
})
const api=catalogApi(http)
const locations=saleLocationApi(http)
const routes=['drugs','materials','locations']
const route=()=>routes.includes(location.hash.slice(1))?location.hash.slice(1):'drugs'
const names={drugs:'药品管理',materials:'必备材料',locations:'销售地点'}
const err=e=>e.response?.data?.message || ({401:'登录已失效',403:'没有操作权限',404:'记录不存在',409:'记录仍被引用'}[e.response?.status]||'服务暂不可用，请稍后重试')
async function options(path){
  const all=[]
  for(let page=1;;page++){
    const {data}=await http.get('/api/'+path,{params:{page,pageSize:100}})
    all.push(...data.records)
    if(!data.records.length || all.length>=data.total)return all
  }
}
async function start(){
  const login=document.querySelector('#login')
  const hint=login.querySelector('[role=alert]')
  const submit=login.querySelector('button')
  async function enter(){
    const {data}=await http.get('/api/auth/menus')
    if(!['ADMIN','DOCTOR'].includes(data.role)||!Array.isArray(data.menus)) throw Error()
    const allowed=Object.fromEntries(Object.entries(names).filter(([key])=>data.menus.includes(key)))
    if(!allowed.drugs) throw Error()
    login.remove()
    mount(data.role,allowed)
  }
  if(sessionStorage.getItem(sessionKey)){
    try{return await enter()}catch(e){sessionStorage.removeItem(sessionKey)}
  }
  function loginFailed(status){
    sessionStorage.removeItem(sessionKey)
    login.elements.password.value=''
    hint.textContent=status===401?'账号或密码错误，请重试':'登录失败，请检查服务或账号权限'
    submit.disabled=false
  }
  login.hidden=false
  login.onsubmit=async event=>{
    event.preventDefault()
    if(submit.disabled)return
    submit.disabled=true
    hint.textContent=''
    try{
      const {data}=await http.post('/api/auth/login',{
        username:login.elements.username.value.trim(), password:login.elements.password.value
      })
      if(!data?.accessToken)return loginFailed()
      sessionStorage.setItem(sessionKey,data.accessToken)
      await enter()
    }catch(e){
      loginFailed(e.response?.status)
    }
  }
}
start()
function mount(role,names){
new Vue({
  el:'#app',template,components:{PointMap},
  data:()=>({names,tab:route(),admin:role==='ADMIN',draft:'',keyword:'',cityCode:'',
    page:1,total:0,rows:[],busy:false,problem:'',notice:'',version:0,expanded:null,
    companies:[],policies:[],cities:[],map:false,focusId:null,picking:false,points:[],
    refusal:'',deleting:false,originalCity:'',form:{},mode:'',file:null,checking:false,invalid:false,preview:'',zoomed:false,saving:false,issue:'',uncertain:false}),
  computed:{
    drug(){return this.tab==='drugs'}, material(){return this.tab==='materials'},
    place(){return this.tab==='locations'}, noun(){return this.drug?'药品':this.material?'材料':'网点'},
    view(){return this.mode==='查看'}
  },
  mounted(){
    window.addEventListener('hashchange',this.navigate)
    this.navigate()
  },
  methods:{
    logout,
    async navigate(){
      if(this.saving || this.$refs.modal.open){history.replaceState(null,'','#'+this.tab);return}
      this.rows=[];this.total=0;this.points=[]
      this.tab=names[route()]?route():'drugs'
      this.map=this.place&&this.admin
      this.notice=this.keyword=this.draft=this.cityCode=''
      this.expanded=null
      this.load(1)
      if(this.place)try{this.cities=await options('cities')}catch(e){Message.error(err(e))}
    },
    search(){if(this.place)this.notice='';this.keyword=this.draft.trim();this.load(1)},
    clear(){this.cityCode=this.draft='';this.search()},
    async load(page=this.page){
      const v=++this.version
      this.refusal='';this.focusId=null;this.page=page;this.busy=true;this.problem='';this.expanded=null;this.picking=false
      const params={page,pageSize:10,keyword:this.keyword}
      if(this.place)params.cityCode=this.cityCode
      try{
        const markers=this.place && this.map
          ? api.markers(params).then(r=>({points:r.data}),error=>({error})) : null
        const {data}=this.place?await locations.page(params):await api[this.tab](params)
        if(v!==this.version)return
        if(!data.records.length && page>1)return this.load(Math.max(1,Math.ceil(data.total/10)))
        this.rows=data.records;this.total=data.total
        if(this.map && markers){
          const result=await markers
          if(v!==this.version)return
          if(result.error)this.fallback(err(result.error))
          else this.points=result.points
        }
      }catch(e){
        if(v===this.version){this.rows=[];this.total=0;this.points=[];this.problem=err(e)}
      }finally{if(v===this.version)this.busy=false}
    },
    fallback(msg){this.map=this.picking=false;this.notice=msg+'，已返回列表，可手填坐标。'},
    toggle(id=null){
      this.notice='';this.map=!this.map
      this.points=[]
      this.load()
      this.focusId=typeof id==='string'?id:null
    },
    resetImage(){
      if(this.preview)URL.revokeObjectURL(this.preview)
      this.preview='';this.zoomed=false;this.file=null;this.imageAttempt=null
    },
    clearLocationIssue(){
      if(this.place && !this.uncertain)this.issue=''
    },
    async open(row={},mode='编辑'){
      if(this.$refs.modal.open || this.saving)return
      const v=this.version
      this.picking=false;this.issue='';this.uncertain=this.checking=this.invalid=false;this.resetImage()
      try{
        if(row.id&&!this.material)row=(await (this.drug?api.drug(row.id):locations.detail(row.id))).data
        if(v!==this.version)return
        if(this.drug && mode!=='查看'){
          const [companies,policies]=await Promise.all([options('companies'),options('insurance-policies')])
          if(v!==this.version)return
          this.companies=companies;this.policies=policies
        }
        if(this.drug && row.imagePath){
          try{
            const {data}=await http.get('/uploads/'+row.imagePath,{responseType:'blob'})
            if(v!==this.version)return
            this.preview=URL.createObjectURL(data)
          }catch{this.issue='原图暂不可用，未选新图将保留原路径。'}
        }
        if(v!==this.version || this.$refs.modal.open)return
        this.originalCity=row.cityCode||'';this.refusal=''
        this.form={cityCode:this.cityCode,...row};this.mode=row.id?mode:'新增'
        await this.$nextTick();this.$refs.modal.showModal()
      }catch(e){Message.error(err(e))}
    },
    close(){if(!this.saving){this.$refs.modal.close();this.mode='';this.resetImage()}},
    async choose(e){
      const input=e.target,file=input.files[0]
      if(!file)return
      const current=()=>this.imageAttempt===file && this.mode
      this.imageAttempt=file
      this.invalid=true
      if(file.size>5242880 || !['image/jpeg','image/png'].includes(file.type)){
        input.value='';this.issue='请选择不超过 5 MiB 的 JPG 或 PNG 图片';return
      }
      const url=URL.createObjectURL(file),img=new Image()
      const rejectImage=()=>{
        URL.revokeObjectURL(url)
        if(current()){input.value='';this.issue='图片类型不符、损坏或超过 2400 万像素，请重新选择'}
      }
      img.src=url
      try{
        this.checking=true
        const sig=new Uint8Array(await file.slice(0,8).arrayBuffer())
        const header=file.type==='image/png'?[137,80,78,71,13,10,26,10]:[255,216,255]
        if(!header.every((byte,i)=>sig[i]===byte))return rejectImage()
        await img.decode()
        if(img.naturalWidth*img.naturalHeight>24000000)return rejectImage()
        if(input.files[0]!==file || !current()){URL.revokeObjectURL(url);return}
        this.resetImage();this.imageAttempt=file;this.file=file;this.preview=url;this.issue='';this.invalid=false
      }catch{
        rejectImage()
      }finally{if(current())this.checking=false}
    },
    async save(){
      if(this.saving||this.view||this.uncertain||this.checking||this.invalid)return
      const f=this.form
      this.issue=''
      const fields=this.drug?['drugName','specification','companyId','insurancePolicyId']:
        this.material?['title','content']:['pharmacyName','address','cityCode']
      if(fields.some(k=>!String(f[k]??'').trim())){this.issue='请填写所有必填项';return}
      if(this.drug&&!/^\d{1,8}(\.\d{1,2})?$/.test(f.price)){this.issue='请填写非负价格，最多两位小数';return}
      if(this.place&&['longitude','latitude'].some((k,i)=>! /^-?\d+(\.\d+)?$/.test(f[k])||Math.abs(Number(f[k]))>(i?90:180))){
        this.issue='经度范围为 ±180，纬度范围为 ±90';return
      }
      this.saving=true
      try{
        if(this.place){
          const {pharmacyName,address,cityCode,phone,longitude,latitude}=f
          const body={pharmacyName:pharmacyName.trim(),address:address.trim(),cityCode,phone:phone?.trim()||null,
            longitude:Number(longitude),latitude:Number(latitude)}
          await (f.id?locations.update(f.id,body):locations.create(body))
        }else if(this.drug){
          const body={...f,price:Number(f.price)}
          await (f.id?api.editDrug(f.id,body,this.file):api.createDrug(body,this.file))
        }else await (f.id?api.editMaterial(f.id,f):api.createMaterial(f))
        this.saving=false;this.close();Message.success('保存成功')
        await this.load(f.id?this.page:1)
      }catch(e){
        this.uncertain=!e.response||[502,504].includes(e.response.status)
        this.issue=this.uncertain?'保存结果未知，请关闭后按编号与内容核对，勿重复提交。':err(e)
        const field=e.response?.data?.field
        if(this.place && field)this.$refs.modal.querySelector('form')?.elements.namedItem(field)?.focus()
      }finally{this.saving=false}
    },
    async remove(row){
      if(!this.admin || this.deleting)return
      this.deleting=true;this.refusal=''
      try{
        const version=this.version,tab=this.tab
        const name=row.pharmacyName||row.drugName||row.title
        await MessageBox.confirm('确认删除「'+name+'」？删除后无法恢复。','删除'+this.noun,
          {confirmButtonText:'确认删除',cancelButtonText:'取消',type:'warning'})
        if(version!==this.version || route()!==tab)return
        await (this.place?locations.remove(row.id):this.drug?api.deleteDrug(row.id):api.deleteMaterial(row.id))
        if(version!==this.version)return
        Message.success('已删除');this.load()
      }catch(e){
        if(typeof e==='string')return
        if(this.place && row.pharmacyName && e.response?.status===409 && e.response.data?.referenceType==='sale_record'){
          this.refusal='「'+row.pharmacyName+'」已有销售记录，不能删除。网点和关联记录均已保留。'
        }else Message.error(e.response?err(e):'删除结果未知，请刷新核对')
      }finally{this.deleting=false}
    }
  }
})

}
