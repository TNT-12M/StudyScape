<template>
  <AppPage>
    <NSpace vertical size="large">
      <n-grid :cols="4" :x-gap="12" responsive="screen" item-responsive>
        <n-gi v-for="item in statCards" :key="item.label" span="4 s:2 m:1">
          <n-card size="small">
            <n-statistic :label="item.label" :value="item.value" />
          </n-card>
        </n-gi>
      </n-grid>
      <n-card title="题库筛选" segmented>
        <template #header-extra>
          <NSpace>
            <NButton @click="loadQuestions">
              刷新
            </NButton><NButton type="primary" @click="openCreate">
              新增题目
            </NButton><NButton type="info" @click="showImport = true">
              JSON / OCR 导入
            </NButton><NButton type="warning" @click="showSpecialImport = true">
              特殊题目上传
            </NButton>
          </NSpace>
        </template>
        <n-form inline label-placement="left">
          <n-form-item label="学段">
            <NSelect v-model:value="filters.education_level" clearable :options="levelOptions" style="width:130px" @update:value="reloadSubjects" />
          </n-form-item>
          <n-form-item label="科目">
            <NSelect v-model:value="filters.subject" clearable :options="subjectOptions" style="width:150px" />
          </n-form-item>
          <n-form-item label="题型">
            <NSelect v-model:value="filters.qtype" clearable :options="typeOptions" style="width:140px" />
          </n-form-item>
          <n-form-item label="质量">
            <NSelect v-model:value="filters.quality" clearable :options="qualityOptions" style="width:170px" @update:value="applyQualityFilter" />
          </n-form-item>
          <n-form-item label="关键词">
            <n-input v-model:value="filters.keyword" clearable placeholder="题干或解析" style="width:220px" @keyup.enter="loadQuestions" />
          </n-form-item>
          <n-form-item>
            <NButton type="primary" @click="loadQuestions">
              搜索
            </NButton>
          </n-form-item>
        </n-form>
      </n-card>
      <n-card title="题目列表" segmented>
        <template #header-extra>
          <NSpace>
            <NButton type="primary" quaternary :loading="scanning" @click="scanAllQuestions">
              一键质检所有题目
            </NButton>
            <NButton :disabled="!problemIdsOnPage.length" @click="selectProblemQuestions">
              选择本页问题题目
            </NButton>
            <NButton :disabled="!selectedIds.length" @click="bulkCategory">
              批量改分类
            </NButton><NButton :disabled="!selectedIds.length" @click="bulkSubject">
              批量改学科
            </NButton><NButton :disabled="!selectedIds.length" @click="bulkMove">
              批量移动学段
            </NButton><NButton type="error" :disabled="!selectedIds.length" @click="bulkDelete">
              批量删除
            </NButton>
          </NSpace>
        </template>
        <n-data-table v-model:checked-row-keys="selectedIds" :columns="columns" :data="questions" :row-key="row => Number(row.id)" :loading="loading" :pagination="pagination" :scroll-x="1550" remote :expanded-row-keys="expandedRowKeys" @update:expanded-row-keys="keys => expandedRowKeys = keys" @update:page="handlePageChange" @update:page-size="handlePageSizeChange">
          <template #expanded-row="{ row }">
            <div class="expanded-content">
              <div class="expanded-section">
                <div class="expanded-label">
                  题干
                </div>
                <div class="question-preview question-preview--inline" v-html="renderFullContent(row.content)" />
              </div>
              <div v-if="row.explanation" class="expanded-section">
                <div class="expanded-label">
                  解析
                </div>
                <div class="question-preview question-preview--inline" v-html="renderFullContent(row.explanation)" />
              </div>
            </div>
          </template>
        </n-data-table>
        <n-empty v-if="!loading && !questions.length" description="当前筛选条件下没有题目" />
      </n-card>
    </NSpace>

    <n-modal v-model:show="showEditor" preset="card" :title="editingId ? '编辑题目' : '新增题目'" style="width:min(760px, 94vw)">
      <n-form :model="form" :rules="rules" label-placement="left" label-width="100">
        <n-grid :cols="2" :x-gap="16">
          <n-form-item-gi label="科目" path="subject">
            <n-input v-model:value="form.subject" />
          </n-form-item-gi><n-form-item-gi label="学段" path="education_level">
            <NSelect v-model:value="form.education_level" :options="levelOptions" />
          </n-form-item-gi><n-form-item-gi label="分类">
            <NSelect v-model:value="form.category" :options="categoryOptions" />
          </n-form-item-gi><n-form-item-gi label="题型" path="question_type">
            <NSelect v-model:value="form.question_type" :options="typeOptions" @update:value="syncOptions" />
          </n-form-item-gi><n-form-item-gi label="难度">
            <n-rate v-model:value="form.difficulty" :count="5" />
          </n-form-item-gi><n-form-item-gi label="分值">
            <n-input-number v-model:value="form.points" :min="0" :step="0.5" />
          </n-form-item-gi>
        </n-grid>
        <n-form-item label="题干" path="content">
          <n-tabs v-model:value="contentMode" type="segment" size="small">
            <n-tab-pane name="preview" tab="预览">
              <div class="question-preview" v-html="previewContent" />
            </n-tab-pane>
            <n-tab-pane name="source" tab="编辑源码">
              <n-input v-model:value="form.content" type="textarea" :rows="8" placeholder="请输入题干文本或 HTML 内容" />
            </n-tab-pane>
          </n-tabs>
        </n-form-item>
        <n-form-item v-if="form.question_type !== 'fill'" label="选项">
          <div class="option-editor-list">
            <div v-for="(option, index) in form.options" :key="index" class="option-editor-row">
              <n-input
                v-if="editingOptionIndex === index"
                v-model:value="form.options[index]"
                type="textarea"
                autosize
                @blur="editingOptionIndex = -1"
              />
              <div v-else class="option-preview" @click="editingOptionIndex = index" v-html="renderFullContent(option)" />
              <NButton circle size="small" title="删除选项" @click="removeOption(index)">
                −
              </NButton>
              <NButton circle size="small" title="新增选项" @click="addOption(index + 1)">
                +
              </NButton>
            </div>
            <NButton size="small" @click="addOption(form.options.length)">
              增加选项
            </NButton>
          </div>
        </n-form-item>
        <n-form-item label="正确答案" path="correct_answer">
          <n-input v-model:value="form.correct_answer" placeholder="A / AB / 答案" />
        </n-form-item>
        <n-form-item label="解析">
          <n-input v-model:value="form.explanation" type="textarea" :rows="3" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showEditor = false">
            取消
          </NButton><NButton type="primary" :loading="saving" @click="saveQuestion">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-modal v-model:show="showImport" preset="card" title="JSON / OCR 导入" style="width:min(760px, 94vw)">
      <n-alert type="info" class="mb-16">
        支持题库 JSON、PaperCutter-VL 结构和答案 JSON。答案文件可在下方单独选择，导入时按题号匹配。
      </n-alert>
      <n-form label-placement="top">
        <n-form-item label="题库 JSON">
          <n-upload :show-file-list="false" accept=".json" @before-upload="readQuestionFile">
            <NButton>选择题库文件</NButton>
          </n-upload><n-input v-model:value="importForm.json_data" type="textarea" :rows="12" placeholder="粘贴 JSON 数据" class="mt-8" />
        </n-form-item><n-form-item label="答案 JSON（可选）">
          <n-upload :show-file-list="false" accept=".json" @before-upload="readAnswerFile">
            <NButton>选择答案文件</NButton>
          </n-upload>
        </n-form-item><n-grid :cols="3" :x-gap="12">
          <n-form-item-gi label="学段">
            <NSelect v-model:value="importForm.education_level" clearable :options="levelOptions" />
          </n-form-item-gi><n-form-item-gi label="科目覆盖">
            <n-input v-model:value="importForm.subject" />
          </n-form-item-gi><n-form-item-gi label="分类覆盖">
            <NSelect v-model:value="importForm.category" clearable :options="categoryOptions" />
          </n-form-item-gi>
        </n-grid>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showImport = false">
            取消
          </NButton><NButton type="primary" :loading="importing" @click="doImport">
            开始导入
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showSpecialImport" preset="card" title="特殊题目上传" style="width:min(680px, 94vw)"
      :mask-closable="!specialImporting" :close-on-esc="!specialImporting" :closable="!specialImporting"
    >
      <n-alert type="warning" class="mb-16">
        适用于包含 questions、stem_html 和 image_urls 的特殊题库 JSON。远程图片将自动下载、适度压缩并替换为服务器本地地址。
      </n-alert>
      <n-form label-placement="top">
        <n-form-item label="特殊题目 JSON">
          <n-upload :show-file-list="false" accept=".json,application/json" :disabled="specialImporting" @before-upload="readSpecialQuestionFile">
            <NButton :disabled="specialImporting">
              选择 JSON 文件
            </NButton>
          </n-upload>
          <div v-if="specialImportForm.fileName" class="file-summary">
            {{ specialImportForm.fileName }} · {{ specialImportForm.questionCount }} 道题 · {{ specialImportForm.imageCount }} 张图片
          </div>
        </n-form-item>
        <n-grid :cols="2" :x-gap="12">
          <n-form-item-gi label="学段覆盖（可选）">
            <NSelect v-model:value="specialImportForm.education_level" clearable :disabled="specialImporting" :options="levelOptions" placeholder="自动识别" />
          </n-form-item-gi>
          <n-form-item-gi label="科目覆盖（可选）">
            <n-input v-model:value="specialImportForm.subject" :disabled="specialImporting" placeholder="自动识别" />
          </n-form-item-gi>
        </n-grid>
      </n-form>
      <div v-if="specialImporting" class="special-import-progress">
        <div class="progress-stage">
          {{ specialImportProgress.message }}
        </div>
        <n-progress type="line" :percentage="specialImportProgress.percent" indicator-placement="inside" processing />
        <n-grid :cols="2" :x-gap="16" :y-gap="8" class="progress-stats">
          <n-gi>题目：{{ specialImportProgress.questions_processed }} / {{ specialImportProgress.question_total }}</n-gi>
          <n-gi>已导入：{{ specialImportProgress.inserted }}</n-gi>
          <n-gi>重复跳过：{{ specialImportProgress.skipped }}</n-gi>
          <n-gi>题目失败：{{ specialImportProgress.errors }}</n-gi>
          <n-gi>图片：{{ specialImportProgress.images_processed }} / {{ specialImportProgress.image_total }}</n-gi>
          <n-gi>图片未处理：{{ specialImagesRemaining }}</n-gi>
          <n-gi>新下载：{{ specialImportProgress.images_downloaded }}</n-gi>
          <n-gi>复用：{{ specialImportProgress.images_reused }}</n-gi>
          <n-gi>图片失败：{{ specialImportProgress.images_failed }}</n-gi>
        </n-grid>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton :disabled="specialImporting" @click="showSpecialImport = false">
            取消
          </NButton><NButton type="warning" :loading="specialImporting" :disabled="specialImporting" @click="doSpecialImport">
            下载图片并导入
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NSelect, NSpace, NTag } from 'naive-ui'
import { onBeforeUnmount } from 'vue'
import { phpQuestionsApi } from '@/api/php-modules'
import { renderRichText } from '@/views/user/components/question-utils'

