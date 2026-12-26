<template>
  <AppPage>
    <n-card title="组卷管理" segmented>
      <template #header-extra>
        <NButton type="primary" @click="openCreate">
          新建试卷
        </NButton>
      </template>
      <n-data-table :columns="columns" :data="papers" :loading="loading" />
    </n-card>
    <n-modal v-model:show="showEditor" preset="card" :title="editingId ? '编辑试卷' : '新建试卷'" style="width:min(1200px, 96vw)">
      <n-form :model="form" label-placement="left" label-width="90">
        <n-grid :cols="3" :x-gap="16">
          <n-form-item-gi label="试卷名称">
            <n-input v-model:value="form.name" />
          </n-form-item-gi><n-form-item-gi label="考试时长">
            <n-input-number v-model:value="form.duration_minutes" :min="1" />
          </n-form-item-gi><n-form-item-gi label="说明">
            <n-input v-model:value="form.description" />
          </n-form-item-gi>
        </n-grid>
      </n-form>
      <n-divider>选题</n-divider>
      <n-card size="small" title="题库池">
        <template #header-extra>
          <NSpace wrap>
            <n-select v-model:value="poolFilters.education_level" clearable :options="levelOptions" placeholder="学段" style="width:100px" @update:value="loadPool" />
            <n-select v-model:value="poolFilters.subject" clearable :options="subjectOptions" placeholder="科目" style="width:110px" @update:value="loadPool" />
            <n-input v-model:value="poolFilters.keyword" placeholder="题干关键词" clearable style="width:150px" @keyup.enter="loadPool" />
            <NButton size="small" type="primary" @click="loadPool">
              搜索
            </NButton>
          </NSpace>
        </template>
        <n-spin :show="poolLoading">
          <NSpace vertical size="small">
            <div v-for="q in pool" :key="q.id" class="pool-item" :class="[{ selected: selectedMap.has(q.id) }]">
              <div class="pool-item-top">
                <n-checkbox :checked="selectedMap.has(q.id)" @update:checked="checked => toggleQuestion(q, checked)" />
                <span class="pool-meta">
                  <NTag size="tiny" round :bordered="false">{{ q.subject }}</NTag>
                  <NTag size="tiny" round :bordered="false" type="info">{{ levelLabel(q.education_level) }}</NTag>
                  <NTag size="tiny" round :bordered="false" type="warning">{{ q.question_type }}</NTag>
                  <span class="pool-qid">Q{{ q.id }}</span>
                </span>
              </div>
              <div class="pool-content" @click="previewQuestion(q)">
                <span class="pool-preview">{{ shortText(q.content) }}</span>
                <NButton v-if="isTruncated(q.content)" size="tiny" quaternary type="primary" @click.stop="previewQuestion(q)">
                  查看完整 →
                </NButton>
              </div>
            </div>
            <n-empty v-if="!pool.length" description="暂无题目" />
          </NSpace>
        </n-spin>
      </n-card>
      <template #footer>
        <NSpace justify="end" align="center">
          <n-text depth="3">
            已选 {{ selectedQuestions.length }} 题
          </n-text>
          <NButton @click="showEditor = false">
            取消
          </NButton>
          <NButton type="primary" :loading="saving" @click="savePaper">
            保存试卷
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <!-- ========== 浮动「已选题目」面板（可拖动） ========== -->
    <teleport to="body">
      <n-card
        v-if="showEditor && selPanelVisible && !showPreview"
        size="small"
        class="sel-float"
        :style="selPanelStyle"
        :content-style="{ padding: '8px', maxHeight: 'calc(72vh - 56px)', overflowY: 'auto' }"
      >
        <template #header>
          <div class="sel-float-head" @pointerdown="startDrag">
            <span class="sel-float-title">已选题目</span>
            <NTag size="small" round :bordered="false" type="info">
              {{ selectedQuestions.length }} 题
            </NTag>
            <NButton size="tiny" quaternary class="sel-float-collapse" @pointerdown.stop @click="selPanelVisible = false">
              收起
            </NButton>
          </div>
        </template>
        <n-list v-if="selectedQuestions.length" bordered size="small">
          <n-list-item v-for="(item, index) in selectedQuestions" :key="item.id">
            <div class="sel-item-head">
              <span class="sel-index">{{ index + 1 }}.</span>
              <NTag size="tiny" round :bordered="false">
                {{ item.subject }}
              </NTag>
              <span class="pool-qid">Q{{ item.id }}</span>
              <span class="sel-spacer" />
              <n-input-number v-model:value="item.points" :min="0" :step="0.5" size="tiny" style="width:72px" />
              <NButton size="tiny" quaternary :disabled="index === 0" @click="moveItem(index, -1)">
                ↑
              </NButton>
              <NButton size="tiny" quaternary :disabled="index === selectedQuestions.length - 1" @click="moveItem(index, 1)">
                ↓
              </NButton>
              <NButton size="tiny" type="error" quaternary @click="toggleQuestion(item, false)">
                移除
              </NButton>
            </div>
            <div class="sel-content" @click="previewQuestion(item)">
              <span>{{ shortText(item.content) }}</span>
              <NButton v-if="isTruncated(item.content)" size="tiny" quaternary type="primary" @click.stop="previewQuestion(item)">
                完整 →
              </NButton>
            </div>
          </n-list-item>
        </n-list>
        <n-empty v-else description="请从题库池选择题目" style="padding:24px 0" />
      </n-card>
      <NButton
        v-if="showEditor && !selPanelVisible && !showPreview"
        class="sel-float-toggle"
        type="primary"
        @click="selPanelVisible = true"
      >
        已选题目 · {{ selectedQuestions.length }}
      </NButton>
    </teleport>

    <!-- ========== 完整题干预览弹窗 ========== -->
    <n-modal v-model:show="showPreview" preset="card" title="题目预览" style="width:min(800px, 96vw)">
      <div v-if="previewQ" class="preview-wrap">
        <NSpace align="center" size="small" style="margin-bottom:12px">
          <NTag round :bordered="false" size="small">
            {{ previewQ.subject }}
          </NTag>
          <NTag round :bordered="false" type="info" size="small">
            {{ levelLabel(previewQ.education_level) }}
          </NTag>
          <NTag round :bordered="false" type="warning" size="small">
            {{ previewQ.question_type }}
          </NTag>
          <NTag round :bordered="false" type="success" size="small">
            {{ previewQ.points || 1 }} 分
          </NTag>
          <span class="pool-qid">Q{{ previewQ.id }}</span>
        </NSpace>
        <div class="preview-body" v-html="previewQ.content || ''" />
        <div v-if="hasOptions" class="preview-options">
          <div v-for="(opt, oi) in previewOptionsList" :key="oi" class="preview-option">
            <b>{{ letter(oi) }}.</b> <span v-html="opt" />
          </div>
        </div>
        <n-divider v-if="previewQ.explanation">
          解析
        </n-divider>
        <div v-if="previewQ.explanation" class="preview-body" v-html="previewQ.explanation" />
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showPreview = false">
            关闭
          </NButton>
          <NButton v-if="previewIsSelected" type="warning" @click="removeFromPreview">
            从已选移除
          </NButton>
          <NButton v-else type="primary" @click="addFromPreview">
            加入已选
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { onBeforeUnmount } from 'vue'
import { phpPapersApi, phpQuestionsApi } from '@/api/php-modules'

