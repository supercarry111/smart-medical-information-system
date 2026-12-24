<template>
  <div class="doctor-list">
    <div class="list-head">
      <div>
        <h1 class="list-title">医师管理</h1>
        <p class="list-sub">维护医师档案与登录密码</p>
      </div>
      <button ref="createBtn" type="button" class="btn btn-primary" @click="openCreate">新增医师</button>
    </div>

    <div
      v-if="notice"
      class="notice"
      :class="notice.type === 'error' ? 'notice--error' : 'notice--success'"
      :role="notice.type === 'error' ? 'alert' : 'status'"
    >
      <span>{{ notice.text }}</span>
      <button type="button" class="notice__close" aria-label="关闭提示" @click="notice = null">×</button>
    </div>

    <section class="filters" aria-label="医师筛选">
      <div class="filter">
        <label for="filter-doctorNo">医师编号</label>
        <input
          id="filter-doctorNo"
          :value="filters.doctorNo"
          name="doctorNo"
          type="text"
          maxlength="32"
          placeholder="请输入编号"
          @input="setFilter('doctorNo', $event.target.value)"
          @keyup.enter="search"
        />
      </div>
      <div class="filter">
        <label for="filter-name">姓名</label>
        <input
          id="filter-name"
          :value="filters.name"
          name="name"
          type="text"
          maxlength="64"
          placeholder="请输入姓名"
          @input="setFilter('name', $event.target.value)"
          @keyup.enter="search"
        />
      </div>
      <div class="filter">
        <label for="filter-title">职称</label>
        <select id="filter-title" :value="filters.title" name="title" @change="changeFilter('title', $event.target.value)">
          <option value="">全部职称</option>
          <option v-for="item in titles" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <div class="filter">
        <label for="filter-department">科室</label>
        <select id="filter-department" :value="filters.department" name="department" @change="changeFilter('department', $event.target.value)">
          <option value="">全部科室</option>
          <option v-for="item in departments" :key="item" :value="item">{{ item }}</option>
        </select>
      </div>
      <div class="filter">
        <label for="filter-city">城市</label>
        <select id="filter-city" :value="filters.cityCode" name="cityCode" :disabled="citiesLoading" @change="changeFilter('cityCode', $event.target.value)">
          <option value="">全部城市</option>
          <option v-for="city in cities" :key="city.cityCode" :value="city.cityCode">{{ city.cityName }}</option>
        </select>
      </div>
      <div class="filter-actions">
        <button type="button" class="btn btn-primary" @click="search">查询</button>
        <button type="button" class="btn btn-ghost" @click="clearFilters">清空</button>
      </div>
    </section>

    <p v-if="cityError" class="inline-error" role="alert">
      {{ cityError }}
      <button type="button" class="link-btn" @click="loadCities">重试</button>
    </p>

    <section class="table-wrap" :aria-busy="loading ? 'true' : 'false'">
      <div class="table-scroll">
        <table class="table">
          <thead>
            <tr>
              <th>医师编号</th>
              <th>姓名</th>
              <th>职称</th>
              <th>科室</th>
              <th>性别</th>
              <th>手机号</th>
              <th>年龄</th>
              <th>城市</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="9" class="state-cell">正在加载…</td>
            </tr>
            <tr v-else-if="listError">
              <td colspan="9" class="state-cell">
                <span class="error-text">{{ listError }}</span>
                <button type="button" class="link-btn" @click="loadPage">重试</button>
              </td>
            </tr>
            <tr v-else-if="!records.length">
              <td colspan="9" class="state-cell">暂无医师数据</td>
            </tr>
            <template v-else>
              <tr v-for="row in records" :key="idOf(row)">
                <td>{{ display(row.doctorNo) }}</td>
                <td>{{ display(row.name) }}</td>
                <td>{{ display(row.title) }}</td>
                <td>{{ display(row.department) }}</td>
                <td>{{ display(row.gender) }}</td>
                <td>{{ display(row.phone) }}</td>
                <td>{{ display(row.age) }}</td>
                <td>{{ cityNameOf(row.cityCode) }}</td>
                <td class="ops">
                  <button type="button" class="link-btn" @click="openDetail(row)">详情</button>
                  <button
                    type="button"
                    class="link-btn"
                    :disabled="editLoadingId === idOf(row)"
                    @click="openEdit(row)"
                  >{{ editLoadingId === idOf(row) ? '读取中…' : '编辑' }}</button>
                  <button type="button" class="link-btn" @click="openReset(row)">重置密码</button>
                  <button type="button" class="link-btn link-btn--danger" @click="askDelete(row)">删除</button>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <footer class="pager">
        <span class="pager-info">共 {{ total }} 条，第 {{ page }} / {{ totalPages }} 页</span>
        <div class="pager-controls">
          <label class="pager-size">
            每页
            <select :value="pageSize" aria-label="每页条数" @change="changePageSize($event.target.value)">
              <option :value="10">10</option>
              <option :value="20">20</option>
              <option :value="50">50</option>
            </select>
            条
          </label>
          <button type="button" class="btn btn-ghost btn-sm" :disabled="loading || page <= 1" @click="goPage(page - 1)">上一页</button>
          <button type="button" class="btn btn-ghost btn-sm" :disabled="loading || page >= totalPages" @click="goPage(page + 1)">下一页</button>
        </div>
      </footer>
    </section>

    <!-- 医师详情 -->
    <div v-if="detailVisible" class="mask" @keydown="onDetailKeydown">
      <div ref="detailModal" class="modal modal--detail" role="dialog" aria-modal="true" aria-labelledby="detail-title" tabindex="-1">
        <header class="modal-head">
          <h2 id="detail-title">医师详情</h2>
          <button type="button" class="icon-btn" aria-label="关闭详情" @click="closeDetail">×</button>
        </header>
        <div class="modal-body">
          <p v-if="detailLoading" class="state-text">正在读取详情…</p>
          <p v-else-if="detailError" class="alert" role="alert">{{ detailError }}</p>
          <dl v-else-if="detailData" class="detail-grid">
            <div><dt>医师编号</dt><dd>{{ display(detailData.doctorNo) }}</dd></div>
            <div><dt>姓名</dt><dd>{{ display(detailData.name) }}</dd></div>
            <div><dt>性别</dt><dd>{{ display(detailData.gender) }}</dd></div>
            <div><dt>年龄</dt><dd>{{ display(detailData.age) }}</dd></div>
            <div><dt>手机号</dt><dd>{{ display(detailData.phone) }}</dd></div>
            <div><dt>城市</dt><dd>{{ cityNameOf(detailData.cityCode) }}</dd></div>
            <div><dt>职称</dt><dd>{{ display(detailData.title) }}</dd></div>
            <div><dt>科室</dt><dd>{{ display(detailData.department) }}</dd></div>
            <div v-if="detailData.username != null"><dt>登录名</dt><dd>{{ String(detailData.username) }}</dd></div>
          </dl>
        </div>
        <footer class="modal-foot">
          <button type="button" class="btn btn-ghost" @click="closeDetail">关闭</button>
        </footer>
      </div>
    </div>

    <!-- 确认删除 -->
    <div v-if="deleteTarget" class="mask" @keydown="onDeleteKeydown">
      <div ref="deleteModal" class="modal modal--small" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-desc" tabindex="-1">
        <header class="modal-head">
          <h2 id="delete-title">确认删除</h2>
          <button type="button" class="icon-btn" aria-label="关闭删除确认" :disabled="deleting" @click="closeDelete">×</button>
        </header>
        <div class="modal-body">
          <p id="delete-desc" class="confirm-text">
            确定删除医师 <strong>{{ display(deleteTarget.name) }}</strong>（编号 {{ display(deleteTarget.doctorNo) }}）吗？删除后不可恢复。
          </p>
          <p v-if="deleteError" class="alert" role="alert">{{ deleteError }}</p>
        </div>
        <footer class="modal-foot">
          <button type="button" class="btn btn-ghost" :disabled="deleting" @click="closeDelete">取消</button>
          <button type="button" class="btn btn-danger" :disabled="deleting" :aria-busy="deleting ? 'true' : 'false'" @click="confirmDelete">
            <span v-if="deleting" class="spinner" aria-hidden="true"></span>
            <span>确认删除</span>
          </button>
        </footer>
      </div>
    </div>

    <!-- 新增 / 编辑 -->
    <doctor-form
      v-if="formVisible"
      :mode="formMode"
      :doctor="formDoctor"
      :cities="cities"
      :submitting="formSubmitting"
      :submit-error="formError"
      :field-errors="formFieldErrors"
      @close="closeForm"
      @submit="handleFormSubmit"
      @clear-field="clearFormFieldError"
      @clear-error="clearFormSubmitError"
    />

    <!-- 重置密码 -->
    <reset-password-dialog
      v-if="resetTarget"
      :doctor="resetTarget"
      :submitting="resetSubmitting"
      :server-error="resetError"
      @close="closeReset"
      @submit="submitReset"
      @clear-error="resetError = ''"
    />
  </div>
