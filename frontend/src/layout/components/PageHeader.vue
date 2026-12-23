<template>
  <header class="work-header">
    <div class="brand"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#226442" d="M5 6Q31 8 31 34V58Q5 55 5 31Z"/><path fill="#70ad48" d="M35 34Q35 10 60 6V30Q60 54 35 58Z"/><path fill="none" stroke="white" stroke-width="3.2" stroke-linecap="round" d="M15 26Q32 52 50 26"/><circle cx="32.5" cy="13" r="7" fill="#ed9c49"/></svg><span>慧医</span></div>
    <span class="role">{{ role === 'ADMIN' ? '管理员' : '医师' }}</span>
    <button type="button" @click="logout">退出登录</button>
  </header>
</template>

<script>
import { logout } from '../../api/request'

export default {
  name: 'PageHeader',
  props: { role: { type: String, required: true } },
  methods: { logout }
}
</script>

<style scoped>
.work-header, .brand { display: flex; align-items: center; }
.work-header { padding: 12px 28px; color: #193828; background: white; border-bottom: 1px solid #dfeadc; gap: 20px; }
.brand { font-size: 32px; font-weight: 700; gap: 9px; margin-right: auto; }
.brand svg { width: 56px; height: 56px; }
.role { color: #496750; }
button { cursor: pointer; background: white; padding: 8px 14px; border: 1px solid #bfd6be;
  color: #226442; border-radius: 8px; font: inherit; }
button:hover { background: #e7f4da; }
button:focus-visible { outline: 3px solid #226442; outline-offset: 2px; }
@media (max-width: 600px) {
  .work-header { padding: 10px 12px; gap: 10px; font-size: 14px; flex-wrap: wrap; }
  .brand { font-size: 24px; gap: 4px; }
  .brand svg { width: 38px; height: 38px; }
  button { padding: 7px 9px; }
}
</style>
