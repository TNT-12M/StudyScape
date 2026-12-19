<template>
  <AppPage>
    <n-card title="审核中心" :bordered="false">
      <n-tabs v-model:value="activeTab" type="line" animated>
        <!-- ==================== 审核队列 ==================== -->
        <n-tab-pane name="queue" tab="审核队列">
          <div class="toolbar">
            <NSpace align="center" :size="12" wrap>
              <n-select
                v-model:value="queueFilters.status"
                :options="statusOptions"
                style="width: 150px"
                @update:value="loadQueue"
              />
              <n-select
                v-model:value="queueFilters.entityType"
                :options="entityTypeOptions"
                style="width: 150px"
                @update:value="loadQueue"
              />
              <NButton :loading="queueLoading" @click="loadQueue">
                刷新
              </NButton>
              <NTag v-if="queueCounts.pending" type="warning" size="small" :bordered="false">
                待审核 {{ queueCounts.pending }}
              </NTag>
              <NTag v-if="queueCounts.approved" type="success" size="small" :bordered="false">
                已通过 {{ queueCounts.approved }}
              </NTag>
              <NTag v-if="queueCounts.rejected" type="error" size="small" :bordered="false">
                已驳回 {{ queueCounts.rejected }}
              </NTag>
            </NSpace>
          </div>
          <n-data-table
            :columns="queueColumns"
            :data="queueList"
            :loading="queueLoading"
            :row-key="row => row.id"
            :pagination="{ pageSize: 10 }"
            :scroll-x="1000"
            size="small"
          />
          <n-empty v-if="!queueLoading && !queueList.length" description="当前筛选条件下没有审核项" class="empty-state" />
        </n-tab-pane>

        <!-- ==================== 题目标注 ==================== -->
        <n-tab-pane name="meta" tab="题目标注">
          <div class="toolbar">
            <NSpace align="center" :size="12">
              <n-input-number
                v-model:value="metaQuestionId"
                :min="1"
                :show-button="false"
                placeholder="输入题目 ID"
                style="width: 200px"
              />
              <NButton type="primary" :loading="metaLoading" @click="loadMeta">
                加载题目
              </NButton>
            </NSpace>
          </div>
          <n-empty v-if="!meta && !metaLoading" description="输入题目 ID 后加载题目元数据" class="empty-state" />
          <div v-else-if="meta" class="meta-panel">
            <n-descriptions bordered :column="2" size="small" label-placement="left">
              <n-descriptions-item label="题目 ID">
                {{ meta.id }}
              </n-descriptions-item>
              <n-descriptions-item label="科目">
                {{ meta.subject || '-' }}
              </n-descriptions-item>
              <n-descriptions-item v-if="meta.uploader" label="上传人">
                {{ meta.uploader }}
              </n-descriptions-item>
              <n-descriptions-item label="题干摘要" :span="2">
                <div class="excerpt">
                  {{ meta.content_excerpt || '（无题干）' }}
                </div>
              </n-descriptions-item>
            </n-descriptions>

            <n-form label-placement="left" label-width="110" class="meta-form">
              <n-form-item label="标签">
                <n-dynamic-tags v-model:value="metaTags" />
              </n-form-item>
              <n-form-item v-if="tagSuggestions.length" label="可选标签">
                <NSpace :size="[6, 8]">
                  <NTag
                    v-for="tag in tagSuggestions"
                    :key="tag.id"
                    size="small"
                    round
                    :bordered="false"
                    :type="tagKindTagType(tag.kind)"
                    class="suggest-tag"
                    @click="addMetaTag(tag.name)"
                  >
                    + {{ tag.name }}
                  </NTag>
                </NSpace>
              </n-form-item>
              <n-form-item label="备注">
                <n-input
                  v-model:value="metaForm.remark"
                  type="textarea"
                  :rows="3"
                  maxlength="1000"
                  show-count
                  placeholder="内部备注，不展示给学生"
                />
              </n-form-item>
              <n-grid :cols="2" :x-gap="16">
                <n-form-item-gi label="考频">
                  <n-input-number v-model:value="metaForm.frequency" :min="0" :max="100000" style="width: 100%" />
                </n-form-item-gi>
                <n-form-item-gi label="教材版本">
                  <n-input v-model:value="metaForm.textbook_version" placeholder="如：人教版" />
                </n-form-item-gi>
                <n-form-item-gi label="教材单元">
                  <n-input v-model:value="metaForm.textbook_unit" placeholder="如：第一单元" />
                </n-form-item-gi>
                <n-form-item-gi label="教材章节">
                  <n-input v-model:value="metaForm.textbook_chapter" placeholder="如：有理数" />
                </n-form-item-gi>
              </n-grid>
            </n-form>
            <NSpace justify="end">
              <NButton type="primary" :loading="metaSaving" @click="saveMeta">
                保存标注
              </NButton>
            </NSpace>
          </div>
        </n-tab-pane>

        <!-- ==================== 标签管理 ==================== -->
        <n-tab-pane name="tags" tab="标签管理">
          <div class="toolbar">
            <NSpace>
              <NButton :loading="tagsLoading" @click="loadTags">
                刷新
              </NButton>
              <NButton type="primary" @click="openTagCreate">
                新建标签
              </NButton>
            </NSpace>
          </div>
          <n-data-table
            :columns="tagColumns"
            :data="tags"
            :loading="tagsLoading"
            :row-key="row => row.id"
            :pagination="{ pageSize: 10 }"
            size="small"
          />
          <n-empty v-if="!tagsLoading && !tags.length" description="暂无标签" class="empty-state" />
        </n-tab-pane>

        <!-- ==================== 教材单元 ==================== -->
        <n-tab-pane name="units" tab="教材单元">
          <div class="toolbar">
            <NSpace align="center" wrap>
              <n-select
                v-model:value="unitFilters.subject"
                clearable
                filterable
                placeholder="全部科目"
                :options="subjectOptions"
                style="width: 150px"
                @update:value="loadUnits"
              />
              <n-select
                v-model:value="unitFilters.educationLevel"
                clearable
                placeholder="全部学段"
                :options="levelOptions"
                style="width: 130px"
                @update:value="loadUnits"
              />
              <n-input
                v-model:value="unitFilters.textbookVersion"
                clearable
                placeholder="教材版本（如：人教版）"
                style="width: 220px"
                @keyup.enter="loadUnits"
              />
              <NButton @click="loadUnits">
                查询
              </NButton>
              <NButton type="primary" @click="openUnitCreate">
                新建教材单元
              </NButton>
            </NSpace>
          </div>
          <n-data-table
            :columns="unitColumns"
            :data="units"
            :loading="unitsLoading"
            :row-key="row => row.id"
            :pagination="{ pageSize: 10 }"
            :scroll-x="1100"
            size="small"
          />
          <n-empty v-if="!unitsLoading && !units.length" description="没有匹配的教材单元" class="empty-state" />
        </n-tab-pane>
      </n-tabs>
    </n-card>

    <!-- ==================== 审核详情弹窗 ==================== -->
    <n-modal
      v-model:show="showDetail"
      preset="card"
      :title="detailRow ? `审核详情 #${detailRow.id}` : '审核详情'"
      style="width: min(760px, 94vw)"
      :mask-closable="false"
    >
      <template v-if="detailRow">
        <div class="detail-head">
          <NTag :type="statusTagType(detailRow.status)" size="small">
            {{ statusLabel(detailRow.status) }}
          </NTag>
          <NTag size="small" :bordered="false">
            {{ entityTypeLabel(detailRow.entity_type) }}
          </NTag>
          <span class="detail-meta">{{ detailRow.created_at || '' }}</span>
          <span v-if="detailRow.submitter_name" class="detail-meta">上传人：{{ detailRow.submitter_name }}</span>
        </div>
        <div class="detail-title">
          {{ detailRow.title || '（无标题）' }}
        </div>

        <div v-if="detailRow.entity_type === 'question_upload'" class="detail-body">
          <div class="field-row">
            <span class="field-label">题干</span>
            <div class="field-text">
              {{ questionPayload.content || '（无题干）' }}
            </div>
          </div>
          <div v-if="questionPayload.options.length" class="field-row">
            <span class="field-label">选项</span>
            <div class="field-text">
              <div v-for="(opt, idx) in questionPayload.options" :key="idx" class="option-row">
                <span class="option-label">{{ opt.label }}</span>
                <span>{{ opt.text }}</span>
              </div>
            </div>
          </div>
          <div class="field-row">
            <span class="field-label">答案</span>
            <div class="field-text">
              {{ questionPayload.correct_answer || '-' }}
            </div>
          </div>
          <div v-if="questionPayload.explanation" class="field-row">
            <span class="field-label">解析</span>
            <div class="field-text">
              {{ questionPayload.explanation }}
            </div>
          </div>
          <div class="field-row">
            <span class="field-label">属性</span>
            <div class="field-text attr-row">
              <span>学段：{{ questionPayload.education_level }}</span>
              <span>科目：{{ questionPayload.subject }}</span>
              <span>题型：{{ questionPayload.question_type }}</span>
              <span class="attr-difficulty">
                难度：<n-rate :value="questionPayload.difficulty" readonly size="small" />
                <span class="detail-meta">{{ questionPayload.difficulty }} / 5</span>
              </span>
            </div>
          </div>
        </div>
        <div v-else class="detail-body">
          <div class="field-row">
            <span class="field-label">提交内容</span>
            <pre class="json-block">{{ prettyPayload }}</pre>
          </div>
        </div>

        <div class="review-block">
          <div class="field-label">
            审核备注
          </div>
          <n-input
            v-if="detailRow.status === 'pending'"
            v-model:value="reviewNote"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-count
            placeholder="通过时可留空，驳回时必须填写原因"
          />
          <template v-else>
            <div class="review-note-readonly">
              {{ detailRow.review_note || '（无备注）' }}
            </div>
            <div v-if="detailRow.reviewer_name" class="detail-meta">
              审核人：{{ detailRow.reviewer_name }} · {{ detailRow.reviewed_at || '' }}
            </div>
          </template>
        </div>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showDetail = false">
            关闭
          </NButton>
          <template v-if="detailRow && detailRow.status === 'pending'">
            <NButton type="error" :loading="reviewing" @click="reviewItem('rejected')">
              驳回
            </NButton>
            <NButton type="primary" :loading="reviewing" @click="reviewItem('approved')">
              通过
            </NButton>
          </template>
        </NSpace>
      </template>
    </n-modal>

    <!-- ==================== 标签弹窗 ==================== -->
    <n-modal
      v-model:show="showTagModal"
      preset="card"
      :title="tagForm.id ? '编辑标签' : '新建标签'"
      style="width: min(480px, 94vw)"
      :mask-closable="false"
    >
      <n-form label-placement="top">
        <n-form-item label="标签名称" required>
          <n-input v-model:value="tagForm.name" maxlength="30" show-count placeholder="如：二次函数" />
        </n-form-item>
        <n-form-item label="科目">
          <n-select v-model:value="tagForm.subject" :options="subjectOptions" filterable tag placeholder="选择或输入科目" />
        </n-form-item>
        <n-form-item label="类型">
          <n-select v-model:value="tagForm.kind" :options="tagKindOptions" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTagModal = false">
            取消
          </NButton>
          <NButton type="primary" :loading="tagSaving" @click="saveTag">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <!-- ==================== 教材单元弹窗 ==================== -->
    <n-modal
      v-model:show="showUnitModal"
      preset="card"
      :title="unitForm.id ? '编辑教材单元' : '新建教材单元'"
      style="width: min(620px, 94vw)"
      :mask-closable="false"
    >
      <n-form label-placement="top">
        <n-grid :cols="2" :x-gap="16">
          <n-form-item-gi label="科目" required>
            <n-select v-model:value="unitForm.subject" :options="subjectOptions" filterable tag placeholder="选择或输入科目" />
          </n-form-item-gi>
          <n-form-item-gi label="学段" required>
            <n-select v-model:value="unitForm.education_level" :options="levelOptions" />
          </n-form-item-gi>
          <n-form-item-gi label="教材版本" required>
            <n-input v-model:value="unitForm.textbook_version" placeholder="如：人教版" />
          </n-form-item-gi>
          <n-form-item-gi label="册">
            <n-input v-model:value="unitForm.volume" placeholder="如：上册" />
          </n-form-item-gi>
          <n-form-item-gi label="单元">
            <n-input v-model:value="unitForm.unit" placeholder="如：第一单元" />
          </n-form-item-gi>
          <n-form-item-gi label="章节">
            <n-input v-model:value="unitForm.chapter" placeholder="如：有理数" />
          </n-form-item-gi>
          <n-form-item-gi label="排序">
            <n-input-number v-model:value="unitForm.sort_order" :min="0" :max="100000" style="width: 100%" />
          </n-form-item-gi>
        </n-grid>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showUnitModal = false">
            取消
          </NButton>
          <NButton type="primary" :loading="unitSaving" @click="saveUnit">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { computed, h, onMounted, reactive, ref, watch } from 'vue'
