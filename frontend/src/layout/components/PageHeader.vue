<template>
  <header class="work-header">
    <div class="brand"><img src="/huiyi-icon.svg" width="52" height="52" alt=""><span>慧医数字智慧医疗系统</span></div>
    <span class="role"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="16" fill="#def4ed"/>
      <circle cx="16" cy="12" r="5" fill="#258872"/>
      <path d="M7 26a9 9 0 0 1 18 0" fill="#258872"/>
      <path d="M13 18l3 5 3-5" fill="#def4ed"/>
    </svg>{{ role === 'ADMIN' ? '管理员' : '医师' }}</span>
    <button type="button" @click="logout"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
      <path d="M10 2H3v16h7M8 10h10m-4-4 4 4-4 4"/>
    </svg>退出登录</button>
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
.work-header, .brand, .role, button { display: flex; align-items: center; }
.work-header { height: 68px; padding: 0 28px 0 20px; background: white; border-bottom: 1px solid #dfe9e6; gap: 22px; }
.brand { font-size: clamp(18px, 2vw, 28px); line-height: 1.3; font-weight: 700; color: #0e564c; gap: 9px; letter-spacing: .04em; }
.brand img { width: 44px; height: 44px; }
.role { margin-left: auto; gap: 9px; font-size: 14px; }
button { cursor: pointer; background: transparent; border: 0; padding: 8px; color: #526661; gap: 6px; font: inherit; font-size: 14px; border-radius: 8px; }
button:hover { background: #eaf6f2; color: #096855; }
@media (max-width: 600px) {
  .work-header { height: 58px; padding: 0 12px; gap: 10px; }
  .brand { font-size: 22px; gap: 5px; }
  .brand img { width: 36px; height: 36px; }
  .role { gap: 5px; }
  button { padding: 6px 0; }
}
</style>
