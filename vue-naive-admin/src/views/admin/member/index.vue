<template>
  <AppPage>
    <n-card title="会员管理" :bordered="false">
      <template #header-extra>
        <n-space>
          <n-select
            v-model:value="statusFilter"
            clearable
            placeholder="状态筛选"
            :options="statusOptions"
            style="width: 140px"
            @update:value="loadList"
          />
          <NButton @click="loadList">
            刷新
          </NButton>
          <NButton type="primary" @click="showGenerate = true">
            生成激活码
          </NButton>
        </n-space>
      </template>

      <n-data-table
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="row => row.id"
        :pagination="{ pageSize: 10 }"
        bordered
        size="small"
      />
    </n-card>

    <!-- 生成弹窗 -->
    <n-modal v-model:show="showGenerate" preset="card" title="生成会员激活码" style="max-width: 560px" :mask-closable="false">
      <n-form label-placement="left" label-width="120">
        <n-form-item label="选择用户" required>
          <n-select
            v-model:value="form.user_id"
            filterable
            placeholder="搜索昵称 / 用户名 / 邮箱"
            :options="userOptions"
            :loading="usersLoading"
          />
        </n-form-item>
        <n-form-item label="会员有效时长" required>
          <n-space align="center">
            <n-select
              v-model:value="form.duration_preset"
              :options="durationPresets"
              style="width: 160px"
              @update:value="onPresetChange"
            />
            <n-input-number
              v-if="form.duration_preset === 'custom'"
              v-model:value="form.custom_days"
              :min="1"
              :max="3650"
              placeholder="自定义天数"
              style="width: 140px"
            />
          </n-space>
        </n-form-item>
        <n-form-item label="激活码有效期" required>
          <n-space align="center">
            <n-input-number v-model:value="form.code_expire_hours" :min="1" :max="720" placeholder="小时" style="width: 140px" />
            <span style="font-size:12px;color:var(--n-text-color-3)">小时（过期后激活码作废）</span>
          </n-space>
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <NButton @click="showGenerate = false">
            取消
          </NButton>
          <NButton type="primary" :loading="generating" @click="generate">
            生成
          </NButton>
        </n-space>
      </template>
    </n-modal>

    <!-- 生成结果 -->
    <n-modal v-model:show="showResult" preset="card" title="激活码生成成功" style="max-width: 640px">
      <n-alert type="success" :show-icon="false" style="margin-bottom:12px">
        已为 <b>{{ resultUser }}</b> 生成 {{ form.duration_days }} 天会员激活码，有效期至 {{ resultExpires }}。请复制后安全分发。
      </n-alert>
      <n-input type="textarea" :value="resultCode" readonly :autosize="{ minRows: 3, maxRows: 6 }" />
      <template #footer>
        <n-space justify="end">
          <NButton @click="copyCode(resultCode)">
            复制激活码
          </NButton>
          <NButton type="primary" @click="onResultClose">
            完成
          </NButton>
        </n-space>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NTag } from 'naive-ui'
import { computed, h, onMounted, ref } from 'vue'
import { phpMemberApi } from '@/api/php-modules'

const loading = ref(false)
const list = ref([])
const statusFilter = ref(null)
const statusOptions = [
  { label: '未使用', value: 0 },
  { label: '已激活', value: 1 },
  { label: '已作废', value: 2 },
]

const usersLoading = ref(false)
const userOptions = ref([])

const showGenerate = ref(false)
const showResult = ref(false)
const generating = ref(false)
const resultCode = ref('')
const resultUser = ref('')
const resultExpires = ref('')

const form = ref({
  user_id: null,
  duration_preset: 30,
  custom_days: 30,
  code_expire_hours: 72,
})

const durationPresets = [
  { label: '30 天', value: 30 },
  { label: '一季度（90 天）', value: 90 },
  { label: '半年（180 天）', value: 180 },
  { label: '一年（365 天）', value: 365 },
  { label: '自定义', value: 'custom' },
]

const durationDays = computed(() => {
  if (form.value.duration_preset === 'custom')
    return Number(form.value.custom_days) || 0
  return Number(form.value.duration_preset) || 0
})

function onPresetChange(val) {
  if (val !== 'custom')
    form.value.custom_days = Number(val) || 30
}

