<template>
  <AppPage>
    <n-card title="社区管理" :bordered="false">
      <n-tabs v-model:value="activeTab" type="line" animated>
        <!-- ==================== 内容审核 ==================== -->
        <n-tab-pane name="content" tab="内容审核">
          <div class="toolbar">
            <n-space align="center" :size="12" wrap>
              <n-radio-group v-model:value="contentType" size="small" @update:value="onTypeChange">
                <n-radio-button value="posts">
                  帖子
                </n-radio-button>
                <n-radio-button value="comments">
                  回复
                </n-radio-button>
              </n-radio-group>
              <n-select
                v-model:value="contentFilters.status"
                :options="contentStatusOptions"
                style="width: 130px"
                @update:value="onFilterChange"
              />
              <n-select
                v-if="contentType === 'posts'"
                v-model:value="contentFilters.board"
                clearable
                filterable
                tag
                placeholder="全部板块"
                :options="boardOptions"
                style="width: 180px"
                @update:value="onFilterChange"
              />
              <n-input
                v-model:value="contentFilters.keyword"
                clearable
                placeholder="关键词：标题 / 内容 / 作者"
                style="width: 220px"
                @keyup.enter="onFilterChange"
              />
              <NButton @click="onFilterChange">
                查询
              </NButton>
              <NButton :loading="contentLoading" @click="loadContent">
                刷新
              </NButton>
            </n-space>
          </div>
          <div v-if="contentCountTags.length" class="count-tags">
            <NTag
              v-for="item in contentCountTags"
              :key="item.status"
              :type="item.type"
              size="small"
              :bordered="false"
              class="count-tag"
              @click="setStatusFilter(item.status)"
            >
              {{ item.label }} {{ item.count }}
            </NTag>
          </div>
          <n-data-table
            remote
            :columns="contentColumns"
            :data="contentList"
            :loading="contentLoading"
            :row-key="row => row.id"
            :pagination="contentPager"
            :scroll-x="1120"
            size="small"
          >
            <template #empty>
              <n-empty description="当前筛选条件下没有内容" />
            </template>
          </n-data-table>
        </n-tab-pane>

        <!-- ==================== 举报处理 ==================== -->
        <n-tab-pane name="reports" tab="举报处理">
          <div class="toolbar">
            <n-space align="center" :size="12" wrap>
              <n-select
                v-model:value="reportFilters.status"
                :options="reportStatusOptions"
                style="width: 130px"
                @update:value="onReportFilterChange"
              />
              <NButton :loading="reportLoading" @click="loadReports">
                刷新
              </NButton>
              <NTag v-if="reportPager.itemCount" size="small" :bordered="false">
                共 {{ reportPager.itemCount }} 条
              </NTag>
            </n-space>
          </div>
          <n-data-table
            remote
            :columns="reportColumns"
            :data="reportList"
            :loading="reportLoading"
            :row-key="row => row.id"
            :pagination="reportPager"
            :scroll-x="1280"
            size="small"
          >
            <template #empty>
              <n-empty description="当前筛选条件下没有举报" />
            </template>
          </n-data-table>
        </n-tab-pane>

        <!-- ==================== 社区数据 ==================== -->
        <n-tab-pane name="stats" tab="社区数据">
          <div class="toolbar">
            <n-space align="center" :size="12" wrap>
              <NButton :loading="statsLoading" @click="loadStats">
                刷新数据
              </NButton>
              <NTag v-if="statsLoadedAt" size="small" :bordered="false">
                更新于 {{ statsLoadedAt }}
              </NTag>
            </n-space>
          </div>

          <div class="stat-grid">
            <n-card
              v-for="card in statCards"
              :key="card.label"
              size="small"
              :bordered="false"
              class="stat-card"
            >
              <n-statistic :label="card.label" :value="card.value" />
            </n-card>
          </div>

          <n-card title="板块分布" size="small" :bordered="false" class="panel-card">
            <n-data-table
              :columns="boardColumns"
              :data="boardRows"
              :row-key="row => row.board || row.name"
              :pagination="false"
              :bordered="false"
              size="small"
            >
              <template #empty>
                <n-empty description="暂无板块数据" />
              </template>
            </n-data-table>
          </n-card>

          <n-card title="禁言用户" size="small" :bordered="false" class="panel-card">
            <n-form inline label-placement="left" :show-feedback="false">
              <n-form-item label="用户 ID">
                <n-input-number
                  v-model:value="muteForm.user_id"
                  :min="1"
                  :show-button="false"
                  placeholder="被禁言的用户 ID"
                  style="width: 160px"
                />
              </n-form-item>
              <n-form-item label="禁言天数">
                <n-input-number v-model:value="muteForm.days" :min="0" :max="3650" style="width: 130px" />
              </n-form-item>
              <n-form-item>
                <NButton type="primary" :loading="muteSaving" @click="submitMute">
                  执行
                </NButton>
              </n-form-item>
            </n-form>
            <div class="form-hint">
              天数填 0 表示解除禁言；禁言期间该用户无法在社区发帖或回复。
            </div>
          </n-card>
        </n-tab-pane>
      </n-tabs>
    </n-card>

    <!-- ==================== 内容审核弹窗 ==================== -->
    <n-modal
      v-model:show="showReview"
      preset="card"
      :title="reviewTitle"
      style="width: min(760px, 94vw)"
      :mask-closable="false"
    >
      <template v-if="detailRow">
        <div class="detail-head">
          <NTag :type="statusTagType(detailRow.status)" size="small">
            {{ statusLabel(detailRow.status) }}
          </NTag>
          <NTag size="small" :bordered="false">
            {{ detailType === 'posts' ? '帖子' : '回复' }}
          </NTag>
          <NTag
            v-if="detailType === 'posts' && (detailRow.board_name || detailRow.board)"
            size="small"
            :bordered="false"
          >
            板块：{{ detailRow.board_name || detailRow.board }}
          </NTag>
          <span class="detail-meta">作者：{{ authorName(detailRow) }}（ID {{ detailRow.user_id }}）</span>
          <span class="detail-meta">{{ detailRow.created_at || '' }}</span>
        </div>
        <div v-if="detailType === 'posts' && detailRow.title" class="detail-title">
          {{ detailRow.title }}
        </div>

        <div class="detail-body">
          <div v-if="detailType === 'comments'" class="field-row">
            <span class="field-label">所属帖子</span>
            <div class="field-text">
              {{ detailRow.post_title || (detailRow.post_id ? `#${detailRow.post_id}` : '-') }}
            </div>
          </div>
          <div class="field-row">
            <span class="field-label">完整内容</span>
            <div class="field-text">
              {{ detailRow.content || '（无内容）' }}
            </div>
          </div>
          <div v-if="detailTags.length" class="field-row">
            <span class="field-label">标签</span>
            <div class="field-text">
              <n-space :size="6">
                <NTag v-for="tag in detailTags" :key="tag" size="small" :bordered="false">
                  {{ tag }}
                </NTag>
              </n-space>
            </div>
          </div>
          <div v-if="detailImages.length" class="field-row">
            <span class="field-label">图片</span>
            <div class="field-text image-grid">
              <n-image
                v-for="t in detailImages"
                :key="t"
                :src="communityApi.imageUrl(t)"
                width="120"
                object-fit="cover"
                class="detail-image"
              />
            </div>
          </div>
          <div class="field-row">
            <span class="field-label">互动数据</span>
            <div class="field-text">
              点赞 {{ detailRow.like_count || 0 }}
              <template v-if="detailType === 'posts'">
                · 回复 {{ detailRow.comment_count || 0 }} · 浏览 {{ detailRow.view_count || 0 }}
              </template>
            </div>
          </div>
          <div v-if="detailRow.review_note" class="field-row">
            <span class="field-label">上次备注</span>
            <div class="field-text">
              {{ detailRow.review_note }}
            </div>
          </div>
          <div v-if="canManagePostFlags" class="field-row">
            <span class="field-label">运营</span>
            <div class="field-text flag-row">
              <span class="flag-item">
                置顶
                <n-switch
                  :value="!!detailRow.is_pinned"
                  :loading="flagSaving"
                  @update:value="value => togglePostFlag('is_pinned', value)"
                />
              </span>
              <span class="flag-item">
                精选
                <n-switch
                  :value="!!detailRow.is_featured"
                  :loading="flagSaving"
                  @update:value="value => togglePostFlag('is_featured', value)"
                />
              </span>
            </div>
          </div>
        </div>

        <div class="review-block">
          <div class="field-label">
            审核备注
          </div>
          <n-input
            v-model:value="reviewNote"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-count
            placeholder="通过可留空；驳回必须填写原因"
          />
        </div>
      </template>
      <template #footer>
        <n-space justify="end">
          <NButton @click="showReview = false">
            关闭
          </NButton>
          <template v-if="detailRow">
            <NButton v-if="detailRow.status !== 'hidden'" :loading="reviewing" @click="reviewContent('hidden')">
              隐藏
            </NButton>
            <NButton v-if="detailRow.status !== 'rejected'" type="error" :loading="reviewing" @click="reviewContent('rejected')">
              驳回
            </NButton>
            <NButton v-if="detailRow.status !== 'approved'" type="primary" :loading="reviewing" @click="reviewContent('approved')">
              通过
            </NButton>
          </template>
        </n-space>
      </template>
    </n-modal>

    <!-- ==================== 举报处理弹窗 ==================== -->
    <n-modal
      v-model:show="showHandle"
      preset="card"
      :title="handleRow ? `处理举报 #${handleRow.id}` : '处理举报'"
      style="width: min(620px, 94vw)"
      :mask-closable="false"
    >
      <div v-if="handleRow">
        <n-descriptions bordered :column="1" size="small" label-placement="left">
          <n-descriptions-item label="举报人">
            {{ handleRow.reporter_name || `用户 ${handleRow.reporter_id}` }}
          </n-descriptions-item>
          <n-descriptions-item label="举报目标">
            {{ targetTypeLabel(handleRow.target_type) }} #{{ handleRow.target_id }}
          </n-descriptions-item>
          <n-descriptions-item label="举报原因">
            {{ reasonLabel(handleRow.reason) }}
          </n-descriptions-item>
          <n-descriptions-item label="补充说明">
            {{ handleRow.detail || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="目标摘要">
            <template v-if="handleRow.target">
              <NTag
                size="small"
                :type="statusTagType(handleRow.target.status)"
                :bordered="false"
                style="margin-right: 6px"
              >
                {{ statusLabel(handleRow.target.status) }}
              </NTag>
              <span>{{ handleRow.target.excerpt || '（无摘要）' }}</span>
            </template>
            <span v-else class="detail-meta">目标不存在或已删除</span>
          </n-descriptions-item>
          <n-descriptions-item label="举报时间">
            {{ handleRow.created_at }}
          </n-descriptions-item>
          <n-descriptions-item v-if="handleRow.handled_at" label="处理时间">
            {{ handleRow.handled_at }}
          </n-descriptions-item>
          <n-descriptions-item v-if="handleRow.resolution_note" label="处理备注">
            {{ handleRow.resolution_note }}
          </n-descriptions-item>
        </n-descriptions>

        <template v-if="handleRow.status === 'open'">
          <n-form label-placement="top" style="margin-top: 16px">
            <n-form-item label="处理方式" required>
              <n-radio-group v-model:value="handleForm.decision">
                <n-space vertical :size="6">
                  <n-radio value="dismiss">
                    驳回举报（目标内容保持不变）
                  </n-radio>
                  <n-radio value="resolve">
                    已处理（仅标记举报为已处理）
                  </n-radio>
                  <n-radio value="hide_target">
                    隐藏目标内容
                  </n-radio>
                  <n-radio value="delete_target">
                    删除目标内容
                  </n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
            <n-form-item label="处理备注">
              <n-input
                v-model:value="handleForm.note"
                type="textarea"
                :rows="3"
                maxlength="200"
                show-count
                placeholder="可选：说明处理依据，会记录在举报记录中"
              />
            </n-form-item>
          </n-form>
          <n-alert v-if="handleForm.decision === 'delete_target'" type="warning" :show-icon="false">
            删除后目标内容不可恢复，请确认后再提交。
          </n-alert>
        </template>
        <n-alert v-else type="info" :show-icon="false" style="margin-top: 16px">
          该举报已处理，仅可查看记录。
        </n-alert>
      </div>
      <template #footer>
        <n-space justify="end">
          <NButton @click="showHandle = false">
            关闭
          </NButton>
          <NButton
            v-if="handleRow && handleRow.status === 'open'"
            type="primary"
            :loading="handling"
            @click="submitHandle"
          >
            提交处理
          </NButton>
        </n-space>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NProgress, NTag } from 'naive-ui'
import { computed, h, onMounted, reactive, ref, watch } from 'vue'
import { communityApi } from '@/api/community'

// ==================== 通用映射 ====================
const CONTENT_STATUS_META = {
  pending: { label: '待审核', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '未通过', type: 'error' },
  hidden: { label: '已隐藏', type: 'default' },
}

const REPORT_STATUS_META = {
  open: { label: '待处理', type: 'warning' },
  resolved: { label: '已处理', type: 'success' },
  dismissed: { label: '已驳回', type: 'default' },
}

const REPORT_REASON_META = {
  spam: '垃圾广告',
  abuse: '辱骂攻击',
  harassment: '骚扰他人',
  porn: '色情低俗',
  pornographic: '色情低俗',
  illegal: '违法违规',
  politics: '政治敏感',
  privacy: '侵犯隐私',
  copyright: '侵权抄袭',
  misinformation: '虚假信息',
  other: '其他',
}

const TARGET_TYPE_META = {
  post: '帖子',
  comment: '回复',
  community_post: '帖子',
  community_comment: '回复',
  user: '用户',
}

function statusLabel(status) {
  return CONTENT_STATUS_META[status]?.label || status || '-'
}

function statusTagType(status) {
  return CONTENT_STATUS_META[status]?.type || 'default'
}

function reportStatusLabel(status) {
  return REPORT_STATUS_META[status]?.label || status || '-'
}

function reportStatusTagType(status) {
  return REPORT_STATUS_META[status]?.type || 'default'
}

function reasonLabel(reason) {
  return REPORT_REASON_META[reason] || reason || '-'
}

function targetTypeLabel(type) {
  return TARGET_TYPE_META[type] || type || '-'
}

function authorName(row) {
  return row?.nickname || row?.username || (row?.user_id ? `用户 ${row.user_id}` : '-')
}

// 后端计数可能是平铺数字，也可能是 { count } 之类的对象，统一取数
function countOf(source, key) {
  if (!source || typeof source !== 'object')
    return 0
  const value = source[key]
  if (value === undefined || value === null)
    return 0
  if (typeof value === 'object')
    return Number(value.total ?? value.count ?? 0) || 0
  return Number(value) || 0
}

function excerpt(text, limit = 160) {
  const raw = String(text || '').replace(/\r\n/g, '\n')
  return raw.length > limit ? `${raw.slice(0, limit)}…` : raw
}

// ==================== 页签 ====================
const activeTab = ref('content')

// ==================== 内容审核 ====================
const contentType = ref('posts')
const contentLoading = ref(false)
const contentList = ref([])
const contentCounts = ref({})
const contentFilters = reactive({ status: 'pending', board: null, keyword: '' })

const contentStatusOptions = [
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '未通过', value: 'rejected' },
  { label: '已隐藏', value: 'hidden' },
  { label: '全部', value: 'all' },
]

