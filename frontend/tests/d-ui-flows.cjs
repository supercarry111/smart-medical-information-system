const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync,spawn} = require('node:child_process')
const {createRequire} = require('node:module')
const {pathToFileURL} = require('node:url')
const {chromium} = require('playwright')
const env=process.env
assert.match(env.TEST_DB,/^g13_smoke_[a-f0-9]+$/)
const candidate=true // Policy writes are merged in fd2502a.
const label=execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim()
const evidence=env.DEV_REPORT_EVIDENCE
fs.mkdirSync(evidence,{recursive:true})
const mysqlArgs=['--no-defaults','--protocol=tcp','-h127.0.0.1','-P'+env.TEST_PORT,'-uroot','--default-character-set=utf8mb4','-BN',env.TEST_DB]
const sql=s=>execFileSync('mysql',mysqlArgs,{input:s,encoding:'utf8'}).trim()
const results=[]
const pass=(name,details)=>{results.push({name,details});console.log('PASS '+name)}
async function lockDoctors(){
 const child=spawn('mysql',[...mysqlArgs,'--unbuffered'])
 const ready=new Promise((resolve,reject)=>{let s='';child.stdout.on('data',v=>{s+=v;if(s.includes('LOCK_READY'))resolve()});child.on('error',reject);child.on('exit',()=>{if(!s.includes('LOCK_READY'))reject(new Error('Lock failed'))})})
 child.stdin.write("LOCK TABLES doctor WRITE; SELECT 'LOCK_READY';\n")
 let timer
 try{await Promise.race([ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Lock timeout')),10000)})])}finally{clearTimeout(timer)}
 return async()=>{const done=new Promise(r=>child.once('exit',r));child.stdin.end('UNLOCK TABLES;\n');await done}
}
async function run(){
 const req=createRequire(path.join(env.DEV_REPORT_ROOT,'frontend/package.json'))
 const {createServer}=await import(pathToFileURL(req.resolve('vite')).href)
 const server=await createServer({root:path.join(env.DEV_REPORT_ROOT,'frontend'),server:{host:'127.0.0.1',port:0,
  fs:{allow:[path.join(env.DEV_REPORT_ROOT,'frontend'),fs.realpathSync(path.join(env.DEV_REPORT_ROOT,'frontend/node_modules'))]}}})
 await server.listen()
 const browser=await chromium.launch({channel:'msedge'})
 const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'})
 page.setDefaultTimeout(12000)
 const base=server.resolvedUrls.local[0]
 const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
 const shot=name=>page.screenshot({path:path.join(evidence,name+'.png'),fullPage:true})
 let token
 const call=async(method,resource,data,expected=200)=>{
  const r=await page.request.fetch(base+'api/'+resource,{method,data,headers:token?{Authorization:'Bearer '+token}:{}})
  assert.equal(r.status(),expected,resource+': '+await r.text())
  return expected===204?null:r.json()
 }
 const go=async(route)=>{await page.goto(base+'#/'+route)}
 const dashboard=async()=>{const p=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/dashboard');if(page.url().endsWith('#/dashboard'))await button('刷新数据').click();else await go('dashboard');const r=await p;assert.equal(r.status(),200);await page.locator('.dashboard-counts').waitFor();return r.json()}
 let success=false
 try{
  await page.goto(base);await page.locator('[name=username]').fill('d_report');await page.locator('[name=password]').fill(env.TEST_PASSWORD);await button('登录').click();await page.locator('.dashboard-counts').waitFor()
  token=await page.evaluate(()=>sessionStorage.getItem('medical.accessToken'))
  const a=await call('POST','companies',{companyName:'开发测试公司甲',phone:'024-12345678',address:'沈阳'},201)
  const b=await call('POST','companies',{companyName:'开发测试公司乙',phone:'024-12345678',address:'沈阳'},201)
  let doctorAccount
  for(const [i,title,department] of [[1,'主任医师','内科'],[2,'副主任医师','外科'],[3,'医师','内科']]){
   const account=await call('POST','doctors',{doctorNo:'R4D'+i,name:'开发测试医师'+i,gender:'男',phone:'1300000000'+i,cityCode:'210100',title,department,initialPassword:env.TEST_PASSWORD},201)
   if(i===1)doctorAccount=account
  }
  const adminToken=token
  const doctor=await call('POST','auth/login',{username:doctorAccount.username,password:env.TEST_PASSWORD})
  token=doctor.accessToken
  await call('GET','dashboard',undefined,403)
  await call('POST','companies',{companyName:'不应写入',phone:'024-12345678',address:'沈阳'},403)
  await call('PUT','companies/'+a.id,{companyName:'不应修改',phone:'024-12345678',address:'沈阳'},403)
  await call('DELETE','companies/'+a.id,undefined,403)
  await page.evaluate(t=>sessionStorage.setItem('medical.accessToken',t),token);await go('companies');await page.reload()
  await page.locator('.work-header .role').getByText('医师',{exact:true}).waitFor();await page.locator('.company-page').waitFor()
  assert.equal(await button('新增公司').count(),0);await shot('医师公司只读-权限预检')
  pass('D角色预检：面板403、公司写入403、医师只读')
  token=adminToken;await page.evaluate(t=>sessionStorage.setItem('medical.accessToken',t),token);await page.reload()
  await page.locator('.work-header .role').getByText('管理员',{exact:true}).waitFor()
  const today=new Date().toISOString().slice(0,10)
  const body={companyId:a.id,title:'开发测试同名政策',message:'甲公司真实政策正文',category:'价格政策',publishDate:today}
  const policy=await call('POST','company-policies',body,201)
  await call('POST','company-policies',{...body,companyId:b.id,message:'乙公司同名正文'},201)
  const medBody={title:'开发测试医保政策',message:'医保真实正文',category:'甲类',publishDate:today,effectiveDate:today,reimbursementRate:0,cityCode:'210100'}
  const med=await call('POST','insurance-policies',medBody,201)
  await call('POST','company-policies',{...body,title:'窄屏长标题'+('城市政策测试'.repeat(30)),message:'长标题正文'},201)
  await call('POST','insurance-policies',{...medBody,title:'窄屏第五条政策'},201)
  await go('doctors');await page.getByLabel('姓名',{exact:true}).waitFor();await page.getByLabel('姓名',{exact:true}).fill('旧姓名条件')
  let lookup=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/doctors')
  await button('查询',page.locator('.doctor-list')).click();assert.equal((await lookup).status(),200)
  await dashboard();lookup=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/doctors'&&new URL(r.url()).searchParams.get('title')==='主任医师')
  await button('筛选职称：主任医师').click();const chosen=await lookup;const query=new URL(chosen.url()).searchParams
  assert.equal(query.get('name')||'','');const doctors=await chosen.json();assert.equal(doctors.records.length,1);assert.equal(doctors.records[0].title,'主任医师')
  await page.waitForFunction(()=>document.querySelector('#filter-name')?.value===''&&document.querySelector('#filter-title')?.value==='主任医师')
  await shot('首页职称跳转-清空旧姓名')
  pass('D05首页职称跳转：title传递正确，不沿用旧姓名条件',{title:query.get('title'),name:query.get('name')||'',total:doctors.total})
  await go('companies');await page.locator('.company-table tbody tr').first().waitFor()
  const add=button('新增公司')
  await add.click();await page.locator('.company-drawer:modal').waitFor()
  assert(await page.locator('.company-form input').first().evaluate(el=>el===document.activeElement))
  await shot('公司表单抽屉-桌面')
  await page.setViewportSize({width:390,height:844})
  const drawer=await page.locator('.company-drawer').boundingBox();assert(drawer.x>=0&&drawer.x+drawer.width<=391)
  await shot('公司表单抽屉-390px')
  let writes=0
  const listen=r=>{if(r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/companies')writes++}
  page.on('response',listen)
  await page.getByLabel('公司名称',{exact:true}).fill('取消不写入')
  await page.keyboard.press('Escape');await page.locator('.company-drawer').waitFor({state:'hidden'})
  assert.equal(writes,0);assert(await add.evaluate(el=>el===document.activeElement));page.off('response',listen)
  pass('公司抽屉：默认聚焦、手机宽度、Escape取消零写入并归还焦点')
  await page.setViewportSize({width:1366,height:768})
  await page.getByLabel('名称或编号').fill('开发测试公司甲')
  let response=page.waitForResponse(r=>r.request().method()==='GET'&&new URL(r.url()).pathname==='/api/companies')
  await button('查询',page.locator('.company-search')).click();assert.equal((await response).status(),200)
  await page.locator('.company-table tbody tr').filter({hasText:'开发测试公司甲'}).waitFor()
  response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/company-policies')
  await button('公司政策',page.locator('.company-table')).click()
  const filtered=await response;const url=new URL(filtered.url());assert.equal(url.searchParams.get('companyId'),a.id)
  const data=await filtered.json();assert(data.records.every(r=>r.companyId===a.id));assert(data.records.some(r=>r.id===policy.id))
  await page.getByText('当前公司编号 '+a.id).waitFor()
  const row=page.locator('.policy-view tbody tr').filter({has:page.getByText('开发测试同名政策',{exact:true})})
  await button('展开正文',row).click();await page.getByText(body.message,{exact:true}).waitFor();assert.equal(await page.getByText('乙公司同名正文',{exact:true}).count(),0)
  await shot('公司筛选到政策-同名隔离')
  pass('公司筛选到政策：字符串编号、同名隔离与真实正文',{companyId:a.id,policyId:policy.id,records:data.records.length})
  if(candidate){
   const edit=async(row,resource,title,message)=>{
    await button('编辑',row).click();const dialog=page.getByRole('dialog');await dialog.locator('button.save:not([disabled])').waitFor()
    await dialog.locator('[name=title]').fill(title);await dialog.locator('[name=message]').fill(message)
    const response=page.waitForResponse(r=>r.request().method()==='PUT'&&new URL(r.url()).pathname===resource)
    await button('保存',dialog).click();assert.equal((await response).status(),200);await dialog.waitFor({state:'hidden'})
   }
   await edit(row,'/api/company-policies/'+policy.id,'开发测试公司政策已修改','甲公司修改后的真实正文')
   const saved=await call('GET','company-policies?companyId='+a.id+'&pageSize=100');assert.equal(saved.records.find(r=>r.id===policy.id).message,'甲公司修改后的真实正文')
   const snap=await dashboard();assert.equal(snap.news.find(r=>r.sourceType==='companyPolicy'&&r.id===policy.id).title,'开发测试公司政策已修改')
   await button('第'+(snap.news.findIndex(r=>r.sourceType==='companyPolicy'&&r.id===policy.id)+1)+'条政策').click()
   await page.locator('.policy-copy h2').getByText('开发测试公司政策已修改',{exact:true}).waitFor()
   const selected=page.locator('.policy-controls button[aria-current=true]');await selected.hover()
   const contrast=await selected.evaluate(el=>{
    const s=getComputedStyle(el);const light=c=>{const v=c.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4});return v[0]*.2126+v[1]*.7152+v[2]*.0722}
    const a=light(s.color),b=light(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
   });assert(contrast>=4.5,'选中页码悬停时文字对比度不足: '+contrast)
   await shot('政策修改后-首页新快照')
   await page.locator('.policy-copy h2 button').click();await page.locator('.policy-view .detail').getByText('甲公司修改后的真实正文',{exact:true}).waitFor()
   pass('合入主线公司政策页面PUT持久化、返回首页重新读取最新标题',{id:policy.id,snapshotTime:snap.snapshotTime})
   await go('medicalPolicies');await page.locator('.policy-view tbody tr').filter({hasText:medBody.title}).waitFor()
   const medRow=page.locator('.policy-view tbody tr').filter({has:page.getByText(medBody.title,{exact:true})})
   await edit(medRow,'/api/insurance-policies/'+med.id,'开发测试医保政策已修改','医保修改后的真实正文')
   const fresh=await dashboard();assert.equal(fresh.news.find(r=>r.sourceType==='insurancePolicy'&&r.id===med.id).title,'开发测试医保政策已修改')
   await button('第'+(fresh.news.findIndex(r=>r.sourceType==='insurancePolicy'&&r.id===med.id)+1)+'条政策').click()
   await page.locator('.policy-copy h2').getByText('开发测试医保政策已修改',{exact:true}).waitFor()
   await shot('医保政策修改后-首页刷新')
   pass('合入主线医保政策页面PUT与首页刷新，来源/编号不混淆',{id:med.id,snapshotTime:fresh.snapshotTime})
  }
  let current=await dashboard()
  assert.equal(current.news.length,5)
  await button('第'+(current.news.findIndex(r=>r.title.startsWith('窄屏长标题'))+1)+'条政策').click()
  await page.locator('.policy-copy h2').getByText(/^窄屏长标题/).waitFor()
  for(const [width,height] of [[320,844],[390,844],[768,1024],[1366,768],[1920,1080]]){
   await page.setViewportSize({width,height});await page.locator('.dashboard-counts').waitFor()
   const geometry=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,
    controls:[...document.querySelectorAll('.policy-controls button')].map(b=>({label:b.getAttribute('aria-label')||b.textContent,x:b.getBoundingClientRect().x,right:b.getBoundingClientRect().right})),
    cards:document.querySelectorAll('.dashboard-counts article').length}))
   await shot('面板-'+width+'px')
   assert(geometry.scroll<=geometry.viewport+1,JSON.stringify(geometry));assert.equal(geometry.cards,4)
   assert(geometry.controls.every(b=>b.x>=0&&b.right<=width+1),JSON.stringify(geometry))
   if(width>=1366){const charts=await page.locator('.dashboard-charts').boundingBox();assert(charts.y+charts.height<=height+1,'主要图表未完整进入首屏: '+JSON.stringify(charts))}
   pass('面板'+width+'px：五条政策、四卡片及控制按钮无页面横向溢出',geometry)
  }
  await page.setViewportSize({width:390,height:844})
  const before=await call('GET','dashboard');let unlock=await lockDoctors()
  try{
   response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/dashboard');await button('刷新数据').click();const r=await response;assert.equal(r.status(),200);const cached=await r.json();assert.equal(cached.cached,true);assert.equal(cached.snapshotTime,before.snapshotTime);assert.deepEqual(cached.news,before.news)
   await page.getByText(/当前展示缓存/).waitFor();assert((await page.locator('.dashboard-warning').textContent()).includes(before.snapshotTime));await shot('窄屏真实超时缓存提示');pass('真实锁等待缓存200：提示原快照时间，未冒充最新数据',{snapshotTime:cached.snapshotTime})
  }finally{await unlock()}
  sql("INSERT INTO account(username,password_hash,role) SELECT 'd_report_empty',password_hash,'ADMIN' FROM account WHERE username='d_report'")
  const empty=await call('POST','auth/login',{username:'d_report_empty',password:env.TEST_PASSWORD})
  unlock=await lockDoctors()
  try{
   await page.evaluate(t=>sessionStorage.setItem('medical.accessToken',t),empty.accessToken);await page.reload();await page.getByText(/当前没有可用快照/).waitFor();assert.equal(await page.locator('.dashboard-counts').count(),0);await shot('窄屏真实503无快照');pass('无缓存真实503：无示例数字，显示重试')
  }finally{await unlock()}
  await button('重新加载').click();await page.locator('.dashboard-counts').waitFor();await shot('窄屏解锁重试恢复');pass('解锁后重试恢复真实面板')
  success=true
 }catch(e){await shot('失败现场');throw e}
 finally{
  fs.writeFileSync(path.join(evidence,'results.json'),JSON.stringify({baseline:label,frontendRoot:path.basename(env.DEV_REPORT_ROOT),at:new Date().toISOString(),environment:'localhost / isolated MySQL / real Spring backend / unified Vite entry',success,results},null,2))
  await browser.close();await server.close()
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