</template>

<script>
import { identityApi } from '../../api/identity';
import { http } from '../../api/request';
import { mapState, mapGetters } from 'vuex';
import DoctorForm from './DoctorForm.vue';
import ResetPasswordDialog from './ResetPasswordDialog.vue';

const api = identityApi(http);

const TITLES = ['主任医师', '副主任医师', '主治医师', '住院医师', '医师'];
const DEPTS = ['内科', '外科', '儿科', '妇产科', '急诊科', '口腔科', '眼科', '其他'];

function responseData(err) {
  return err && err.response ? err.response.data : null;
}

function isUnauthorized(err) {
  return !!(err && err.response && err.response.status === 401);
}

function isTimeoutError(err) {
  if (!err) return false;
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') return true;
  return typeof err.message === 'string' && /timeout/i.test(err.message);
}

function readMessage(err, fallback) {
  const data = responseData(err);
  if (data && typeof data === 'object') {
    if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
  }
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (err && typeof err.message === 'string' && err.message.trim()) return err.message.trim();
  return fallback;
}

function describeError(err, fallback) {
  if (isTimeoutError(err)) {
    return '请求超时，结果未确认，请刷新列表回查，系统不会自动重发';
  }
  return readMessage(err, fallback);
}

function inferFields(message) {
  if (typeof message !== 'string' || !message) return [];
  const fields = [];
  if (/医师编号|编号/.test(message)) fields.push('doctorNo');
  if (/姓名/.test(message)) fields.push('name');
  if (/性别/.test(message)) fields.push('gender');
  if (/手机/.test(message)) fields.push('phone');
  if (/年龄/.test(message)) fields.push('age');
  if (/城市/.test(message)) fields.push('cityCode');
  if (/职称/.test(message)) fields.push('title');
  if (/科室/.test(message)) fields.push('department');
  if (/密码/.test(message)) fields.push('initialPassword');
  return fields;
}

