<template>
  <main class="login-page">
    <section class="brand-stage">
      <header class="brand">
        <img class="brand__icon" src="/huiyi-icon.svg" alt="" width="56" height="56" />
        <span class="brand__name">慧医</span>
      </header>

      <figure class="landscape" aria-hidden="true">
        <svg viewBox="0 0 720 520" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax slice">
          <defs>
            <radialGradient id="hy-sun-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#F5C77E" stop-opacity="0.55" />
              <stop offset="100%" stop-color="#F5C77E" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="hy-hill-back" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#CDE6B5" />
              <stop offset="100%" stop-color="#B9DBA0" />
            </linearGradient>
            <linearGradient id="hy-hill-mid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#9DCB80" />
              <stop offset="100%" stop-color="#7FB566" />
            </linearGradient>
            <linearGradient id="hy-hill-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#2F5B41" />
              <stop offset="100%" stop-color="#193828" />
            </linearGradient>
            <filter id="hy-paper-shadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="-6" stdDeviation="8" flood-color="#193828" flood-opacity="0.14" />
            </filter>
          </defs>

          <!-- 日光 -->
          <circle cx="520" cy="168" r="130" fill="url(#hy-sun-glow)" />
          <circle cx="520" cy="168" r="86" fill="#F2BE72" opacity="0.25" />
          <circle cx="520" cy="168" r="62" fill="#EDB05E" />
          <circle cx="520" cy="168" r="62" fill="none" stroke="#F7D39D" stroke-width="6" opacity="0.55" />

          <!-- 陶橙纸鸟 -->
          <g fill="none" stroke="#C9724A" stroke-width="3" stroke-linecap="round">
            <path d="M120 150 q10 -10 20 0 q10 -10 20 0" />
            <path d="M170 190 q8 -8 16 0 q8 -8 16 0" />
            <path d="M360 108 q7 -7 14 0 q7 -7 14 0" />
          </g>

          <!-- 远山纸层 -->
          <path
            d="M0 332 C 110 282 190 306 292 272 C 386 240 452 294 548 274 C 630 256 684 292 720 282 L 720 520 L 0 520 Z"
            fill="url(#hy-hill-back)"
          />
          <path
            d="M0 352 C 140 318 260 356 380 334 C 500 312 620 350 720 326 L 720 372 C 600 392 480 364 360 386 C 240 408 120 378 0 396 Z"
            fill="#F7FBF1"
            opacity="0.55"
          />

          <!-- 中景山林 -->
          <path
            d="M0 402 C 92 352 186 384 282 348 C 380 312 446 380 540 356 C 620 336 680 366 720 352 L 720 520 L 0 520 Z"
            fill="url(#hy-hill-mid)"
            filter="url(#hy-paper-shadow)"
          />
          <g fill="none" stroke="#F4FAEC" stroke-width="3" stroke-linecap="round" opacity="0.5">
            <path d="M60 410 C 120 388 160 402 210 388" />
            <path d="M300 392 C 350 372 392 386 446 372" />
            <path d="M560 396 C 610 380 656 392 700 382" />
          </g>

          <!-- 松林剪影 -->
          <g fill="#1D4531">
            <g transform="translate(78 404) scale(0.82)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(164 392) scale(1)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(252 414) scale(0.78)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(338 400) scale(0.92)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(430 420) scale(0.72)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(540 416) scale(0.7)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(614 394) scale(1.02)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
            <g transform="translate(690 418) scale(0.8)">
              <path d="M0 -76 L32 -20 L15 -20 L42 26 L20 26 L50 78 L-50 78 L-20 26 L-42 26 L-15 -20 L-32 -20 Z" />
              <rect x="-7" y="78" width="14" height="30" rx="3" fill="#163526" />
            </g>
          </g>

          <!-- 近景纸山 -->
          <path
            d="M0 468 C 110 430 206 454 300 428 C 398 400 470 456 566 434 C 646 416 700 444 720 436 L 720 520 L 0 520 Z"
            fill="url(#hy-hill-front)"
            filter="url(#hy-paper-shadow)"
          />
          <path
            d="M0 506 C 160 486 320 500 470 492 C 590 486 670 502 720 492 L 720 520 L 0 520 Z"
            fill="#193828"
          />
        </svg>
      </figure>


    </section>

    <section class="panel">
      <form id="login" class="form" @submit.prevent="handleSubmit" @keydown.enter="onEnterKey">
        <div class="form__head">
          <h1 class="form__title">登录</h1>
          <p class="form__hint">请使用您的账号和密码登录</p>
        </div>

        <div class="field">
          <label class="field__label" for="login-username">账号</label>
          <div class="control">
            <svg class="control__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-3.4 3.6-6 8-6s8 2.6 8 6" />
            </svg>
            <input
              id="login-username"
              ref="username"
              v-model="username"
              class="control__input"
              name="username" required pattern=".*\S.*"
              type="text"
              autocomplete="username"
              autocapitalize="off"
              spellcheck="false"
              placeholder="请输入账号"
              :disabled="isBusy"
              :aria-invalid="error ? 'true' : 'false'"
              aria-describedby="login-error"
            />
          </div>
        </div>

        <div class="field">
          <label class="field__label" for="login-password">密码</label>
          <div class="control">
            <svg class="control__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="5" y="10" width="14" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            <input
              id="login-password"
              ref="password"
              v-model="password"
              class="control__input control__input--password"
              name="password" required
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="请输入密码"
              :disabled="isBusy"
              :aria-invalid="error ? 'true' : 'false'"
              aria-describedby="login-error"
            />
            <button
              type="button"
              class="toggle"
              :aria-label="showPassword ? '隐藏密码' : '显示密码'"
              :aria-pressed="showPassword ? 'true' : 'false'"
              :disabled="isBusy"
              @click="showPassword = !showPassword"
            >
              <svg v-if="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 3l18 18" />
                <path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3 3.6" />
                <path d="M6.3 7.4A16.6 16.6 0 0 0 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.9-.8" />
                <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
                <circle cx="12" cy="12" r="2.6" />
              </svg>
            </button>
          </div>
        </div>

        <p id="login-error" class="alert" :class="{ 'alert--visible': !!error }" role="alert">{{ error }}</p>

        <button class="submit" type="submit" :disabled="isBusy" :aria-busy="isBusy ? 'true' : 'false'">
          <span v-if="isBusy" class="spinner" aria-hidden="true"></span>
          <span>登录</span>
        </button>
      </form>
    </section>
  </main>
