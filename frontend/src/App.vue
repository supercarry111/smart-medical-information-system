<template>
  <div>
    <Login v-if="!ready && !restoring" :busy="busy" :error="error" @submit="submit" />
    <LoginSuccess v-if="animate" @done="animate=false" />
  </div>
</template>
<script>
import Login from './views/identity/Login.vue'
import LoginSuccess from './views/identity/LoginSuccess.vue'
import { identityApi } from './api/identity'
import { http, sessionKey } from './api/request'
import { parseMenus } from './utils/routeParse'

const api = identityApi(http)
export default {
  components: { Login, LoginSuccess },
  props: { available: { type: Object, required: true } },
  data: () => ({ ready:false, restoring:!!sessionStorage.getItem(sessionKey), busy:false, error:'', animate:false }),
  async mounted() {
    if (!this.restoring) return
    try { await this.enter(false) }
    catch { sessionStorage.removeItem(sessionKey) }
    finally { this.restoring=false }
  },
  methods: {
    async enter(manual) {
      const {data} = await api.menus()
      const keys = new Set(parseMenus(data).map(item => item.key))
      const allowed = Object.fromEntries(Object.entries(this.available).filter(([key]) => keys.has(key)))
      if (!allowed.drugs) throw new Error('无可用首页')
      this.ready=true
      this.animate=manual
      this.$emit('ready',data.role,allowed)
    },
    async submit(credentials) {
      if(this.busy || this.ready) return
      this.busy=true
      this.error=''
      try {
        const {data}=await api.login(credentials)
        if(!data?.accessToken) throw new Error('缺少登录凭证')
        sessionStorage.setItem(sessionKey,data.accessToken)
        await this.enter(true)
      } catch(e) {
        sessionStorage.removeItem(sessionKey)
        this.error=e.response?.status===401?'账号或密码错误，请重试':'登录失败，请检查服务或账号权限'
      } finally { this.busy=false }
    }
  }
}
</script>