const message = window.$message
const dialog = window.$dialog
const papers = ref([])
const pool = ref([])
const selectedQuestions = ref([])
const selectedMap = computed(() => new Set(selectedQuestions.value.map(item => item.id)))
const loading = ref(false)
const poolLoading = ref(false)
const saving = ref(false)
const publishingId = ref(null)
const deletingId = ref(null)
const showEditor = ref(false)
const editingId = ref(null)
const showPreview = ref(false)
const previewQ = ref(null)

// ===== 已选题目浮动面板 =====
const selPanelVisible = ref(true)
const selPanelPos = reactive({ x: 0, y: 96 })
let dragState = null
const selPanelStyle = computed(() => ({ left: `${selPanelPos.x}px`, top: `${selPanelPos.y}px` }))
function resetSelPanel() {
  selPanelVisible.value = true
  const panelW = Math.min(420, window.innerWidth * 0.94)
  selPanelPos.x = Math.max(12, window.innerWidth - panelW - 24)
  selPanelPos.y = 96
}
function startDrag(e) {
  if (e.button !== 0)
    return
  dragState = { sx: e.clientX, sy: e.clientY, ox: selPanelPos.x, oy: selPanelPos.y }
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', stopDrag, { once: true })
}
function onDragMove(e) {
  if (!dragState)
    return
  const panelW = Math.min(420, window.innerWidth * 0.94)
  const maxX = Math.max(8, window.innerWidth - panelW - 8)
  const maxY = Math.max(8, window.innerHeight - 56)
  selPanelPos.x = Math.min(Math.max(8, dragState.ox + e.clientX - dragState.sx), maxX)
  selPanelPos.y = Math.min(Math.max(8, dragState.oy + e.clientY - dragState.sy), maxY)
}
function stopDrag() {
  dragState = null
  window.removeEventListener('pointermove', onDragMove)
}
onBeforeUnmount(stopDrag)
const form = reactive({ name: '', description: '', duration_minutes: 60 })
const poolFilters = reactive({ education_level: '', subject: '', keyword: '' })
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const subjectOptions = ref([])
const columns = [{ title: 'ID', key: 'id', width: 70 }, { title: '试卷名称', key: 'name' }, { title: '题数', key: 'question_count', width: 75 }, { title: '时长', key: 'duration_minutes', render: row => `${row.duration_minutes} 分钟`, width: 100 }, { title: '状态', key: 'is_published', render: row => h(NTag, { type: row.is_published ? 'success' : 'warning' }, { default: () => row.is_published ? '已发布' : '草稿' }), width: 90 }, { title: '更新时间', key: 'updated_at', width: 170 }, { title: '操作', key: 'actions', width: 320, render: row => h(NSpace, null, { default: () => [h(NButton, { size: 'small', onClick: () => openEdit(row.id) }, { default: () => '编辑' }), h(NButton, { size: 'small', type: row.is_published ? 'warning' : 'success', loading: publishingId.value === row.id, onClick: () => togglePublish(row) }, { default: () => row.is_published ? '下架' : '发布' }), h(NButton, { size: 'small', type: 'error', loading: deletingId.value === row.id, onClick: () => removePaper(row) }, { default: () => '删除' })] }) }]
function shortText(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}
function isTruncated(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length > 80
}
function letter(i) {
  return String.fromCharCode(65 + i)
}
function levelLabel(v) {
  return v === 'junior' ? '初中' : v === 'senior' ? '高中' : v || ''
}
async function loadSubjects() {
  try {
    const r = await phpQuestionsApi.subjects({})
    subjectOptions.value = (r.data?.subjects || []).map(s => ({ label: s, value: s }))
  }
  catch {}
}
function previewQuestion(q) {
  previewQ.value = q
  showPreview.value = true
}
function removeFromPreview() {
  if (previewQ.value) {
    toggleQuestion(previewQ.value, false)
    showPreview.value = false
  }
}
function addFromPreview() {
  if (previewQ.value) {
    toggleQuestion(previewQ.value, true)
    showPreview.value = false
  }
}
const hasOptions = computed(() => previewQ.value && previewQ.value.options && Object.keys(previewQ.value.options).length > 0)
const previewOptionsList = computed(() => {
  if (!previewQ.value || !previewQ.value.options)
    return []
  const opts = previewQ.value.options
  // 兼容数组索引和对象键两种格式
  if (Array.isArray(opts))
    return opts
  const keys = Object.keys(opts).sort((a, b) => {
    const na = parseInt(a, 10)
    const nb = parseInt(b, 10)
    if (!isNaN(na) && !isNaN(nb))
      return na - nb
    return a.localeCompare(b)
  })
  return keys.map(k => opts[k])
})
const previewIsSelected = computed(() => previewQ.value ? selectedMap.value.has(previewQ.value.id) : false)
async function loadPapers() {
  loading.value = true
  try {
    papers.value = (await phpPapersApi.list({})).data?.papers || []
  }
  catch (error) {
    message.error(error.message)
  }
  finally {
    loading.value = false
  }
}
async function loadPool() {
  poolLoading.value = true
  try {
    const result = await phpQuestionsApi.list({ ...poolFilters, page: 1, page_size: 100, scope: 'manage_all' })
    pool.value = result.data?.items || []
  }
  catch (error) {
    message.error(error.message)
  }
  finally {
    poolLoading.value = false
  }
}
function openCreate() {
  editingId.value = null
  Object.assign(form, { name: '', description: '', duration_minutes: 60 })
  selectedQuestions.value = []
  resetSelPanel()
  showEditor.value = true
  loadPool()
}
async function openEdit(id) {
  try {
    const result = await phpPapersApi.get(id)
    const data = result.data || {}
    const paper = data.paper || {}
    editingId.value = id
    Object.assign(form, { name: paper.name || '', description: paper.description || '', duration_minutes: Number(paper.duration_minutes) || 60 })
    selectedQuestions.value = (data.questions || []).map(item => ({ ...item, points: Number(item.paper_points || item.points || 1) }))
    resetSelPanel()
    showEditor.value = true
    await loadPool()
  }
  catch (error) {
    message.error(error.message)
  }
}
function toggleQuestion(question, checked) {
  const index = selectedQuestions.value.findIndex(item => item.id === question.id)
  if (checked && index < 0) {
    selectedQuestions.value.push({ ...question, points: Number(question.points || 1) })
    selPanelVisible.value = true
  }
  else if (!checked && index >= 0) {
    selectedQuestions.value.splice(index, 1)
  }
}
function moveItem(index, delta) {
  const target = index + delta
  if (target < 0 || target >= selectedQuestions.value.length)
    return
  const [item] = selectedQuestions.value.splice(index, 1)
  selectedQuestions.value.splice(target, 0, item)
}
async function savePaper() {
  if (!form.name.trim())
    return message.warning('请输入试卷名称')
  if (!selectedQuestions.value.length)
    return message.warning('请至少选择一道题目')
  saving.value = true
  try {
    await phpPapersApi.save({ paper_id: editingId.value || 0, name: form.name.trim(), description: form.description, duration_minutes: form.duration_minutes, question_ids: selectedQuestions.value.map(item => ({ id: item.id, points: item.points })) })
    message.success('试卷已保存')
    showEditor.value = false
    await loadPapers()
  }
  catch (error) {
    message.error(error.message)
  }
  finally {
    saving.value = false
  }
}
function togglePublish(row) {
  const isPublished = !!row.is_published
  const action = isPublished ? phpPapersApi.unpublish : phpPapersApi.publish
  dialog.warning({
    title: isPublished ? '下架试卷' : '发布试卷',
    content: isPublished ? '已有提交记录的试卷可能无法下架，确定继续吗？' : '发布后学生可以看到并开始考试，确定继续吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      publishingId.value = row.id
      try {
        await action(row.id)
        message.success(isPublished ? '已下架' : '已发布')
        await loadPapers()
      }
      catch (error) {
        console.error('[试卷操作失败]', error)
        message.error(error.message || '操作失败，请检查控制台')
        return false
      }
      finally {
        publishingId.value = null
      }
    },
  })
}
function removePaper(row) {
  dialog.warning({
    title: '删除试卷',
    content: '删除后试卷、关联题目及所有学生作答记录将一并清除，确定继续吗？',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      deletingId.value = row.id
      try {
        await phpPapersApi.remove(row.id)
        message.success('已删除')
        await loadPapers()
      }
      catch (error) {
        console.error('[删除试卷失败]', error)
        message.error(error.message || '删除失败，请检查控制台')
        return false
      }
      finally {
        deletingId.value = null
      }
    },
  })
}
onMounted(() => {
  loadPapers()
  loadSubjects()
})
</script>