const contentPager = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ itemCount }) => `共 ${itemCount} 条`,
  onChange: (page) => {
    contentPager.page = page
    loadContent()
  },
  onUpdatePageSize: (pageSize) => {
    contentPager.pageSize = pageSize
    contentPager.page = 1
    loadContent()
  },
})

const contentCountTags = computed(() => {
  const counts = contentCounts.value || {}
  return ['pending', 'approved', 'rejected', 'hidden']
    .map(status => ({
      status,
      label: statusLabel(status),
      type: statusTagType(status),
      count: countOf(counts, status),
    }))
    .filter(item => item.count > 0)
})

function authorCell(row) {
  const sub = []
  if (row.username && row.nickname && row.nickname !== row.username)
    sub.push(`@${row.username}`)
  if (row.user_id)
    sub.push(`ID ${row.user_id}`)
  return h('div', [
    h('div', { style: 'font-weight: 600' }, authorName(row)),
    sub.length
      ? h('div', { style: 'font-size: 12px; color: var(--n-text-color-3)' }, sub.join(' · '))
      : null,
  ].filter(Boolean))
}

function contentSummaryCell(row) {
  const text = row.title ? `${row.title}\n${row.content || ''}` : (row.content || '')
  return h(
    'div',
    { style: 'white-space: pre-wrap; word-break: break-word; line-height: 1.5' },
    excerpt(text) || '（无内容）',
  )
}