import { platformApi } from '@/api/platform'

// ==================== 通用映射 ====================
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const subjectOptions = ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治', '道德与法治', '科学', '信息技术']
  .map(value => ({ label: value, value }))

function levelLabel(level) {
  return { junior: '初中', senior: '高中' }[level] || level || '-'
}

function entityTypeLabel(type) {
  return { question_upload: '题目上传', material: '资料', wallpaper: '壁纸' }[type] || type || '-'
}

function statusLabel(status) {
  return { pending: '待审核', approved: '已通过', rejected: '已驳回' }[status] || status || '-'
}

function statusTagType(status) {
  return { pending: 'warning', approved: 'success', rejected: 'error' }[status] || 'default'
}

function questionTypeLabel(type) {
  return {
    single: '单选题',
    multiple: '多选题',
    judge: '判断题',
    fill: '填空题',
    multi_fill: '多空填空题',
    short: '简答题',
  }[type] || type || '-'
}

function tagKindLabel(kind) {
  return { knowledge: '知识点', type: '题型', exam: '考试' }[kind] || kind || '-'
}

function tagKindTagType(kind) {
  return { knowledge: 'info', type: 'success', exam: 'warning' }[kind] || 'default'
}

// 弹窗表单类确认：返回 true 表示用户点了确认
function confirmAction(content, positiveText = '确定') {
  return new Promise((resolve) => {
    $dialog.warning({
      title: '请确认',
      content,
      positiveText,
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      onClose: () => resolve(false),
    })
  })
}

