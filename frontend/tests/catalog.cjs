const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1280,height:820}})
 p.setDefaultTimeout(15000)
 const url='http://127.0.0.1:18719/'
 p.on('pageerror',e=>console.error(e.name,e.message.slice(0,100)))
 const click=name=>p.getByRole('button',{name,exact:true}).first().click()
 const loaded=()=>p.waitForSelector('.shell:not([aria-busy=true]) :is(.drug-card, tbody tr)')
 const ready=async n=>{await p.waitForFunction(n=>{
   const el=document.querySelector('.map[data-ready=true]')
   return el && +el.dataset.count===n && [...el.querySelectorAll('[data-size]')].reduce((a,e)=>a+Number(e.dataset.size),0)===n && document.querySelector('.shell:not([aria-busy=true])')
 },n);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))}


 const mode=process.argv[2]||'admin'
 if(mode==='doctor'){
 await p.goto(url+'#locations');await loaded()
 assert.equal(await p.locator('.map,.actions').count(),0)
 const rows=(await (await p.request.get(url+'api/sale-locations')).json()).records
 assert.equal(rows.length,10)
 for(const row of rows)assert.deepEqual(Object.keys(row).sort(),['address','cityName','pharmacyName','phone'])
 for(const path of ['sale-locations/markers','sale-locations/1']){
   assert.equal((await p.request.get(url+'api/'+path)).status(),403)
 }
 assert.equal((await p.request.post(url+'api/materials',{headers:{Origin:url.slice(0,-1)},data:{title:'权限',content:'检查'}})).status(),403)
 console.log('PASS doctor fields, no map, forbidden routes')
 return
 }
 if(mode==='cold'){
 const times=[]
for(let i=0;i<5;i++){
 const cdp=await p.context().newCDPSession(p);await cdp.send("Network.clearBrowserCache");await cdp.detach()
 const start=performance.now()
 await p.goto(url+'#locations',{waitUntil:'domcontentloaded'})
 await ready(100)
 times.push(Math.ceil(performance.now()-start))
 console.log(times)
 await p.goto('about:blank')
}

 return
 }
 assert.equal(mode,'admin')
 const results={}
 async function measure(label,run){
   const start=performance.now()
   await run()
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
   const ms=Math.ceil(performance.now()-start)
   ;(results[label]??=[]).push(ms)
   console.log(label,ms)
 }
 async function refresh(path,action){
   await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname===path&&r.request().method()==='GET'&&r.status()===200),action()])
   await loaded()
 }
 await p.goto(url);await loaded()
 for(const [route,name] of [['drugs','药品'],['materials','材料']]){
   await p.locator('a[href="#'+route+'"]').click()
   await p.waitForSelector('.catalog-metric')
   await p.waitForFunction(x=>document.querySelector('.catalog-metric').textContent.includes(x),route==='drugs'?'500':'100')
   const resultsRegion=p.getByRole('region',{name:name+'查询结果',exact:true})
   const rows=resultsRegion.locator('.drug-card, tbody tr')
   const path='/api/'+route
   for(let i=0;i<5;i++){
     await measure(name+'查询',()=>refresh(path,()=>click('查询')))
     assert.equal(await rows.count(),10)
     await click('编辑')
     const drug=route==='drugs'
     const value=drug?(30+i)+'.25':'验收记录'+i
     await p.fill(drug?'[name=price]':'[name=content]',value)
     await measure(name+'保存',async()=>{
       await refresh(path,()=>click('保存'))
       assert.ok((await resultsRegion.innerText()).includes(value))
     })
   }
 }
 async function enter(){await p.click('a[href="#locations"]');await ready(100)}
 await enter()
 for(let i=0;i<5;i++){
   await p.click('a[href="#drugs"]');await loaded()
   await measure('再次进入地图',enter)
   await measure('杭州筛选',async()=>{await p.selectOption('.tools select','330100');await ready(11)})
   await measure('全部重绘',async()=>{await click('清空');await ready(100)})
 }
 console.log(JSON.stringify(results))
 await p.selectOption('.tools select','330100')
 await ready(11)
 for(let i=0;i<5;i++){
   await p.waitForTimeout(250)
   await p.locator('.single-pin').first().click()
   await p.fill('dialog [name=address]','同步测试路'+i)
   await measure('网点保存',async()=>{
     await Promise.all([p.waitForResponse(r=>r.url().includes('/markers?') && r.status()===200),click('保存')])
     await ready(11)
   })
 }
 await click('清空');await ready(100)
 console.log('网点保存',results['网点保存'])
 await p.locator('.cluster').first().click()
 await p.locator('.point-card button:not(.dismiss)').first().click()
 await p.waitForSelector('.point-card b')
 await click('编辑网点');await click('取消')
 await click('切换列表');await loaded()
 await p.locator('.btn-next').click();await p.waitForSelector('.el-pager .active:text-is("2")')
 await loaded();const first=await p.locator('tbody b,tbody tr:first-child td:nth-child(2)').first().innerText()
 await click('地图定位');await ready(100)
 assert.equal(await p.innerText('.point-card b'),first)
 await p.fill('.tools input','无匹配XYZ');await click('查询');await ready(0)
 console.log('PASS cluster / edit / page 2 / focus / clear')

 const post=(url,data)=>p.request.post(url,{data,headers:{Origin:'http://127.0.0.1:18719'}})
 const api=url+'api/'
 const material=api+'materials'
 assert.equal((await post(material,{title:' ',content:'x'})).status(),400)
 assert.equal((await post(material,{title:'边界',content:'字'.repeat(4001)})).status(),400)
 const created=await post(material,{title:'边界',content:'字'.repeat(4000)})
 assert.equal(created.status(),201)
 const {id}=await created.json()
 const ids=[id]
 for(let i=1;i<=10;i++){
   const res=await post(material,{title:'边界'+i,content:'测试'})
   assert.equal(res.status(),201)
   ids.push((await res.json()).id)
 }
 try{
   await p.goto(url+'#materials');await loaded()
   await p.fill('.tools input','边界')
   await click('查询')
   await p.waitForFunction(()=>document.querySelector('.catalog-metric').textContent.includes('11'))
   await p.locator('.el-pager li').last().click()
   await p.waitForFunction(()=>document.querySelectorAll('tbody tr').length===1)
   await click('删除');await click('取消')
   assert.equal(await p.locator('tbody tr').count(),1)
   await click('删除');await click('确认删除')
   await p.waitForFunction(()=>document.querySelectorAll('tbody tr').length===10 && document.querySelector('.el-pager .active').textContent.trim()==='1')
 }finally{
   for(const key of ids)await p.request.delete(material+'/'+key,{headers:{Origin:url.slice(0,-1)}})
 }
 assert.equal((await p.request.get(api+'drugs?pageSize=101')).status(),400)
 assert.equal((await p.request.delete(api+'drugs/1',{headers:{Origin:url.slice(0,-1)}})).status(),409)
 console.log('PASS boundaries, cancel, pagination and delete protection')

}finally{await browser.close()}})().catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1})