function boardCell(row) {
  const nodes = [h('div', row.board_name || row.board || '-')]
  const flags = []
  if (row.is_pinned)
    flags.push(h(NTag, { size: 'small', type: 'warning', bordered: false }, { default: () => '置顶' }))
  if (row.is_featured)
    flags.push(h(NTag, { size: 'small', type: 'success', bordered: false }, { default: () => '精选' }))
  if (flags.length)
    nodes.push(h('div', { style: 'display: flex; gap: 4px; margin-top: 2px' }, flags))
  return h('div', nodes)
}

const contentColumns = computed(() => {
  const isPost = contentType.value === 'posts'
  return [
    { title: 'ID', key: 'id', width: 64 },
    { title: '作者', key: 'author', width: 150, render: authorCell },
    isPost
      ? { title: '板块', key: 'board', width: 120, render: boardCell }
      : {
          title: '所属帖子',
          key: 'post_title',
          width: 180,
          ellipsis: { tooltip: true },
          render: row => row.post_title || (row.post_id ? `#${row.post_id}` : '-'),
        },
    { title: '内容摘要', key: 'content', minWidth: 260, render: contentSummaryCell },
    {
      title: '状态',
      key: 'status',
      width: 90,
      render: row => h(
        NTag,
        { size: 'small', type: statusTagType(row.status), bordered: false },
        { default: () => statusLabel(row.status) },
      ),
    },
    isPost
      ? {
          title: '点赞/回复',
          key: 'like_count',
          width: 100,
          render: row => `${row.like_count || 0} / ${row.comment_count || 0}`,
        }
      : {
          title: '点赞',
          key: 'like_count',
          width: 70,
          render: row => String(row.like_count || 0),
        },
    { title: '时间', key: 'created_at', width: 160 },
    {
      title: '操作',
      key: 'actions',
      width: 88,
      render: row => h(
        NButton,
        {
          size: 'small',
          quaternary: true,
          type: row.status === 'pending' ? 'primary' : 'default',
          onClick: () => openReview(row),
        },
        { default: () => '审核' },
      ),
    },
  ]
})

