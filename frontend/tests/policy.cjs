// Run from frontend with Playwright and Edge installed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const out=path.resolve('../docs/03-详细设计/分模块/05-尤天朗-第三章图件')
async function run(){
  const {createServer}=await import('vite')
  const html=`
      <meta charset="utf-8"><div class="shell"><div id="root"></div>
      <div class="el-dialog"><header><button id="probe">test</button></header></div></div>
      <style>.el-dialog{display:none}</style>
      <script type="module">
        import Vue from '/node_modules/vue/dist/vue.esm.js'
        import Landing from '/src/views/policy/PolicyLanding.vue'
        import '/src/style.css'
        window.vm=new Vue({data:{target:null},render(h){return this.target?h(Landing,{props:{target:this.target}}):h('div')}}).$mount('#root')
      </script>`
  const server=await createServer({
    server:{host:'127.0.0.1',hmr:false},
    plugins:[{name:'policy-fixture',configureServer(dev){
      dev.middlewares.use('/policy-test',(_,res)=>{
        res.setHeader('Content-Type','text/html;charset=utf-8')
        res.end(html)
      })
    }}]
  })
  await server.listen()
  let browser
  try{
    browser=await chromium.launch({channel:'msedge',headless:true})
    const p=await browser.newPage({viewport:{width:1260,height:690}})
    p.setDefaultTimeout(6000)
    p.on('response',r=>{if(r.status()>=400 && r.status()!==500)console.log(r.status(),r.url())})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    const id='90071992547409931'
    const calls=[]
    await p.route(url=>url.pathname.startsWith('/api/'),async r=>{
      const u=new URL(r.request().url()),q=u.searchParams
      const insurance=u.pathname==='/api/insurance-policies'
      const page=Number(q.get('page')),title=q.get('keyword')
      calls.push([u.pathname,page,title])
      if(title==='异常')return r.fulfill({status:500})
      if(title==='慢请求')await new Promise(resolve=>setTimeout(resolve,500))
      const records=Array.from({length:page===1?10:2},(_,i)=>({
        id:page===2&&i===1?id:String(i+1),title,
        message:insurance?'医保示例正文，按规定提交报销材料。':'公司示例正文，按季度核对合作清单。',
        companyName:'远山医药',cityName:'唐山市',category:insurance?'乙类':'合作政策',
        reimbursementRate:80,publishDate:'2026-12-20',effectiveDate:'2027-01-01'
      }))
      await r.fulfill({json:{total:12,records}}).catch(()=>{})
    })
    await p.goto(server.resolvedUrls.local[0]+'policy-test')
    await p.waitForFunction(()=>window.vm)
    const go=(sourceType,title,key=id)=>p.evaluate(target=>{window.vm.target=target},{sourceType,title,id:key})
    for(const [kind,title,n,url] of [['companyPolicy','年度合作方案','11','company'],['insurancePolicy','门诊保障办法','12','insurance']]){
      await go(kind,title)
      await p.waitForSelector('.detail')
      assert((await p.innerText('.pager')).includes('第 2 页'))
      assert.deepEqual(calls.slice(-2),[1,2].map(i=>['/api/'+url+'-policies',i,title]))
      assert.equal(await p.locator('tbody tr').nth(1).getAttribute('class'),'chosen')
      await p.screenshot({path:path.join(out,n+'-组件.png')})
      await p.click('.chosen button')
      assert.equal(await p.locator('.detail').count(),0)
      await go(kind,title,'999')
      await p.getByText(/已更新或删除/).waitFor()
      assert.equal(await p.locator('.detail').count(),0)
    }
    await go('insurancePolicy','慢请求')
    await p.waitForTimeout(80)
    await go('insurancePolicy','最新政策')
    await p.waitForSelector('.detail')
    await p.waitForTimeout(600)
    assert((await p.innerText('.chosen')).includes('最新政策'))
    await p.setViewportSize({width:375,height:740})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=375))
    await go('insurancePolicy','异常')
    await p.getByText(/查询失败/).waitFor()
    assert((await p.innerText('tbody')).includes('最新政策'))
    const count=calls.length
    await go('insurancePolicy','错号',1)
    await p.getByText(/编号无效/).waitFor()
    await go('unknown','未知')
    await p.waitForSelector('[role=alert]')
    assert.equal(calls.length,count)
    assert.notEqual(await p.locator('#probe').evaluate(el=>getComputedStyle(el).cursor),'pointer')
    assert.deepEqual(errors,[])
    console.log('PASS E04 E08, source, exact ID, paging, missing, stale, failure, mobile, dialog')
  }finally{
    if(browser)await browser.close()
    await server.close()
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