function extractFieldErrors(err) {
  const data = responseData(err);
  const result = {};
  const add = (field, message) => {
    if (typeof field !== 'string' || typeof message !== 'string' || !message) return;
    const key = field.split('.').pop();
    if (key && !result[key]) result[key] = message;
  };
  if (data && typeof data === 'object') {
    if (typeof data.field === 'string' && typeof data.message === 'string') {
      add(data.field, data.message);
    }
    const list = Array.isArray(data.errors)
      ? data.errors
      : Array.isArray(data.fieldErrors)
        ? data.fieldErrors
        : null;
    if (list) {
      list.forEach(item => {
        if (item && typeof item === 'object') {
          add(item.field || item.name, item.message || item.defaultMessage || item.reason);
        }
      });
    }
    if (data.fieldErrors && !Array.isArray(data.fieldErrors) && typeof data.fieldErrors === 'object') {
      Object.keys(data.fieldErrors).forEach(key => {
        add(key, typeof data.fieldErrors[key] === 'string' ? data.fieldErrors[key] : '');
      });
    }
  }
  if (!Object.keys(result).length) {
    const message = readMessage(err, '');
    inferFields(message).forEach(field => {
      result[field] = message;
    });
  }
  return result;
}

export default {
  name: 'DoctorList',
  components: { DoctorForm, ResetPasswordDialog },
  props: {
    initialTitle: {
      type: String,
      default: ''
    }
  },
  data() {
    return {
      titles: TITLES,
      departments: DEPTS,
      cities: [],
      citiesLoading: false,
      cityError: '',
      citiesSeq: 0,
      notice: null,
      detailVisible: false,
      detailLoading: false,
      detailError: '',
      detailData: null,
      detailToken: 0,
      editLoadingId: '',
      editToken: 0,
      formVisible: false,
      formMode: 'create',
      formDoctor: null,
      formId: '',
      formSubmitting: false,
      formError: '',
      formFieldErrors: {},
      deleteTarget: null,
      deleteError: '',
      deleting: false,
      resetTarget: null,
      resetError: '',
      resetSubmitting: false
    };
  },
  computed: {
    ...mapState('doctor', {
      filters: state => state.filters,
      page: state => state.page,
      pageSize: state => state.pageSize,
      total: state => state.total,
      records: state => state.records,
      loading: state => state.loading,
      listError: state => state.error
    }),
    ...mapGetters('doctor', ['totalPages']),
    cityNameMap() {
      const map = {};
      this.cities.forEach(city => {
        map[city.cityCode] = city.cityName;
      });
      return map;
    }
  },
  watch: {
    initialTitle(value) {
      const next = TITLES.indexOf(value) >= 0 ? value : '';
      if (this.filters.title !== next) {
        this.$store.commit('doctor/setFilter', { key: 'title', value: next });
        this.loadPage();
      }
    }
  },
  created() {
    // 每次从工作台进入都按当前路由初始化，避免旧姓名条件叠加到首页职称筛选。
    this.$store.commit('doctor/reset');
    const title = TITLES.indexOf(this.initialTitle) >= 0 ? this.initialTitle : '';
    if (this.filters.title !== title) {
      this.$store.commit('doctor/setFilter', { key: 'title', value: title });
    }
    this.loadCities();
    this.loadPage();
  },
  methods: {
    idOf(row) {
      if (!row) return '';
      const raw = row.id !== undefined && row.id !== null ? row.id : row.doctorId;
      if (raw === undefined || raw === null) return '';
      return typeof raw === 'string' ? raw : String(raw);
    },
    display(value) {
      return value === null || value === undefined || value === '' ? '—' : String(value);
    },
    cityNameOf(code) {
      if (code === null || code === undefined || code === '') return '—';
      const key = String(code);
      return this.cityNameMap[key] || key;
    },
    setNotice(type, text) {
      this.notice = { type, text };
    },
    setFilter(key, value) {
      this.$store.commit('doctor/setFilter', { key, value });
    },
    changeFilter(key, value) {
      this.setFilter(key, value);
      this.search();
    },
    async loadCities() {
      const token = ++this.citiesSeq;
      this.citiesLoading = true;
      this.cityError = '';
      const collected = [];
      const seen = {};
      let page = 1;
      try {
        for (let i = 0; i < 50; i += 1) {
          const res = await http.get('/api/cities', { params: { page, pageSize: 100 } });
          if (token !== this.citiesSeq) return;
          const data = res && res.data;
          let rows = [];
          let total = 0;
          if (Array.isArray(data)) {
            rows = data;
            total = data.length;
          } else if (data && typeof data === 'object') {
            rows = Array.isArray(data.records) ? data.records : [];
            total = Number(data.total) || 0;
          }
          rows.forEach(item => {
            if (!item) return;
            const rawCode = item.cityCode;
            const code = rawCode === null || rawCode === undefined ? '' : String(rawCode);
            if (!code || seen[code]) return;
            seen[code] = true;
            collected.push({
              cityCode: code,
              cityName: item.cityName === null || item.cityName === undefined ? code : String(item.cityName)
            });
          });
          let done = rows.length === 0 || rows.length < 100;
          if (!done && total > 0 && collected.length >= total) done = true;
          if (done) break;
          page += 1;
        }
        this.cities = collected;
      } catch (err) {
        if (token !== this.citiesSeq) return;
        if (isUnauthorized(err)) return;
        this.cityError = describeError(err, '加载城市列表失败');
      } finally {
        if (token === this.citiesSeq) this.citiesLoading = false;
      }
    },
    async loadPage() {
      this.$store.commit('doctor/begin');
      const token = this.$store.state.doctor.sequence;
      const { page, pageSize, filters } = this.$store.state.doctor;
      const params = {
        page,
        pageSize
      };
      const doctorNo = filters.doctorNo.trim();
      const name = filters.name.trim();
      if (doctorNo) params.doctorNo = doctorNo;
      if (name) params.name = name;
      if (filters.title) params.title = filters.title;
      if (filters.department) params.department = filters.department;
      if (filters.cityCode) params.cityCode = String(filters.cityCode);
      try {
        const res = await api.page(params);
        if (token !== this.$store.state.doctor.sequence) return;
        const data = (res && res.data) || {};
        const records = Array.isArray(data.records) ? data.records : [];
        this.$store.commit('doctor/replace', { records, total: Number(data.total) || 0 });
      } catch (err) {
        if (token !== this.$store.state.doctor.sequence) return;
        if (isUnauthorized(err)) return;
        this.$store.commit('doctor/setError', describeError(err, '加载医师列表失败'));
      } finally {
        if (token === this.$store.state.doctor.sequence) {
          this.$store.commit('doctor/setLoading', false);
        }
      }
    },
    search() {
      this.$store.commit('doctor/setPage', 1);
      this.loadPage();
    },
    clearFilters() {
      this.$store.commit('doctor/setQuery', { page: 1 });
      this.loadPage();
    },
    goPage(next) {
      if (this.loading) return;
      const target = Number(next);
      if (!Number.isInteger(target) || target < 1 || target > this.totalPages || target === this.page) return;
      this.$store.commit('doctor/setPage', target);
      this.loadPage();
    },
    changePageSize(size) {
      this.$store.commit('doctor/setPageSize', size);
      this.loadPage();
    },
    async openDetail(row) {
      const id = this.idOf(row);
      if (!id) {
        this.setNotice('error', '缺少医师主键');
        return;
      }
      const token = ++this.detailToken;
      this._detailReturn = document.activeElement;
      this.detailVisible = true;
      this.detailLoading = true;
      this.detailError = '';
      this.detailData = null;
      this.focusDialog('detailModal');
      try {
        const res = await api.detail(id);
        if (token !== this.detailToken) return;
        this.detailData = res && res.data && typeof res.data === 'object' ? res.data : {};
      } catch (err) {
        if (token !== this.detailToken) return;
        if (isUnauthorized(err)) return;
        this.detailError = describeError(err, '读取医师详情失败');
      } finally {
        if (token === this.detailToken) this.detailLoading = false;
      }
    },
    closeDetail() {
      this.detailToken += 1;
      this.detailVisible = false;
      this.detailLoading = false;
      this.detailError = '';
      this.detailData = null;
      this.restoreFocus(this._detailReturn);
    },
    async openEdit(row) {
      const id = this.idOf(row);
      if (!id) {
        this.setNotice('error', '缺少医师主键');
        return;
      }
      if (this.editLoadingId) return;
      const token = ++this.editToken;
      this.editLoadingId = id;
      try {
        const res = await api.detail(id);
        if (token !== this.editToken) return;
        const detail = res && res.data && typeof res.data === 'object' ? res.data : {};
        const copy = Object.assign({}, detail);
        if (copy.cityCode !== null && copy.cityCode !== undefined) {
          copy.cityCode = String(copy.cityCode);
        }
        this.formMode = 'edit';
        this.formDoctor = copy;
        this.formId = id;
        this.formError = '';
        this.formFieldErrors = {};
        this.formSubmitting = false;
        this.formVisible = true;
      } catch (err) {
        if (token !== this.editToken) return;
        if (isUnauthorized(err)) return;
        this.setNotice('error', describeError(err, '读取医师详情失败'));
      } finally {
        if (token === this.editToken) this.editLoadingId = '';
      }
    },
    openCreate() {
      if (this.formSubmitting) return;
      this.formMode = 'create';
      this.formDoctor = null;
      this.formId = '';
      this.formError = '';
      this.formFieldErrors = {};
      this.formVisible = true;
    },
    closeForm() {
      if (this.formSubmitting) return;
      this.formVisible = false;
      this.formDoctor = null;
      this.formId = '';
      this.formError = '';
      this.formFieldErrors = {};
    },
    clearFormFieldError(field) {
      if (this.formFieldErrors && Object.prototype.hasOwnProperty.call(this.formFieldErrors, field)) {
        const next = Object.assign({}, this.formFieldErrors);
        delete next[field];
        this.formFieldErrors = next;
      }
    },
    clearFormSubmitError() {
      if (this.formError) this.formError = '';
    },
    async handleFormSubmit(payload) {
      if (this.formSubmitting) return;
      this.formSubmitting = true;
      this.formError = '';
      this.formFieldErrors = {};
      const mode = this.formMode;
      const id = this.formId;
      try {
        if (mode === 'create') {
          const res = await api.create(payload);
          const data = res && res.data;
          let username = '';
          if (data && typeof data === 'object' && data.username !== null && data.username !== undefined) {
            username = String(data.username);
          } else if (typeof data === 'string') {
            username = data;
          }
          this.formVisible = false;
          this.formDoctor = null;
          this.setNotice('success', username ? '医师创建成功，登录名为：' + username : '医师创建成功');
          await this.loadPage();
        } else {
          await api.update(id, payload);
          this.formVisible = false;
          this.formDoctor = null;
          this.setNotice('success', '医师信息已更新');
          await this.loadPage();
        }
      } catch (err) {
        if (isUnauthorized(err)) return;
        this.formError = describeError(err, mode === 'create' ? '新增医师失败' : '更新医师失败');
        this.formFieldErrors = isTimeoutError(err) ? {} : extractFieldErrors(err);
      } finally {
        this.formSubmitting = false;
      }
    },
    askDelete(row) {
      if (this.deleting) return;
      this._deleteReturn = document.activeElement;
      this.deleteTarget = Object.assign({}, row);
      this.deleteError = '';
      this.focusDialog('deleteModal');
    },
    closeDelete() {
      if (this.deleting) return;
      this.deleteTarget = null;
      this.deleteError = '';
      this.restoreFocus(this._deleteReturn);
    },
    focusDialog(refName) {
      this.$nextTick(() => {
        const root = this.$refs[refName];
        if (!root) return;
        const selector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
        const target = root.querySelector(selector) || root;
        if (target && typeof target.focus === 'function') target.focus();
      });
    },
    restoreFocus(target) {
      const fallback = this.$refs.createBtn;
      this.$nextTick(() => {
        const next = target && document.contains(target) && !target.disabled ? target : fallback;
        if (next && typeof next.focus === 'function') next.focus();
      });
    },
    trapModalFocus(event, refName) {
      const root = this.$refs[refName];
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
    onDetailKeydown(event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        event.preventDefault();
        this.closeDetail();
        return;
      }
      if (event.key === 'Tab') this.trapModalFocus(event, 'detailModal');
    },
    onDeleteKeydown(event) {
      if (event.key === 'Escape' || event.key === 'Esc') {
        if (this.deleting) return;
        event.preventDefault();
        this.closeDelete();
        return;
      }
      if (event.key === 'Tab') this.trapModalFocus(event, 'deleteModal');
    },
    async confirmDelete() {
      if (this.deleting || !this.deleteTarget) return;
      const id = this.idOf(this.deleteTarget);
      if (!id) {
        this.deleteError = '缺少医师主键';
        return;
      }
      this.deleting = true;
      this.deleteError = '';
      try {
        await api.remove(id);
        this.deleteTarget = null;
        this.setNotice('success', '医师已删除');
        if (this.records.length === 1 && this.page > 1) {
          this.$store.commit('doctor/setPage', this.page - 1);
        }
        await this.loadPage();
        this.restoreFocus(this._deleteReturn);
      } catch (err) {
        if (isUnauthorized(err)) return;
        this.deleteError = describeError(err, '删除医师失败');
      } finally {
        this.deleting = false;
      }
    },
    openReset(row) {
      if (this.resetSubmitting) return;
      this.resetTarget = Object.assign({}, row);
      this.resetError = '';
    },
    closeReset() {
      if (this.resetSubmitting) return;
      this.resetTarget = null;
      this.resetError = '';
    },
    async submitReset(newPassword) {
      if (this.resetSubmitting || !this.resetTarget) return;
      const id = this.idOf(this.resetTarget);
      if (!id) {
        this.resetError = '缺少医师主键';
        return;
      }
      this.resetSubmitting = true;
      this.resetError = '';
      try {
        await api.resetPassword(id, newPassword);
        this.resetTarget = null;
        this.resetError = '';
        this.setNotice('success', '登录密码已重置');
      } catch (err) {
        if (isUnauthorized(err)) return;
        this.resetError = describeError(err, '重置密码失败');
      } finally {
        this.resetSubmitting = false;
      }
    }
  }
};
</script>

