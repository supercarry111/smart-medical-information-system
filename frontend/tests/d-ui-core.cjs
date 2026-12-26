const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync, spawn } = require('node:child_process')
const { chromium } = require('playwright')

const env = process.env
assert.match(env.TEST_DB, /^g13_smoke_[a-f0-9]+$/)
const mysqlArgs = ['--no-defaults', '--protocol=tcp', '-h127.0.0.1', '-P' + env.TEST_PORT,
  '-uroot', '--default-character-set=utf8mb4', '-BN', env.TEST_DB]
const evidence = env.DEV_REPORT_EVIDENCE || fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'g13-core-'))
fs.mkdirSync(evidence, { recursive: true })
const results = []
function sql(statement) {
  return execFileSync('mysql', mysqlArgs, { input: statement, encoding: 'utf8' }).trim()
}
function pass(name, details) { results.push({ name, details }); console.log('PASS ' + name) }

async function lockDoctors() {
  const child = spawn('mysql', [...mysqlArgs, '--unbuffered'])
  const ready = new Promise((resolve, reject) => {
    let output = ''
    child.stdout.on('data', chunk => { output += chunk; if (output.includes('D_LOCK_READY')) resolve() })
    child.on('error', reject)
    child.on('exit', code => { if (!output.includes('D_LOCK_READY')) reject(new Error('Lock failed: ' + code)) })
  })
  child.stdin.write("LOCK TABLES doctor WRITE; SELECT 'D_LOCK_READY';\n")
  await Promise.race([ready, new Promise((_, reject) => setTimeout(() => reject(new Error('Lock readiness timeout')), 10000))])
  return async () => {
    const exited = new Promise(resolve => child.once('exit', resolve))
    child.stdin.end('UNLOCK TABLES;\n')
    await exited
  }
}

