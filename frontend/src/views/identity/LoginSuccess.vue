<template>
  <div class="login-success" :class="{ 'is-hidden': !visible }" aria-hidden="true">
    <div v-if="visible" class="login-success__stage" @animationend.self="onAnimationEnd">
      <span class="login-success__halo"></span>
      <span class="login-success__badge">
        <img src="/huiyi-icon.svg" alt="" width="88" height="88" />
      </span>
    </div>
  </div>
</template>

<script>
export default {
  name: 'LoginSuccess',
  data() {
    return {
      visible: true,
      finished: false,
      timer: null
    };
  },
  mounted() {
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      this.finish();
      return;
    }

    this.timer = setTimeout(() => {
      this.timer = null;
      this.finish();
    }, 850);
  },
  beforeDestroy() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  },
  methods: {
    onAnimationEnd() {
      this.finish();
    },
    finish() {
      if (this.finished) return;
      this.finished = true;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.visible = false;
      this.$emit('done');
    }
  }
};
</script>

<style scoped>
.login-success {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  pointer-events: none;
  user-select: none;
}

.login-success.is-hidden {
  visibility: hidden;
}

.login-success__stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 120px;
  height: 120px;
  pointer-events: none;
}

.login-success__halo {
  position: absolute;
  top: 8px;
  right: 8px;
  bottom: 8px;
  left: 8px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(231, 244, 218, 0.9) 0%,
    rgba(231, 244, 218, 0.35) 45%,
    rgba(231, 244, 218, 0) 70%
  );
  opacity: 0;
  animation: halo-spread 850ms ease-out both;
}

.login-success__badge {
  position: relative;
  display: block;
  width: 88px;
  height: 88px;
  opacity: 0;
  animation: badge-pop 850ms cubic-bezier(0.22, 0.8, 0.32, 1) both;
  will-change: transform, opacity;
}

.login-success__badge img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

@keyframes badge-pop {
  0% {
    opacity: 0;
    transform: scale(0.82);
  }
  30% {
    opacity: 1;
    transform: scale(1.04);
  }
  55% {
    opacity: 1;
    transform: scale(1.08);
  }
  100% {
    opacity: 0;
    transform: scale(1.16);
  }
}

@keyframes halo-spread {
  0% {
    opacity: 0;
    transform: scale(0.6);
  }
  30% {
    opacity: 0.85;
    transform: scale(0.95);
  }
  100% {
    opacity: 0;
    transform: scale(2.2);
  }
}

@media (prefers-reduced-motion: reduce) {
  .login-success__badge,
  .login-success__halo {
    animation: none !important;
  }
}
</style>
