<template>
  <div class="rp-mask" role="dialog" aria-modal="true" aria-labelledby="reset-password-title" @keydown="onDialogKeydown">
    <div ref="dialog" class="rp-card" tabindex="-1">
      <header class="rp-head">
        <h2 id="reset-password-title">重置登录密码</h2>
        <button type="button" class="rp-close" aria-label="关闭重置密码弹窗" :disabled="submitting" @click="close">×</button>
      </header>

      <form class="rp-form" novalidate @submit.prevent="onSubmit">
        <div class="rp-body">
          <p class="rp-target">
            医师：<strong>{{ doctorName }}</strong>
            <span v-if="doctorNo">（编号 {{ doctorNo }}）</span>
          </p>

          <div class="rp-field">
            <label for="rp-new-password">新密码<span class="req">*</span></label>
            <input
              id="rp-new-password"
              ref="newPassword"
              v-model="newPassword"
              type="password"
              name="newPassword"
              maxlength="64"
              autocomplete="new-password"
              placeholder="12 到 64 个字符"
              :disabled="submitting"
              :aria-invalid="errors.newPassword ? 'true' : 'false'"
              @input="onChange('newPassword')"
            />
            <p v-if="errors.newPassword" class="rp-error" role="alert">{{ errors.newPassword }}</p>
          </div>

          <div class="rp-field">
            <label for="rp-confirm-password">确认新密码<span class="req">*</span></label>
            <input
              id="rp-confirm-password"
              ref="confirmPassword"
              v-model="confirmPassword"
              type="password"
              name="confirmPassword"
              maxlength="64"
              autocomplete="new-password"
              placeholder="请再次输入新密码"
              :disabled="submitting"
              :aria-invalid="errors.confirmPassword ? 'true' : 'false'"
              @input="onChange('confirmPassword')"
            />
            <p v-if="errors.confirmPassword" class="rp-error" role="alert">{{ errors.confirmPassword }}</p>
          </div>

          <p v-if="!errors.newPassword" class="rp-hint">密码须为12到64个字符，UTF-8 编码不超过 72 字节；请通过安全渠道告知医师本人。</p>
          <p v-if="serverError" class="rp-alert" role="alert">{{ serverError }}</p>
        </div>

        <footer class="rp-foot">
          <button type="button" class="rp-btn rp-btn--ghost" :disabled="submitting" @click="close">取消</button>
          <button type="submit" class="rp-btn rp-btn--primary" :disabled="submitting" :aria-busy="submitting ? 'true' : 'false'">
            <span v-if="submitting" class="rp-spinner" aria-hidden="true"></span>
            <span>确认重置</span>
          </button>
        </footer>
      </form>
    </div>
  </div>
</template>

<script>
function utf8Length(value) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }
  return unescape(encodeURIComponent(value)).length;
}

export default {
  name: 'ResetPasswordDialog',
  props: {
    doctor: {
      type: Object,
      default: () => ({})
    },
    submitting: {
      type: Boolean,
      default: false
    },
    serverError: {
      type: String,
      default: ''
    }
  },
  data() {
    return {
      newPassword: '',
      confirmPassword: '',
      localErrors: {}
    };
  },
  computed: {
    errors() {
      return this.localErrors;
    },
    doctorName() {
      const name = this.doctor && this.doctor.name;
      return name === null || name === undefined || name === '' ? '—' : String(name);
    },
    doctorNo() {
      const no = this.doctor && this.doctor.doctorNo;
      return no === null || no === undefined ? '' : String(no);
    }
  },
  mounted() {
    this._returnFocus = document.activeElement;
    this.$nextTick(() => {
      const target = this.$refs.newPassword || this.$refs.dialog;
      if (target && typeof target.focus === 'function') target.focus();
    });
  },
  beforeDestroy() {
    this.clearPasswords();
  },
  destroyed() {
    this.restoreFocus();
  },
  methods: {
    clearPasswords() {
      this.newPassword = '';
      this.confirmPassword = '';
      this.localErrors = {};
    },
    close() {
      if (this.submitting) return;
      this.clearPasswords();
      this.$emit('close');
    },
    onDialogKeydown(event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        if (this.submitting) return;
        event.preventDefault();
        event.stopPropagation();
        this.close();
        return;
      }
      if (event.key !== 'Tab') return;
      this.trapFocus(event);
    },
    trapFocus(event) {
      const root = this.$refs.dialog;
      if (!root) return;
      const selector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
      const items = Array.prototype.slice.call(root.querySelectorAll(selector)).filter(el => el.getClientRects().length > 0);
      if (!items.length) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === root || !root.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || active === root || !root.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    },
    restoreFocus() {
      const target = this._returnFocus;
      this._returnFocus = null;
      this.$nextTick(() => {
        if (target && document.contains(target) && !target.disabled && typeof target.focus === 'function') {
          target.focus();
        }
      });
    },
    onChange(field) {
      if (this.localErrors && Object.prototype.hasOwnProperty.call(this.localErrors, field)) {
        const next = Object.assign({}, this.localErrors);
        delete next[field];
        this.localErrors = next;
      }
      this.$emit('clear-error');
    },
    focusFirstError() {
      this.$nextTick(() => {
        const target = this.errors.newPassword
          ? this.$refs.newPassword
          : this.errors.confirmPassword
            ? this.$refs.confirmPassword
            : null;
        if (target && typeof target.focus === 'function') target.focus();
      });
    },
    validate() {
      const e = {};
      const pw = this.newPassword;
      if (
        typeof pw !== 'string' ||
        pw.trim().length === 0 ||
        pw.length < 12 ||
        pw.length > 64 ||
        utf8Length(pw) > 72
      ) {
        e.newPassword = '密码须为12到64个字符，最多72字节';
      }
      if (!this.confirmPassword) {
        e.confirmPassword = '请再次输入新密码';
      } else if (this.confirmPassword !== pw) {
        e.confirmPassword = '两次输入的密码不一致';
      }
      return e;
    },
    onSubmit() {
      if (this.submitting) return;
      const nextErrors = this.validate();
      if (Object.keys(nextErrors).length) {
        this.localErrors = nextErrors;
        this.focusFirstError();
        return;
      }
      this.localErrors = {};
      this.$emit('submit', this.newPassword);
    }
  }
};
</script>

