const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const p=await browser.newPage()
  p.setDefaultTimeout(4000)
  const sent=[]
  const dist=path.resolve(__dirname,'../dist')
  let hold
  await p.route('**/*',async r=>{
   const req=r.request(),url=new URL(req.url()),key=url.pathname
   if(req.method()==='DELETE'){
    sent.push(key)
    return r.fulfill({status:204})
   }
   if(key.startsWith('/api/')){
    if(hold)await hold
    const records=key==='/api/drugs'?[{id:'1',drugName:'测试药品',price:1}]:[{id:'1',title:'测试材料',content:'清单'}]
    return r.fulfill({json:{records,total:1}})
   }
   if(key==='/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(dist,'index.html'),'utf8').replace('<head>','<head><meta name="catalog-role" content="ADMIN">')})
   if(/^\/assets\/[\w.-]+$/.test(key))return r.fulfill({path:path.join(dist,key)})
   return r.abort()
  })
  const click=name=>p.getByRole('button',{name,exact:true}).click()
  await p.goto('http://localhost/#materials')
  await p.locator('tbody').getByText('测试材料').waitFor()
  await p.goto('http://localhost/#drugs')
  await p.locator('tbody').getByText('测试药品').waitFor()
  await click('删除')
  await p.locator('.el-message-box').waitFor()
  await p.goBack()
  await p.locator('tbody').getByText('测试材料').waitFor()
  await p.locator('.el-message-box').waitFor({state:'hidden'})
  await p.waitForTimeout(400)
  assert.deepEqual(sent,[],'切换页面后必须放弃原确认请求')
  await click('删除')
  await click('取消')
  await p.waitForTimeout(350)
  assert.deepEqual(sent,[])
  await click('删除')
  await click('确认删除')
  await p.waitForTimeout(400)
  assert.deepEqual(sent,['/api/materials/1'])
  let resume
  hold=new Promise(resolve=>{resume=resolve})
  await p.goto('http://localhost/#drugs')
  await p.locator('.shell[aria-busy=true]').waitFor()
  assert.equal(await p.locator('tbody tr').count(),0)
  resume()
  await p.locator('tbody').getByText('测试药品').waitFor()
  await click('删除')
  await click('确认删除')
  await p.waitForTimeout(400)
  assert.deepEqual(sent,['/api/materials/1','/api/drugs/1'])
  console.log('PASS navigation, stale rows, cancel and resource-specific deletion')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
