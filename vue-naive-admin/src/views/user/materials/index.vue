<template>
  <AppPage show-footer>
    <n-card title="资料中心" :bordered="false" class="page-card">
      <template #header-extra>
        <n-space>
          <n-button text @click="goRequest">
            我想要的资料
          </n-button>
          <n-button secondary :loading="loading" @click="loadMaterials">
            刷新
          </n-button>
        </n-space>
      </template>
      <n-space wrap align="center" class="filters">
        <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" style="width: 130px" @update:value="onLevelChange" />
        <n-select v-model:value="filters.category_id" clearable :options="categoryOptions" placeholder="全部分类" style="width: 140px" @update:value="onCategoryChange" />
        <n-select v-model:value="filters.subject" clearable :options="subjectOptions" placeholder="全部科目" style="width: 140px" @update:value="loadMaterials" />
        <n-input v-model:value="filters.keyword" clearable placeholder="搜索文件名或简介" style="width: 240px" @keyup.enter="loadMaterials">
          <template #suffix>
            <n-button text @click="loadMaterials">
              搜索
            </n-button>
          </template>
        </n-input>
      </n-space>
      <n-space v-if="error" align="center" class="mt-16">
        <n-alert type="error" :title="error" closable @close="error = ''" />
        <n-button size="small" @click="loadMaterials">
          重试
        </n-button>
      </n-space>
      <n-alert v-if="access" type="info" :show-icon="false" class="mt-16">
        普通用户今日还可免费下载 {{ access.free_remaining }} 份 VIP 资料查看
        <template v-if="access.vip_active">
          （你已是 VIP，可下载全部资料）
        </template>
        ；每日下载额度 {{ quota?.download?.used ?? 0 }} / {{ quota?.download?.limit ?? '不限' }}。
      </n-alert>
      <n-spin :show="loading">
        <n-skeleton v-if="loading && !materials.length" text :repeat="6" style="margin-bottom:16px" />
        <div class="summary muted">
          共 {{ pagination.total }} 份资料
        </div>
        <n-grid :cols="3" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
          <n-gi v-for="material in materials" :key="material.id" span="3 s:1 m:1 l:1">
            <n-card size="small" class="material-card">
              <template #header>
                <div class="material-title">
                  <n-tag type="info" size="small">
                    {{ extension(material.filename) }}
                  </n-tag><span>{{ material.filename }}</span>
                </div>
              </template>
              <div class="material-description">
                {{ material.description || '暂无简介' }}
              </div>
              <n-space size="small" wrap class="material-meta">
                <n-tag v-if="material.education_level" size="small">
                  {{ levelLabel(material.education_level) }}
                </n-tag>
                <n-tag v-if="material.category_name" size="small" type="info">
                  {{ material.category_name }}
                </n-tag>
                <n-tag v-if="material.subject" size="small" type="success">
                  {{ material.subject }}
                </n-tag>
                <n-tag v-if="material.access_level === 'vip'" size="small" type="warning">
                  💎 VIP 专区
                </n-tag>
                <span>{{ formatSize(material.file_size) }}</span>
              </n-space>
              <div class="material-footer">
                <span class="muted">更新于 {{ formatDate(material.updated_at || material.uploaded_at) }}</span>
                <n-button type="primary" size="small" :loading="downloading === material.id" :disabled="material.needs_vip && !material.can_download" @click="download(material)">
                  {{ material.needs_vip && !material.can_download ? 'VIP 专享' : '下载' }}
                </n-button>
              </div>
            </n-card>
          </n-gi>
        </n-grid>
        <n-empty v-if="!loading && !materials.length" class="empty">
          <template #description>
            {{ hasActiveFilters ? '暂无符合条件的资料，试试放宽或清除筛选条件' : '资料中心暂无资料' }}
          </template>
          <n-button v-if="hasActiveFilters" size="small" secondary @click="clearFilters">
            清除筛选
          </n-button>
        </n-empty>
      </n-spin>
      <n-pagination
        v-if="pagination.total > pagination.pageSize"
        v-model:page="pagination.page"
        class="pager"
        :item-count="pagination.total"
        :page-size="pagination.pageSize"
        :page-slot="7"
        @update:page="onPageChange"
      />
    </n-card>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpMaterialsApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import { useSessionStore } from '@/store/modules/session'
import { formatDate } from '@/views/user/components/question-utils'

