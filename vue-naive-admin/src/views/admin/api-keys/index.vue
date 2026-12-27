<template>
  <AppPage>
    <NSpace vertical size="large">
      <n-card title="题目 API" segmented>
        <NSpace vertical size="large">
          <n-alert type="info" :show-icon="false">
            API 密钥仅用于访问题目接口，请勿写入前端代码、公开仓库或发送给无关人员。
          </n-alert>
          <n-form-item label="接口地址" :show-feedback="false">
            <n-input :value="apiEndpoint" readonly>
              <template #suffix>
                <NButton text type="primary" @click="copyText(apiEndpoint, '接口地址')">
                  复制
                </NButton>
              </template>
            </n-input>
          </n-form-item>
          <NSpace>
            <NButton type="primary" tag="a" :href="docsUrl" target="_blank" rel="noopener noreferrer">
              打开在线文档
            </NButton>
            <NButton tag="a" :href="docsDownloadUrl" target="_blank" rel="noopener noreferrer">
              下载文档
            </NButton>
          </NSpace>
        </NSpace>
      </n-card>

      <n-card title="创建密钥" segmented>
        <NSpace vertical>
          <NSpace align="center" :wrap="true">
            <n-input
              v-model:value="keyName"
              placeholder="请输入密钥名称，例如：数据分析服务"
              maxlength="50"
              show-count
              style="width: min(420px, 100%)"
              @keyup.enter="createKey"
            />
            <NButton type="primary" :loading="creating" @click="createKey">
              创建密钥
            </NButton>
          </NSpace>
          <n-form-item label="接口权限" :show-feedback="false">
            <n-checkbox-group v-model:value="createPermissions">
              <NSpace vertical>
                <n-checkbox v-for="permission in permissionDefinitions" :key="permission.code" :value="permission.code">
                  <span :style="permission.danger ? { color: '#d03050' } : undefined">{{ permission.label }}</span>
                  <n-text depth="3">
                    （{{ permission.description }}）
                  </n-text>
                </n-checkbox>
              </NSpace>
            </n-checkbox-group>
          </n-form-item>
        </NSpace>
      </n-card>

      <n-card title="密钥列表" segmented>
        <template #header-extra>
          <NButton :loading="loading" @click="loadList">
            刷新
          </NButton>
        </template>
        <n-data-table
          :columns="columns"
          :data="items"
          :loading="loading"
          :row-key="row => row.id"
          :scroll-x="1180"
          :pagination="{ pageSize: 10 }"
          bordered
          size="small"
        />
        <n-empty v-if="!loading && !items.length" description="暂无 API 密钥" style="padding: 36px 0" />
      </n-card>

      <n-card title="删除审计日志" segmented>
        <template #header-extra>
          <NSpace align="center">
            <n-select
              v-model:value="auditStatus"
              :options="auditStatusOptions"
              size="small"
              style="width: 130px"
              @update:value="reloadAudit"
            />
            <NButton :loading="auditLoading" @click="reloadAudit">
              刷新
            </NButton>
          </NSpace>
        </template>
        <n-alert type="default" :show-icon="false" style="margin-bottom: 12px">
          通过外部题库 API（Bearer 密钥）发起的每一次删除请求都会留痕，包含被拒绝的请求。
        </n-alert>
        <n-data-table
          :columns="auditColumns"
          :data="auditItems"
          :loading="auditLoading"
          :row-key="row => row.id"
          :remote="true"
          :pagination="auditPagination"
          :scroll-x="1280"
          bordered
          size="small"
        />
      </n-card>
    </NSpace>

    <n-modal
      v-model:show="showPermissionModal"
      preset="card"
      title="配置权限"
      style="width: min(620px, 94vw)"
    >
      <n-checkbox-group v-model:value="editingPermissions">
        <NSpace vertical>
          <n-checkbox v-for="permission in permissionDefinitions" :key="permission.code" :value="permission.code">
            <span :style="permission.danger ? { color: '#d03050' } : undefined">{{ permission.label }}</span>
            <n-text depth="3">
              （{{ permission.description }}）
            </n-text>
          </n-checkbox>
        </NSpace>
      </n-checkbox-group>
      <n-alert v-if="!editingPermissions.length" type="warning" style="margin-top: 16px">
        保存空权限将禁用此密钥的全部题库接口。
      </n-alert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showPermissionModal = false">
            取消
          </NButton>
          <NButton type="primary" :loading="savingPermissions" @click="savePermissions">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showCreatedKey"
      preset="card"
      title="API 密钥创建成功"
      style="width: min(680px, 94vw)"
      :mask-closable="false"
      @after-leave="clearCreatedKey"
    >
      <n-alert type="warning" style="margin-bottom: 16px">
        <template #header>
          请立即复制并妥善保存
        </template>
        完整密钥只显示这一次，关闭弹窗后将无法再次查看。如不慎遗失，请创建新密钥并停用旧密钥。
      </n-alert>
      <n-input :value="createdKey" type="textarea" readonly :autosize="{ minRows: 3, maxRows: 6 }" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="copyText(createdKey, '完整密钥')">
            复制密钥
          </NButton>
          <NButton type="primary" @click="showCreatedKey = false">
            我已保存，关闭
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { computed, h, onMounted, reactive, ref } from 'vue'
import { phpQuestionApiKeyApi } from '@/api/php-modules'
import { copyToClipboard } from '@/utils/clipboard'

