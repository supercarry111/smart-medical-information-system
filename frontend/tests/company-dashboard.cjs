const assert = require('node:assert/strict')
const { createRequire } = require('node:module')
const path = require('node:path')
const fs = require('node:fs')

async function run() {
  const dependency = createRequire(path.join(process.env.CODEX_NODE_PACKAGES, 'package.json'))
  const { chromium } = dependency('playwright')
  const { createServer } = await import('vite')
  const server = await createServer({
    plugins: [{
      name: 'company-dashboard-fixture',
      configureServer(server) {
        server.middlewares.use('/__module_check', (req, res) => {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end('<div id="app"></div><script type="module" src="/__module_fixture.js"></script>')
        })
        server.middlewares.use('/__module_fixture.js', (req, res) => {
          res.setHeader('Content-Type', 'application/javascript')
          res.end(`
            import Vue from '/node_modules/vue/dist/vue.esm.js'
            import Dashboard from '/src/views/dashboard/Dashboard.vue'
            import CompanyList from '/src/views/company/CompanyList.vue'
            window.events = []
            const screen = new URLSearchParams(location.search).get('screen')
            window.app = new Vue({
              render: h => screen === 'company' ? h(CompanyList, { props: { role: 'ADMIN' } }) :
                h(Dashboard, { on: {
                  'select-title': value => window.events.push({type:'title',value}),
                  'select-policy': value => window.events.push({type:'policy',value})
                } })
            }).$mount('#app')
          `)
        })
      }
    }],
    server: { host: '127.0.0.1', port: 0 }
  })
  const browser = await chromium.launch({ channel: 'msedge' })
  try {
    await server.listen()
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const base = server.resolvedUrls.local[0]
    let status = 200
    let fixture = {
      counts: { doctor: 12, drug: 8, company: 3, saleLocation: 4 },
      titles: [{ label: '主任医师', count: 12 }], departments: [{ label: '内科', count: 12 }],
      news: [{ sourceType: 'companyPolicy', id: '9007199254740993', title: '政策甲', publishDate: '2026-12-23' }],
      snapshotTime: '2026-12-23T20:00:00+08:00', cached: false
    }
    await page.route('**/api/dashboard', route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(fixture) }))
    await page.goto(base + '__module_check')
    await page.getByRole('button', { name: '筛选职称：主任医师' }).click()
    await page.getByRole('button', { name: '政策甲', exact: true }).click()
    const evidence = path.resolve('../docs/03-详细设计/联调记录/孙智攀-第二轮截图')
    fs.mkdirSync(evidence, { recursive: true })
    for (const width of [1366, 1920, 390]) {
      await page.setViewportSize({ width, height: 768 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: path.join(evidence, '面板-' + width + '.png'), fullPage: true })
    }
    assert.deepEqual(await page.evaluate(() => window.events), [
      { type: 'title', value: '主任医师' },
      { type: 'policy', value: { sourceType: 'companyPolicy', id: '9007199254740993', title: '政策甲' } }
    ])
    fixture.cached = true
    await page.getByRole('button', { name: '刷新数据' }).click()
    await page.getByText(/当前展示缓存/).waitFor()
    await page.screenshot({ path: path.join(evidence, '面板-缓存.png'), fullPage: true })
    status = 503
    await page.getByRole('button', { name: '刷新数据' }).click()
    await page.getByText(/当前没有可用快照/).waitFor()
    await page.screenshot({ path: path.join(evidence, '面板-503.png'), fullPage: true })
    assert.equal(await page.locator('.dashboard-counts').count(), 0)
    status = 200
    fixture = { ...fixture, cached: false, counts: {}, titles: [], departments: [], news: [] }
    await page.getByRole('button', { name: '重新加载' }).click()
    await page.getByText('暂无已发布政策').waitFor()
    await page.getByText('暂无科室人数').waitFor()
    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: 900 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow')
    }
    let deletes = 0
    let creates = 0
    await page.route('**/api/companies**', route => {
      if (route.request().method() === 'POST') {
        creates++
        return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: '公司名称已存在', field: 'companyName' }) })
      }
      if (route.request().method() === 'DELETE') {
        deletes++
        return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: '公司仍被引用', references: ['drug', 'company_policy'] }) })
      }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ total: 1, records: [{ id: '9007199254740993', companyName: '公司甲', phone: '123', address: '沈阳' }] }) })
    })
    await page.goto(base + '__module_check?screen=company')
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.getByRole('button', { name: '新增公司' }).click()
    await page.getByLabel('公司名称', { exact: true }).fill('公司甲')
    await page.getByLabel('联系电话', { exact: true }).fill('123')
    await page.getByLabel('地址', { exact: true }).fill('沈阳')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await page.getByText('公司名称已存在，请修改后重试。').waitFor()
    assert.equal(await page.getByLabel('公司名称', { exact: true }).inputValue(), '公司甲')
    assert.equal(creates, 1)
    await page.getByRole('button', { name: '取消', exact: true }).click()
    await page.getByRole('button', { name: '删除', exact: true }).click()
    await page.getByRole('button', { name: '取消', exact: true }).click()
    assert.equal(deletes, 0)
    await page.getByRole('button', { name: '删除', exact: true }).click()
    await page.getByRole('button', { name: '确认删除', exact: true }).click()
    await page.getByText(/引用来源：drug、company_policy/).waitFor()
    await page.screenshot({ path: path.join(evidence, '公司-引用冲突.png'), fullPage: true })
    assert.equal(await page.locator('tbody tr').count(), 1)
    assert.equal(deletes, 1)
    assert.deepEqual(errors, [])
    console.log('PASS: real response rendering, string IDs/events, cached snapshot, 503/retry, empty data, three widths, cancel/delete conflict preservation')
  } finally {
    await browser.close()
    await server.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
