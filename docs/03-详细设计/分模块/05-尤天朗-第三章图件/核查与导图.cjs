// 从仓库根目录通过 node - 读取脚本。依赖 Playwright 和 Edge，仅访问本地原型。
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert')
const dir='docs/03-详细设计/分模块'
const files=['01-','02-李添乐-03','02-李添乐-05','03-','04-','05-'].map(prefix=>fs.readdirSync(dir).find(x=>x.startsWith(prefix)&&x.endsWith('.html')))
;(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true})
try{
const p=await b.newPage({viewport:{width:1360,height:800}})
p.setDefaultTimeout(3500)
await p.route(/^https?:/,r=>r.abort())
const open=async(i,h='')=>{
 await p.goto(require('url').pathToFileURL(path.resolve(dir,files[i])).href+'#'+h)
 await p.waitForTimeout(150)
}
const out=dir+'/05-尤天朗-第三章图件/',shot=async id=>{await p.addStyleTag({path:out+'原型共用样式.css'});await p.waitForTimeout(200);console.log(id,(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(38,92));await p.screenshot({path:out+id+'.png',animations:'disabled'})}
await open(0);await shot('01');await p.fill('#un','admin');await p.fill('#pw','demo');await p.press('#pw','Enter');await p.getByText('医师管理',{exact:true}).first().click();await shot('02')
await open(1);await shot('03');await p.getByText(/新增药品/).first().click();await shot('04')
for(let [i,h,k] of [[2,'','05'],[3,'','06A'],[1,'map','06B'],[3,'doctor','07'],[4,'08','08'],[4,'09','09'],[5,'10','10'],[5,'11','11'],[5,'12','12']]){
await p.goto('about:blank');await open(i,h)
if(k==='11'||k==='12')await p.click('#body1 button')
await shot(k)}
p.on('dialog',d=>d.accept())
const t=async s=>await p.innerText(s),q=async(k,n)=>{await p.fill('#q',k);await p.click('#go');assert.equal(await t('#count'),'共 '+n+' 条')}
await open(5,'10');await q('130200',1);await p.click('#body1 button.red');assert((await t('#msg')).includes('medical_policy'));await shot('10-拒删')
await p.click('#add');await p.locator('#dlg input').nth(0).fill('000123');await p.locator('#dlg input').nth(1).fill('测试城');await p.click('#dlg .primary');await q('000123',1);await p.click('#body1 button.red');await q('000123',0);console.log('city passed')
await p.click('#tabs button:nth-child(2)');for(let x of ['价格政策','合作政策','返利政策','其他']){await p.selectOption('#cpCategory',x);await q('',x==='其他'?2:1)}
await p.selectOption('#filter','7');await q('周六',1);await p.click('#body1 button');assert((await t('#body1')).includes('周六上午'));await p.click('#fail');assert((await t('#body1')).includes('周六上午'));console.log('company passed')
await p.click('#tabs button:nth-child(3)');await p.selectOption('#filter','乙类');await q('130200',1);await q('唐山市',1);await p.click('#body1 button.red');assert((await t('#msg')).includes('drug'));await p.selectOption('#filter','自费');await q('唐山市',0)
await p.selectOption('#role',{index:1});for(let n of [1,2,3]){await p.click('#tabs button:nth-child('+n+')');assert(!await p.isVisible('#add'));assert(!/编辑|删除/.test(await t('#body1')))}console.log('medical and permissions passed')
}finally{await b.close()}
})()
