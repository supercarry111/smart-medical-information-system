<template>
  <main class="login-page">
    <svg class="silk" aria-hidden="true" viewBox="0 0 1440 840" preserveAspectRatio="none">
      <defs>
        <linearGradient id="wave" x2="0" y2="1">
          <stop stop-color="#fff" stop-opacity=".65"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path fill="url(#wave)" d="M0 346 C350 390 328 860 880 690 S1280 265 1440 210 V840 H0Z"/>
      <g fill="none" stroke="#fff" stroke-width="1.15">
        <path v-for="n in 48" :key="n" :opacity=".7-n*.012"
          :d="'M-10 '+(345+n*8)+' C350 '+(390+n*6)+' 328 '+(860-n*9)+' 880 '+(690-n*2)+' S1280 '+(265+n*5)+' 1450 '+(208+n*9)"/>
      </g>
      <g fill="white" class="lights">
        <circle cx="180" cy="445" r="5"/><circle cx="1170" cy="392" r="6"/>
        <circle cx="1290" cy="295" r="3"/><circle cx="315" cy="624" r="3"/>
      </g>
    </svg>
    <section class="panel">
      <form id="login" class="form" @submit.prevent="handleSubmit" @keydown.enter="onEnterKey">
        <img class="seal" src="/huiyi-icon.svg" alt="慧医" />
        <h1>欢迎登录</h1>
        <p class="subtitle">慧医 · 智慧数字医疗信息管理系统</p>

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
        this.focusPasswordOnError();
      }
    },
    error(value) {
      if (value) {
        this.password = '';
        this.unlock();
        this.$nextTick(() => {
          this.focusPasswordOnError();
        });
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
    focusPasswordOnError() {
      if (this.error && !this.isBusy && this.$refs.password) {
        this.$refs.password.focus();
      }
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
.login-page{
  position:relative;isolation:isolate;display:grid;place-items:center;
  width:100%;max-width:none;min-height:100vh;min-height:100dvh;margin:0;
  padding:94px 20px 44px;color:#153f33;overflow:hidden;
  background:radial-gradient(ellipse at 15% 8%,#f4ffde,transparent 52%),
    radial-gradient(ellipse at 95% 95%,#e8fac5,transparent 48%),
    radial-gradient(ellipse at 40% 100%,#b6e8c2,transparent 55%),
    linear-gradient(128deg,#76cf9f,#cef5db 47%,#66c9a3);
}
.silk{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.lights{filter:drop-shadow(0 0 8px white);animation:pulse 3s ease-in-out infinite alternate}
.login-page .panel{
  position:relative;width:min(452px,100%);margin:0;padding:75px 46px 42px;
  background:rgba(255,255,255,.96);border:1px solid white;border-radius:26px;overflow:visible;
  box-shadow:0 28px 75px #265f4621,0 5px 16px #347c5220;animation:arrive .52s ease-out;
}
.seal{position:absolute;left:50%;top:-61px;margin-left:-61px;width:122px;height:122px;
  background:white;padding:9px;border-radius:50%;box-shadow:0 -8px 24px #38875c12;animation:open .72s ease-out}
h1,.subtitle{text-align:center;margin:0}
h1{font-size:29px;letter-spacing:3px;line-height:1.4}
.subtitle{margin:6px 0 26px;color:#557567;font-size:14px}
.field+.field{margin-top:18px}
.field__label{display:block;color:#284c3b;margin:0 0 7px;font-size:14px;font-weight:600}
.control{display:flex;align-items:center;background:#f9fcf9;border:1px solid #cfdfd5;border-radius:12px;padding:0 14px;gap:10px;color:#608373;transition:.2s}
.control:focus-within{border-color:#26815a;background:white;box-shadow:0 0 0 4px #38aa721a}
.control__icon,.toggle svg{width:21px;height:21px;flex:none}
.control__input{flex:1;min-width:0;width:100%;border:0;border-radius:0;outline:none;background:none;padding:0;height:50px;font-size:16px;color:#17372a}
.control__input::placeholder{color:#557567;font-size:14px}
.toggle{display:grid;place-items:center;width:38px;height:40px;padding:0;margin-right:-8px;color:inherit;background:none;border:none}
.toggle:hover{color:#176b48}
.toggle:focus-visible,.submit:focus-visible{outline:3px solid #176b48;outline-offset:2px}
.alert{min-height:30px;margin:0;padding:5px 0;font-size:13px;color:#a73120}
.alert{overflow-wrap:anywhere}
.submit{width:100%;background:linear-gradient(106deg,#248958,#147557);color:white;border:0;border-radius:12px;font-size:17px;font-weight:bold;height:52px;letter-spacing:5px;box-shadow:0 8px 18px #167b4524}
.submit:hover{background:#126d48}
.spinner{display:inline-block;width:16px;height:16px;border:2px solid white;border-right-color:transparent;border-radius:50%;margin-right:12px;animation:spin .7s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes arrive{from{opacity:0;transform:translateY(14px)}}
@keyframes open{from{opacity:0;transform:scale(.7) rotate(-12deg)}}
@keyframes pulse{from{opacity:.35}}
@media(max-width:520px),(max-height:660px){
 .login-page{padding:76px 16px 28px}
 .login-page .panel{padding:60px 24px 28px;border-radius:20px}
 .seal{width:96px;height:96px;top:-48px;margin-left:-48px}
 .subtitle{font-size:13px;margin-bottom:18px}
 h1{font-size:25px}
}
@media(prefers-reduced-motion:reduce){.login-page *{animation:none!important;transition:none!important}}
</style>