// 提交内容可能是 HTML 富文本，审核详情里转成可读纯文本
function stripHtml(value) {
  const source = String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
  if (!source.trim())
    return ''
  if (!/<[a-z][\s\S]*>/i.test(source))
    return source.trim()
  // DOMParser 生成惰性文档：不执行脚本、不触发 onerror 等事件
  const doc = new DOMParser().parseFromString(source, 'text/html')
  doc.querySelectorAll('script, style').forEach(node => node.remove())
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

function optionText(item) {
  if (item && typeof item === 'object')
    return String(item.text ?? item.content ?? item.label ?? JSON.stringify(item))
  return String(item ?? '')
}

function parseOptions(raw) {
  let value = raw
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text)
      return []
    try {
      value = JSON.parse(text)
    }
    catch {
      return text.split(/\r?\n+/).filter(line => line.trim()).map((line, idx) => ({
        label: String.fromCharCode(65 + idx),
        text: line.replace(/^[A-Z][.、:：)]\s*/, '').trim(),
      }))
    }
  }
  if (Array.isArray(value))
    return value.map((item, idx) => ({ label: String.fromCharCode(65 + idx), text: optionText(item) }))
  if (value && typeof value === 'object')
    return Object.entries(value).map(([key, item]) => ({ label: key, text: optionText(item) }))
  return []
}

