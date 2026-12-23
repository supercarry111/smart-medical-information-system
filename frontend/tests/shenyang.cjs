const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {AMAP_KEY:key,AMAP_JSCODE:secret}=require('node:util').parseEnv(fs.readFileSync('../.env.amap.local','utf8'))
assert(key && secret && /^[a-zA-Z0-9]+$/.test(key))
const env=process.env
const server=require('node:http').createServer(async(req,res)=>{
  try{
    if(req.headers.host!==new URL(base).host || (req.headers.origin && req.headers.origin!==base) ||
       ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return res.writeHead(403).end()
    const u=new URL(req.url,base)
    if(u.origin!==base) return res.writeHead(403).end()
    if(u.pathname==='/'){
      res.setHeader('Content-Type','text/html;charset=utf-8')
      return res.end(fs.readFileSync('dist/index.html','utf8').replace('<head>','<head><meta name="amap-key" content="'+key+'">'))
    }
    if(/^\/assets\/[\w.-]+$/.test(u.pathname)){
      res.setHeader('Content-Type',u.pathname.endsWith('.js')?'application/javascript':u.pathname.endsWith('.css')?'text/css':'application/octet-stream')
      return res.end(fs.readFileSync('dist'+u.pathname))
    }
    let reply
    if(u.pathname.startsWith('/_AMapService/')){
      const dest=new URL(u.pathname.startsWith('/_AMapService/v4/map/styles')?'https://webapi.amap.com':'https://restapi.amap.com')
      dest.pathname=u.pathname.slice('/_AMapService'.length)
      dest.search=u.search
      dest.searchParams.set('jscode',secret)
      reply=await fetch(dest,{redirect:'error',signal:AbortSignal.timeout(12000)})
    }else if(u.pathname.startsWith('/api/') && env.MED_PORT){
      const headers={'Content-Type':'application/json'}
      if(req.headers.authorization)headers.Authorization=req.headers.authorization
      reply=await fetch('http://127.0.0.1:'+env.MED_PORT+u.pathname+u.search,{
        headers,method:req.method,redirect:'error',duplex:'half',body:req.method==='GET'?undefined:req})
    }else return res.writeHead(404).end()
    res.writeHead(reply.status,{'Content-Type':reply.headers.get('content-type')||'application/json'})
    res.end(Buffer.from(await reply.arrayBuffer()))
  }catch{res.writeHead(502).end()}
})
let base
async function stores(page){
  await page.goto(base)
  await page.evaluate(()=>{
    window._AMapSecurityConfig={serviceHost:location.origin+'/_AMapService'}
    const s=document.createElement('script')
    s.src='https://webapi.amap.com/maps?v=2.0&plugin=AMap.PlaceSearch&key='+document.querySelector('[name=amap-key]').content
    document.head.appendChild(s)
  })
  await page.waitForFunction(()=>window.AMap?.PlaceSearch, null,{timeout:20000})
  const shops=new Map()
  for(let i=1;i<=8 && shops.size<100;i++){
    const result=await page.evaluate(index=>new Promise(resolve=>{
      const search=new AMap.PlaceSearch({city:'210100',extensions:'all',citylimit:true,type:'090601',pageIndex:index,pageSize:25})
      search.search('药房',(status,r)=>resolve(status==='complete'?r.poiList.pois.map(p=>({
        id:p.id,name:p.name,city:p.cityname||p.cityName,code:p.adcode,address:p.address,district:p.adname||p.adName,type:p.type,
        lng:p.location?.lng,lat:p.location?.lat})):String(r.info||status).slice(0,45)))
      setTimeout(()=>resolve('timeout'),15000)
    }),i)
    if(!Array.isArray(result))throw Error('POI '+result.replace(/[^A-Z_]/g,''))

    for(const p of result){
      if(!/^2101/.test(p.code)||p.city!=='沈阳市'||!p.id||!p.address||!p.district||!p.name||!p.type.includes('药房')||
        !(p.lng>122&&p.lng<125&&p.lat>41&&p.lat<44))continue
      shops.set(p.id,{pharmacyName:p.name,address:p.district+p.address,cityCode:'210100',phone:null,
        longitude:+p.lng.toFixed(6),latitude:+p.lat.toFixed(6)})
    }
    console.log('POI',i,shops.size)
    await page.waitForTimeout(500)
  }
  return [...shops.values()].slice(0,100)
}
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port

  const browser=await chromium.launch({channel:'msedge'})
  try{
    const p=await browser.newPage()
    const rows=await stores(p)
    await p.close()
    if(env.TEST_DB)await test(rows,browser)
  }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e.name,e.message.split('\n')[0].replace(/[a-zA-Z0-9]{24,}/g,'***'),e.stack.split('\n').find(x=>x.includes('shenyang.cjs:')));process.exit(1)})
