import {defineConfig} from 'vite'
const target='http://127.0.0.1:'+(process.env.MED_PORT||8080)
export default defineConfig({server:{proxy:{'/api':target,'/uploads':target}},resolve:{alias:[{find:/^vue$/,replacement:'vue/dist/vue.esm.js'}]},build:{target:'es2020'}})
