<template>
  <AppPage show-footer>
    <div class="knowledge-detail">
      <div class="detail-top">
        <n-button quaternary @click="goBack">
          ← 返回知识点列表
        </n-button>
        <n-space align="center">
          <n-button size="small" secondary @click="toggleBookmark">
            {{ bookmarked ? '已收藏' : '收藏' }}
          </n-button>
          <n-button size="small" secondary @click="router.push('/app/knowledge/notes')">
            我的笔记
          </n-button>
          <n-button size="small" secondary :loading="exporting" @click="exportPoint">
            导出
          </n-button>
          <n-button size="small" secondary :loading="loading" @click="loadAll">
            刷新
          </n-button>
          <n-button size="small" secondary @click="router.push('/app/knowledge/wrong')">
            错题回顾
          </n-button>
        </n-space>
      </div>

      <n-alert v-if="error" type="error" :title="error" closable @close="error = ''" />

      <n-spin :show="loading">
        <template v-if="knowledge">
          <n-card :bordered="false" class="head-card">
            <div class="head-main">
              <n-space align="center" size="small" class="head-tags">
                <n-tag :type="knowledgeSubjectTagType(knowledge.subject)">
                  {{ knowledge.subject }}
                </n-tag>
                <n-tag :bordered="false">
                  {{ knowledge.level_label }}
                </n-tag>
                <n-tag v-if="knowledge.grade_label" :bordered="false">
                  {{ knowledge.grade_label }}
                </n-tag>
                <n-tag v-if="knowledge.textbook_version" :bordered="false">
                  {{ knowledge.textbook_version }}
                </n-tag>
                <n-tag v-if="knowledge.chapter" :bordered="false">
                  {{ knowledge.chapter }}
                </n-tag>
              </n-space>
              <h1 class="head-title">
                {{ knowledge.title }}
              </h1>
              <p v-if="knowledge.summary" class="head-summary">
                {{ knowledge.summary }}
              </p>
            </div>
          </n-card>

          <n-grid :cols="3" :x-gap="18" :y-gap="18" responsive="screen" item-responsive class="detail-grid">
            <n-gi span="3 l:2">
              <div class="main-column">
                <n-card title="知识点讲解" :bordered="false">
                  <div v-if="knowledge.content_html" class="rich-content" v-html="renderRichText(knowledge.content_html)" />
                  <n-empty v-else description="详细讲解正在整理中" />
                </n-card>

                <n-card title="考点 · 难点 · 易错点" :bordered="false">
                  <n-grid :cols="3" :x-gap="14" :y-gap="14" responsive="screen" item-responsive>
                    <n-gi span="3 m:1">
                      <div class="point-block">
                        <div class="point-title">
                          考点
                        </div>
                        <ul v-if="knowledge.key_points?.length" class="point-list">
                          <li v-for="(point, index) in knowledge.key_points" :key="`key-${index}`">
                            {{ point }}
                          </li>
                        </ul>
                        <n-text v-else depth="3">
                          暂未整理
                        </n-text>
                      </div>
                    </n-gi>
                    <n-gi span="3 m:1">
                      <div class="point-block">
                        <div class="point-title">
                          难点
                        </div>
                        <ul v-if="knowledge.difficulties?.length" class="point-list">
                          <li v-for="(point, index) in knowledge.difficulties" :key="`diff-${index}`">
                            {{ point }}
                          </li>
                        </ul>
                        <n-text v-else depth="3">
                          暂未整理
                        </n-text>
                      </div>
                    </n-gi>
                    <n-gi span="3 m:1">
                      <div class="point-block">
                        <div class="point-title">
                          易错点
                        </div>
                        <ul v-if="knowledge.common_mistakes?.length" class="point-list">
                          <li v-for="(point, index) in knowledge.common_mistakes" :key="`mistake-${index}`">
                            {{ point }}
                          </li>
                        </ul>
                        <n-text v-else depth="3">
                          暂未整理
                        </n-text>
                      </div>
                    </n-gi>
                  </n-grid>
                </n-card>

                <n-card title="学习资料" :bordered="false">
                  <KnowledgeMaterialList :materials="materials" />
                </n-card>

                <n-card :bordered="false">
                  <template #header>
                    <div class="practice-head">
                      <span>关联练习</span>
                      <span class="muted">共 {{ questions.length }} 题 · 已作答 {{ progress.answered }} 题</span>
                    </div>
                  </template>
                  <div v-if="questions.length">
                    <KnowledgeQuestionCard
                      v-for="(question, index) in questions"
                      :key="question.id"
                      :question="question"
                      :index="index"
                      :submitting="submittingId === question.id"
                      @submit="payload => submitQuestion(question, payload)"
                    />
                  </div>
                  <n-empty v-else description="该知识点暂未关联练习题目" />
                </n-card>
              </div>
            </n-gi>

            <n-gi span="3 l:1">
              <div class="side-column">
                <n-card title="学习进度" :bordered="false">
                  <div v-if="learningState" class="learning-state">
                    <div class="learning-state-head">
                      <n-tag :type="learningStatusType" size="small" :bordered="false">
                        {{ learningStatusLabel }}
                      </n-tag>
                      <span class="learning-mastery">掌握度 {{ learningState.mastery }}%</span>
                    </div>
                    <div class="learning-state-meta">
                      <span v-if="learningState.next_review_at">下次复习：{{ formatStudyTime(learningState.next_review_at) }}</span>
                      <n-tag v-if="learningState.review_due" type="warning" size="small" :bordered="false">
                        待复习
                      </n-tag>
                    </div>
                    <n-space :size="8" class="learning-state-actions">
                      <n-button v-if="!learningState.has_state" size="small" type="primary" :loading="studySaving" @click="markStudied">
                        标记已学
                      </n-button>
                      <n-button v-if="learningState.review_due" size="small" type="primary" :loading="studySaving" @click="completeReview">
                        完成复习
                      </n-button>
                      <n-button v-if="learningState.has_state" size="small" secondary :loading="studySaving" @click="markStudied">
                        记录学习
                      </n-button>
                    </n-space>
                  </div>
                  <n-progress type="line" :percentage="progressPercent" :height="10" :show-indicator="true" />
                  <div class="progress-stats">
                    <div class="progress-stat">
                      <span class="stat-label">关联练习</span>
                      <span class="stat-value">{{ progress.total }}</span>
                    </div>
                    <div class="progress-stat">
                      <span class="stat-label">已作答</span>
                      <span class="stat-value">{{ progress.answered }}</span>
                    </div>
                    <div class="progress-stat">
                      <span class="stat-label">答对</span>
                      <span class="stat-value success">{{ progress.correct }}</span>
                    </div>
                    <div class="progress-stat">
                      <span class="stat-label">待巩固</span>
                      <span class="stat-value error">{{ progress.wrong }}</span>
                    </div>
                  </div>
                  <n-button secondary block class="wrong-link" @click="router.push('/app/knowledge/wrong')">
                    查看我的错题
                  </n-button>
                </n-card>

                <n-card title="我的笔记" :bordered="false">
                  <div class="note-compose">
                    <n-input v-model:value="noteQuote" type="textarea" :rows="2" placeholder="选中正文后点“划线”，也可以手动粘贴原文" />
                    <n-input v-model:value="noteContent" type="textarea" :rows="3" placeholder="写笔记..." />
                    <n-space :size="8">
                      <n-button size="small" secondary @click="captureSelection">
                        划线
                      </n-button>
                      <n-button size="small" type="primary" :loading="noteSaving" @click="saveNote">
                        保存笔记
                      </n-button>
                    </n-space>
                  </div>
                  <div v-if="notes.length" class="note-list">
                    <div v-for="note in notes" :key="note.id" class="note-item">
                      <div class="note-head">
                        <n-tag size="small" :bordered="false" :type="note.note_type === 'highlight' ? 'warning' : 'info'">
                          {{ note.note_type === 'highlight' ? '划线' : '笔记' }}
                        </n-tag>
                        <n-button text size="tiny" @click="deleteNote(note)">
                          删除
                        </n-button>
                      </div>
                      <blockquote v-if="note.quote" class="note-quote">
                        {{ note.quote }}
                      </blockquote>
                      <div v-if="note.content" class="note-content">
                        {{ note.content }}
                      </div>
                    </div>
                  </div>
                  <n-empty v-else description="还没有笔记" size="small" />
                </n-card>

                <n-card title="学习建议" :bordered="false">
                  <ol class="tip-list">
                    <li>先阅读知识点讲解，理解考点与易错点。</li>
                    <li>完成关联练习，提交后对照答案与解析。</li>
                    <li>错题会进入错题回顾，可随时回来重练。</li>
                    <li>真人讲解需审核通过后展示，欢迎分享思路。</li>
                  </ol>
                </n-card>
              </div>
            </n-gi>
          </n-grid>

          <ExplanationPanel
            :knowledge-id="knowledge.id"
            :items="explanations"
            :my-items="myExplanations"
            :loading="explanationLoading"
            @refresh="loadExplanations"
          />
        </template>

        <n-empty v-else-if="!loading" description="知识点不存在或尚未发布" class="empty-state">
          <template #extra>
            <n-button size="small" @click="goBack">
              返回列表
            </n-button>
          </template>
        </n-empty>
      </n-spin>
    </div>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpKnowledgeApi } from '@/api/php-modules'
