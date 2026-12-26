<template>
  <div class="df-mask" role="dialog" aria-modal="true" aria-labelledby="doctor-form-title" @keydown="onDialogKeydown">
    <div ref="dialog" class="df-card" tabindex="-1">
      <header class="df-head">
        <h2 id="doctor-form-title">{{ mode === 'edit' ? '编辑医师' : '新增医师' }}</h2>
        <button type="button" class="df-close" aria-label="关闭表单" :disabled="submitting" @click="close">×</button>
      </header>

      <form class="df-form" novalidate @submit.prevent="onSubmit">
        <div class="df-body">
          <p v-if="submitting" class="df-info-panel" role="status">正在提交，请稍候…</p>
          <p v-if="submitError" class="df-alert" role="alert">{{ submitError }}</p>

          <div class="df-grid">
            <h3>基本信息</h3>
            <div class="df-field">
              <label for="df-doctorNo">医师编号<span class="req">*</span></label>
              <input
                id="df-doctorNo"
                ref="doctorNo"
                v-model="form.doctorNo"
                type="text"
                name="doctorNo"
                maxlength="32"
                autocomplete="off"
                :disabled="submitting"
                :aria-invalid="errors.doctorNo ? 'true' : 'false'"
                @input="onFieldChange('doctorNo')"
              />
              <p v-if="errors.doctorNo" class="df-error" role="alert">{{ errors.doctorNo }}</p>
            </div>

            <div class="df-field">
              <label for="df-name">姓名<span class="req">*</span></label>
              <input
                id="df-name"
                ref="name"
                v-model="form.name"
                type="text"
                name="name"
                maxlength="64"
                autocomplete="off"
                :disabled="submitting"
                :aria-invalid="errors.name ? 'true' : 'false'"
                @input="onFieldChange('name')"
              />
              <p v-if="errors.name" class="df-error" role="alert">{{ errors.name }}</p>
            </div>

            <div class="df-field">
              <label id="gender-label">性别<span class="req">*</span></label>
              <div class="gender-options" role="group" aria-labelledby="gender-label">
                <button v-for="g in ['男','女']" :key="g" type="button" :disabled="submitting"
                  :aria-pressed="form.gender===g" @click="form.gender=g;onFieldChange('gender')">{{g}}</button>
              </div>
              <p v-if="errors.gender" class="df-error" role="alert">{{ errors.gender }}</p>
            </div>

            <div class="df-field">
              <label for="df-phone">手机号<span class="req">*</span></label>
              <input
                id="df-phone"
                ref="phone"
                v-model="form.phone"
                type="tel"
                name="phone"
                placeholder="11 位手机号"
                inputmode="numeric"
                autocomplete="off"
                :disabled="submitting"
                :aria-invalid="errors.phone ? 'true' : 'false'"
                @input="onFieldChange('phone')"
              />
              <p v-if="errors.phone" class="df-error" role="alert">{{ errors.phone }}</p>
            </div>

            <div class="df-field">
              <label for="df-age">年龄</label>
              <input
                id="df-age"
                ref="age"
                v-model="form.age"
                type="text" placeholder="选填，0–120"
                name="age"
                inputmode="numeric"
                :disabled="submitting"
                :aria-invalid="errors.age ? 'true' : 'false'"
                @input="onFieldChange('age')"
              />
              <p v-if="errors.age" class="df-error" role="alert">{{ errors.age }}</p>
            </div>

            <div class="df-field">
              <label for="df-city">城市<span class="req">*</span></label>
              <select
                id="df-city"
                ref="cityCode"
                v-model="form.cityCode"
                name="cityCode"
                :disabled="submitting"
                :aria-invalid="errors.cityCode ? 'true' : 'false'"
                @change="onFieldChange('cityCode')"
              >
                <option value="">请选择城市</option>
                <option v-for="city in cities" :key="city.cityCode" :value="city.cityCode">{{ city.cityName }}</option>
              </select>
              <p v-if="errors.cityCode" class="df-error" role="alert">{{ errors.cityCode }}</p>
            </div>

            <h3>执业信息</h3>
            <div class="df-field">
              <label for="df-title">职称<span class="req">*</span></label>
              <select
                id="df-title"
                ref="title"
                v-model="form.title"
                name="title"
                :disabled="submitting"
                :aria-invalid="errors.title ? 'true' : 'false'"
                @change="onFieldChange('title')"
              >
                <option value="">请选择职称</option>
                <option v-for="item in titles" :key="item" :value="item">{{ item }}</option>
              </select>
              <p v-if="errors.title" class="df-error" role="alert">{{ errors.title }}</p>
            </div>

            <div class="df-field">
              <label for="df-department">科室<span class="req">*</span></label>
              <select
                id="df-department"
                ref="department"
                v-model="form.department"
                name="department"
                :disabled="submitting"
                :aria-invalid="errors.department ? 'true' : 'false'"
                @change="onFieldChange('department')"
              >
                <option value="">请选择科室</option>
                <option v-for="item in departments" :key="item" :value="item">{{ item }}</option>
              </select>
              <p v-if="errors.department" class="df-error" role="alert">{{ errors.department }}</p>
            </div>

            <div v-if="mode === 'edit'" class="df-field">
              <label for="df-username">登录名</label>
              <input id="df-username" :value="loginName" type="text" name="username" readonly disabled />
              <p class="df-hint">登录名不可修改。</p>
            </div>

            <h3 v-if="mode === 'create'">登录安全</h3>
            <div v-if="mode === 'create'" class="df-field">
              <label for="df-initialPassword">初始密码<span class="req">*</span></label>
              <input
                id="df-initialPassword"
                ref="initialPassword"
                v-model="form.initialPassword"
                type="password"
                name="initialPassword"
                maxlength="64"
                autocomplete="new-password"
                :disabled="submitting"
                :aria-invalid="errors.initialPassword ? 'true' : 'false'"
                @input="onFieldChange('initialPassword')"
              />
              <p v-if="errors.initialPassword" class="df-error" role="alert">{{ errors.initialPassword }}</p>
              <p v-else class="df-hint">12–64 个字符，最多 72 字节。</p>
            </div>
            <div v-if="mode === 'create'" class="df-field">
              <label for="df-confirmPassword">确认初始密码<span class="req">*</span></label>
              <input type="password" ref="confirmPassword" id="df-confirmPassword" v-model="form.confirmPassword"
                autocomplete="new-password" placeholder="再输入一次初始密码" @input="onFieldChange('confirmPassword')"
                :disabled="submitting" :aria-invalid="!!errors.confirmPassword" />
              <p v-if="errors.confirmPassword" class="df-error" role="alert">{{errors.confirmPassword}}</p>
            </div>
          </div>
        </div>

        <footer class="df-foot">
          <button type="button" class="df-btn df-btn--ghost" :disabled="submitting" @click="close">取消</button>
          <button type="submit" class="df-btn df-btn--primary" :disabled="submitting || invalidInput" :aria-busy="submitting ? 'true' : 'false'">
            <span v-if="submitting" class="df-spinner" aria-hidden="true"></span>
            <span>保存</span>
          </button>
        </footer>
      </form>
    </div>
  </div>