const defaultApiEndpoint = new URL('/question-api.php', window.location.origin).href
const defaultDocsUrl = defaultApiEndpoint
const defaultDocsDownloadUrl = `${defaultApiEndpoint}?download=1`

const loading = ref(false)
const creating = ref(false)
const togglingId = ref(null)
const items = ref([])
const keyName = ref('')
const createPermissions = ref([])
const permissionDefinitions = ref([])
const editingKey = ref(null)
const editingPermissions = ref([])
const showPermissionModal = ref(false)
const savingPermissions = ref(false)
const createdKey = ref('')
const showCreatedKey = ref(false)
const serviceInfo = ref({})
const auditItems = ref([])
const auditLoading = ref(false)
const auditStatus = ref('')
const auditStatusOptions = [
  { label: '全部状态', value: '' },
  { label: '进行中', value: 'started' },
  { label: '已完成', value: 'completed' },
  { label: '失败', value: 'failed' },
]
const auditPagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: (page) => {
    auditPagination.page = page
    loadAuditLogs()
  },
  onUpdatePageSize: (size) => {
    auditPagination.pageSize = size
    auditPagination.page = 1
    loadAuditLogs()
  },
})

const apiEndpoint = computed(() => serviceInfo.value.api_url || serviceInfo.value.api_endpoint || serviceInfo.value.endpoint || defaultApiEndpoint)
const docsUrl = computed(() => serviceInfo.value.docs_url || serviceInfo.value.documentation_url || defaultDocsUrl)
const docsDownloadUrl = computed(() => serviceInfo.value.docs_download_url || serviceInfo.value.download_url || defaultDocsDownloadUrl)

function isEnabled(row) {
  if (row.is_active !== undefined)
    return Boolean(Number(row.is_active))
  if (row.enabled !== undefined)
    return Boolean(Number(row.enabled))
  return !['disabled', 'inactive', '0'].includes(String(row.status ?? '').toLowerCase())
}

function formatDate(value) {
  if (!value)
    return '-'
  return String(value)
}