<style scoped>
.doctor-list {
  box-sizing: border-box;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px clamp(16px, 2.4vw, 32px) 32px;
  color: #193828;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  font-size: 14px;
  -webkit-font-smoothing: antialiased;
}

.doctor-list *,
.doctor-list *::before,
.doctor-list *::after {
  box-sizing: border-box;
}

.list-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.list-title {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #193828;
}

.list-sub {
  margin: 0;
  font-size: 13px;
  color: rgba(25, 56, 40, 0.72);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid transparent;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.btn:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-primary {
  background: #226442;
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: #1b5236;
}

.btn-ghost {
  background: #ffffff;
  color: #193828;
  border-color: rgba(25, 56, 40, 0.22);
}

.btn-ghost:hover:not(:disabled) {
  background: #e7f4da;
  border-color: rgba(25, 56, 40, 0.35);
}

.btn-danger {
  background: #a94e2b;
  color: #ffffff;
}

.btn-danger:hover:not(:disabled) {
  background: #8f3f20;
}

.btn-sm {
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}

.link-btn {
  border: 0;
  background: transparent;
  padding: 2px 4px;
  margin: 0;
  color: #226442;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  border-radius: 4px;
}

.link-btn:hover:not(:disabled) {
  text-decoration: underline;
}

.link-btn:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.link-btn:disabled {
  color: rgba(25, 56, 40, 0.45);
  cursor: wait;
}

.link-btn--danger {
  color: #a94e2b;
}

.notice {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  margin-bottom: 14px;
  border-radius: 10px;
  border: 1px solid;
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.notice--success {
  background: #e7f4da;
  border-color: rgba(34, 100, 66, 0.3);
  color: #193828;
}

.notice--error {
  background: #fbf1ea;
  border-color: rgba(169, 78, 43, 0.35);
  color: #8a3e20;
}

.notice__close {
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
  padding: 2px 4px;
  border-radius: 4px;
}

.notice__close:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px 16px;
  padding: 16px;
  margin-bottom: 14px;
  background: #f6faf1;
  border: 1px solid rgba(25, 56, 40, 0.12);
  border-radius: 12px;
}

.filter {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1 1 150px;
}

.filter label {
  font-size: 12px;
  font-weight: 600;
  color: rgba(25, 56, 40, 0.72);
}

.filter input,
.filter select {
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 1px solid rgba(25, 56, 40, 0.22);
  border-radius: 8px;
  background: #ffffff;
  color: #193828;
  font: inherit;
  font-size: 13px;
}

.filter input::placeholder {
  color: rgba(25, 56, 40, 0.7);
}

.filter input:focus,
.filter select:focus {
  outline: none;
  border-color: #226442;
  box-shadow: 0 0 0 3px rgba(34, 100, 66, 0.16);
}

.filter input:focus-visible,
.filter select:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.filter select:disabled {
  background: #eef4e8;
  color: rgba(25, 56, 40, 0.5);
}

.filter-actions {
  display: flex;
  gap: 8px;
  flex: 0 0 auto;
}

.inline-error {
  margin: -6px 0 12px;
  font-size: 13px;
  color: #8a3e20;
  overflow-wrap: anywhere;
}

.table-wrap {
  background: #ffffff;
  border: 1px solid rgba(25, 56, 40, 0.12);
  border-radius: 12px;
  overflow: hidden;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.table {
  width: 100%;
  min-width: 980px;
  border-collapse: collapse;
  font-size: 13px;
}

.table th {
  text-align: left;
  padding: 11px 12px;
  background: #e7f4da;
  color: #193828;
  font-weight: 600;
  white-space: nowrap;
  border-bottom: 1px solid rgba(25, 56, 40, 0.12);
}

.table td {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(25, 56, 40, 0.08);
  vertical-align: middle;
  color: #193828;
  overflow-wrap: anywhere;
}

.table tbody tr:hover td {
  background: #f7fbf2;
}

.table tbody tr:last-child td {
  border-bottom: 0;
}

.table td.state-cell {
  padding: 28px 12px;
  text-align: center;
  color: rgba(25, 56, 40, 0.72);
}

.error-text {
  color: #8a3e20;
  margin-right: 8px;
}

.ops {
  white-space: nowrap;
}

.ops .link-btn + .link-btn {
  margin-left: 4px;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border-top: 1px solid rgba(25, 56, 40, 0.1);
  background: #fbfdf8;
}

.pager-info {
  font-size: 13px;
  color: rgba(25, 56, 40, 0.72);
}

.pager-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pager-size {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgba(25, 56, 40, 0.72);
}

.pager-size select {
  height: 32px;
  padding: 0 6px;
  border: 1px solid rgba(25, 56, 40, 0.22);
  border-radius: 8px;
  background: #ffffff;
  color: #193828;
  font: inherit;
}

.pager-size select:focus {
  outline: none;
  border-color: #226442;
  box-shadow: 0 0 0 3px rgba(34, 100, 66, 0.16);
}

.pager-size select:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(25, 56, 40, 0.42);
  overflow-y: auto;
}

.modal {
  width: 100%;
  max-width: 560px;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: 0 18px 48px rgba(25, 56, 40, 0.22);
  overflow: hidden;
}

.modal--small {
  max-width: 440px;
}

.modal--detail {
  max-width: 640px;
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(25, 56, 40, 0.1);
  background: #f7fbf2;
}

.modal-head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #193828;
}