async function loadContent() {
  contentLoading.value = true
  try {
    const res = await communityApi.adminList({
      type: contentType.value,
      status: contentFilters.status || 'all',
      board: contentType.value === 'posts' ? (contentFilters.board || '') : '',
      keyword: (contentFilters.keyword || '').trim(),
      page: contentPager.page,
      page_size: contentPager.pageSize,
    })
    const data = res.data || {}
    contentList.value = data.items || []
    contentPager.itemCount = Number(data.total) || 0
    contentCounts.value = data.counts || {}
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    contentLoading.value = false
  }
}

function onTypeChange() {
  contentFilters.board = null
  contentPager.page = 1
  loadContent()
}

function onFilterChange() {
  contentPager.page = 1
  loadContent()
}

function setStatusFilter(status) {
  contentFilters.status = status
  contentPager.page = 1
  loadContent()
}

// ==================== 审核详情 ====================
const showReview = ref(false)
const detailRow = ref(null)
const detailType = ref('posts')
const reviewNote = ref('')
const reviewing = ref(false)
const flagSaving = ref(false)

const reviewTitle = computed(() => {
  const row = detailRow.value
  if (!row)
    return '审核详情'
  return `${detailType.value === 'posts' ? '帖子' : '回复'}审核 #${row.id}`
})