</template>

<script>
export default {
  name: 'Login',
  props: {
    busy: {
      type: Boolean,
      default: false
    },
    error: {
      type: String,
      default: ''
    }
  },
  data() {
    return {
      username: '',
      password: '',
      showPassword: false,
      locked: false,
      unlockTimer: null
    };
  },
  computed: {
    isBusy() {
      return this.busy || this.locked;
    }
  },
  watch: {
    busy(value) {
      if (value) {
        this.locked = true;
      } else {
        this.unlock();
      }
    },
    error(value) {
      if (value) {
        this.password = '';
        this.unlock();
      }
    }
  },
  beforeDestroy() {
    this.clearUnlockTimer();
  },
  methods: {
    clearUnlockTimer() {
      if (this.unlockTimer) {
        clearTimeout(this.unlockTimer);
        this.unlockTimer = null;
      }
    },
    unlock() {
      this.clearUnlockTimer();
      this.locked = false;
    },
    handleSubmit() {
      if (this.busy || this.locked) return;
      this.locked = true;
      this.clearUnlockTimer();
      // 兜底：父组件未接管 busy 时，避免按钮永久锁定
      this.unlockTimer = setTimeout(() => {
        this.unlockTimer = null;
        if (!this.busy) {
          this.locked = false;
        }
      }, 1500);
      this.$emit('submit', {
        username: this.username.trim(),
        password: this.password
      });
    },
    onEnterKey(event) {
      if (!event || event.isComposing || event.keyCode === 229) return;
      if (event.target && event.target.tagName === 'BUTTON') return;
      event.preventDefault();
      event.currentTarget.requestSubmit();
    }
  }
};
</script>