// ==================== 审核队列 ====================
const activeTab = ref('queue')
const queueLoading = ref(false)
const queueList = ref([])
const queueCounts = ref({})
const queueFilters = reactive({ status: 'pending', entityType: '' })

const statusOptions = [
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已驳回', value: 'rejected' },
  { label: '全部', value: 'all' },
]
const entityTypeOptions = [
  { label: '全部', value: '' },
  { label: '题目上传', value: 'question_upload' },
  { label: '资料', value: 'material' },
  { label: '壁纸', value: 'wallpaper' },
]

const queueColumns = computed(() => {
  const columns = [
    { title: 'ID', key: 'id', width: 70 },
    { title: '类型', key: 'entity_type', width: 100, render: row => entityTypeLabel(row.entity_type) },
    { title: '标题', key: 'title', minWidth: 220, ellipsis: { tooltip: true } },
  ]
  // 仅 root 会拿到 submitter_name，没有就不显示这一列
  if (queueList.value.some(row => row.submitter_name))
    columns.push({ title: '上传人', key: 'submitter_name', width: 120, render: row => row.submitter_name || '-' })
  columns.push(
    { title: '提交时间', key: 'created_at', width: 170 },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: row => h(NTag, { size: 'small', type: statusTagType(row.status), bordered: false }, { default: () => statusLabel(row.status) }),
    },
    {
      title: '操作',
      key: 'actions',
      width: 110,
      render: row => h(
        NButton,
        { size: 'small', type: row.status === 'pending' ? 'primary' : 'default', quaternary: true, onClick: () => openDetail(row) },
        { default: () => row.status === 'pending' ? '查看/审核' : '查看' },
      ),
    },
  )
  return columns
})