const detailTags = computed(() => {
  const tags = detailRow.value?.tags
  if (!Array.isArray(tags))
    return []
  return tags
    .map(tag => (tag && typeof tag === 'object' ? (tag.name || tag.label || String(tag.id ?? '')) : String(tag)))
    .filter(Boolean)
})

const detailImages = computed(() => {
  const images = detailRow.value?.images
  return Array.isArray(images) ? images.filter(Boolean) : []
})

const canManagePostFlags = computed(() => detailType.value === 'posts' && detailRow.value?.status === 'approved')

function openReview(row) {
  detailRow.value = row
  detailType.value = contentType.value
  reviewNote.value = ''
  showReview.value = true
}

async function reviewContent(status) {
  const row = detailRow.value
  if (!row)
    return
  if (status === 'rejected' && !reviewNote.value.trim()) {
    $message.warning('驳回时必须填写审核备注')
    return
  }
  reviewing.value = true
  try {
    await communityApi.adminReview({
      type: detailType.value === 'posts' ? 'post' : 'comment',
      id: row.id,
      status,
      note: reviewNote.value.trim(),
    })
    $message.success({ approved: '已通过审核', rejected: '已驳回', hidden: '已隐藏' }[status] || '已处理')
    showReview.value = false
    await loadContent()
    loadStats()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    reviewing.value = false
  }
}

