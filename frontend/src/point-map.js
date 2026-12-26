let loading
export function sdk(){
  if(window.AMap?.Map)return Promise.resolve(window.AMap)
  if(loading)return loading
  const key=document.querySelector('meta[name="amap-key"]')?.content
  if(!key)return Promise.reject(Error('未配置高德地图'))
  window._AMapSecurityConfig={serviceHost:location.origin+'/_AMapService'}
  loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    const fail=()=>{script.remove();loading=null;reject(Error('高德地图加载失败'))}
    const timer=setTimeout(fail,15000)
    script.onerror=()=>{clearTimeout(timer);fail()}
    script.onload=()=>{clearTimeout(timer);window.AMap?.Map?resolve(window.AMap):fail()}
    script.src='https://webapi.amap.com/maps?v=2.0&key='+encodeURIComponent(key)
    document.head.appendChild(script)
  })
  return loading
}
export default {
  props:['points','picking','focusId'],
  data:()=>({ready:false,selected:null,group:[]}),
  template:`<div class="map" :class="{picking}" :data-ready="ready" :data-count="points.length">
    <div ref="canvas" class="map-content"></div>
    <aside v-if="selected&&!picking" class="point-card">
      <button class="dismiss" aria-label="关闭信息" @click="selected=null">×</button>
      <div class="point-card-heading">
        <span class="point-card-icon" aria-hidden="true">🏪</span>
        <small>网点 #{{selected.id}}</small><b>{{selected.pharmacyName}}</b>
      </div>
      <span class="point-coordinate">{{Number(selected.longitude).toFixed(6)}} · {{Number(selected.latitude).toFixed(6)}}</span>
      <button class="primary point-edit" @click="$emit('edit',selected)">编辑网点</button>
    </aside>
    <aside v-if="group.length&&!picking" class="point-card">
      <button class="dismiss" aria-label="关闭信息" @click="group=[]">×</button>
      <div class="point-card-heading">
        <span class="point-card-icon" aria-hidden="true">📍</span>
        <small>聚合点位</small><b>附近 {{group.length}} 家药店</b>
      </div>
      <button v-for="p in group" :key="p.id" class="point-group-item" @click="locate(p)">{{p.pharmacyName}}</button>
    </aside>
  </div>`,
  async mounted(){
    try{
      const A=await sdk()
      if(this._isDestroyed)return
      // Start near the returned stores instead of requesting Hangzhou for every city.
      const first=this.points.find(p=>p.longitude!=null && p.latitude!=null &&
        Math.abs(+p.longitude)<=180 && Math.abs(+p.latitude)<=90)
      const center=first?[+first.longitude,+first.latitude]:[120.15507,30.274085]
      this.engine=new A.Map(this.$refs.canvas,{
        zoom:11,center,viewMode:'2D',layers:[new A.TileLayer()]
      })
      this.timer=setTimeout(()=>this.$emit('failed','地图加载超时'),15000)
      this.engine.on('complete',()=>{clearTimeout(this.timer);this.ready=true})
      this.engine.on('click',({lnglat})=>{
        if(this.picking)this.$emit('pick',{longitude:lnglat.getLng().toFixed(6),latitude:lnglat.getLat().toFixed(6)})
      })
      this.engine.on('zoomend',()=>this.drawGroups())
      this.renderPins()
    }catch(e){if(!this._isDestroyed)this.$emit('failed',e.message)}
  },
  watch:{points(){if(this.engine)this.renderPins()}},
  methods:{
    locate(p){
      this.group=[]
      this.selected=p
      this.engine.setZoomAndCenter(16,[p.longitude,p.latitude],true)
    },
    renderPins(){
      this.group=[];this.selected=null
      this.valid=this.points.filter(p=>[p.longitude,p.latitude].every((v,i)=>
        v!=null && String(v).trim()!=='' && Number.isFinite(+v) && Math.abs(v)<=(i?90:180)))
      if(this.valid.length){
        const lng=this.valid.map(p=>+p.longitude),lat=this.valid.map(p=>+p.latitude)
        const A=window.AMap
        this.engine.setBounds(new A.Bounds([Math.min(...lng)-.001,Math.min(...lat)-.001],
          [Math.max(...lng)+.001,Math.max(...lat)+.001]),true,[46,46,46,46],16)
        const focus=this.valid.find(p=>p.id===this.focusId)
        if(focus)this.locate(focus)
      }
      this.drawGroups()
    },
    drawGroups(){
      if(!this.engine||!this.valid||this._isDestroyed)return
      const map=this.engine,A=window.AMap,groups=[]
      map.clearMap()
      for(const p of this.valid){
        const pixel=map.lngLatToContainer(new A.LngLat(p.longitude,p.latitude))
        const group=groups.find(g=>Math.abs(g.x-pixel.x)<36 && Math.abs(g.y-pixel.y)<36)
        if(group)group.members.push(p)
        else groups.push({x:pixel.x,y:pixel.y,members:[p]})
      }
      const pins=[]
      for(const {members} of groups){
        const p=members[0],many=members.length>1
        const el=document.createElement('button')
        el.className=many?'cluster':'single-pin'
        el.textContent=many?String(members.length):'+'
        el.dataset.size=String(members.length)
        el.title=many?members.length+' 家药店':p.pharmacyName
        el.setAttribute('aria-label',el.title)
        const pin=new A.Marker({position:[p.longitude,p.latitude],content:el,offset:new A.Pixel(-15,-15)})
        el.addEventListener('click',event=>{
          event.stopPropagation()
          if(this.picking)return
          if(!many){this.$emit('edit',p);return}
          this.selected=null;this.group=members
          map.setZoomAndCenter(Math.min(18,map.getZoom()+2),[p.longitude,p.latitude],true)
        })
        pins.push(pin)
      }
      if(pins.length)map.add(pins)
    }
  },
  beforeDestroy(){clearTimeout(this.timer);this.engine?.destroy();this.engine=null}
}