const message = window.$message
const dialog = window.$dialog
const questions = ref([])
const selectedIds = ref([])
const expandedRowKeys = ref([])
const loading = ref(false)
const saving = ref(false)
const importing = ref(false)
const specialImporting = ref(false)
const scanning = ref(false)
const showEditor = ref(false)
const showImport = ref(false)
const showSpecialImport = ref(false)
const editingId = ref(null)
const editingOptionIndex = ref(-1)
const contentMode = ref('preview')
const stats = ref({ total: 0, by_subject: [], by_type: [] })
const filters = reactive({ education_level: '', subject: '', qtype: '', quality: '', keyword: '' })
const pagination = reactive({ page: 1, pageSize: 10, itemCount: 0, showSizePicker: true, pageSizes: [10, 20, 50] })
const subjects = ref([])
const form = reactive(defaultForm())
const importForm = reactive({ json_data: '', education_level: '', category: '', subject: '', answerData: null })
const specialImportForm = reactive({ json_data: '', fileName: '', questionCount: 0, imageCount: 0, education_level: '', subject: '' })
const specialImportProgress = reactive(defaultSpecialImportProgress())
let specialImportPollTimer = null
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const typeOptions = [{ label: '单选题', value: 'single' }, { label: '多选题', value: 'multiple' }, { label: '判断题', value: 'judge' }, { label: '填空题', value: 'fill' }, { label: '多空填空题', value: 'multi_fill' }, { label: '简答题', value: 'short' }]
const qualityOptions = [{ label: '有问题（瑕疵 + 坏题）', value: 'problem' }, { label: '正常', value: 'good' }, { label: '瑕疵', value: 'poor' }, { label: '坏题', value: 'trash' }]
const categoryOptions = typeOptions
const subjectOptions = computed(() => subjects.value.map(item => ({ label: item, value: item })))
const problemIdsOnPage = computed(() => questions.value.filter(item => item.quality === 'poor' || item.quality === 'trash').map(item => Number(item.id)))
const specialImagesRemaining = computed(() => Math.max(0, specialImportProgress.image_total - specialImportProgress.images_processed))
const statCards = computed(() => [{ label: '题目总数', value: stats.value.total || 0 }, { label: '科目数', value: stats.value.by_subject?.length || 0 }, { label: '题型数', value: stats.value.by_type?.length || 0 }, { label: '当前页', value: questions.value.length }])
const previewContent = computed(() => {
  const content = form.content || ''
  if (!content.trim())
    return '<span class="question-placeholder">暂无题干内容</span>'
  return renderRichText(content)
})
const rules = { subject: { required: true, message: '请输入科目' }, education_level: { required: true, message: '请选择学段' }, content: { required: true, message: '请输入题干' }, correct_answer: { required: true, message: '请输入答案' } }
const columns = [{ type: 'selection' }, { title: '展开', key: 'expand', width: 60, render: row => h(NButton, { size: 'small', quaternary: true, onClick: () => toggleExpand(row.id) }, { default: () => expandedRowKeys.value.includes(row.id) ? '收起' : '展开' }) }, { title: 'ID', key: 'id', width: 70 }, { title: '科目', key: 'subject', width: 100 }, { title: '学段', key: 'education_level', render: row => row.education_level === 'senior' ? '高中' : '初中', width: 80 }, { title: '题型', key: 'question_type', render: row => labelOf(row.question_type), width: 100 }, { title: '题干摘要', key: 'content', width: 500, render: row => h('span', { class: 'question-summary', title: plainSummary(row.content, 240) }, plainSummary(row.content, 120)) }, { title: '难度', key: 'difficulty', width: 75 }, { title: '分值', key: 'points', width: 70 }, { title: '质量', key: 'quality', width: 130, render: (row) => {
  const q = row.quality || 'good'
  const map = { good: { type: 'success', label: '✅ 正常' }, poor: { type: 'warning', label: '⚠️ 瑕疵' }, trash: { type: 'error', label: '❌ 坏题' } }
  const cfg = map[q] || map.good
  const flagLabels = {
    options_not_4_actual_3: '选项仅3个',
    options_not_4_actual_1: '选项仅1个',
    formula_missing: '疑似公式丢失',
    bracket_mismatch: '括号不配对',
    answer_empty: '答案为空',
    content_too_short: '题干过短',
    image_missing: '如图但无配图',
    content_empty: '题干为空',
    ocr_residual: 'OCR残留',
    option_too_short: '选项过短',
    option_broken: '选项残缺',
  }
  const flags = row.quality_flags || []
  const tooltip = flags.map(f => flagLabels[f] || f).join('、')
  return h(NTag, { size: 'small', type: cfg.type, round: false }, { default: () => cfg.label, title: tooltip })
} }, { title: '操作', key: 'actions', width: 200, render: row => h(NSpace, null, { default: () => [h(NButton, { size: 'small', onClick: () => openEdit(row.id) }, { default: () => '查看/编辑' }), h(NButton, { size: 'small', type: 'error', onClick: () => trashQuestion(row.id) }, { default: () => '移入回收站' })] }) }]

