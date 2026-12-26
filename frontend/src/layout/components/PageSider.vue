<template>
  <nav class="work-nav" :class="{ compact }" aria-label="业务导航">
    <div class="nav-top">
      <span>业务导航</span>
      <button type="button" :aria-expanded="!compact" :aria-label="compact ? '展开菜单' : '收起菜单'" :title="compact ? '展开菜单' : '收起菜单'" @click="compact = !compact">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
          <rect x="2" y="3" width="16" height="14" rx="2"/><path d="M7 3v14M14 7l-3 3 3 3"/>
        </svg>
      </button>
    </div>
    <router-link v-for="item in menus" :key="item.key" :to="destination(item)" custom v-slot="{ href, navigate }">
      <a :href="href" :title="item.title" :aria-label="item.title" @click="navigate"
         :aria-current="$route.meta.menu === item.key ? 'page' : null">
        <MenuIcon :kind="item.key" />
        <span>{{ item.title }}</span>
      </a>
    </router-link>
  </nav>
</template>

<script>
import MenuIcon from './MenuIcon.vue'

export default {
  components: { MenuIcon },
  data: () => ({ compact: false }),
  name: 'PageSider',
  props: { menus: { type: Array, required: true } },
  watch: {
    '$route.path': 'showActive'
  },
  mounted() { this.showActive() },
  methods: {
    destination(item) {
      if (item.key === 'locations' && this.$route.name === 'locationMap') {
        return { path: item.path, query: this.$route.query }
      }
      return item.path
    },
    showActive() {
      this.$nextTick(() => {
        const active = this.$el.querySelector('a[aria-current=page]')
        if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      })
    }
  }
}
</script>

<style scoped>
.work-nav {
  width: 210px;
  padding: 20px 13px;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 6px;
  background: white;
  border-right: 1px solid #dfe9e6;
}
.nav-top, .work-nav a { display: flex; align-items: center; }
.nav-top { justify-content: space-between; padding: 0 10px 8px 15px; font-size: 12px; color: #667d78; letter-spacing: 2px; }
.nav-top button { display: grid; place-items: center; color: #58736d; background: transparent; padding: 6px; border: 0; cursor: pointer; border-radius: 6px; }
.work-nav a {
  gap: 13px;
  min-height: 46px;
  padding: 8px 16px;
  border-radius: 10px;
  border: none;
  color: #334b49;
  font-size: 15px;
  text-decoration: none;
  white-space: nowrap;
}
.work-nav a:hover, .nav-top button:hover { background: #f1f7f6; }
.work-nav a[aria-current=page] { background: #def4ed; color: #086855; font-weight: 700; box-shadow: inset 3px 0 #09977e; }
@media (min-width: 821px) {
  .compact { width: 74px; }
  .compact span { display: none; }
  .compact a, .compact .nav-top { justify-content: center; padding-inline: 0; }
  .compact button svg { transform: scaleX(-1); }
}
@media (max-width: 820px) {
  .nav-top { display: none; }
  .work-nav { width: 100%; flex-direction: row; overflow-x: auto; padding: 8px; border: 0; }
  .work-nav a { min-height: 40px; padding: 6px 11px; font-size: 14px; gap: 6px; }
  .work-nav a[aria-current=page] { box-shadow: inset 0 -3px #09977e; }
}
</style>