async function loadQueue() {
  queueLoading.value = true
  try {
    const res = await platformApi.adminAuditList({
      status: queueFilters.status || 'pending',
      entity_type: queueFilters.entityType || '',
    })
    queueList.value = res.data?.list || []
    queueCounts.value = res.data?.counts || {}
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    queueLoading.value = false
  }
}

// ==================== 审核详情 ====================
const showDetail = ref(false)
const detailRow = ref(null)
const reviewNote = ref('')
const reviewing = ref(false)

const questionPayload = computed(() => {
  const payload = detailRow.value?.payload_data || {}
  return {
    subject: payload.subject || '-',
    education_level: levelLabel(payload.education_level),
    question_type: questionTypeLabel(payload.question_type),
    content: stripHtml(payload.content),
    options: parseOptions(payload.options),
    correct_answer: payload.correct_answer || '',
    explanation: stripHtml(payload.explanation),
    difficulty: Math.max(0, Math.min(5, Number(payload.difficulty) || 0)),
  }
})

const prettyPayload = computed(() => {
  const data = detailRow.value?.payload_data
  if (data === null || data === undefined)
    return '（无提交内容）'
  if (typeof data === 'object' && !Array.isArray(data) && !Object.keys(data).length)
    return '（无提交内容）'
  try {
    return JSON.stringify(data, null, 2)
  }
  catch {
    return String(data)
  }
})

function openDetail(row) {
  detailRow.value = row
  reviewNote.value = ''
  showDetail.value = true
}

async function reviewItem(status) {
  if (!detailRow.value)
    return
  if (status === 'rejected' && !reviewNote.value.trim()) {
    $message.warning('驳回时请填写审核备注')
    return
  }
  reviewing.value = true
  try {
    await platformApi.adminAuditReview({ id: detailRow.value.id, status, note: reviewNote.value.trim() })
    $message.success(status === 'approved' ? '已通过审核' : '已驳回')
    showDetail.value = false
    await loadQueue()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    reviewing.value = false
  }
}

// 标签数据：题目标注（可选标签）与标签管理共用
const tags = ref([])

// ==================== 题目标注 ====================
const metaQuestionId = ref(null)
const metaLoading = ref(false)
const metaSaving = ref(false)
const meta = ref(null)
const metaTags = ref([])
const metaForm = reactive({
  remark: '',
  frequency: 0,
  textbook_version: '',
  textbook_unit: '',
  textbook_chapter: '',
})

const tagSuggestions = computed(() => {
  const picked = new Set(metaTags.value)
  const subject = meta.value?.subject || ''
  return tags.value
    .filter(item => !picked.has(item.name) && (!subject || !item.subject || item.subject === subject))
    .slice(0, 30)
})

function addMetaTag(name) {
  if (name && !metaTags.value.includes(name))
    metaTags.value.push(name)
}

async function loadMeta() {
  const id = Number(metaQuestionId.value)
  if (!id) {
    $message.warning('请输入题目 ID')
    return
  }
  metaLoading.value = true
  try {
    const res = await platformApi.adminQuestionMetaGet(id)
    const question = res.data?.question || null
    if (!question) {
      meta.value = null
      $message.warning('题目不存在')
      return
    }
    meta.value = question
    metaTags.value = (question.tags || []).map(item => item.name)
    metaForm.remark = question.remark || ''
    metaForm.frequency = Number(question.frequency) || 0
    metaForm.textbook_version = question.textbook_version || ''
    metaForm.textbook_unit = question.textbook_unit || ''
    metaForm.textbook_chapter = question.textbook_chapter || ''
  }
  catch (e) {
    meta.value = null
    $message.error(e.message || '请求失败')
  }
  finally {
    metaLoading.value = false
  }
}