async function test(rows,browser){
  assert.equal(rows.length,100)
  assert.equal(new Set(rows.map(r=>r.pharmacyName+r.address)).size,100)
  assert.match(env.TEST_DB,/^g13_smoke_[a-f0-9]+$/)
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sy-map-'))
  console.log(dir)
  const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({username:'catalogtest',password:env.TEST_PASSWORD})})
  assert.equal(login.status,200)
  const token=(await login.json()).accessToken
  async function api(suffix='',body){
    const r=await fetch(base+'/api/sale-locations'+suffix,{headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
    assert.equal(r.status,body?201:200)
    return r.json()
  }
  const expected=[]
  for(const row of rows){
    const {id}=await api('',row)
    expected.unshift({...row,id,cityName:'沈阳'})
  }
  const query=sql=>require('node:child_process').execFileSync('mysql',['--no-defaults','--protocol=tcp','-h127.0.0.1','-P'+env.TEST_PORT,
    '-uroot','--default-character-set=utf8mb4','-BNr',env.TEST_DB],{input:sql,encoding:'utf8'}).trim()
  assert.equal(query('select (select count(*) from doctor),(select count(*) from drug),count(*) from sale_location'),'100\t500\t100')
  const db=query("select json_array(cast(id as char),pharmacy_name,address,city_code,longitude,latitude,phone) from sale_location order by id desc").split('\n').map(JSON.parse)
  assert.deepEqual(db,expected.map(p=>[p.id,p.pharmacyName,p.address,p.cityCode,p.longitude,p.latitude,p.phone]))
  const markers=expected.map(({id,pharmacyName,longitude,latitude})=>({id,pharmacyName,longitude,latitude}))
  for(let i=1;i<=10;i++){
    const data=await api('?cityCode=210100&pageSize=10&page='+i)
    assert.equal(data.total,100)
    assert.deepEqual(data.records,expected.slice(i*10-10,i*10))
  }
  assert.deepEqual(await api('/markers?cityCode=210100'),markers)
  console.log('DB C01 B10 OK')
  const report={browser:browser.version(),start:new Date().toISOString()}
  async function batch(cold){
    const instance=cold?await chromium.launch({channel:'msedge'}):browser
    try{
    const ctx=await instance.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'})
    await ctx.addInitScript(({t,origin})=>{if(location.origin===origin && window===window.top)sessionStorage.setItem('medical.accessToken',t)},{t:token,origin:base})
    const page=await ctx.newPage()
    const cdp=await ctx.newCDPSession(page)
    await cdp.send('Network.clearBrowserCache')
    for(const key of cold?[cold]:['prime','warm1','warm2','warm3','warm4','warm5']){
      const run=report[key]={frames:[]}
      let list,points
      const listen=r=>{
        if(r.status()!==200)return
        const u=new URL(r.url())
        if(u.origin!==base)return
        if(u.pathname==='/api/sale-locations')list=r
        if(u.pathname==='/api/sale-locations/markers')points=r
      }
      page.on('response',listen)
      if(key.startsWith('warm'))await page.reload({waitUntil:'commit'})
      else await page.goto(base+'/#locations',{waitUntil:'commit'})
      let first=0
      for(;;){
        const pins=await page.evaluate(()=>!!window.AMap?.Map && [...document.querySelectorAll('.map[data-ready=true][data-count="100"] [data-size]')]
          .filter(e=>e.getClientRects().length).reduce((s,e)=>s+Number(e.dataset.size),0)===100)
        const file=key+'-'+run.frames.length+'.png'
        for(let attempt=1;;attempt++){
          try{await page.screenshot({path:path.join(dir,file)});break}
          catch(e){
            if(attempt>=3 || !e.message.includes('Unable to capture screenshot'))throw e
            await page.waitForTimeout(100)
          }
        }
        const ms=await page.evaluate(()=>Math.ceil(performance.now()))
        run.frames.push({ms,pins,file})
        if(pins&&!first)first=ms
        if(ms>18000 || (first && ms>first+1500))break
        await page.waitForTimeout(70)
      }
      page.off('response',listen)
      assert(list && points)
      assert.deepEqual((await list.json()).records,expected.slice(0,10))
      assert.deepEqual(await points.json(),markers)
      run.resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>{
        const u=new URL(r.name)
        if(u.hostname==='jsapi.amap.com')return ['jsapi.amap.com',Math.round(r.startTime),Math.round(r.responseEnd)]
        return [u.host===location.host?u.pathname.split('/').at(-1):u.hostname,Math.round(r.startTime),Math.round(r.responseEnd)]
      }))
      console.log(key,first||'no pins')
      fs.writeFileSync(path.join(dir,'frames.json'),JSON.stringify(report,null,2))
    }
    await ctx.close()
    }finally{if(cold)await instance.close()}
  }
  if(env.PROFILE_MAP)return batch('cold1')
  for(let i=1;i<=5;i++)await batch('cold'+i)
  if(env.COLD_ONLY!=='1')await batch()
}
