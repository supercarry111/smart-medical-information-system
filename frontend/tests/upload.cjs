const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const p=await browser.newPage()
  await p.goto('http://127.0.0.1:18719/#drugs',{waitUntil:'domcontentloaded'})
  await p.getByRole('button',{name:'编辑',exact:true}).first().click()
  const file=p.locator('input[type=file]')
  const save=p.getByRole('button',{name:'保存',exact:true})
  const png=Buffer.from(await p.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]),'base64')
  for(const [mimeType,buffer] of [['image/jpeg',png],['image/png',png.subarray(0,12)],['image/png',Buffer.alloc(5242881)]]){
   await file.setInputFiles({name:'test.png',mimeType,buffer})
   await p.waitForFunction(()=>!document.querySelector('input[type=file]').disabled)
   assert.ok(await save.isDisabled())
  }
  await file.setInputFiles({name:'ok.png',mimeType:'image/png',buffer:png})
  await p.locator('dialog img').waitFor()
  assert.ok(await save.isEnabled())
  await p.getByRole('button',{name:'取消',exact:true}).click()
  console.log('PASS invalid type, truncated, oversize, valid reselection')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