async function togglePostFlag(field, value) {
  const row = detailRow.value
  if (!row)
    return
  const payload = {
    id: row.id,
    is_pinned: field === 'is_pinned' ? !!value : !!row.is_pinned,
    is_featured: field === 'is_featured' ? !!value : !!row.is_featured,
  }
  flagSaving.value = true
  try {
    await communityApi.adminPostSet(payload)
    row.is_pinned = payload.is_pinned
    row.is_featured = payload.is_featured
    $message.success('置顶 / 精选状态已更新')
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    flagSaving.value = false
  }
}

// ==================== 举报处理 ====================
const reportLoading = ref(false)
const reportList = ref([])
const reportFilters = reactive({ status: 'open' })

const reportStatusOptions = [
  { label: '待处理', value: 'open' },
  { label: '已处理', value: 'resolved' },
  { label: '已驳回', value: 'dismissed' },
  { label: '全部', value: 'all' },
]

const reportPager = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ itemCount }) => `共 ${itemCount} 条`,
  onChange: (page) => {
    reportPager.page = page
    loadReports()
  },
  onUpdatePageSize: (pageSize) => {
    reportPager.pageSize = pageSize
    reportPager.page = 1
    loadReports()
  },
})

function reportTargetCell(row) {
  if (!row.target) {
    return h('span', { style: 'color: var(--n-text-color-3)' }, '目标不存在或已删除')
  }
  return h('div', [
    h(
      NTag,
      { size: 'small', type: statusTagType(row.target.status), bordered: false },
      { default: () => statusLabel(row.target.status) },
    ),
    h('span', { style: 'margin-left: 6px' }, row.target.excerpt || '（无摘要）'),
  ])
}

const reportColumns = [
  { title: 'ID', key: 'id', width: 64 },
  {
    title: '举报人',
    key: 'reporter_name',
    width: 120,
    render: row => row.reporter_name || `用户 ${row.reporter_id}`,
  },
  {
    title: '目标',
    key: 'target',
    width: 120,
    render: row => `${targetTypeLabel(row.target_type)} #${row.target_id}`,
  },
  { title: '目标摘要', key: 'target_excerpt', minWidth: 220, render: reportTargetCell },
  { title: '原因', key: 'reason', width: 110, render: row => reasonLabel(row.reason) },
  {
    title: '补充说明',
    key: 'detail',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: row => row.detail || '-',
  },
  { title: '时间', key: 'created_at', width: 160 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row => h(
      NTag,
      { size: 'small', type: reportStatusTagType(row.status), bordered: false },
      { default: () => reportStatusLabel(row.status) },
    ),
  },
  {
    title: '操作',
    key: 'actions',
    width: 88,
    render: row => h(
      NButton,
      {
        size: 'small',
        quaternary: true,
        type: row.status === 'open' ? 'primary' : 'default',
        onClick: () => openHandle(row),
      },
      { default: () => (row.status === 'open' ? '处理' : '查看') },
    ),
  },
]

async function loadReports() {
  reportLoading.value = true
  try {
    const res = await communityApi.adminReports({
      status: reportFilters.status || 'open',
      page: reportPager.page,
      page_size: reportPager.pageSize,
    })
    const data = res.data || {}
    reportList.value = data.items || []
    reportPager.itemCount = Number(data.total) || 0
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    reportLoading.value = false
  }
}

function onReportFilterChange() {
  reportPager.page = 1
  loadReports()
}

// ==================== 举报处理弹窗 ====================
const showHandle = ref(false)
const handleRow = ref(null)
const handling = ref(false)
const handleForm = reactive({ decision: 'resolve', note: '' })

function openHandle(row) {
  handleRow.value = row
  handleForm.decision = 'resolve'
  handleForm.note = ''
  showHandle.value = true
}

