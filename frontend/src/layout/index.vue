<template>
  <div class="work-layout">
    <PageHeader :role="role" />
    <div class="work-body">
      <PageSider :menus="menus" />
      <main>
        <router-view v-if="menus.length" />
        <p v-else role="alert">当前账号没有可访问的页面，请联系管理员。</p>
      </main>
    </div>
  </div>
</template>

<script>
import PageHeader from './components/PageHeader.vue'
import PageSider from './components/PageSider.vue'

export default {
  name: 'WorkLayout',
  components: { PageHeader, PageSider },
  props: {
    role: { type: String, required: true },
    menus: { type: Array, required: true }
  }
}
</script>

<style scoped>
.work-layout { display: flex; flex-direction: column; min-height: 100vh; background: #f6f9f3;
  color: #193828; font: 16px/1.5 "Microsoft YaHei", sans-serif; }
.work-body { flex: 1; display: grid; grid-template-columns: 204px minmax(0, 1fr); }
main { width: auto; margin: 0; min-width: 0; padding: 24px; }
@media (max-width: 820px) {
  .work-body { display: block; }
  main { padding: 12px; }
}
</style>