const columns = [
  { title: '名称', key: 'name', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '密钥前缀', key: 'key_prefix', width: 150, render: row => row.key_prefix || '-' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row => h(NTag, { type: isEnabled(row) ? 'success' : 'default', size: 'small' }, { default: () => isEnabled(row) ? '已启用' : '已停用' }),
  },
  {
    title: '权限',
    key: 'permissions',
    minWidth: 240,
    render: row => h(NSpace, { size: 4, wrap: true }, {
      default: () => (row.permissions || []).map((code) => {
        const definition = permissionDefinitions.value.find(item => item.code === code)
        return h(NTag, { size: 'small', type: definition?.danger ? 'error' : 'info' }, { default: () => definition?.label || code })
      }),
    }),
  },
  { title: '调用次数', key: 'usage_count', width: 100, render: row => Number(row.usage_count ?? row.call_count ?? 0).toLocaleString('zh-CN') },
  { title: '最后调用时间', key: 'last_used_at', width: 170, render: row => formatDate(row.last_used_at || row.last_called_at) },
  { title: '最后调用 IP', key: 'last_used_ip', width: 140, render: row => row.last_used_ip || row.last_ip || '-' },
  { title: '创建时间', key: 'created_at', width: 170, render: row => formatDate(row.created_at) },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row => h(NSpace, { size: 8, wrap: false }, {
      default: () => [
        h(NButton, { size: 'small', ghost: true, onClick: () => openPermissions(row) }, { default: () => '配置权限' }),
        h(NButton, {
          size: 'small',
          type: isEnabled(row) ? 'warning' : 'success',
          ghost: true,
          loading: togglingId.value === row.id,
          onClick: () => toggleKey(row),
        }, { default: () => isEnabled(row) ? '停用' : '启用' }),
      ],
    }),
  },
]

function auditStatusTag(status) {
  const map = {
    completed: { type: 'success', text: '已完成' },
    failed: { type: 'error', text: '失败' },
    started: { type: 'warning', text: '进行中' },
  }
  return map[status] || { type: 'default', text: status || '-' }
}

const auditColumns = [
  { title: 'ID', key: 'id', width: 70 },
  { title: '时间', key: 'created_at', width: 170, render: row => formatDate(row.completed_at || row.created_at) },
  {
    title: '调用密钥',
    key: 'api_key',
    width: 150,
    render: row => h('div', [
      h('div', { style: 'font-weight:600' }, row.api_key_name || `#${row.api_key_id}`),
      h('div', { style: 'font-size:12px;color:var(--n-text-color-3)' }, row.api_key_prefix || ''),
    ]),
  },
  { title: '来源 IP', key: 'client_ip', width: 140, render: row => row.client_ip || '-' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row) => {
      const s = auditStatusTag(row.status)
      return h(NTag, { type: s.type, size: 'small' }, { default: () => s.text })
    },
  },
  { title: '请求', key: 'requested_count', width: 60 },
  { title: '已删', key: 'deleted_count', width: 60 },
  { title: '不存在', key: 'not_found_count', width: 70 },
  {
    title: '删除的题目 ID',
    key: 'deleted_ids',
    minWidth: 130,
    ellipsis: { tooltip: true },
    render: row => (row.deleted_ids || []).join(', ') || '-',
  },
  { title: '错误信息', key: 'error_message', minWidth: 160, ellipsis: { tooltip: true }, render: row => row.error_message || '-' },
]

async function loadList() {
  loading.value = true
  try {
    const result = await phpQuestionApiKeyApi.list()
    const data = result.data || {}
    items.value = Array.isArray(data) ? data : (data.list || data.items || data.keys || [])
    if (!Array.isArray(data)) {
      serviceInfo.value = data.service || data.meta || {}
      permissionDefinitions.value = data.permission_definitions || []
    }
  }
  catch (error) {
    $message.error(error.message || '密钥列表加载失败')
  }
  finally {
    loading.value = false
  }
}

async function loadAuditLogs() {
  auditLoading.value = true
  try {
    const result = await phpQuestionApiKeyApi.deleteLogs({
      status: auditStatus.value || '',
      page: auditPagination.page,
      page_size: auditPagination.pageSize,
    })
    const data = result.data || {}
    auditItems.value = Array.isArray(data.list) ? data.list : []
    auditPagination.itemCount = Number(data.pagination?.total || 0)
  }
  catch (error) {
    $message.error(error.message || '删除审计日志加载失败')
  }
  finally {
    auditLoading.value = false
  }
}