</template>

<script>
const TITLES = ['主任医师', '副主任医师', '主治医师', '住院医师', '医师'];
const DEPTS = ['内科', '外科', '儿科', '妇产科', '急诊科', '口腔科', '眼科', '其他'];
const FIELD_ORDER = [
  'doctorNo',
  'name',
  'gender',
  'phone',
  'age',
  'cityCode',
  'title',
  'department',
  'initialPassword', 'confirmPassword'
];

function utf8Length(value) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }
  return unescape(encodeURIComponent(value)).length;
}

export default {
  name: 'DoctorForm',
  props: {
    mode: {
      type: String,
      default: 'create'
    },
    doctor: {
      type: Object,
      default: null
    },
    cities: {
      type: Array,
      default: () => []
    },
    submitting: {
      type: Boolean,
      default: false
    },
    submitError: {
      type: String,
      default: ''
    },
    fieldErrors: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      titles: TITLES,
      departments: DEPTS,
      form: {
        doctorNo: '',
        name: '',
        gender: '',
        phone: '',
        age: '',
        cityCode: '',
        title: '',
        department: '',
        initialPassword: '', confirmPassword: ''
      },
      localErrors: {}
    };
  },
  computed: {
    loginName() {
      const username = this.doctor && this.doctor.username;
      return username === null || username === undefined || username === '' ? '—' : String(username);
    },
    serverErrors() {
      const raw = this.fieldErrors || {};
      const map = {};
      const known = FIELD_ORDER;
      Object.keys(raw).forEach(key => {
        let name = key.indexOf('.') >= 0 ? key.split('.').pop() : key;
        if (name === 'password' || name === 'newPassword') name = 'initialPassword';
        if (known.indexOf(name) >= 0 && !map[name]) {
          map[name] = typeof raw[key] === 'string' ? raw[key] : String(raw[key]);
        }
      });
      return map;
    },
    invalidInput() {
      const f = this.form;
      const issues = this.validate();
      return Boolean((f.phone && issues.phone) || issues.age ||
        (this.mode === 'create' && (f.initialPassword || f.confirmPassword) &&
          (issues.initialPassword || issues.confirmPassword)));
    },
    errors() {
      const result = Object.assign({}, this.serverErrors, this.localErrors);
      const f = this.form;
      const issues = this.validate();
      for (const key of ['phone','age','initialPassword','confirmPassword']) {
        if (f[key] && issues[key]) result[key] = issues[key];
      }
      return result;
    }
  },
  watch: {
    doctor() {
      this.resetFromProps();
    },
    fieldErrors: {
      deep: true,
      handler() {
        this.focusFirstError();
      }
    }
  },
  created() {
    this.resetFromProps();
  },
  mounted() {
    this._returnFocus = document.activeElement;
    this.$nextTick(() => {
      const target = this.$refs.doctorNo || this.$refs.dialog;
      if (target && typeof target.focus === 'function') target.focus();
    });
  },
  beforeDestroy() {
    this.clearPassword();
  },
  destroyed() {
    this.restoreFocus();
  },
  methods: {
    resetFromProps() {
      const d = this.doctor || {};
      this.form = {
        doctorNo: d.doctorNo === null || d.doctorNo === undefined ? '' : String(d.doctorNo),
        name: d.name === null || d.name === undefined ? '' : String(d.name),
        gender: d.gender === null || d.gender === undefined ? '' : String(d.gender),
        phone: d.phone === null || d.phone === undefined ? '' : String(d.phone),
        age: d.age === null || d.age === undefined ? '' : d.age,
        cityCode: d.cityCode === null || d.cityCode === undefined ? '' : String(d.cityCode),
        title: d.title === null || d.title === undefined ? '' : String(d.title),
        department: d.department === null || d.department === undefined ? '' : String(d.department),
        initialPassword: '', confirmPassword: ''
      };
      this.localErrors = {};
    },
    clearPassword() {
      if (this.form) this.form.initialPassword = this.form.confirmPassword = '';
    },
    close() {
      if (this.submitting) return;
      this.clearPassword();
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
    onFieldChange(field) {
      if (field === 'initialPassword') this.$delete(this.localErrors, 'confirmPassword');
      if (this.localErrors && Object.prototype.hasOwnProperty.call(this.localErrors, field)) {
        const next = Object.assign({}, this.localErrors);
        delete next[field];
        this.localErrors = next;
      }
      this.$emit('clear-field', field);
      this.$emit('clear-error');
    },
    focusFirstError() {
      this.$nextTick(() => {
        const errors = this.errors;
        for (let i = 0; i < FIELD_ORDER.length; i += 1) {
          const field = FIELD_ORDER[i];
          if (!errors[field]) continue;
          const el = field === 'gender' ? this.$el.querySelector('.gender-options button') : this.$refs[field];
          if (el && typeof el.focus === 'function') {
            el.focus();
            if (typeof el.scrollIntoView === 'function') {
              el.scrollIntoView({ block: 'center' });
            }
          }
          return;
        }
      });
    },
    validate() {
      const e = {};
      const f = this.form;
      const text = value => (typeof value === 'string' ? value.trim() : '');

      const doctorNo = text(f.doctorNo);
      if (!doctorNo) e.doctorNo = '医师编号不能为空';
      else if (doctorNo.length > 32) e.doctorNo = '医师编号不能超过32个字符';

      const name = text(f.name);
      if (!name) e.name = '姓名不能为空';
      else if (name.length > 64) e.name = '姓名不能超过64个字符';

      const gender = text(f.gender);
      if (!gender) e.gender = '请选择性别';
      else if (gender.length > 12) e.gender = '性别不能超过12个字符';

      if (!/^1[3-9][0-9]{9}$/.test(f.phone)) e.phone = f.phone ? '请输入正确的 11 位手机号' : '手机号无效';

      if (f.age !== '' && f.age !== null && f.age !== undefined) {
        const ageText = String(f.age);
        if (!/^[0-9]{1,3}$/.test(ageText) || Number(ageText) > 120) {
          e.age = '年龄须为 0–120 的整数';
        }
      }

      if (!/^[0-9]{1,12}$/.test(String(f.cityCode || ''))) e.cityCode = '请选择城市';
      if (TITLES.indexOf(f.title) < 0) e.title = '请选择职称';
      if (DEPTS.indexOf(f.department) < 0) e.department = '请选择科室';

      if (this.mode === 'create') {
        const pw = f.initialPassword;
        if (f.confirmPassword !== pw) e.confirmPassword = f.confirmPassword ? '两次输入的密码不一致' : '请再次输入初始密码';
        if (
          typeof pw !== 'string' ||
          pw.trim().length === 0 ||
          pw.length < 12 ||
          pw.length > 64 ||
          utf8Length(pw) > 72
        ) {
          e.initialPassword = '密码须为12到64个字符，最多72字节';
        }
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
      const payload = {
        doctorNo: typeof this.form.doctorNo === 'string' ? this.form.doctorNo.trim() : '',
        name: typeof this.form.name === 'string' ? this.form.name.trim() : '',
        gender: typeof this.form.gender === 'string' ? this.form.gender.trim() : '',
        phone: typeof this.form.phone === 'string' ? this.form.phone.trim() : '',
        age: this.form.age === '' || this.form.age === null || this.form.age === undefined ? '' : Number(this.form.age),
        cityCode: String(this.form.cityCode),
        title: this.form.title,
        department: this.form.department
      };
      if (this.mode === 'create') {
        payload.initialPassword = this.form.initialPassword;
      }
      this.$emit('submit', payload);
    }
  }
};
</script>

<style scoped>
.df-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0;
  background: rgba(25, 56, 40, 0.42);
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  font-size: 14px;
  color: #193828;
  -webkit-font-smoothing: antialiased;
}

