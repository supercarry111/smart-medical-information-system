import { defineConfig } from 'vite'
import { createVuePlugin } from 'vite-plugin-vue2'

const target = 'http://127.0.0.1:' + (process.env.MED_PORT || 8080)

export default defineConfig({
  plugins: [createVuePlugin()],
  server: { proxy: { '/api': target, '/uploads': target } },
  // Existing pages still compile inline templates at runtime.
  resolve: { alias: [{ find: /^vue$/, replacement: 'vue/dist/vue.esm.js' }] },
  build: { target: 'es2020' }
})