const session = useSessionStore()
const router = useRouter()
const filters = reactive({ education_level: null, category_id: null, subject: null, keyword: '' })
const materials = ref([])
const subjects = ref([])
const categories = ref([])
const loading = ref(false)
const downloading = ref(null)
const error = ref('')
const access = ref(null)
const quota = ref(null)
const pagination = reactive({ page: 1, pageSize: 12, total: 0 })
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const subjectOptions = computed(() => subjects.value.map(subject => ({ label: subject, value: subject })))
const categoryOptions = computed(() => {
  const level = filters.education_level
  return categories.value.map(c => ({
    label: level ? c.name : `${c.name} [${levelLabel(c.education_level)}]`,
    value: c.id,
  }))
})

function onLevelChange() {
  filters.category_id = null
  filters.subject = null
  pagination.page = 1
  loadMaterials()
}

function onCategoryChange() {
  filters.subject = null
  pagination.page = 1
  loadMaterials()
}

function onPageChange(page) {
  pagination.page = page
  loadMaterials()
}

const hasActiveFilters = computed(() =>
  Boolean(filters.category_id || filters.subject || filters.keyword),
)

function clearFilters() {
  Object.assign(filters, { category_id: null, subject: null, keyword: '' })
  pagination.page = 1
  loadMaterials()
}

function goRequest() {
  router.push({ name: 'AppMaterialRequests' })
}

onMounted(() => {
  // 有默认学段时，自动过滤
  if (session.defaultEducationLevel) {
    filters.education_level = session.defaultEducationLevel
  }
  loadMaterials()
})

function dedupeCategories(list) {
  const seen = new Set()
  const out = []
  for (const c of list) {
    if (!c || seen.has(c.id))
      continue
    seen.add(c.id)
    out.push({ ...c, name: (c.name || '').trim() })
  }
  return out
}

async function loadMaterials() {
  loading.value = true
  error.value = ''
  try {
    const result = await phpMaterialsApi.list({
      ...filters,
      page: pagination.page,
      page_size: pagination.pageSize,
    })
    const data = result.data || {}
    categories.value = dedupeCategories(data.categories || [])
    subjects.value = data.subjects || []
    pagination.total = Number(data.total) || 0
    access.value = data.access || null
    quota.value = (await platformApi.quotaStatus()).data || null
    materials.value = (data.materials || []).map((m) => {
      const cat = categories.value.find(c => c.id === m.category_id)
      return { ...m, category_name: cat?.name || '' }
    })
  }
  catch (err) { error.value = err.message || '资料加载失败' }
  finally { loading.value = false }
}

async function download(material) {
  downloading.value = material.id
  // 固定时长、自动消失，避免永久驻留堆叠
  window.$message?.info('正在准备专属水印文件，即将开始下载…', { duration: 4000 })
  try {
    const result = await phpMaterialsApi.token(material.id)
    const token = result.data?.download_token
    if (!token)
      throw new Error('下载授权失败')
    const url = phpMaterialsApi.downloadUrl(token)
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)

    if (isIOS) {
      // iOS Safari 会拦截隐藏 iframe, 只能整页打开让用户手动保存
      window.open(url, '_self')
      window.$message?.info('iOS Safari 会直接预览文件, 请在预览页点右上角分享 → 存储到文件 App', { duration: 6000 })
    }
    else {
      // 用隐藏 iframe 触发附件下载，停留在资料中心，不跳转白屏
      let iframe = document.getElementById('material-download-frame')
      if (!iframe) {
        iframe = document.createElement('iframe')
        iframe.id = 'material-download-frame'
        iframe.style.display = 'none'
        document.body.appendChild(iframe)
      }
      iframe.src = url
      window.$message?.success('已开始下载，请在浏览器下载列表查看进度', { duration: 5000 })
    }
  }
  catch (err) { window.$message?.error(err.message || '下载失败') }
  finally {
    downloading.value = null
  }
}

function levelLabel(level) {
  return level === 'senior' ? '高中' : '初中'
}
function extension(filename) {
  return String(filename || '文件').split('.').pop()?.toUpperCase().slice(0, 5) || '文件'
}
function formatSize(size) {
  let value = Number(size) || 0
  const units = ['B', 'KB', 'MB', 'GB']
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index += 1
  }
  return `${value.toFixed(index ? 1 : 0)} ${units[index]}`
}
</script>

<style scoped>
.page-card {
  min-height: 520px;
}
.filters {
  padding-bottom: 4px;
}
.summary {
  margin: 18px 0 14px;
}
.mt-16 {
  margin-top: 16px;
}
.material-card {
  height: 100%;
}
.material-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.material-title > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.material-description {
  min-height: 42px;
  color: var(--app-text-2);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.material-meta {
  margin-top: 16px;
}
.material-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 18px;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.empty {
  padding: 70px 0;
}
.pager {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>
