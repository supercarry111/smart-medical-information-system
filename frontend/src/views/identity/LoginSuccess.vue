<template>
  <div class="login-success" aria-hidden="true">
    <div ref="screen" class="screen">
      <svg viewBox="0 0 600 72">
        <path ref="beat" pathLength="1" d="M0 38H209Q217 38 224 32T239 38H265L277 52L297 5L315 65L333 38H352Q370 14 390 38H600"/>
      </svg>
    </div>
    <img ref="logo" class="login-success__stage" src="/huiyi-icon.svg" alt="">
  </div>
</template>
<script>
export default {
  name:'LoginSuccess',
  mounted(){
    this.effects=[]
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !this.$el.animate) return this.finish()
    this.timer=setTimeout(this.finish,2600)
    this.$nextTick(()=>{
      const root=document.querySelector('.work-layout')
      const target=root?.querySelector('.brand img')
      if(!target || !this.$refs.logo) return this.finish()
      const {logo,screen,beat}=this.$refs
      const rect=target.getBoundingClientRect()
      const x=rect.left+rect.width/2-innerWidth/2
      const y=rect.top+rect.height/2-innerHeight/2
      const animate=(node,frames,duration,delay=0,easing='cubic-bezier(.22,.72,.2,1)')=>{
        const effect=node.animate(frames,{duration,delay,easing,fill:'both'})
        this.effects.push(effect)
        return effect
      }
      animate(logo,[
        {opacity:0,transform:'scale(.55)'},{opacity:1,transform:'scale(1.05)',offset:.17},
        {transform:'scale(1)',offset:.29},{transform:'scale(1)',offset:.54,easing:'cubic-bezier(.46,0,.6,1)'},
        {transform:'translate('+x*.43+'px,'+y*.63+'px) scale(.78)',offset:.76,easing:'ease-out'},
        {transform:'translate('+x+'px,'+y+'px) scale('+rect.width/108+')'}
      ],1650,0,'linear')
      animate(beat,[{strokeDashoffset:1},{strokeDashoffset:0}],810,85,'linear')
      animate(screen,[{opacity:1},{opacity:0}],640,950)
      animate(target,[{opacity:0},{opacity:1}],1,1650)
      animate(logo,[{visibility:'visible'},{visibility:'hidden'}],1,1650)
      const blocks=root.querySelectorAll('.brand span,.work-nav,.work-body > main > :not(.medical-dashboard),.dashboard-heading,.medical-dashboard > section,.dashboard-charts')
      blocks.forEach((el,i)=>animate(el,[{opacity:0,transform:'translateY(13px)'},{opacity:1,transform:'translateY(0)'}],510,1250+Math.min(i,5)*85))
      this.timerEnd=setTimeout(this.finish,2200)
      window.addEventListener('resize',this.finish)
    })
  },
  beforeDestroy(){
    clearTimeout(this.timer)
    clearTimeout(this.timerEnd)
    window.removeEventListener('resize',this.finish)
    this.effects.forEach(a=>a.cancel())
  },
  methods:{finish(){this.$emit('done')}}
}
</script>
<style scoped>
.login-success,.screen{position:fixed;inset:0;z-index:3000;pointer-events:none}
.screen{background:radial-gradient(ellipse at center,#fff 15%,#edf9f1 75%,#d9f0e4)}
.login-success__stage{position:absolute;z-index:3001;top:50%;left:50%;width:108px;height:108px;margin:-54px}
svg{position:absolute;top:calc(50% + 57px);left:50%;transform:translateX(-50%);width:min(650px,86vw);fill:none;stroke:#21805f;stroke-width:2;stroke-dasharray:1;stroke-linejoin:round;stroke-linecap:round}
</style>