async function run() {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { host: '127.0.0.1', port: 0,
    fs: { allow: [process.cwd(), fs.realpathSync(path.join(process.cwd(), 'node_modules'))] } } })
  await server.listen()
  const browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(10000)
  const base = server.resolvedUrls.local[0]
  const buttons = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  let token
  const call = async (method, resource, data, expected = 200) => {
    const response = await page.request.fetch(base + 'api/' + resource, {
      method, data, headers: token ? { Authorization: 'Bearer ' + token } : {}
    })
    assert.equal(response.status(), expected, resource + ': ' + await response.text())
    return expected === 204 ? null : response.json()
  }
  const shot = name => page.screenshot({ path: path.join(evidence, name + '.png'), fullPage: true })
  const queried = async action => {
    const response = page.waitForResponse(r => new URL(r.url()).pathname === '/api/companies' && r.request().method() === 'GET')
    await action()
    const res = await response
    assert.equal(res.status(), 200)
    const data = await res.json()
    await page.waitForFunction(count => document.querySelectorAll('.company-table tbody tr').length === count, data.records.length)
    return data
  }
  try {
    await page.goto(base)
    await page.locator('[name=username]').fill('d_report_core')
    await page.locator('[name=password]').fill(env.TEST_PASSWORD)
    await buttons('登录').click()
    await page.locator('.dashboard-counts').waitFor()
    token = await page.evaluate(() => sessionStorage.getItem('medical.accessToken'))
    sql("INSERT INTO account(username,password_hash,role) SELECT 'd_report_core_empty',password_hash,'ADMIN' FROM account WHERE username='d_report_core'")
    const initial = await call('GET', 'dashboard')
    assert.equal(initial.counts.company, 23)
    await shot('D05-真实面板')
    await page.click('a[href="#/companies"]')
    await page.locator('.company-table tbody tr').first().waitFor()
    const pages = []
    pages.push(await call('GET', 'companies?page=1&pageSize=10'))
    pages.push(await queried(() => buttons('下一页').click()))
    await shot('D01-分页第二页')
    pages.push(await queried(() => buttons('下一页').click()))
    assert.deepEqual(pages.map(p => p.records.length), [10, 10, 3])
    assert(pages.every(p => p.total === 23))
    assert.equal(new Set(pages.flatMap(p => p.records.map(r => r.id))).size, 23)
    pass('D01 三页总数、顺序与无重复', { pages: pages.map(p => ({ total: p.total, ids: p.records.map(r => r.id) })) })
    const search = async value => {
      await page.getByLabel('名称或编号').fill(value)
      return queried(() => buttons('查询', page.locator('.company-search')).click())
    }
    assert.equal((await search('分页公司01')).records[0].companyName, '分页公司01')
    assert((await search('23')).records.some(row => row.id === '23'))
    pass('D01 名称与编号模糊查询')
    await buttons('新增公司').click()
    for (const [label, value] of [['公司名称', '新增验证公司'], ['联系电话', '024-12345678'], ['地址', '沈阳']]) {
      await page.getByLabel(label, { exact: true }).fill(value)
    }
    let response = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/companies'))
    await buttons('保存').click()
    const created = await response
    assert.equal(created.status(), 201)
    const id = (await created.json()).id
    assert.equal(typeof id, 'string')
    await page.locator('.company-form').waitFor({ state: 'hidden' })
    await search('新增验证公司')
    await buttons('编辑').click()
    response = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/companies/' + id))
    await buttons('保存').click()
    assert.equal((await response).status(), 200)
    await page.locator('.company-form').waitFor({ state: 'hidden' })
    pass('D02 新增201、D03 原名保存排除自身200', { id })
    await buttons('编辑').click()
    await page.getByLabel('公司名称', { exact: true }).fill('分页公司01')
    await buttons('保存').click()
    await page.getByText('公司名称已存在，请修改后重试。').waitFor()
    assert.equal(await page.getByLabel('公司名称', { exact: true }).inputValue(), '分页公司01')
    await shot('D03-重名保留表单')
    await buttons('取消', page.locator('.company-form')).click()
    const valid = { companyName: '并发重名公司', phone: '024-12345678', address: '沈阳', introduction: '' }
    const duplicates = await Promise.all([1, 2].map(() => page.request.post(base + 'api/companies', { data: valid, headers: { Authorization: 'Bearer ' + token } })))
    assert.deepEqual(duplicates.map(r => r.status()).sort(), [201, 409])
    await call('POST', 'companies', { ...valid, companyName: ' ' }, 400)
    await call('PUT', 'companies/' + id, { ...valid, address: '' }, 400)
    pass('D02 并发重名201/409、D02/D03 无效字段400、D03 重名409')
    await buttons('编辑').click()
    await page.getByLabel('地址', { exact: true }).fill('沈阳更新地址')
    response = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/companies/' + id))
    await buttons('保存').click()
    assert.equal((await response).status(), 200)
    await page.locator('.company-form').waitFor({ state: 'hidden' })
    await page.locator('tbody').getByText('沈阳更新地址', { exact: true }).waitFor()
    await shot('D03-修改成功')
    const policy = await call('POST', 'company-policies', { companyId: id, title: '公司联动政策', message: '本次真实联调正文', category: '价格政策', publishDate: '2026-01-01' }, 201)
    await buttons('公司政策', page.locator('.company-table')).click()
    await page.getByText('当前公司编号 ' + id).waitFor()
    await page.locator('.policy-view:not([aria-busy=true]) tbody').getByText('公司联动政策', { exact: true }).waitFor()
    const queriedId = new URLSearchParams(page.url().split('?')[1]).get('companyId')
    assert.equal(queriedId, id)
    await buttons('展开正文').click()
    await page.getByText('本次真实联调正文', { exact: true }).waitFor()
    await shot('公司到政策-真实联动')
    pass('公司到政策按字符串公司编号筛选、正文展开', { companyId: id, policyId: policy.id })
    await page.click('a[href="#/companies"]')
    await page.locator('.company-table tbody tr').first().waitFor()
    await search('新增验证公司')
    let deletes = 0
    const listener = request => { if (request.method() === 'DELETE' && request.url().endsWith('/api/companies/' + id)) deletes++ }
    page.on('request', listener)
    await buttons('删除', page.locator('.company-table')).click()
    await buttons('取消', page.getByRole('dialog')).click()
    assert.equal(deletes, 0)
    await buttons('删除', page.locator('.company-table')).click()
    await buttons('确认删除').click()
    await page.getByText(/引用来源：company_policy/).waitFor()
    await page.locator('.company-table tbody').getByText('新增验证公司', { exact: true }).waitFor()
    await shot('D04-引用拒删保留列表')
    const denied = await call('DELETE', 'companies/' + id, undefined, 409)
    assert.deepEqual(denied.references, ['company_policy'])
    sql("INSERT INTO medical_policy(id,title,message,category,publish_date,effective_date,reimbursement_rate) VALUES(1,'医保测试','正文','甲类','2026-01-01','2026-01-01',50)")
    sql("INSERT INTO drug(drug_name,specification,price,company_id,insurance_policy_id) VALUES('引用药品','10片',10," + id + ",1)")
    const both = await call('DELETE', 'companies/' + id, undefined, 409)
    assert.deepEqual(both.references, ['drug', 'company_policy'])
    sql("DELETE FROM drug WHERE company_id=" + id + "; DELETE FROM company_policy WHERE company_id=" + id)
    await buttons('删除', page.locator('.company-table')).click()
    response = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().endsWith('/api/companies/' + id))
    await buttons('确认删除').click()
    assert.equal((await response).status(), 204)
    await page.locator('.company-table tbody').getByText('新增验证公司', { exact: true }).waitFor({ state: 'hidden' })
    pass('D04 取消无请求、单/双来源409、解除引用204', { single: denied.references, both: both.references })
    await page.click('a[href="#/dashboard"]')
    await page.locator('.dashboard-counts').waitFor()
    const before = await call('GET', 'dashboard')
    let unlock = await lockDoctors()
    try {
      response = page.waitForResponse(r => r.url().endsWith('/api/dashboard'))
      await buttons('刷新数据').click()
      const cachedResponse = await response
      assert.equal(cachedResponse.status(), 200, await cachedResponse.text())
      const cached = await cachedResponse.json()
      assert.equal(cached.cached, true)
      assert.equal(cached.snapshotTime, before.snapshotTime)
      assert.deepEqual(cached.counts, before.counts)
      await page.getByText(/当前展示缓存/).waitFor()
      await shot('D05-真实锁等待缓存200')
      pass('D05 真实锁等待超时返回缓存200，快照时间保持', { snapshotTime: cached.snapshotTime })
    } finally { await unlock() }
    const empty = await call('POST', 'auth/login', { username: 'd_report_core_empty', password: env.TEST_PASSWORD })
    unlock = await lockDoctors()
    try {
      await page.evaluate(value => sessionStorage.setItem('medical.accessToken', value), empty.accessToken)
      await page.reload()
      await page.getByText(/当前没有可用快照/).waitFor()
      assert.equal(await page.locator('.dashboard-counts').count(), 0)
      await shot('D05-真实锁等待无缓存503')
      pass('D05 新管理员真实锁等待无缓存503')
    } finally { await unlock() }
    await buttons('重新加载').click()
    await page.locator('.dashboard-counts').waitFor()
    await shot('D05-解除故障重试恢复')
    pass('D05 解除数据库锁后重试恢复真实数据')
    sql('RENAME TABLE doctor TO d_report_core_doctor_hidden')
    try {
      await call('GET', 'dashboard', undefined, 500)
      pass('D05 非超时数据库错误保留500，已有缓存不掩盖错误')
    } finally {
      sql('RENAME TABLE d_report_core_doctor_hidden TO doctor')
    }
    const doctorPassword = env.TEST_PASSWORD
    const account = await call('POST', 'doctors', { doctorNo: 'D03', name: '权限验证医师', gender: '男', phone: '13000000000', cityCode: '210100', title: '医师', department: '内科', initialPassword: doctorPassword }, 201)
    const doctor = await call('POST', 'auth/login', { username: account.username, password: doctorPassword })
    await page.evaluate(value => sessionStorage.setItem('medical.accessToken', value), doctor.accessToken)
    let dashboardRequests = 0
    page.on('request', request => { if (new URL(request.url()).pathname === '/api/dashboard') dashboardRequests++ })
    await page.reload()
    await page.locator('.work-header .role').getByText('医师', { exact: true }).waitFor()
    await page.locator('a[href="#/drugs"]').waitFor()
    assert.equal(dashboardRequests, 0)
    const forbidden = await page.request.get(base + 'api/dashboard', { headers: { Authorization: 'Bearer ' + doctor.accessToken } })
    assert.equal(forbidden.status(), 403)
    await page.goto(base + '#/companies')
    await page.locator('.company-table tbody tr').first().waitFor()
    assert.equal(await buttons('新增公司').count(), 0)
    assert.equal(await buttons('编辑').count(), 0)
    await shot('D01-医师只读及面板拦截')
    pass('医师直达面板不请求D05，后端403，公司只读')
  } catch (error) {
    await shot('失败现场')
    throw error
  } finally {
    fs.writeFileSync(path.join(evidence, 'results.json'), JSON.stringify({ baseline: execFileSync('git', ['rev-parse','--short','HEAD'], {encoding:'utf8'}).trim(), success: results.length === 11, at: new Date().toISOString(), environment: 'localhost / isolated MySQL / real Spring backend / unified Vite entry', results }, null, 2))
    await browser.close()
    await server.close()
  }
}
run().catch(error => { console.error(error); process.exit(1) })
