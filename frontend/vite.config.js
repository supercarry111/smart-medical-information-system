import {defineConfig} from 'vite'
export default defineConfig({resolve:{alias:[{find:/^vue$/,replacement:'vue/dist/vue.esm.js'}]},build:{target:'es2020'}})