.df-mask *,
.df-mask *::before,
.df-mask *::after {
  box-sizing: border-box;
}

.df-card {
  width: 100%;
  max-width: 620px;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 0;
  box-shadow: 0 18px 48px rgba(25, 56, 40, 0.22);
  overflow: hidden;
}

.df-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px;
  background: #f7fbf2;
  border-bottom: 1px solid rgba(25, 56, 40, 0.1);
}

.df-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #193828;
}

.df-close {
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

.df-close:hover:not(:disabled) {
  background: #e7f4da;
  color: #193828;
}

.df-close:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.df-close:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.df-form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.df-body {
  padding: 18px 22px;
  overflow-y: auto;
}

.df-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
}

.df-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.df-field--wide {
  grid-column: 1 / -1;
}

.df-field label {
  font-size: 13px;
  font-weight: 600;
  color: #193828;
}

.req {
  color: #a94e2b;
  margin-left: 2px;
}

.df-field input,
.df-field select {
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

.df-field input::placeholder {
  color: rgba(25, 56, 40, 0.7);
}

.df-field input:focus,
.df-field select:focus {
  outline: none;
  border-color: #226442;
  box-shadow: 0 0 0 3px rgba(34, 100, 66, 0.16);
}

.df-field input:focus-visible,
.df-field select:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.df-field input[aria-invalid="true"],
.df-field select[aria-invalid="true"] {
  border-color: #a94e2b;
}

.df-field input:disabled,
.df-field select:disabled {
  background: #f1f6ec;
  color: rgba(25, 56, 40, 0.55);
  cursor: not-allowed;
}

.df-field input[readonly]:disabled {
  opacity: 1;
}

.df-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: rgba(25, 56, 40, 0.72);
  overflow-wrap: anywhere;
}