function defaultForm() {
  return { subject: '', education_level: 'junior', category: 'single', question_type: 'single', content: '', options: ['', '', '', ''], correct_answer: '', explanation: '', difficulty: 3, points: 1 }
}
function defaultSpecialImportProgress() {
  return { status: 'idle', stage: 'idle', question_total: 0, questions_processed: 0, inserted: 0, skipped: 0, errors: 0, image_total: 0, images_processed: 0, images_downloaded: 0, images_reused: 0, images_failed: 0, percent: 0, message: '准备开始导入', error_details: [] }
}
function labelOf(type) {
  return typeOptions.find(item => item.value === type)?.label || type || '-'
}
function toggleExpand(id) {
  const idx = expandedRowKeys.value.indexOf(id)
  if (idx >= 0)
    expandedRowKeys.value.splice(idx, 1)
  else expandedRowKeys.value.push(id)
}
function renderFullContent(value) {
  const content = String(value || '')
  if (!content.trim())
    return '<span style="color:var(--n-text-color-3)">暂无内容</span>'
  return renderRichText(content)
}
function plainSummary(value, limit = 120) {
  const source = String(value || '')
  const wrapper = document.createElement('div')
  if (/<[a-z][\s\S]*>/i.test(source))
    wrapper.innerHTML = source
  else wrapper.textContent = source
  wrapper.querySelectorAll('img, script, style, svg').forEach(node => node.remove())
  let text = (wrapper.textContent || wrapper.innerText || '').replace(/\s+/g, ' ').trim()
  // 简化 LaTeX 行内公式 $...$ 和 $$...$$，去掉 $ 符号和反斜杠命令前缀，只保留核心内容
  text = text.replace(/\$\$([^$]+)\$\$/g, (_, m) => `「${latexToPlain(m)}」`)
  text = text.replace(/\$([^$]+)\$/g, (_, m) => latexToPlain(m))
  return [...text].slice(0, limit).join('') + ([...text].length > limit ? '…' : '')
}
function latexToPlain(latex) {
  return latex
    .replace(/\\(?:mathrm|mathbf|mathit|text|rm|bf|it|sf|tt)\{([^}]*)\}/g, '$1')
    .replace(/\\sqrt\{([^}]*)\}/g, '√$1')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
    .replace(/\\circ/g, '°')
    .replace(/\\perp/g, '⊥')
    .replace(/\\parallel/g, '∥')
    .replace(/\\angle/g, '∠')
    .replace(/\\triangle/g, '△')
    .replace(/\\odot/g, '⊙')
    .replace(/\\oplus/g, '⊕')
    .replace(/\\otimes/g, '⊗')
    .replace(/\\pm/g, '±')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\ne/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\infty/g, '∞')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\\^/g, '^')
    .replace(/\\_/g, '_')
    .replace(/\\cdot/g, '·')
    .replace(/\\dots/g, '…')
    .replace(/\\cdots/g, '⋯')
    .replace(/\\ldots/g, '…')
    .replace(/\{/g, '')
    .replace(/\}/g, '')
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
function syncOptions(type) {
  editingOptionIndex.value = -1
  if (type === 'fill' || type === 'short') {
    form.options = []
  }
  else if (!form.options?.length) {
    form.options = ['', '', '', '']
  }
}
function addOption(index) {
  form.options.splice(index, 0, '')
  editingOptionIndex.value = index
}
function removeOption(index) {
  form.options.splice(index, 1)
  editingOptionIndex.value = -1
}
async function loadStats() {
  try {
    stats.value = (await phpQuestionsApi.stats()).data || stats.value
  }
  catch (error) {
    message.error(error.message)
  }
}
async function reloadSubjects() {
  try {
    subjects.value = (await phpQuestionsApi.subjects({ education_level: filters.education_level })).data?.subjects || []
  }
  catch (error) {
    message.error(error.message)
  }
  await loadQuestions()
}
async function loadQuestions() {
  loading.value = true
  try {
    const result = await phpQuestionsApi.list({ ...filters, page: pagination.page, page_size: pagination.pageSize, scope: 'manage_all' })
    const data = result.data || {}
    questions.value = data.items || []
    pagination.itemCount = Number(data.total) || 0
    subjects.value = data.subjects || subjects.value
  }
  catch (error) {
    message.error(error.message)
  }
  finally {
    loading.value = false
  }
}
function applyQualityFilter() {
  pagination.page = 1
  loadQuestions()
}
function handlePageChange(page) {
  pagination.page = page
  loadQuestions()
}
function handlePageSizeChange(size) {
  pagination.pageSize = size
  pagination.page = 1
  loadQuestions()
}
function openCreate() {
  Object.assign(form, defaultForm())
  editingId.value = null
  editingOptionIndex.value = -1
  contentMode.value = 'source'
  showEditor.value = true
}
async function openEdit(id) {
  try {
    const result = await phpQuestionsApi.get(id)
    const q = result.data.question
    Object.assign(form, {
      ...defaultForm(),
      ...q,
      options: Array.isArray(q.options) ? q.options.map(item => String(item).replace(/^[A-Z]\.\s*/, '')) : [],
    })
    editingId.value = id
    editingOptionIndex.value = -1
    contentMode.value = 'preview'
    showEditor.value = true
  }
  catch (error) {
    message.error(error.message)
  }
}
async function saveQuestion() {
  saving.value = true
  try {
    const payload = {
      ...form,
      id: editingId.value || undefined,
      options: JSON.stringify((form.question_type === 'fill' || form.question_type === 'short') ? [] : form.options.filter(Boolean)),
    }
    await (editingId.value ? phpQuestionsApi.update(payload) : phpQuestionsApi.add(payload))
    message.success('题目已保存')
    showEditor.value = false
    await Promise.all([loadQuestions(), loadStats()])
  }
  catch (error) {
    message.error(error.message)
  }
  finally {
    saving.value = false
  }
}
function trashQuestion(id) {
  const qid = Number(id)
  dialog.warning({
    title: '移入回收站',
    content: `将 ID ${qid} 的题目移入回收站（可恢复）。是否继续？`,
    positiveText: '移入',
    negativeText: '取消',
    positiveButtonProps: { type: 'warning' },
    onPositiveClick: () => {
      return phpQuestionsApi.qualityTrash({ question_id: qid, reason: 'admin_manual' })
        .then(() => {
          message.success('已移入回收站')
          Promise.all([loadQuestions(), loadStats()])
        })
        .catch((err) => {
          message.error(err.message || '操作失败')
          return false
        })
    },
  })
}
async function scanAllQuestions() {
  scanning.value = true
  const notice = message.loading('质检中，请稍候...', { duration: 0 })
  try {
    const r = await phpQuestionsApi.qualityScanAll()
    const s = r.data?.stats || {}
    notice.destroy()
    message.success(`质检完成：正常 ${s.good || 0} / 瑕疵 ${s.poor || 0} / 坏题 ${s.trash || 0}`, { duration: 5000 })
    await Promise.all([loadQuestions(), loadStats()])
  }
  catch (error) {
    notice.destroy()
    message.error(error.message || '质检失败')
  }
  finally {
    scanning.value = false
  }
}
function selectProblemQuestions() {
  selectedIds.value = [...new Set([...selectedIds.value.map(Number), ...problemIdsOnPage.value])]
  message.success(`已选择本页 ${problemIdsOnPage.value.length} 道问题题目`)
}
async function bulkCategory() {
  const category = await chooseValue('修改分类', categoryOptions)
  if (!category)
    return
  try {
    await phpQuestionsApi.bulkCategory({ ids: selectedIds.value, category })
    selectedIds.value = []
    message.success('批量修改成功')
    await loadQuestions()
  }
  catch (error) {
    message.error(error.message)
  }
}
async function bulkSubject() {
  // 确保科目下拉有值 (不依赖页面已加载的 subjects, 直接拉全量)
  if (!subjects.value.length) {
    try {
      const r = await phpQuestionsApi.subjects({})
      subjects.value = r.data?.subjects || []
    }
    catch { /* 忽略, 让 chooseValue 处理空选项 */ }
  }
  const subject = await chooseValue('修改学科', subjectOptions.value)
  if (!subject)
    return
  try {
    await phpQuestionsApi.bulkSubject({ ids: selectedIds.value, subject })
    selectedIds.value = []
    message.success('批量修改成功')
    await loadQuestions()
  }
  catch (error) {
    message.error(error.message)
  }
}
async function bulkMove() {
  const education_level = await chooseValue('移动到学段', levelOptions)
  if (!education_level)
    return
  try {
    await phpQuestionsApi.bulkMove({ ids: selectedIds.value, education_level })
    selectedIds.value = []
    message.success('批量移动成功')
    await loadQuestions()
  }
  catch (error) {
    message.error(error.message)
  }
}
function bulkDelete() {
  const ids = selectedIds.value.map(Number)
  if (!ids.length)
    return message.warning('请先选择要删除的题目')
  dialog.warning({
    title: '批量删除',
    content: `将删除选中的 ${ids.length} 道题目及关联记录，此操作不可撤销，确定继续吗？`,
    positiveText: '确认删除',
    negativeText: '取消',
    positiveButtonProps: { type: 'error' },
    onPositiveClick: () => {
      return phpQuestionsApi.bulkRemove({ ids })
        .then(() => {
          message.success(`成功删除 ${ids.length} 道题目`)
          selectedIds.value = []
          Promise.all([loadQuestions(), loadStats()])
        })
        .catch((err) => {
          message.error(err.message || '批量删除失败')
          return false // 保留对话框
        })
    },
  })
}
async function chooseValue(title, options) {
  let selected = ''
  const confirmed = await new Promise((resolve) => {
    dialog.create({
      title,
      content: () => h(NSelect, {
        'value': selected,
        options,
        'placeholder': '请选择',
        'onUpdate:value': (value) => {
          selected = value
        },
      }),
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
    })
  })
  return confirmed ? selected : ''
}
async function readQuestionFile({ file }) {
  importForm.json_data = await file.file.text()
  return false
}
async function readAnswerFile({ file }) {
  try {
    importForm.answerData = JSON.parse(await file.file.text())
    message.success('答案文件已读取')
  }
  catch {
    message.error('答案 JSON 格式错误')
  }
  return false
}
function mergeAnswers(data) {
  if (!importForm.answerData)
    return data
  const answers = Array.isArray(importForm.answerData) ? importForm.answerData : importForm.answerData.questions || []
  const map = Object.fromEntries(answers.map(item => [item.question_id ?? item.questionId ?? item.id, item.answer || item.correct_answer || '']))
  const list = Array.isArray(data) ? data : data.questions || []
  list.forEach((item) => {
    const id = item.question_id ?? item.questionId ?? item.id
    if (id != null && !item.answer && map[id])
      item.answer = map[id]
  })
  return Array.isArray(data) ? list : { ...data, questions: list }
}
async function doImport() {
  if (!importForm.json_data.trim())
    return message.warning('请先提供题库 JSON')
  importing.value = true
  try {
    let data = JSON.parse(importForm.json_data)
    data = mergeAnswers(data)
    const result = await phpQuestionsApi.importOcr({ json_data: JSON.stringify(data), education_level: importForm.education_level, category: importForm.category, subject: importForm.subject })
    message.success(result.message || '导入完成')
    showImport.value = false
    Object.assign(importForm, { json_data: '', education_level: '', category: '', subject: '', answerData: null })
    await Promise.all([loadQuestions(), loadStats()])
  }
  catch (error) {
    message.error(error.message || 'JSON 格式错误')
  }
  finally {
    importing.value = false
  }
}
async function readSpecialQuestionFile({ file }) {
  try {
    const json_data = await file.file.text()
    const data = JSON.parse(json_data)
    if (!Array.isArray(data.questions) || !data.questions.length)
      throw new Error('JSON 中没有可导入的 questions 数组')
    const imageCount = new Set(data.questions.flatMap(item => Array.isArray(item.image_urls) ? item.image_urls : [])).size
    Object.assign(specialImportForm, {
      json_data,
      fileName: file.name,
      questionCount: data.questions.length,
      imageCount,
      education_level: data.filters?.subject?.stage?.includes('高中') ? 'senior' : data.filters?.subject?.stage?.includes('初中') ? 'junior' : '',
      subject: String(data.filters?.subject?.name || '').replace(/^(小学|初中|高中)\s*[·・•-]\s*/, ''),
    })
    message.success('特殊题目文件解析成功')
  }
  catch (error) {
    Object.assign(specialImportForm, { json_data: '', fileName: '', questionCount: 0, imageCount: 0 })
    message.error(error.message || '特殊题目 JSON 格式错误')
  }
  return false
}
function stopSpecialImportPolling() {
  if (specialImportPollTimer) {
    clearTimeout(specialImportPollTimer)
    specialImportPollTimer = null
  }
}
function pollSpecialImportProgress(jobId) {
  stopSpecialImportPolling()
  const poll = async () => {
    if (!specialImporting.value)
      return
    try {
      const result = await phpQuestionsApi.specialImportProgress(jobId)
      if (result.progress)
        Object.assign(specialImportProgress, result.progress)
    }
    catch {
      // The import request remains authoritative; transient polling errors are retried.
    }
    if (specialImporting.value)
      specialImportPollTimer = setTimeout(poll, 500)
  }
  specialImportPollTimer = setTimeout(poll, 500)
}
function createSpecialImportJobId() {
  const webCrypto = globalThis.crypto
  if (typeof webCrypto?.randomUUID === 'function')
    return webCrypto.randomUUID()

  const bytes = new Uint8Array(16)
  if (typeof webCrypto?.getRandomValues === 'function') {
    webCrypto.getRandomValues(bytes)
  }
  else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  }

  bytes[6] = (bytes[6] & 0x0F) | 0x40
  bytes[8] = (bytes[8] & 0x3F) | 0x80
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
async function doSpecialImport() {
  if (!specialImportForm.json_data)
    return message.warning('请先选择特殊题目 JSON 文件')
  specialImporting.value = true
  Object.assign(specialImportProgress, defaultSpecialImportProgress(), {
    status: 'running',
    stage: 'initializing',
    question_total: specialImportForm.questionCount,
    image_total: specialImportForm.imageCount,
    percent: 1,
    message: '正在启动导入任务',
  })
  try {
    const jobId = createSpecialImportJobId()
    pollSpecialImportProgress(jobId)
    const result = await phpQuestionsApi.importSpecial({
      job_id: jobId,
      json_data: specialImportForm.json_data,
      education_level: specialImportForm.education_level,
      subject: specialImportForm.subject,
    })
    Object.assign(specialImportProgress, { status: 'completed', stage: 'completed', percent: 100, message: result.message || '特殊题目导入完成' })
    message.success(result.message || '特殊题目导入完成', { duration: 6000 })
    showSpecialImport.value = false
    Object.assign(specialImportForm, { json_data: '', fileName: '', questionCount: 0, imageCount: 0, education_level: '', subject: '' })
    await Promise.all([loadQuestions(), loadStats()])
  }
  catch (error) {
    const detail = error.legacy?.data?.errors?.[0]
    Object.assign(specialImportProgress, { status: 'failed', stage: 'failed', message: detail || error.message || '特殊题目导入失败' })
    message.error(detail || error.message || '特殊题目导入失败', { duration: 8000 })
  }
  finally {
    specialImporting.value = false
    stopSpecialImportPolling()
  }
}
onBeforeUnmount(stopSpecialImportPolling)
onMounted(async () => {
  await Promise.all([loadStats(), reloadSubjects()])
  await loadQuestions()
})
</script>

