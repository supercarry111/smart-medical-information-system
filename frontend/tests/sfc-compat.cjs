const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require('playwright')

const frontend = path.resolve(__dirname, '..')
const files = {
  'index.html': '<!doctype html><html><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>',
  'main.js': `
import Vue from 'vue'
import VueRouter from 'vue-router'
import Vuex from 'vuex'
import Fixture from './Fixture.vue'

Vue.use(VueRouter)
Vue.use(Vuex)
const store = new Vuex.Store({
  state: { count: 0 },
  mutations: { increment(state) { state.count++ } }
})
const router = new VueRouter({
  mode: 'hash',
  routes: [
    { path: '/', component: { render: h => h('div', 'start') } },
    { path: '/fixture', component: Fixture }
  ]
})
new Vue({
  router,
  store,
  render(h) {
    return h('main', [h('router-link', { props: { to: '/fixture' } }, 'open fixture'), h('router-view')])
  }
}).$mount('#app')
`,
  'Fixture.vue': `
<template>
  <section class="fixture">
    <button @click="$store.commit('increment')">{{ $store.state.count }}</button>
    <div ref="chart" style="width:320px;height:180px"></div>
  </section>
</template>
<script>
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'

echarts.use([BarChart, GridComponent, SVGRenderer])
export default {
  mounted() {
    this.chart = echarts.init(this.$refs.chart, null, { renderer: 'svg' })
    this.chart.setOption({
      animation: false,
      xAxis: { type: 'category', data: ['test item'] },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', data: [3] }]
    })
  },
  beforeDestroy() { this.chart.dispose() }
}
</script>
<style scoped>
.fixture { color: rgb(25, 56, 40); }
</style>
`
}

async function verify() {
  const { build, preview } = await import('vite')
  const root = await fs.mkdtemp(path.join(frontend, '.sfc-test-'))
  const config = { root, configFile: path.join(frontend, 'vite.config.js') }
  let server
  let browser
  try {
    await Promise.all(Object.entries(files).map(([file, source]) => fs.writeFile(path.join(root, file), source)))
    await build(config)
    server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
    browser = await chromium.launch({ channel: 'msedge' })
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(server.resolvedUrls.local[0])
    await page.getByRole('link', { name: 'open fixture' }).click()
    assert.equal(new URL(page.url()).hash, '#/fixture')
    const fixture = page.locator('.fixture')
    await fixture.getByRole('button', { name: '0', exact: true }).click()
    await fixture.getByRole('button', { name: '1', exact: true }).waitFor()
    await fixture.locator('svg').getByText('test item', { exact: true }).waitFor()
    assert.equal(await fixture.evaluate(el => getComputedStyle(el).color), 'rgb(25, 56, 40)')
    assert.deepEqual(errors, [])
    console.log('PASS: Vue SFC template, scoped CSS, Vue Router hash navigation, Vuex update, ECharts SVG')
  } finally {
    if (browser) await browser.close()
    if (server) await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()))
    if (path.dirname(root) === frontend && path.basename(root).startsWith('.sfc-test-')) {
      await fs.rm(root, { recursive: true, force: true })
    }
  }
}

verify().catch(error => { console.error(error); process.exitCode = 1 })