function reloadAudit() {
  auditPagination.page = 1
  loadAuditLogs()
}

function createKey() {
  const name = keyName.value.trim()
  if (!name) {
    $message.warning('请输入密钥名称')
    return
  }
  if (!createPermissions.value.length) {
    $message.warning('请至少选择一项权限')
    return
  }
  const deletePermission = permissionDefinitions.value.find(item => item.danger && createPermissions.value.includes(item.code))
  if (!deletePermission) {
    persistCreateKey(name)
    return
  }
  $dialog.warning({
    title: '确认危险权限',
    content: `当前配置包含“${deletePermission.label}”，该权限可能永久删除数据，确定创建吗？`,
    positiveText: '确认创建',
    negativeText: '取消',
    onPositiveClick: () => persistCreateKey(name),
  })
}

async function persistCreateKey(name) {
  creating.value = true
  try {
    const result = await phpQuestionApiKeyApi.create({ name, permissions: JSON.stringify(createPermissions.value) })
    const data = result.data || {}
    const fullKey = data.api_key || data.full_key || data.key || data.token || ''
    if (!fullKey)
      throw new Error('密钥已创建，但服务端未返回完整密钥')
    createdKey.value = fullKey
    keyName.value = ''
    createPermissions.value = []
    showCreatedKey.value = true
    await loadList()
  }
  catch (error) {
    $message.error(error.message || '密钥创建失败')
  }
  finally {
    creating.value = false
  }
}

function openPermissions(row) {
  editingKey.value = row
  editingPermissions.value = [...(row.permissions || [])]
  showPermissionModal.value = true
}

async function persistPermissions() {
  savingPermissions.value = true
  try {
    await phpQuestionApiKeyApi.updatePermissions({
      id: editingKey.value.id,
      permissions: JSON.stringify(editingPermissions.value),
    })
    $message.success('权限已更新')
    showPermissionModal.value = false
    await loadList()
  }
  catch (error) {
    $message.error(error.message || '权限更新失败')
  }
  finally {
    savingPermissions.value = false
  }
}

function savePermissions() {
  const deletePermission = permissionDefinitions.value.find(item => item.danger && editingPermissions.value.includes(item.code))
  if (!deletePermission) {
    persistPermissions()
    return
  }
  $dialog.warning({
    title: '确认危险权限',
    content: `当前配置包含“${deletePermission.label}”，该权限可能永久删除数据，确定保存吗？`,
    positiveText: '确认保存',
    negativeText: '取消',
    onPositiveClick: persistPermissions,
  })
}

function toggleKey(row) {
  const enabled = !isEnabled(row)
  $dialog.warning({
    title: enabled ? '启用密钥' : '停用密钥',
    content: `确定要${enabled ? '启用' : '停用'}密钥“${row.name || row.key_prefix || row.id}”吗？${enabled ? '' : '停用后，使用该密钥的接口调用将立即失败。'}`,
    positiveText: enabled ? '启用' : '停用',
    negativeText: '取消',
    onPositiveClick: async () => {
      togglingId.value = row.id
      try {
        await phpQuestionApiKeyApi.toggle({ id: row.id, status: enabled ? 'active' : 'disabled' })
        $message.success(enabled ? '密钥已启用' : '密钥已停用')
        await loadList()
      }
      catch (error) {
        $message.error(error.message || '状态更新失败')
      }
      finally {
        togglingId.value = null
      }
    },
  })
}

async function copyText(text, label) {
  if (!text)
    return
  const ok = await copyToClipboard(text)
  if (ok)
    $message.success(`${label}已复制`)
  else
    $message.error('复制失败，请手动复制')
}

function clearCreatedKey() {
  createdKey.value = ''
}

onMounted(() => {
  loadList()
  loadAuditLogs()
})
</script>