const columns = [
  { title: 'ID', key: 'id', width: 60 },
  {
    title: '绑定用户',
    key: 'user',
    render: row => h('div', [
      h('div', { style: 'font-weight:600' }, row.nickname || row.bound_username || '-'),
      h('div', { style: 'font-size:12px;color:var(--n-text-color-3)' }, row.email || ''),
    ]),
  },
  { title: '会员时长', key: 'duration_days', width: 90, render: row => `${row.duration_days} 天` },
  {
    title: '激活码',
    key: 'code_masked',
    width: 150,
    render: row => h('span', { style: 'font-family:monospace;font-size:12px;color:var(--n-text-color-3)' }, row.code_masked || '-'),
  },
  { title: '码过期时间', key: 'code_expires_at', width: 160 },
  { title: '创建时间', key: 'created_at', width: 160 },
  { title: '激活时间', key: 'activated_at', width: 160, render: row => row.activated_at || '-' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row) => {
      if (row.expired)
        return h(NTag, { type: 'warning', size: 'small' }, { default: () => '已过期' })
      const map = { 0: { t: 'default', t2: '未使用' }, 1: { t: 'success', t2: '已激活' }, 2: { t: 'error', t2: '已作废' } }
      const s = map[row.status] || map[0]
      return h(NTag, { type: s.t, size: 'small' }, { default: () => s.t2 })
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: row => h(NButton, { size: 'small', onClick: () => revealAndCopy(row) }, { default: () => '查看并复制' }),
  },
  {
    title: '',
    key: 'revoke',
    width: 80,
    render: (row) => {
      if (row.status !== 0 || row.expired)
        return null
      return h(NButton, { size: 'small', type: 'error', ghost: true, onClick: () => revoke(row) }, { default: () => '作废' })
    },
  },
]

async function loadUsers() {
  usersLoading.value = true
  try {
    const res = await phpMemberApi.userOptions()
    userOptions.value = (res.data?.items || []).map(u => ({ label: u.label, value: u.id }))
  }
  catch (e) { $message.error(e.message || '用户列表加载失败') }
  finally { usersLoading.value = false }
}

async function loadList() {
  loading.value = true
  try {
    const res = await phpMemberApi.list({ status: statusFilter.value === null ? '' : statusFilter.value })
    list.value = res.data?.items || []
  }
  catch (e) { $message.error(e.message || '列表加载失败') }
  finally { loading.value = false }
}

async function generate() {
  if (!form.value.user_id) {
    $message.warning('请选择用户')
    return
  }
  const days = durationDays.value
  if (days <= 0) {
    $message.warning('请设置会员有效时长')
    return
  }
  if (!form.value.code_expire_hours || form.value.code_expire_hours <= 0) {
    $message.warning('请设置激活码有效期')
    return
  }
  generating.value = true
  try {
    const res = await phpMemberApi.generate({
      user_id: form.value.user_id,
      duration_days: days,
      code_expire_hours: form.value.code_expire_hours,
    })
    resultCode.value = res.data?.display || res.data?.code || ''
    resultUser.value = (res.data?.nickname || '') + (res.data?.email ? `（${res.data.email}）` : '')
    // 计算展示过期时间（小时）
    const exp = new Date(Date.now() + form.value.code_expire_hours * 3600 * 1000)
    resultExpires.value = exp.toLocaleString('zh-CN', { hour12: false })
    showGenerate.value = false
    showResult.value = true
    await loadList()
  }
  catch (e) { $message.error(e.message || '生成失败') }
  finally { generating.value = false }
}

function formatCode(code) {
  const raw = String(code || '')
  if (raw.length === 20 && /^[A-Z0-9]+$/.test(raw))
    return raw.replace(/(.{4})(?=.)/g, '$1-')
  return raw
}

// issue #6：列表不再带全文码，点击时逐条走 member_code_reveal（后台 requireRoot + 审计留痕）
async function revealAndCopy(row) {
  let code = ''
  try {
    const res = await phpMemberApi.reveal(row.id)
    code = formatCode(res.data?.display || res.data?.code || '')
  }
  catch (e) {
    $message.error(e.message || '获取激活码失败')
    return
  }
  if (!code) {
    $message.error('激活码为空')
    return
  }
  try {
    await navigator.clipboard.writeText(code)
    $message.success('激活码已复制到剪贴板（本次查看已记录审计）')
  }
  catch {
    // 兼容降级
    const ta = document.createElement('textarea')
    ta.value = code
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    $message.success('激活码已复制（本次查看已记录审计）')
  }
}

// 生成结果弹窗内纯复制（明文由 member_generate 当次返回，不经列表）
async function copyCode(code) {
  if (!code)
    return
  code = formatCode(code)
  try {
    await navigator.clipboard.writeText(code)
    $message.success('激活码已复制到剪贴板')
  }
  catch {
    const ta = document.createElement('textarea')
    ta.value = code
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    $message.success('激活码已复制')
  }
}

async function revoke(row) {
  try {
    await new Promise((resolve, reject) => {
      $dialog.warning({
        title: '确认作废',
        content: `确定作废发给「${row.nickname || row.email}」的激活码吗？作废后无法恢复。`,
        positiveText: '作废',
        negativeText: '取消',
        onPositiveClick: () => resolve(),
        onNegativeClick: () => reject(new Error('cancel')),
        onClose: () => reject(new Error('cancel')),
      })
    })
  }
  catch { return }
  try {
    await phpMemberApi.revoke(row.id)
    $message.success('已作废')
    await loadList()
  }
  catch (e) { $message.error(e.message || '作废失败') }
}

function onResultClose() {
  showResult.value = false
  resultCode.value = ''
}

onMounted(() => {
  loadUsers()
  loadList()
})
</script>
