// Each frame is timed from navigation start, including capture overhead.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const save = (file, obj) => fs.writeFileSync(file, JSON.stringify(obj, null, 2))
const env = process.env
const modes = ['cold', 'warm']

function review(dir) {
  const report = read(path.join(dir, 'frames.json'))
  const picks = read(path.join(dir, 'review.json'))
  for (const mode of modes) {
    const times = [], ready = []
    for (let i = 1; i <= 5; i++) {
      const key = mode + i
      const run = report[key]
      const {roads, points} = picks[key]
      const frame = file => {
        const match = run.frames.find(f => f.file === file)
        assert(match && fs.existsSync(path.join(dir, file)), key + ' 缺少截图判读')
        return match.ms
      }
      assert(run.checked && report.prime.checked, key + ' 未通过数据核对')
      const first = frame(roads), full = frame(points)
      assert(first <= full && run.frames.find(f => f.file === points).pins, key + ' 点位证据不足')
      times.push(first)
      ready.push(full)
    }
    console.log(mode, '道路与标注 ms', times, '最大', Math.max(...times),
                '含点位 ms', ready, '最大', Math.max(...ready))
    if (Math.max(...times, ...ready) > 3000) process.exitCode = 1
  }
}

async function measure() {
  const url = new URL(env.BC_MAP_URL)
  assert(url.protocol === 'https:' && url.hash === '#locations' &&
    !url.username && !url.password && !url.search && !['18709','18719'].includes(url.port))
  assert(new URL(env.BC_BASE).origin === url.origin)
  const state = env.BC_STATE
  assert(fs.existsSync(state))
  const rows = read(env.BC_ROWS)
  assert.equal(rows.length, 100)
  const expected = rows.map(({id, pharmacyName, longitude, latitude}) =>
    ({id, pharmacyName, longitude, latitude}))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-map-'))
  console.log(dir)
  const report = {start:new Date().toISOString(), host:url.hostname}
  const picks = {}
  const {chromium} = require('playwright')
  async function batch(cold, index) {
    const browser = await chromium.launch({channel:env.BC_BROWSER || 'msedge'})
    try {
      report.browser = browser.version()
      const context = await browser.newContext({storageState:state, viewport:{width:1440,height:960},
                                                serviceWorkers:'block'})
      const page = await context.newPage()
      const cdp = await context.newCDPSession(page)
      await cdp.send('Network.clearBrowserCache')
      async function capture(key) {
        const run = report[key] = {frames:[], checked:false}
        let list, markers
        function listen(r) {
          const u = new URL(r.url())
          if (u.origin !== url.origin || r.status() !== 200 || r.request().method() !== 'GET') return
          if (u.pathname === '/api/sale-locations') list = r
          if (u.pathname === '/api/sale-locations/markers') markers = r
        }
        page.on('response', listen)
        try {
          if (key.startsWith('warm')) await page.reload({waitUntil:'commit'})
          else await page.goto(url.href, {waitUntil:'commit'})
          const clock = () => page.evaluate(() => Math.ceil(performance.now()))
          do {
            const pins = await page.evaluate(() => {
              const map = document.querySelector('.map[data-ready="true"][data-count="100"]')
              return !!(window.AMap?.Map && map &&
                [...map.querySelectorAll('[data-size]')].filter(e => e.getClientRects().length)
                .reduce((sum,e) => sum + Number(e.dataset.size),0) === 100)
            })
            const file = key + '-' + run.frames.length + '.png'
            await page.screenshot({path:path.join(dir,file),timeout:5000})
            const ms = await clock()
            run.frames.push({file, ms, pins})
            if (ms > 6000 && pins && list && markers) break
            await page.waitForTimeout(120)
          } while (run.frames.at(-1).ms < 16000)
          assert(list && markers && run.frames.some(f=>f.pins))
          const data = await list.json()
          assert.equal(data.total,100)
          assert.deepEqual(data.records,rows.slice(0,10))
          const byId = (a,b) => Number(b.id)-Number(a.id)
          assert.deepEqual((await markers.json()).sort(byId),expected)
          assert(!['page','pageSize'].some(k=>new URL(markers.url()).searchParams.has(k)))
          run.checked = true
          if (key !== 'prime') picks[key] = {roads:'', points:''}
          console.log(key, run.frames.length)
        } finally {
          page.off('response', listen)
          save(path.join(dir,'frames.json'), report)
          save(path.join(dir,'review.json'), picks)
        }
      }
      if (cold) await capture('cold'+index)
      else {
        await capture('prime')
        for (let i=1;i<=5;i++) await capture('warm'+i)
      }
    } finally {await browser.close()}
  }
  for (let i=1;i<=5;i++) await batch(true,i)
  await batch(false)
}
async function main() {
  if (process.argv[2] === '--review') review(process.argv[3])
  else await measure()
}
main().catch(e=>{
  console.error('未通过，请核对环境、截图与接口记录', e.name, e.stack?.split('\n').find(s=>s.includes('map.cjs:')) || '')
  process.exitCode = 1
})
