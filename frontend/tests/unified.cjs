const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {execFileSync} = require('node:child_process')
const env = process.env
function query(statement){
  assert.match(env.TEST_DB,/^g13_smoke_[a-f0-9]+$/)
  return execFileSync('mysql',['--no-defaults','--protocol=tcp','-h127.0.0.1','-P'+env.TEST_PORT,
    '-uroot','--default-character-set=utf8mb4','-BN',env.TEST_DB],{input:statement,encoding:'utf8'}).trim()
}
async function run(){
  const vite = await import('vite')
  const server = await vite.createServer({server:{host:'127.0.0.1',port:0}})
  await server.listen()
  const browser = await chromium.launch({channel:'msedge'})
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const base = server.resolvedUrls.local[0]
  const btn = name => page.getByRole('button',{name,exact:true}).click()
  const fill = (name,v)=>page.locator('[name='+name+']').fill(v)
  const seen = text=>page.locator('tbody').getByText(text,{exact:true}).first().waitFor()
  async function login(username,password){
    await fill('username',username)
    await fill('password',password)
    await btn('登录')
    await page.locator('.shell:not([aria-busy=true])').waitFor()
  }
  async function save(){
    await btn('保存')
    await page.locator('dialog').waitFor({state:'hidden'})
  }
  try{
    for(let i=0;i<60;i++){
      try{if((await fetch('http://127.0.0.1:'+env.MED_PORT+'/api/materials')).status===401)break}catch{}
      await page.waitForTimeout(500)
    }
    await page.goto(base)
    for(const path of ['drugs','materials'])assert.equal((await page.request.get(base+'api/'+path)).status(),401)
    await login('catalogtest',env.TEST_PASSWORD)
    await page.reload()
    await page.locator('.shell:not([aria-busy=true])').waitFor()
    const token=()=>page.evaluate(()=>sessionStorage.getItem('medical.accessToken'))
    const pw=require('node:crypto').randomBytes(12).toString('hex')
    await page.click('a[href="#doctors"]')
    await btn('新增医师')
    for(const [key,value] of Object.entries({doctorNo:'G01',name:'联调医师',phone:'13000000000',initialPassword:pw}))
      await page.fill('#df-'+key,value)
    for(const [key,value] of Object.entries({gender:'女',city:'210100',title:'医师',department:'内科'}))
      await page.selectOption('#df-'+key,value)
    const createdDoctor=page.waitForResponse(r=>r.url().endsWith('/api/doctors')&&r.request().method()==='POST')
    await btn('保存')
    const res=await createdDoctor
    assert.equal(res.status(),201)
    const doctor=(await res.json()).username
    await seen('联调医师')
    await btn('编辑')
    await page.fill('#df-name','联调医师甲')
    await btn('保存')
    await seen('联调医师甲')
    await btn('详情')
    await page.locator('[role=dialog]').getByText('联调医师甲',{exact:true}).waitFor()
    await btn('关闭')
    await btn('重置密码')
    const updatedPw=require('node:crypto').randomBytes(12).toString('hex')
    await page.fill('#rp-new-password',updatedPw)
    await page.fill('#rp-confirm-password',updatedPw)
    await btn('确认重置')
    await page.locator('#rp-new-password').waitFor({state:'hidden'})
    console.log('doctor create + edit + detail + reset OK')
    await page.click('a[href="#drugs"]')
    await btn('＋ 新增药品')
    await fill('drugName','药品联调')
    await fill('specification','10mg')
    await fill('price','10.25')
    for(const key of ['companyId','insurancePolicyId'])await page.selectOption('[name='+key+']','1')
    const png=await page.locator('dialog h2').screenshot()
    await page.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png})
    await page.locator('dialog img').waitFor()
    await save()
    await seen('药品联调')
    await btn('编辑')
    await fill('drugName','药品联调修改')
    await save()
    await seen('药品联调修改')
    assert.equal(query("SELECT COUNT(*) FROM drug WHERE drug_name='药品联调修改' AND price=10.25 AND image_path IS NOT NULL"),'1')
    console.log('drug insert/update + MySQL OK')
    await page.click('a[href="#materials"]')
    await btn('＋ 新增材料')
    await fill('title','报销事项测试')
    await fill('content','发票')
    await save()
    await seen('报销事项测试')
    await btn('编辑')
    await fill('content','发票和处方')
    await save()
    assert.equal(query('SELECT content FROM required_material'),'发票和处方')
    await btn('退出登录')
    await login(doctor,updatedPw)
    assert.equal(await page.locator('a[href="#doctors"]').count(),0)
    await page.goto(base+'#doctors')
    await page.waitForTimeout(150)
    assert.equal(await page.locator('.doctor-list').count(),0)
    await page.goto(base+'#drugs')
    for(const path of ['materials','drugs']){
      await page.click('a[href="#'+path+'"]')
      const text=path==='drugs'?'药品联调修改':'报销事项测试'
      await seen(text)
      await page.fill('input[type=search]',text)
      await btn('查询')
      await page.waitForSelector('.shell:not([aria-busy=true])')
      await seen(text)
      assert.equal(await page.getByRole('button',{name:/新增|编辑|删除/}).count(),0)
      for(const method of ['POST','PUT','DELETE']){
        const r=await page.request.fetch(base+'api/'+path+(method==='POST'?'':'/1'),{method,headers:{Authorization:'Bearer '+await token()}})
        assert.equal(r.status(),403)
      }
      if(path==='drugs'){
        await btn('详情')
        await page.waitForFunction(()=>document.querySelector('dialog img')?.naturalWidth>0)
        await page.locator('dialog .end button').click()
      }else{
        await btn('展开正文')
        await page.getByText('发票和处方',{exact:true}).last().waitFor()
      }
    }
    console.log('doctor read + authenticated image + 6 denied writes OK')
    await btn('退出登录')
    await login('catalogtest',env.TEST_PASSWORD)
    await page.click('a[href="#doctors"]')
    await seen('联调医师甲')
    await btn('删除')
    await btn('确认删除')
    await page.locator('.doctor-list tbody').getByText('联调医师甲').waitFor({state:'hidden'})
    assert.equal(query('SELECT COUNT(*) FROM doctor'),'0')
    console.log('doctor deletion OK')
    const created=await page.request.post(base+'api/sale-locations',{
      headers:{Authorization:'Bearer '+await token()},
      data:{pharmacyName:'联调网点',address:'测试路1号',cityCode:'210100',longitude:123.4,latitude:41.8}
    })
    assert.equal(created.status(),201)
    const locationId=(await created.json()).id
    await page.click('a[href="#locations"]')
    await seen('联调网点')
    await btn('删除')
    await btn('取消')
    assert.equal(query('SELECT COUNT(*) FROM sale_location'),'1')
    await btn('删除')
    const deleted=page.waitForResponse(r=>r.request().method()==='DELETE')
    await btn('确认删除')
    const result=await deleted
    assert.equal(new URL(result.url()).pathname,'/api/sale-locations/'+locationId)
    assert.equal(result.status(),204)
    await page.locator('button.danger').waitFor({state:'hidden'})
    assert.equal(query('SELECT COUNT(*) FROM sale_location'),'0')
    assert.equal(query('SELECT COUNT(*) FROM required_material'),'1')
    console.log('C05 cancel + delete + material preserved OK')
    for(const path of ['materials','drugs']){
      await page.click('a[href="#'+path+'"]')
      await btn('删除')
      await btn('取消')
      assert.equal(query('SELECT COUNT(*) FROM '+(path==='materials'?'required_material':'drug')),'1')
      await btn('删除')
      await btn('确认删除')
      await page.locator('button.danger').waitFor({state:'hidden'})
      assert.equal(query('SELECT COUNT(*) FROM '+(path==='materials'?'required_material':'drug')),'0')
    }
    console.log('cancel + delete + MySQL OK')
    await page.evaluate(()=>sessionStorage.setItem('medical.accessToken','invalid'))
    await page.reload()
    await page.waitForSelector('#login:visible')
    assert.equal(await token(),null)
    console.log('session reload + invalid token cleared OK')
  }catch(e){
    console.error((await page.locator('body').innerText()).slice(-320))
    throw e
  }finally{await browser.close();await server.close()}
}
run().catch(e=>{console.error(e);process.exit(1)})