.df-error {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #a13f1c;
  overflow-wrap: anywhere;
}

.df-alert {
  margin: 0 0 14px;
  padding: 9px 12px;
  border-radius: 8px;
  background: #fbf1ea;
  border: 1px solid rgba(169, 78, 43, 0.3);
  color: #8a3e20;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.df-info-panel {
  margin: 0 0 12px;
  font-size: 13px;
  color: #226442;
  overflow-wrap: anywhere;
}

.df-foot {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid rgba(25, 56, 40, 0.1);
  background: #fbfdf8;
}

.df-btn {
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

.df-btn:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.df-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.df-btn--primary {
  background: #226442;
  color: #ffffff;
}

.df-btn--primary:hover:not(:disabled) {
  background: #1b5236;
}

.df-btn--ghost {
  background: #ffffff;
  color: #193828;
  border-color: rgba(25, 56, 40, 0.22);
}

.df-btn--ghost:hover:not(:disabled) {
  background: #e7f4da;
  border-color: rgba(25, 56, 40, 0.35);
}

.df-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  animation: df-spin 0.7s linear infinite;
}

@keyframes df-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .df-spinner {
    animation: none;
  }
}

@media (max-width: 640px) {
  .df-mask {
    padding: 10px;
    align-items: flex-start;
  }

  .df-card {
    max-height: calc(100vh - 20px);
    margin-top: 4px;
  }

  .df-grid {
    grid-template-columns: 1fr;
  }

  .df-body {
    padding: 14px 16px;
  }

  .df-head,
  .df-foot {
    padding-left: 16px;
    padding-right: 16px;
  }
}

