<template>
  <div class="drug-card-visual">
    <img v-if="source" class="drug-card-photo" :src="source" :alt="name + '药盒照片'" @error="releaseImage">
    <sample-carton v-else-if="!path" />
    <span v-else class="drug-card-photo-empty">{{ path && request ? '正在加载照片…' : '照片加载失败' }}</span>
  </div>
</template>

<script>
import SampleCarton from './SampleCarton.vue'
import { http } from '../../api/request'

export default {
  components: { SampleCarton },
  props: {
    path: String,
    name: { type: String, required: true },
  },
  data: () => ({ source: '', request: null }),
  watch: {
    path: {
      immediate: true,
      handler(path) { this.loadImage(path) },
    },
  },
  beforeDestroy() {
    this.request?.abort()
    this.releaseImage()
  },
  methods: {
    releaseImage() {
      if (this.source) URL.revokeObjectURL(this.source)
      this.source = ''
    },
    async loadImage(path) {
      this.request?.abort()
      this.releaseImage()
      if (!path) return

      const request = new AbortController()
      this.request = request
      try {
        const { data } = await http.get('/uploads/' + path, { responseType: 'blob', signal: request.signal })
        if (!request.signal.aborted) this.source = URL.createObjectURL(data)
      } catch {
        // Keep the unavailable-photo message if the stored image cannot be loaded.
      } finally {
        if (this.request === request) this.request = null
      }
    },
  },
}
</script>