<style scoped>
.rp-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(25, 56, 40, 0.42);
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  font-size: 14px;
  color: #193828;
  -webkit-font-smoothing: antialiased;
}

.rp-mask *,
.rp-mask *::before,
.rp-mask *::after {
  box-sizing: border-box;
}

.rp-card {
  width: 100%;
  max-width: 460px;
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: 0 18px 48px rgba(25, 56, 40, 0.22);
  overflow: hidden;
}

.rp-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px;
  background: #f7fbf2;
  border-bottom: 1px solid rgba(25, 56, 40, 0.1);
}

.rp-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #193828;
}

.rp-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: rgba(25, 56, 40, 0.65);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.rp-close:hover:not(:disabled) {
  background: #e7f4da;
  color: #193828;
}

.rp-close:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.rp-close:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.rp-form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.rp-body {
  padding: 18px 22px;
  overflow-y: auto;
}

.rp-target {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.6;
  color: rgba(25, 56, 40, 0.72);
  overflow-wrap: anywhere;
}

.rp-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
}

.rp-field label {
  font-size: 13px;
  font-weight: 600;
  color: #193828;
}

.req {
  color: #a94e2b;
  margin-left: 2px;
}

.rp-field input {
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 1px solid rgba(25, 56, 40, 0.22);
  border-radius: 8px;
  background: #ffffff;
  color: #193828;
  font: inherit;
  font-size: 14px;
}

.rp-field input::placeholder {
  color: rgba(25, 56, 40, 0.7);
}

.rp-field input:focus {
  outline: none;
  border-color: #226442;
  box-shadow: 0 0 0 3px rgba(34, 100, 66, 0.16);
}

.rp-field input:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.rp-field input[aria-invalid="true"] {
  border-color: #a94e2b;
}

.rp-field input:disabled {
  background: #f1f6ec;
  color: rgba(25, 56, 40, 0.55);
  cursor: not-allowed;
}

.rp-error {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #a13f1c;
  overflow-wrap: anywhere;
}

.rp-hint {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.6;
  color: rgba(25, 56, 40, 0.72);
  overflow-wrap: anywhere;
}

.rp-alert {
  margin: 10px 0 0;
  padding: 9px 12px;
  border-radius: 8px;
  background: #fbf1ea;
  border: 1px solid rgba(169, 78, 43, 0.3);
  color: #8a3e20;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.rp-foot {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid rgba(25, 56, 40, 0.1);
  background: #fbfdf8;
}

.rp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 38px;
  padding: 0 18px;
  border-radius: 10px;
  border: 1px solid transparent;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.rp-btn:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.rp-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.rp-btn--primary {
  background: #226442;
  color: #ffffff;
}

.rp-btn--primary:hover:not(:disabled) {
  background: #1b5236;
}

.rp-btn--ghost {
  background: #ffffff;
  color: #193828;
  border-color: rgba(25, 56, 40, 0.22);
}

.rp-btn--ghost:hover:not(:disabled) {
  background: #e7f4da;
  border-color: rgba(25, 56, 40, 0.35);
}

.rp-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  animation: rp-spin 0.7s linear infinite;
}

@keyframes rp-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .rp-spinner {
    animation: none;
  }
}

@media (max-width: 640px) {
  .rp-mask {
    padding: 10px;
    align-items: flex-start;
  }

  .rp-card {
    max-height: calc(100vh - 20px);
    margin-top: 4px;
  }

  .rp-body {
    padding: 14px 16px;
  }

  .rp-head,
  .rp-foot {
    padding-left: 16px;
    padding-right: 16px;
  }
}
</style>