.df-mask{padding:0;backdrop-filter:blur(2px);background:#12372c4d}
.df-card{animation:slide-in .32s cubic-bezier(.2,.75,.28,1);max-height:100%;border-radius:0}
.df-head{background:white;padding:21px 28px}
.df-head h2{font-size:21px}
.df-body{flex:1;padding:4px 28px 22px}
.df-grid{gap:16px 20px}
.df-grid h3{display:flex;align-items:center;gap:12px;grid-column:1/-1;font-size:14px;color:#17644a;margin:18px 0 0}
.df-grid h3:after{content:'';height:1px;flex:1;background:#dfe9e2}
.df-field label{font-weight:500;color:#41564e}
.df-field input,.df-field select{height:42px;border-radius:6px;padding:0 12px;font-family:inherit}
.df-field input::placeholder{color:#87948d}
.df-field input[aria-invalid=true]{border-color:#af4032}
.df-foot{padding:16px 28px;background:white}
.df-foot button{min-width:90px}
.df-btn--primary:disabled{opacity:.48;cursor:not-allowed}
@keyframes slide-in{from{transform:translateX(100%)}to{transform:translateX(0)}}
@media(max-width:520px){.df-body{padding:0 18px 18px}.df-head,.df-foot{padding:14px 18px}}
@media(prefers-reduced-motion:reduce){.df-card{animation:none}}
.gender-options{display:flex;background:#eff4f0;border-radius:7px;padding:3px;gap:4px;height:42px}
.gender-options button{flex:1;background:transparent;border:none;border-radius:5px;color:#496259;font:inherit;cursor:pointer}
.gender-options button[aria-pressed=true]{background:#fff;box-shadow:0 1px 4px #1e453c25;color:#116648;font-weight:600}
</style>