<style scoped>
.pool-item {
  padding: 8px 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  transition: all 0.15s;
}
.pool-item.selected {
  border-color: rgb(var(--primary-color, 49, 108, 114));
  background: rgba(var(--primary-color, 49, 108, 114), 0.12);
}
.pool-item-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.pool-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.pool-qid {
  font-size: 11px;
  opacity: 0.55;
  font-family: monospace;
  margin-left: auto;
}
.pool-content {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  line-height: 1.5;
}
.pool-content:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.pool-preview {
  flex: 1;
}
.sel-index {
  font-weight: 600;
  font-size: 13px;
}
.sel-content {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--app-text-2);
  cursor: pointer;
}
.sel-content:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.preview-wrap {
  line-height: 1.8;
  font-size: 15px;
}
.preview-body {
  padding: 12px 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.preview-body :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 6px 0;
}
.preview-options {
  padding: 8px 0;
}
.preview-option {
  padding: 4px 0;
}
.sel-float {
  position: fixed;
  width: min(420px, 94vw);
  max-height: 72vh;
  z-index: 3000;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
}
.sel-float-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  cursor: move;
  user-select: none;
}
.sel-float-title {
  font-weight: 600;
}
.sel-float-collapse {
  margin-left: auto;
}
.sel-item-head {
  display: flex;
  align-items: center;
  gap: 4px;
}
.sel-item-head .pool-qid {
  margin-left: 0;
}
.sel-spacer {
  flex: 1;
}
.sel-float-toggle {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 3000;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
}
</style>
