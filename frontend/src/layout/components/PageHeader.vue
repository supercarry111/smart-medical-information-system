<template>
  <header class="work-header">
    <div class="brand"><img src="/huiyi-icon.svg" width="52" height="52" alt=""><span>慧医数字智慧医疗系统</span></div>
    <span class="role">{{ role === 'ADMIN' ? '管理员' : '医师' }}</span>
    <button type="button" @click="logout">退出登录</button>
  </header>
</template>

<script>
import { logout as clearSessionAndReload } from '../../api/request'

export default {
  name: 'PageHeader',
  props: { role: { type: String, required: true } },
  methods: {
    logout() {
      if (this.$store) this.$store.dispatch('signOut')
      clearSessionAndReload()
    }
  }
}
</script>

<style scoped>
.work-header, .brand { display: flex; align-items: center; }
.work-header { padding: 12px 28px; color: #193828; background: white; border-bottom: 1px solid #dfeadc; gap: 20px; }
.brand { font-size: 32px; font-weight: 700; gap: 9px; margin-right: auto; }
.brand img { width: 56px; height: 56px; }
.role { color: #496750; }
button { cursor: pointer; background: white; padding: 8px 14px; border: 1px solid #bfd6be;
  color: #226442; border-radius: 8px; font: inherit; }
button:hover { background: #e7f4da; }
button:focus-visible { outline: 3px solid #226442; outline-offset: 2px; }
@media (max-width: 600px) {
  .work-header { padding: 10px 12px; gap: 10px; font-size: 14px; flex-wrap: wrap; }
  .brand { font-size: 24px; gap: 4px; }
  .brand img { width: 38px; height: 38px; }
  button { padding: 7px 9px; }
}
.brand{font-size:clamp(18px,2vw,28px);letter-spacing:.04em;line-height:1.3}
@media(max-width:600px){.brand{width:100%}.role{margin-left:auto}}
</style>
