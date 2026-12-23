<template>
  <dialog v-if="active" ref="dialog" class="catalog-confirm" aria-labelledby="catalog-confirm-title" @cancel.prevent="finish(false)">
    <h2 id="catalog-confirm-title">{{ title }}</h2>
    <p>{{ message }}</p>
    <div class="end">
      <button type="button" autofocus @click="finish(false)">取消</button>
      <button type="button" class="primary" @click="finish(true)">确认删除</button>
    </div>
  </dialog>
</template>

<script>
export default {
  props: { title: String, message: String },
  data: () => ({ active: false }),
  methods: {
    confirm() {
      if (this.resolveAnswer) return Promise.resolve(false)
      this.active = true
      return new Promise(resolve => {
        this.resolveAnswer = resolve
        this.$nextTick(() => {
          if (this.resolveAnswer === resolve) this.$refs.dialog.showModal()
        })
      })
    },
    finish(answer) {
      if (!this.resolveAnswer) return
      const resolve = this.resolveAnswer
      this.resolveAnswer = null
      this.$refs.dialog?.close()
      this.active = false
      resolve(answer)
    }
  },
  beforeDestroy() { this.finish(false) }
}
</script>

<style scoped>
.catalog-confirm { color: #193828; }
.primary { background: #38634a; border-color: #38634a; }
.primary:hover { background: #294e38; }
button:focus-visible { outline: 2px solid #38634a; outline-offset: 2px; }
</style>