async function saveMeta() {
  if (!meta.value)
    return
  metaSaving.value = true
  try {
    await platformApi.adminQuestionMetaSave({
      question_id: meta.value.id,
      remark: metaForm.remark,
      frequency: Number(metaForm.frequency) || 0,
      textbook_version: metaForm.textbook_version,
      textbook_unit: metaForm.textbook_unit,
      textbook_chapter: metaForm.textbook_chapter,
      tags: metaTags.value,
    })
    $message.success('题目元数据已保存')
    metaQuestionId.value = meta.value.id
    await loadMeta()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    metaSaving.value = false
  }
}

// ==================== 标签管理 ====================
const tagsLoading = ref(false)
const showTagModal = ref(false)
const tagSaving = ref(false)
const tagForm = reactive({ id: null, name: '', subject: '', kind: 'knowledge' })
const tagKindOptions = [
  { label: '知识点', value: 'knowledge' },
  { label: '题型', value: 'type' },
  { label: '考试', value: 'exam' },
]

const tagColumns = [
  { title: 'ID', key: 'id', width: 70 },
  { title: '标签名', key: 'name', minWidth: 180 },
  { title: '科目', key: 'subject', width: 110, render: row => row.subject || '-' },
  {
    title: '类型',
    key: 'kind',
    width: 100,
    render: row => h(NTag, { size: 'small', type: tagKindTagType(row.kind), bordered: false }, { default: () => tagKindLabel(row.kind) }),
  },
  { title: '使用次数', key: 'use_count', width: 100 },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => h(NSpace, { size: 4 }, {
      default: () => [
        h(NButton, { size: 'small', quaternary: true, onClick: () => openTagEdit(row) }, { default: () => '编辑' }),
        h(NButton, { size: 'small', type: 'error', quaternary: true, onClick: () => deleteTag(row) }, { default: () => '删除' }),
      ],
    }),
  },
]

async function loadTags() {
  tagsLoading.value = true
  try {
    const res = await platformApi.adminTagList()
    tags.value = res.data?.tags || []
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    tagsLoading.value = false
  }
}

function openTagCreate() {
  Object.assign(tagForm, { id: null, name: '', subject: '', kind: 'knowledge' })
  showTagModal.value = true
}

function openTagEdit(row) {
  Object.assign(tagForm, { id: row.id, name: row.name || '', subject: row.subject || '', kind: row.kind || 'knowledge' })
  showTagModal.value = true
}

async function saveTag() {
  if (!tagForm.name.trim()) {
    $message.warning('请填写标签名')
    return
  }
  tagSaving.value = true
  try {
    const payload = { name: tagForm.name.trim(), subject: (tagForm.subject || '').trim(), kind: tagForm.kind }
    if (tagForm.id)
      payload.id = tagForm.id
    await platformApi.adminTagSave(payload)
    $message.success('标签已保存')
    showTagModal.value = false
    await loadTags()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    tagSaving.value = false
  }
}

async function deleteTag(row) {
  const ok = await confirmAction(`确定删除标签「${row.name}」吗？该标签与题目的关联也会被移除。`, '删除')
  if (!ok)
    return
  try {
    await platformApi.adminTagDelete(row.id)
    $message.success('标签已删除')
    await loadTags()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
}

// ==================== 教材单元 ====================
const unitsLoading = ref(false)
const units = ref([])
const unitFilters = reactive({ subject: null, educationLevel: null, textbookVersion: '' })
const showUnitModal = ref(false)
const unitSaving = ref(false)
const unitForm = reactive({
  id: null,
  subject: '',
  education_level: 'junior',
  textbook_version: '',
  volume: '',
  unit: '',
  chapter: '',
  sort_order: 0,
})

const unitColumns = [
  { title: 'ID', key: 'id', width: 70 },
  { title: '科目', key: 'subject', width: 100 },
  { title: '学段', key: 'education_level', width: 80, render: row => levelLabel(row.education_level) },
  { title: '教材版本', key: 'textbook_version', width: 150 },
  { title: '册', key: 'volume', width: 90, render: row => row.volume || '-' },
  { title: '单元', key: 'unit', width: 130, render: row => row.unit || '-' },
  { title: '章节', key: 'chapter', minWidth: 180, render: row => row.chapter || '-' },
  { title: '排序', key: 'sort_order', width: 80 },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => h(NSpace, { size: 4 }, {
      default: () => [
        h(NButton, { size: 'small', quaternary: true, onClick: () => openUnitEdit(row) }, { default: () => '编辑' }),
        h(NButton, { size: 'small', type: 'error', quaternary: true, onClick: () => deleteUnit(row) }, { default: () => '删除' }),
      ],
    }),
  },
]