async function submitHandle() {
  const row = handleRow.value
  if (!row)
    return
  handling.value = true
  try {
    await communityApi.adminReportHandle({
      id: row.id,
      decision: handleForm.decision,
      note: handleForm.note.trim(),
    })
    $message.success('举报已处理')
    showHandle.value = false
    await loadReports()
    loadStats()
    if (handleForm.decision === 'hide_target' || handleForm.decision === 'delete_target')
      loadContent()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    handling.value = false
  }
}

// ==================== 社区数据 ====================
const stats = ref(null)
const statsLoading = ref(false)
const statsLoadedAt = ref('')
const muteSaving = ref(false)
const muteForm = reactive({ user_id: null, days: 7 })

const boardRows = computed(() => (Array.isArray(stats.value?.boards) ? stats.value.boards : []))

const boardOptions = computed(() => boardRows.value
  .filter(item => item && item.board)
  .map(item => ({
    label: `${item.name || item.board}${item.count !== undefined ? `（${item.count}）` : ''}`,
    value: item.board,
  })))

const boardColumns = [
  { title: '板块标识', key: 'board', width: 180 },
  { title: '板块名称', key: 'name', minWidth: 160, render: row => row.name || row.board || '-' },
  {
    title: '帖子数',
    key: 'count',
    width: 220,
    render: (row) => {
      const counts = boardRows.value.map(item => Number(item.count) || 0)
      const max = Math.max(1, ...counts)
      const count = Number(row.count) || 0
      return h('div', { style: 'display: flex; align-items: center; gap: 8px' }, [
        h(NProgress, {
          type: 'line',
          percentage: Math.round((count / max) * 100),
          showIndicator: false,
          height: 8,
          style: 'flex: 1',
        }),
        h('span', { style: 'width: 48px; text-align: right' }, String(count)),
      ])
    },
  },
]

function statCount(group, status) {
  const counts = stats.value?.counts
  if (!counts)
    return 0
  const node = counts[group]
  if (node && typeof node === 'object')
    return countOf(node, status)
  return countOf(counts, status)
}

const statCards = computed(() => [
  { label: '待审帖子', value: statCount('posts', 'pending') },
  { label: '待审回复', value: statCount('comments', 'pending') },
  { label: '未处理举报', value: Number(stats.value?.open_reports) || 0 },
  { label: '禁言用户', value: Number(stats.value?.muted_users) || 0 },
  { label: '24h 新帖', value: Number(stats.value?.posts_24h) || 0 },
])

async function loadStats() {
  statsLoading.value = true
  try {
    const res = await communityApi.adminStats()
    stats.value = res.data || {}
    statsLoadedAt.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    statsLoading.value = false
  }
}

async function submitMute() {
  if (!muteForm.user_id) {
    $message.warning('请输入用户 ID')
    return
  }
  const days = Number(muteForm.days) || 0
  muteSaving.value = true
  try {
    await communityApi.adminMute({ user_id: muteForm.user_id, days })
    $message.success(days > 0 ? `已禁言 ${days} 天` : '已解除禁言')
    await loadStats()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    muteSaving.value = false
  }
}

// ==================== 页签切换与初始化 ====================
watch(activeTab, (tab) => {
  if (tab === 'reports')
    loadReports()
  else if (tab === 'stats')
    loadStats()
})

onMounted(() => {
  loadContent()
  loadStats()
})
</script>

<style scoped>
.toolbar {
  margin-bottom: 12px;
}

.count-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.count-tag {
  cursor: pointer;
}

.detail-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-meta {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.detail-title {
  margin: 10px 0 4px;
  font-size: 15px;
  font-weight: 600;
  word-break: break-word;
}

.detail-body {
  margin-top: 12px;
  border-top: 1px solid var(--n-divider-color);
  padding-top: 12px;
}

.field-row {
  display: flex;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--n-divider-color);
}

.field-row:last-child {
  border-bottom: none;
}

.field-label {
  flex: none;
  width: 64px;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.field-text {
  flex: 1;
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.65;
}

.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-image {
  border-radius: 6px;
  overflow: hidden;
}

.flag-row {
  display: flex;
  gap: 24px;
}

.flag-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.review-block {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.stat-card {
  background: var(--n-action-color);
}

.panel-card {
  margin-bottom: 12px;
}

.form-hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