.icon-btn {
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

.icon-btn:hover:not(:disabled) {
  background: #e7f4da;
  color: #193828;
}

.icon-btn:focus-visible {
  outline: 2px solid #226442;
  outline-offset: 2px;
}

.icon-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-body {
  padding: 18px 20px;
  max-height: 65vh;
  overflow-y: auto;
}

.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(25, 56, 40, 0.1);
  background: #fbfdf8;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 18px;
  margin: 0;
}

.detail-grid > div {
  min-width: 0;
}

.detail-grid dt {
  margin: 0 0 3px;
  font-size: 12px;
  color: rgba(25, 56, 40, 0.72);
}

.detail-grid dd {
  margin: 0;
  font-size: 14px;
  color: #193828;
  word-break: break-all;
}

.confirm-text {
  margin: 0 0 10px;
  font-size: 14px;
  line-height: 1.7;
  color: #193828;
  overflow-wrap: anywhere;
}

.alert {
  margin: 10px 0 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fbf1ea;
  border: 1px solid rgba(169, 78, 43, 0.3);
  color: #8a3e20;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.state-text {
  margin: 0;
  padding: 18px 0;
  text-align: center;
  color: rgba(25, 56, 40, 0.72);
  font-size: 13px;
}

.spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  animation: dl-spin 0.7s linear infinite;
}

@keyframes dl-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .doctor-list,
  .doctor-list * {
    transition: none !important;
    animation: none !important;
  }
}

@media (max-width: 720px) {
  .doctor-list {
    padding: 16px 12px 24px;
  }

  .filters {
    padding: 12px;
    gap: 10px;
  }

  .filter {
    flex: 1 1 100%;
  }

  .filter-actions {
    width: 100%;
  }

  .filter-actions .btn {
    flex: 1;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }

  .mask {
    padding: 12px;
    align-items: flex-start;
  }

  .modal {
    margin-top: 12px;
  }
}
</style>