<style scoped>
.mb-16 {
  margin-bottom: 16px;
}
.mt-8 {
  margin-top: 8px;
}
.file-summary {
  margin-top: 10px;
  color: var(--n-text-color-2);
  font-size: 13px;
}
.special-import-progress {
  padding-top: 4px;
}
.progress-stage {
  margin-bottom: 10px;
  font-weight: 500;
}
.progress-stats {
  margin-top: 12px;
  color: var(--n-text-color-2);
  font-size: 13px;
}
.question-summary {
  display: block;
  white-space: normal;
  line-height: 1.55;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.option-editor-list {
  width: 100%;
}
.option-editor-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 34px 34px;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.option-preview {
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 3px;
  cursor: text;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.option-preview:hover {
  border-color: var(--n-border-color-hover);
}
.option-preview :deep(img) {
  display: inline-block;
  max-width: 100%;
  max-height: 180px;
  width: auto;
  height: auto;
  vertical-align: middle;
  object-fit: contain;
}
.question-preview {
  min-height: 150px;
  max-height: 360px;
  overflow: auto;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 4px;
  line-height: 1.7;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.question-preview :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  max-height: 320px;
  object-fit: contain;
  margin: 8px 0;
}
.question-preview :deep(table) {
  max-width: 100%;
  overflow: auto;
  border-collapse: collapse;
}
.question-preview :deep(td),
.question-preview :deep(th) {
  border: 1px solid var(--n-border-color);
  padding: 4px 8px;
}
.question-placeholder {
  color: var(--n-text-color-3);
}
.expanded-content {
  padding: 12px 20px;
  background: var(--n-color-fill-soft);
  border-radius: 4px;
}
.expanded-section {
  margin-bottom: 12px;
}
.expanded-section:last-child {
  margin-bottom: 0;
}
.expanded-label {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-bottom: 6px;
  font-weight: 500;
}
.question-preview--inline {
  min-height: auto;
  max-height: none;
  padding: 10px 12px;
  background: var(--n-color);
}
</style>
