// Run with the isolated scale server. Review the actual PNGs, not the SDK event.
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const os=require('node:os')
;(async()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'map-proof-'))
 console.log(out)
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
  for(let i=1;i<=5;i++){
   const p=await browser.newPage({viewport:{width:1200,height:810}})
   const cdp=await p.context().newCDPSession(p)
   await cdp.send('Network.clearBrowserCache')
   await p.goto('http://127.0.0.1:18719/#locations',{waitUntil:'domcontentloaded'})
   const log=[]
   for(const target of [2890,6000]){
    await p.waitForTimeout(Math.max(0,target-await p.evaluate(()=>performance.now())))
    const start=await p.evaluate(()=>Math.floor(performance.now()))
    const buf=await p.screenshot()
    const sample=await p.evaluate(()=>({
     end:Math.ceil(performance.now()),
     firstTileMs:Math.ceil(Math.min(...performance.getEntriesByType('resource')
      .filter(e=>new URL(e.name).hostname.startsWith('webrd')&&e.responseEnd).map(e=>e.responseEnd)))||null,
     tiles:performance.getEntriesByType('resource').filter(e=>new URL(e.name).hostname.startsWith('webrd')&&e.responseEnd).length,
     points:document.querySelector('.map')?.dataset.count
    }))
    log.push({start,...sample})
    fs.writeFileSync(path.join(out,i+'-'+target+'.png'),buf)
   }
   fs.writeFileSync(path.join(out,i+'.json'),JSON.stringify(log))
   console.log(i,JSON.stringify(log))
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.name);process.exitCode=1})