async function loadUnits() {
  unitsLoading.value = true
  try {
    const res = await platformApi.adminTextbookUnitList({
      subject: unitFilters.subject || '',
      education_level: unitFilters.educationLevel || '',
      textbook_version: unitFilters.textbookVersion || '',
    })
    units.value = res.data?.units || []
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    unitsLoading.value = false
  }
}

function openUnitCreate() {
  Object.assign(unitForm, {
    id: null,
    subject: unitFilters.subject || '',
    education_level: unitFilters.educationLevel || 'junior',
    textbook_version: unitFilters.textbookVersion || '',
    volume: '',
    unit: '',
    chapter: '',
    sort_order: 0,
  })
  showUnitModal.value = true
}

function openUnitEdit(row) {
  Object.assign(unitForm, {
    id: row.id,
    subject: row.subject || '',
    education_level: row.education_level || 'junior',
    textbook_version: row.textbook_version || '',
    volume: row.volume || '',
    unit: row.unit || '',
    chapter: row.chapter || '',
    sort_order: Number(row.sort_order) || 0,
  })
  showUnitModal.value = true
}

async function saveUnit() {
  const subject = (unitForm.subject || '').trim()
  const version = (unitForm.textbook_version || '').trim()
  if (!subject || !version) {
    $message.warning('科目和教材版本不能为空')
    return
  }
  unitSaving.value = true
  try {
    const payload = {
      subject,
      education_level: unitForm.education_level,
      textbook_version: version,
      volume: unitForm.volume,
      unit: unitForm.unit,
      chapter: unitForm.chapter,
      sort_order: Number(unitForm.sort_order) || 0,
    }
    if (unitForm.id)
      payload.id = unitForm.id
    await platformApi.adminTextbookUnitSave(payload)
    $message.success('教材单元已保存')
    showUnitModal.value = false
    await loadUnits()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    unitSaving.value = false
  }
}

async function deleteUnit(row) {
  const ok = await confirmAction(`确定删除「${row.subject} / ${row.textbook_version} / ${row.unit || row.chapter || row.id}」这个教材单元吗？`, '删除')
  if (!ok)
    return
  try {
    await platformApi.adminTextbookUnitDelete(row.id)
    $message.success('教材单元已删除')
    await loadUnits()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
}

// ==================== 页签切换与初始化 ====================
watch(activeTab, (tab) => {
  if (tab === 'queue')
    loadQueue()
  else if (tab === 'meta')
    loadTags()
  else if (tab === 'tags')
    loadTags()
  else if (tab === 'units')
    loadUnits()
})

onMounted(() => {
  loadQueue()
})
</script>

<style scoped>
.toolbar {
  margin-bottom: 12px;
}

.empty-state {
  margin-top: 16px;
}

.meta-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.meta-form {
  max-width: 760px;
}

.excerpt {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
}

.suggest-tag {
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
  width: 56px;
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

.option-row {
  display: flex;
  gap: 8px;
  padding: 2px 0;
}

.option-label {
  flex: none;
  width: 20px;
  font-weight: 600;
  color: var(--n-text-color-2);
}

.attr-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.attr-difficulty {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.json-block {
  margin: 0;
  padding: 10px 12px;
  max-height: 360px;
  overflow: auto;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  background: var(--n-action-color);
  border-radius: 6px;
}

.review-block {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.review-note-readonly {
  min-height: 32px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--n-action-color);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
