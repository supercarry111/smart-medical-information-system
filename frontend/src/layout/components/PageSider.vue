<template>
  <nav class="work-nav" aria-label="业务导航">
    <router-link v-for="item in menus" :key="item.key" :to="destination(item)"
                 :aria-current="$route.meta.menu === item.key ? 'page' : null">
      {{ item.title }}
    </router-link>
  </nav>
</template>

<script>
export default {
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
        const active = this.$el.querySelector('.router-link-active')
        if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      })
    }
  }
}
</script>

<style scoped>
.work-nav { margin: 0; align-items: stretch; justify-content: flex-start; display: flex; flex-direction: column; gap: 6px; padding: 20px 14px;
  background: white; border-right: 1px solid #dfeadc; }
.work-nav a { border: 0; padding: 12px 22px; color: #365940; border-radius: 9px; white-space: nowrap; text-decoration: none; }
.work-nav a:hover { color: #193828; background: #f2f8eb; }
a.router-link-active { color: #193828; background: #e7f4da; font-weight: 700; box-shadow: inset 4px 0 #39804d; }
a:focus-visible { outline: 3px solid #226442; }
@media (max-width: 820px) {
  .work-nav { flex-direction: row; overflow-x: auto; padding: 8px; border: 0; }
  .work-nav a { padding: 9px 13px; }
  a.router-link-active { box-shadow: inset 0 -3px #39804d; }
}
</style>
