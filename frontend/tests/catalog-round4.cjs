const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const env=process.env
const out=path.resolve(env.ROUND4_EVIDENCE||'../docs/03-详细设计/联调记录/B组第四轮')
fs.mkdirSync(out,{recursive:true})
const events=[],checks=[]
function sql(statement){
 assert.match(env.TEST_DB,/^g13_smoke_[a-f0-9]+$/)
 return execFileSync('mysql',['--no-defaults','--protocol=tcp','-h127.0.0.1','-P'+env.TEST_PORT,'-uroot','--default-character-set=utf8mb4','-BN',env.TEST_DB],{input:statement,encoding:'utf8'}).trim()
}
async function main(){
 const vite=await import('vite'),server=await vite.createServer({server:{host:'127.0.0.1',port:0}})
 await server.listen()
 const browser=await chromium.launch({channel:'msedge'})
 const page=await browser.newPage({viewport:{width:1440,height:1000}})
 page.setDefaultTimeout(12000)
 const base=server.resolvedUrls.local[0], btn=name=>page.getByRole('button',{name,exact:true})
 const ready=()=>page.locator('main :is(.drug-card, tbody tr)').first().waitFor()
 const shot=name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true})
 page.on('response',r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/uploads/'))events.push({order:events.length+1,method:r.request().method(),path:u.pathname+u.search,status:r.status()})})
 async function login(user,password){await page.locator('[name=username]').fill(user);await page.locator('[name=password]').fill(password);await btn('登录').click();await page.locator('.work-layout').waitFor()}
 async function save(){await btn('保存').click();await page.locator('dialog[open]').waitFor({state:'hidden'});await ready()}
 async function detail(){await btn('详情').first().click();await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth>0)}
 try{
  await page.goto(base);await login('catalogtest',env.TEST_PASSWORD)
  await page.click('a[href="#/drugs"]');await btn('＋ 新增药品').click()
  const required = page.locator('.catalog-drug-form [required]')
  let creates = 0
  page.on('request', request => {
    if (request.method()==='POST' && new URL(request.url()).pathname==='/api/drugs') creates++
  })
  await required.first().waitFor()
  assert.equal(await required.count(),5)
  assert.equal(await page.locator('.catalog-drug-form label .catalog-required').count(),5)
  await btn('保存').click()
  assert.equal(await page.locator('.catalog-drug-form [aria-invalid=true]').count(),5)
  const price = page.locator('[name=price]')
  for (const input of ['abc','１２.５','-1','1e3','12.345','100000000',' 12']) {
    await price.fill(input)
    await page.locator('#catalog-error-price').waitFor()
    await btn('保存').click()
    assert.equal(await price.getAttribute('aria-invalid'),'true')
  }
  assert.equal(creates,0)
  assert.equal(sql('SELECT COUNT(*) FROM drug'),'0')
  await shot('B03-必填与价格格式拦截')
  checks.push({case:'B03-form-validation',result:'PASS',detail:'Five required fields and invalid price formats blocked; no POST and no database writes'})
  for(const [k,v] of Object.entries({drugName:'第四轮图片药品',specification:'10片',price:'12.50'}))await page.locator('[name='+k+']').fill(v)
  for(const k of ['companyId','insurancePolicyId'])await page.selectOption('[name='+k+']','1')
  const first=await page.locator('dialog h2').screenshot()
  await page.locator('input[type=file]').setInputFiles({name:'first.png',mimeType:'image/png',buffer:first})
  await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth>0)
  await save()
  assert.equal(creates,1)
  await page.waitForFunction(()=>document.querySelector('.drug-card-photo')?.naturalWidth>0)
  const firstPath=sql('SELECT image_path FROM drug LIMIT 1')
  await btn('编辑').click();await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth>0)
  const second=await page.locator('dialog').screenshot()
  await page.locator('input[type=file]').setInputFiles({name:'second.png',mimeType:'image/png',buffer:second})
  await page.waitForFunction(()=>!document.querySelector('input[type=file]').disabled)
  await save()
  const secondPath=sql('SELECT image_path FROM drug LIMIT 1');assert.notEqual(firstPath,secondPath)
  assert(!fs.existsSync(path.join(env.MED_UPLOAD_ROOT,firstPath)))
  assert(fs.existsSync(path.join(env.MED_UPLOAD_ROOT,secondPath)))
  await page.waitForFunction(async expected=>{
    const photo=document.querySelector('.drug-card-photo')
    if (!photo?.naturalWidth) return false
    const bytes=Array.from(new Uint8Array(await (await fetch(photo.src)).arrayBuffer()))
    return bytes.length===expected.length && bytes.every((byte,index)=>byte===expected[index])
  }, [...second])
  await detail();await shot('B04-换图成功');await page.locator('dialog .end button').click()
  checks.push({case:'B04-success',result:'PASS',detail:'New image persisted, old file removed, authenticated detail displays replacement'})
  await btn('编辑').click();await page.locator('input[type=file]').setInputFiles({name:'third.png',mimeType:'image/png',buffer:first})
  await page.waitForFunction(()=>!document.querySelector('input[type=file]').disabled)
  // A real foreign-key failure after image staging verifies transaction rollback and cleanup.
  sql('DELETE FROM drugcompany WHERE company_id=999999')
  const failed=await page.request.put(base+'api/drugs/1',{headers:{Authorization:'Bearer '+await page.evaluate(()=>sessionStorage.getItem('medical.accessToken'))},multipart:{drug:{name:'drug.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({drugName:'第四轮图片药品',specification:'10片',price:12.5,companyId:'999999',insurancePolicyId:'1'}))},file:{name:'failure.png',mimeType:'image/png',buffer:first}}})
  assert.equal(failed.status(),400)
  assert.equal(sql('SELECT image_path FROM drug LIMIT 1'),secondPath)
  const files=fs.readdirSync(env.MED_UPLOAD_ROOT,{recursive:true}).filter(x=>fs.statSync(path.join(env.MED_UPLOAD_ROOT,x)).isFile())
  assert.equal(files.length,1)
  await btn('取消').click();await detail();await shot('B04-失败保留旧图');await page.locator('dialog .end button').click()
  checks.push({case:'B04-rollback',result:'PASS',detail:'Real invalid-company request returned 400, previous image retained, staged replacement removed'})
  sql("INSERT INTO sale_location(pharmacy_name,address,city_code,longitude,latitude) VALUES "+Array.from({length:12},(_,i)=>`('第四轮网点${i+1}','功能测试地址${i+1}','210100',${123.4+i*.001},41.8)`).join(','))
  await page.goto(base+'#/locations?cityCode=210100&keyword='+encodeURIComponent('第四轮网点')+'&page=2&pageSize=10');await ready()
  assert.equal(await page.locator('tbody tr').count(),2)
  // No map key is injected into this isolated Vite session. It exercises actual SDK-missing fallback.
  await btn('查看地图').click();await page.getByRole('status').filter({hasText:'已返回列表'}).waitFor();await ready()
  assert(page.url().includes('page=2'));assert(page.url().includes('cityCode=210100'))
  assert.equal(await page.getByLabel('药店名称或地址').inputValue(),'第四轮网点')
  assert.equal(await page.locator('tbody tr').count(),2)
  const markers=events.filter(e=>e.path.startsWith('/api/sale-locations/markers'))
  assert(markers.length);assert(!markers.at(-1).path.includes('page='))
  await shot('B10-底图失败保留筛选分页')
  checks.push({case:'B10-sdk-fallback',result:'PASS',detail:'Missing map SDK configuration returns to second list page preserving city, keyword and 12-row total; markers do not paginate'})
  await page.route('**/api/sale-locations/markers**',r=>r.abort('failed'))
  await btn('查看地图').click();await page.getByRole('status').filter({hasText:'已返回列表'}).waitFor();await ready()
  assert.equal(await page.locator('tbody tr').count(),2)
  await shot('B10-点位网络失败回退')
  checks.push({case:'B10-network-fallback',result:'PASS',detail:'Injected markers network failure retains original list page and filters; list endpoint stays real'})
  fs.writeFileSync(path.join(out,'catalog-results.json'),JSON.stringify({baseline:execFileSync('git',['rev-parse','HEAD'],{cwd:__dirname,encoding:'utf8'}).trim(),environment:'Local isolated MySQL 8.0.18, JDK17, Edge, real authentication and HTTP APIs',cloudPerformance:false,checks,requests:events},null,2))
  console.log('Fourth-round catalog PASS',checks.length)
 }catch(e){await shot('failure');fs.writeFileSync(path.join(out,'catalog-failure.json'),JSON.stringify({name:e.name,message:e.message,checks,requests:events},null,2));throw e}
 finally{await browser.close();await server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