import { knowledgeSubjectTagType } from '@/utils/knowledge'
import { renderRichText } from '@/views/user/components/question-utils'
import ExplanationPanel from './components/ExplanationPanel.vue'
import KnowledgeMaterialList from './components/KnowledgeMaterialList.vue'
import KnowledgeQuestionCard from './components/KnowledgeQuestionCard.vue'

const route = useRoute()
const router = useRouter()

const knowledgeId = computed(() => Number(route.params.id) || 0)
const loading = ref(false)
const error = ref('')
const knowledge = ref(null)
const materials = ref([])
const questions = ref([])
const submittingId = ref(null)
const explanations = ref([])
const myExplanations = ref([])
const explanationLoading = ref(false)
const learningState = ref(null)
const studySaving = ref(false)
const bookmarked = ref(false)
const notes = ref([])
const noteQuote = ref('')
const noteContent = ref('')
const noteSaving = ref(false)
const exporting = ref(false)

const learningStatusLabel = computed(() => {
  const status = learningState.value?.status
  if (status === 'mastered')
    return '已掌握'
  if (status === 'learning')
    return '学习中'
  return '未开始'
})
const learningStatusType = computed(() => {
  const status = learningState.value?.status
  if (status === 'mastered')
    return 'success'
  if (status === 'learning')
    return 'info'
  return 'default'
})