<style scoped>
.login-page { width:100%;padding:0;margin:0;max-width:none }
.login-page > section { margin:0;border:none;border-radius:0;box-shadow:none }
.brand__icon { animation:badge-in 650ms ease-out both }
.login-page header { background:transparent;color:#193828 }
.login-page label {margin:0}
.login-page {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(360px, 0.85fr);
  background: #ffffff;
  color: #193828;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  -webkit-font-smoothing: antialiased;
}

.login-page *,
.login-page *::before,
.login-page *::after {
  box-sizing: border-box;
}

.brand-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;
  padding: clamp(24px, 4vw, 54px);
  overflow: hidden;
  background:
    radial-gradient(circle at 24% 14%, rgba(240, 182, 90, 0.36), rgba(240, 182, 90, 0) 44%),
    linear-gradient(158deg, #f7fbf1 0%, #e7f4da 56%, #dceec8 100%);
}

.brand {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.brand__icon {
  display: block;
  width: 56px;
  height: 56px;
  object-fit: contain;
}

.brand__name {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: 0.16em;
  line-height: 1;
  color: #193828;
}

.landscape {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  min-height: 240px;
  margin: 16px -10% -10%;
  pointer-events: none;
}

.landscape svg {
  display: block;
  width: 100%;
  max-width: 760px;
  height: auto;
}




@keyframes badge-in {
  from {
    opacity: 0;
    transform: scale(0.92);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(32px, 6vw, 88px) clamp(24px, 6vw, 80px);
  background: linear-gradient(180deg, #ffffff 0%, #fbfdf8 100%);
}

.form {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.form__head {
  margin-bottom: 6px;
}

.form__title {
  margin: 0 0 10px;
  font-size: clamp(28px, 3vw, 36px);
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #193828;
}

.form__hint {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: rgba(25, 56, 40, 0.62);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field__label {
  font-size: 14px;
  font-weight: 600;
  color: #193828;
}

.control {
  position: relative;
  display: flex;
  align-items: center;
}

.control__icon {
  position: absolute;
  left: 14px;
  width: 20px;
  height: 20px;
  color: rgba(25, 56, 40, 0.55);
  pointer-events: none;
}

.control__input {
  width: 100%;
  height: 50px;
  padding: 0 44px 0 44px;
  border: 1px solid rgba(25, 56, 40, 0.2);
  border-radius: 12px;
  background: #ffffff;
  color: #193828;
  font: inherit;
  font-size: 15px;
  line-height: 1.4;
  appearance: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.control__input::placeholder {
  color: rgba(25, 56, 40, 0.38);
}

.control__input:hover:not(:disabled) {
  border-color: rgba(25, 56, 40, 0.4);
}

.control__input:focus {
  outline: none;
  border-color: #193828;
  box-shadow: 0 0 0 3px rgba(240, 182, 90, 0.35);
}

.control__input:disabled {
  background: #f4f8ee;
  color: rgba(25, 56, 40, 0.55);
  cursor: not-allowed;
}

.control__input:-webkit-autofill,
.control__input:-webkit-autofill:hover,
.control__input:-webkit-autofill:focus {
  -webkit-text-fill-color: #193828;
  box-shadow: 0 0 0 1000px #ffffff inset;
  transition: background-color 9999s ease-out 0s;
  caret-color: #193828;
}

.control__input:-webkit-autofill:focus {
  box-shadow: 0 0 0 1000px #ffffff inset, 0 0 0 3px rgba(240, 182, 90, 0.35);
}

.control__input--password {
  padding-right: 52px;
}

.toggle {
  position: absolute;
  right: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: rgba(25, 56, 40, 0.62);
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.toggle:hover:not(:disabled) {
  background: #e7f4da;
  color: #193828;
}

.toggle:focus-visible {
  outline: 2px solid #193828;
  outline-offset: 2px;
}

.toggle:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.toggle svg {
  display: block;
  width: 20px;
  height: 20px;
}

.alert {
  margin: -2px 0 0;
  min-height: 20px;
  font-size: 13px;
  line-height: 1.5;
  color: #a14a24;
  opacity: 0;
  transition: opacity 0.18s ease;
}

.alert--visible {
  opacity: 1;
}

.submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  height: 50px;
  margin-top: 4px;
  border: 0;
  border-radius: 12px;
  background: #193828;
  color: #ffffff;
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.12em;
  cursor: pointer;
  transition: background-color 0.18s ease, transform 0.12s ease, box-shadow 0.18s ease;
}

.submit:hover:not(:disabled) {
  background: #224b36;
}

.submit:active:not(:disabled) {
  transform: translateY(1px);
}

.submit:focus-visible {
  outline: 2px solid #193828;
  outline-offset: 3px;
  box-shadow: 0 0 0 5px rgba(240, 182, 90, 0.4);
}

.submit:disabled {
  background: #3a5a47;
  opacity: 0.85;
  cursor: not-allowed;
}

.spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
}

@media (max-width: 900px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .brand-stage {
    min-height: 0;
    padding: 24px 20px 0;
    background: linear-gradient(160deg, #f7fbf1 0%, #e7f4da 72%);
  }

  .brand__icon {
    width: 44px;
    height: 44px;
  }

  .brand__name {
    font-size: 22px;
  }

  .landscape {
    flex: none;
    min-height: 0;
    margin: 18px -20px 0;
  }

  .landscape svg {
    max-height: 230px;
  }


  .panel {
    align-items: flex-start;
    padding: 28px 20px 40px;
  }

  .form {
    max-width: 440px;
    margin: 0 auto;
  }
}
</style>
