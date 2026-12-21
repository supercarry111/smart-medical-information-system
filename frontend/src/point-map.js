let loading
function sdk(){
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
  props:['points','picking'],
  template:'<div class="map" :class="{picking}"><div ref="canvas" class="map-content"></div></div>',
  async mounted(){
    try{
      const A=await sdk()
      if(this._isDestroyed)return
      this.engine=new A.Map(this.$refs.canvas,{zoom:11,center:[120.15507,30.274085],viewMode:'2D'})
      this.timer=setTimeout(()=>this.$emit('failed','地图加载超时'),15000)
      this.engine.on('complete',()=>clearTimeout(this.timer))
      this.engine.on('click',({lnglat})=>{
        if(this.picking)this.$emit('pick',{longitude:lnglat.getLng().toFixed(6),latitude:lnglat.getLat().toFixed(6)})
      })
      this.renderPins()
    }catch(e){if(!this._isDestroyed)this.$emit('failed',e.message)}
  },
  watch:{points(){if(this.engine)this.renderPins()}},
  methods:{
    renderPins(){
      const map=this.engine
      map.clearMap()
      const pins=this.points.map(p=>{
        const marker=new window.AMap.Marker({position:[p.longitude,p.latitude],title:p.pharmacyName})
        marker.on('click',()=>{if(!this.picking)this.$emit('edit',p)})
        return marker
      })
      if(pins.length){map.add(pins);map.setFitView(pins,false,[48,48,48,48],16)}
    }
  },
  beforeDestroy(){clearTimeout(this.timer);this.engine?.destroy()}
}