function formatStudyTime(value) {
  const raw = String(value || '').trim()
  if (!raw)
    return ''
  const date = new Date(`${raw.replace(' ', 'T')}Z`)
  if (Number.isNaN(date.getTime()))
    return raw.slice(0, 16)
  const pad = number => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const progress = computed(() => {
  let answered = 0
  let correct = 0
  let wrong = 0
  for (const question of questions.value) {
    if (question.student_answer !== undefined && question.student_answer !== null && question.student_answer !== '') {
      answered++
      if (question.is_correct === 1)
        correct++
      if (question.is_correct === 0)
        wrong++
    }
  }
  return { total: questions.value.length, answered, correct, wrong }
})
const progressPercent = computed(() => {
  if (!progress.value.total)
    return 0
  return Math.round((progress.value.answered / progress.value.total) * 100)
})

async function loadDetail() {
  if (!knowledgeId.value) {
    error.value = '知识点参数无效'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const result = await phpKnowledgeApi.detail(knowledgeId.value)
    const data = result.data || {}
    knowledge.value = data.knowledge || null
    materials.value = data.materials || []
    questions.value = data.questions || []
    learningState.value = data.learning_state || null
    bookmarked.value = Boolean(data.bookmarked)
    notes.value = data.notes || []
  }
  catch (err) {
    error.value = err.message || '知识点加载失败'
    knowledge.value = null
  }
  finally {
    loading.value = false
  }
}

async function loadExplanations() {
  if (!knowledgeId.value)
    return
  explanationLoading.value = true
  try {
    const [approved, mine] = await Promise.all([
      phpKnowledgeApi.explanations(knowledgeId.value, { page: 1, page_size: 30 }),
      phpKnowledgeApi.myExplanations({ page: 1, page_size: 30 }),
    ])
    explanations.value = approved.data?.items || []
    myExplanations.value = (mine.data?.items || []).filter(item => Number(item.knowledge_point_id) === knowledgeId.value)
  }
  catch {
    // 讲解加载失败不阻断知识点正文
  }
  finally {
    explanationLoading.value = false
  }
}

async function loadAll() {
  await loadDetail()
  if (knowledge.value)
    await loadExplanations()
}

async function markStudied() {
  if (!knowledgeId.value)
    return
  studySaving.value = true
  try {
    const result = await phpKnowledgeApi.markStudied(knowledgeId.value)
    learningState.value = result.data?.learning_state || learningState.value
    window.$message?.success('已记录学习，明天进入复习队列')
  }
  catch (err) {
    window.$message?.error(err.message || '记录学习失败')
  }
  finally {
    studySaving.value = false
  }
}

async function completeReview() {
  if (!knowledgeId.value)
    return
  studySaving.value = true
  try {
    const result = await phpKnowledgeApi.reviewComplete(knowledgeId.value)
    learningState.value = result.data?.learning_state || learningState.value
    window.$message?.success('复习完成，已安排下次复习')
  }
  catch (err) {
    window.$message?.error(err.message || '完成复习失败')
  }
  finally {
    studySaving.value = false
  }
}

async function loadNotes() {
  if (!knowledgeId.value)
    return
  try {
    const result = await phpKnowledgeApi.noteList(knowledgeId.value)
    notes.value = result.data?.items || []
  }
  catch {
    // 笔记列表失败不阻断正文
  }
}

async function toggleBookmark() {
  if (!knowledgeId.value)
    return
  try {
    const result = await phpKnowledgeApi.bookmarkToggle(knowledgeId.value)
    bookmarked.value = Boolean(result.data?.bookmarked)
    window.$message?.success(result.message || (bookmarked.value ? '已收藏' : '已取消收藏'))
  }
  catch (err) {
    window.$message?.error(err.message || '收藏操作失败')
  }
}

function captureSelection() {
  const selected = window.getSelection()?.toString().trim() || ''
  if (!selected) {
    window.$message?.warning('请先选中正文中的文字')
    return
  }
  noteQuote.value = selected.slice(0, 1000)
  window.$message?.success('已填入划线内容')
}

async function saveNote() {
  if (!knowledgeId.value)
    return
  const quote = noteQuote.value.trim()
  const content = noteContent.value.trim()
  if (!quote && !content) {
    window.$message?.warning('请先划线或填写笔记')
    return
  }
  noteSaving.value = true
  try {
    await phpKnowledgeApi.noteSave({
      knowledge_id: knowledgeId.value,
      note_type: content ? 'note' : 'highlight',
      quote,
      content,
    })
    noteQuote.value = ''
    noteContent.value = ''
    await loadNotes()
    window.$message?.success('已保存')
  }
  catch (err) {
    window.$message?.error(err.message || '保存笔记失败')
  }
  finally {
    noteSaving.value = false
  }
}

async function deleteNote(note) {
  try {
    await phpKnowledgeApi.noteDelete(note.id)
    await loadNotes()
    window.$message?.success('已删除')
  }
  catch (err) {
    window.$message?.error(err.message || '删除笔记失败')
  }
}

function downloadMarkdown(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'StudyScape.md'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportPoint() {
  if (!knowledgeId.value)
    return
  exporting.value = true
  try {
    const result = await phpKnowledgeApi.exportPoint(knowledgeId.value)
    downloadMarkdown(result.data?.filename, result.data?.markdown || '')
    window.$message?.success('已导出 Markdown')
  }
  catch (err) {
    window.$message?.error(err.message || '导出失败')
  }
  finally {
    exporting.value = false
  }
}

async function submitQuestion(question, payload) {
  submittingId.value = question.id
  try {
    const result = await phpKnowledgeApi.submitAnswer({
      knowledge_id: knowledgeId.value,
      question_id: question.id,
      answer: payload.answer,
    })
    const data = result.data || {}
    question.student_answer = data.student_answer
    question.is_correct = data.is_correct
    question.correct_answer = data.correct_answer
    question.explanation = data.explanation
    question.submitted_at = data.submitted_at
    if (data.learning_state)
      learningState.value = data.learning_state
    if (data.is_correct === 1)
      window.$message?.success('回答正确')
    else if (data.is_correct === 0)
      window.$message?.warning('已提交，看看解析吧')
    else
      window.$message?.success('已提交，请对照参考答案自查')
  }
  catch (err) {
    window.$message?.error(err.message || '提交答案失败')
  }
  finally {
    submittingId.value = null
  }
}

function goBack() {
  router.push('/app/knowledge')
}

onMounted(loadAll)
</script>

<style scoped>
.knowledge-detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.detail-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.head-card {
  background: linear-gradient(140deg, rgba(59, 130, 246, 0.12), var(--n-color));
}
.head-tags {
  flex-wrap: wrap;
}
.head-title {
  margin: 12px 0 0;
  font-size: 26px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.head-summary {
  margin: 10px 0 0;
  color: var(--n-text-color-2);
  line-height: 1.8;
  white-space: pre-wrap;
}
.main-column,
.side-column {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.rich-content {
  line-height: 1.9;
  overflow-wrap: anywhere;
}
.rich-content :deep(img) {
  max-width: 100%;
  max-height: 480px;
  object-fit: contain;
}
.rich-content :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
.point-block {
  height: 100%;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color-embedded, var(--n-color));
}
.point-title {
  font-weight: 650;
  margin-bottom: 8px;
}
.point-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.practice-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.muted {
  color: var(--n-text-color-3);
  font-size: 12px;
}
.learning-state {
  margin-bottom: 16px;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color-embedded, var(--n-color));
}
.learning-state-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.learning-mastery {
  color: var(--n-text-color-3);
  font-size: 13px;
}
.learning-state-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
  color: var(--n-text-color-3);
  font-size: 12px;
}
.learning-state-actions {
  margin-top: 10px;
}
.note-compose {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.note-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}
.note-item {
  padding: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}
.note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.note-quote {
  margin: 8px 0 0;
  padding-left: 10px;
  border-left: 3px solid var(--n-warning-color);
  color: var(--n-text-color-2);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
}
.note-content {
  margin-top: 6px;
  color: var(--n-text-color-2);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
}
.progress-stats {
  margin: 16px 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.progress-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}
.stat-label {
  color: var(--n-text-color-3);
  font-size: 12px;
}
.stat-value {
  font-size: 22px;
  font-weight: 700;
}
.stat-value.success {
  color: var(--n-success-color);
}
.stat-value.error {
  color: var(--n-error-color);
}
.wrong-link {
  margin-top: 4px;
}
.tip-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
  color: var(--n-text-color-2);
  font-size: 13px;
}
.empty-state {
  padding: 60px 0;
}
@media (max-width: 800px) {
  .knowledge-detail {
    padding: 12px;
  }
  .head-title {
    font-size: 21px;
  }
}
</style>
