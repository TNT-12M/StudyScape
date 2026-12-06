<template>
  <n-drawer :show="show" :width="drawerWidth" placement="right" @update:show="value => emit('update:show', value)">
    <n-drawer-content :title="form.id ? '编辑知识点' : '新建知识点'" closable :native-scrollbar="false">
      <n-spin :show="loading">
        <n-alert v-if="form.id && originalStatus === 'published'" type="warning" :show-icon="false" class="status-alert">
          当前知识点已发布。点击「保存草稿」会将其下架，学生端将不再展示。
        </n-alert>
        <n-form ref="formRef" :model="form" label-placement="top" class="editor-form">
          <n-grid :cols="3" :x-gap="14" :y-gap="2" responsive="screen" item-responsive>
            <n-gi span="3 m:1">
              <n-form-item label="学科" required>
                <n-select v-model:value="form.subject" :options="subjectOptions" filterable />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="学段" required>
                <n-select v-model:value="form.education_level" :options="levelOptions" @update:value="onLevelChange" />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="年级">
                <n-select v-model:value="form.grade" clearable :options="gradeOptions" placeholder="可选" />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="教材版本">
                <n-input v-model:value="form.textbook_version" placeholder="例如：人教版" maxlength="60" />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="章节">
                <n-input v-model:value="form.chapter" placeholder="例如：第一章 有理数" maxlength="80" />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="排序（越小越靠前）">
                <n-input-number v-model:value="form.sort_order" :min="-99999" :max="99999" style="width: 100%" />
              </n-form-item>
            </n-gi>
          </n-grid>

          <n-form-item label="知识点标题" required>
            <n-input v-model:value="form.title" placeholder="例如：有理数的加减法" maxlength="120" show-count />
          </n-form-item>
          <n-form-item label="摘要">
            <n-input v-model:value="form.summary" type="textarea" :rows="2" maxlength="500" show-count placeholder="一句话概括本知识点" />
          </n-form-item>

          <n-form-item label="详细讲解">
            <n-tabs v-model:value="contentMode" type="segment" size="small" class="content-tabs">
              <n-tab-pane name="preview" tab="预览">
                <div class="content-preview" v-html="previewContent" />
              </n-tab-pane>
              <n-tab-pane name="source" tab="编辑源码">
                <n-input v-model:value="form.content_html" type="textarea" :rows="10" placeholder="支持基础 HTML、图片和公式，例如 <p>...</p>" />
              </n-tab-pane>
            </n-tabs>
          </n-form-item>

          <n-grid :cols="3" :x-gap="14" responsive="screen" item-responsive>
            <n-gi span="3 m:1">
              <n-form-item label="考点（每行一条）">
                <n-input v-model:value="keyPointsText" type="textarea" :rows="5" placeholder="有理数加法法则&#10;数轴表示" />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="难点（每行一条）">
                <n-input v-model:value="difficultiesText" type="textarea" :rows="5" placeholder="异号两数相加的符号判断" />
              </n-form-item>
            </n-gi>
            <n-gi span="3 m:1">
              <n-form-item label="易错点（每行一条）">
                <n-input v-model:value="commonMistakesText" type="textarea" :rows="5" placeholder="漏写负号" />
              </n-form-item>
            </n-gi>
          </n-grid>

          <n-divider title-placement="left">
            学习资料
          </n-divider>
          <div v-if="materials.length" class="material-editor-list">
            <n-card v-for="(material, index) in materials" :key="index" size="small" class="material-editor">
              <template #header>
                <div class="material-editor-head">
                  <span>资料 {{ index + 1 }}</span>
                  <n-button size="tiny" type="error" quaternary @click="removeMaterial(index)">
                    删除
                  </n-button>
                </div>
              </template>
              <n-grid :cols="12" :x-gap="12" :y-gap="8" responsive="screen" item-responsive>
                <n-gi span="12 m:4">
                  <n-form-item label="类型" :show-feedback="false">
                    <n-select v-model:value="material.material_type" :options="materialTypeOptions" />
                  </n-form-item>
                </n-gi>
                <n-gi span="12 m:5">
                  <n-form-item label="标题" :show-feedback="false">
                    <n-input v-model:value="material.title" maxlength="120" placeholder="可选" />
                  </n-form-item>
                </n-gi>
                <n-gi span="12 m:3">
                  <n-form-item label="排序" :show-feedback="false">
                    <n-input-number v-model:value="material.sort_order" :min="-99999" :max="99999" style="width: 100%" />
                  </n-form-item>
                </n-gi>
                <n-gi v-if="showMaterialContent(material)" span="12">
                  <n-form-item :label="material.material_type === 'text' ? '文字内容（必填）' : '内容（可选）'" :show-feedback="false">
                    <n-input v-model:value="material.content" type="textarea" :rows="3" placeholder="支持基础 HTML、图片和公式" />
                  </n-form-item>
                </n-gi>
                <n-gi v-if="showMaterialUrl(material)" span="12">
                  <n-form-item :label="showMaterialVideoUpload(material) ? '视频 / 动画（可直接上传）' : (showMaterialAudioUpload(material) ? '音频（可直接上传）' : '媒体链接')" :show-feedback="false">
                    <n-space vertical style="width: 100%">
                      <n-space v-if="showMaterialVideoUpload(material)" align="center" :size="8">
                        <n-upload :show-file-list="false" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/x-matroska,video/x-msvideo,video/x-flv,video/x-ms-wmv,video/ogg,.mp4,.webm,.mov,.m4v,.mkv,.avi,.flv,.wmv,.ogv" :custom-request="options => uploadMaterialVideo(index, options)">
                          <n-button size="small" :loading="uploadingMedia[index] === true">
                            上传视频
                          </n-button>
                        </n-upload>
                        <span class="upload-hint">上传后自动填入地址，也可以粘贴外部视频或 M3U8 链接</span>
                      </n-space>
                      <n-space v-else-if="showMaterialAudioUpload(material)" align="center" :size="8">
                        <n-upload :show-file-list="false" accept="audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/flac,audio/opus,audio/x-ms-wma,.mp3,.m4a,.aac,.wav,.ogg,.flac,.opus,.wma" :custom-request="options => uploadMaterialAudio(index, options)">
                          <n-button size="small" :loading="uploadingMedia[index] === true">
                            上传音频
                          </n-button>
                        </n-upload>
                        <span class="upload-hint">支持 MP3/M4A/AAC/WAV/OGG/FLAC/OPUS/WMA</span>
                      </n-space>
                      <n-input v-model:value="material.media_url" :placeholder="showMaterialVideoUpload(material) ? '上传后自动填入，或填写视频/M3U8链接' : (showMaterialAudioUpload(material) ? '上传音频后自动填入，或填写音频链接' : 'https:// 开头的链接')" />
                    </n-space>
                  </n-form-item>
                </n-gi>
              </n-grid>
            </n-card>
          </div>
          <n-empty v-else description="暂未添加学习资料" size="small" class="material-empty" />
          <n-button dashed block class="add-material-btn" @click="addMaterial">
            + 添加学习资料
          </n-button>

          <n-divider title-placement="left">
            关联题目
          </n-divider>
          <n-form-item label="从现有题库选择（不复制题目数据）">
            <n-select
              v-model:value="selectedQuestionIds"
              multiple
              filterable
              remote
              clearable
              :options="questionOptions"
              :loading="questionSearching"
              :max-tag-count="6"
              placeholder="输入关键词搜索当前学科的题目"
              @search="onQuestionSearch"
              @focus="onQuestionFocus"
            />
          </n-form-item>
          <div class="question-hint">
            只能关联与知识点同学科的题目，最多 100 道。当前已选 {{ selectedQuestionIds.length }} 道。
          </div>
        </n-form>
      </n-spin>

      <template #footer>
        <n-space justify="end">
          <n-button :disabled="saving" @click="close">
            取消
          </n-button>
          <n-button :loading="saving" @click="save('draft')">
            保存草稿
          </n-button>
          <n-button type="primary" :loading="saving" @click="save('published')">
            保存并发布
          </n-button>
        </n-space>
      </template>
    </n-drawer-content>
  </n-drawer>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { phpAdminKnowledgeApi, phpQuestionsApi } from '@/api/php-modules'
import {
  KNOWLEDGE_LEVELS,
  KNOWLEDGE_MATERIAL_TYPES,
  KNOWLEDGE_SUBJECT_OPTIONS,
  knowledgeGradesForLevel,
} from '@/utils/knowledge'
import { plainTextSummary, questionTypeLabel, renderRichText } from '@/views/user/components/question-utils'

const props = defineProps({
  show: { type: Boolean, default: false },
  knowledgeId: { type: Number, default: 0 },
})
const emit = defineEmits(['update:show', 'saved'])

const formRef = ref(null)
const loading = ref(false)
const saving = ref(false)
const questionSearching = ref(false)
const contentMode = ref('preview')
const initializing = ref(false)
const originalStatus = ref('draft')
const selectedQuestionIds = ref([])
const questionOptions = ref([])
const materials = ref([])
const uploadingMedia = reactive({})
let questionSearchTimer = null

const form = reactive(defaultForm())
const subjectOptions = KNOWLEDGE_SUBJECT_OPTIONS
const levelOptions = KNOWLEDGE_LEVELS
const materialTypeOptions = KNOWLEDGE_MATERIAL_TYPES
const drawerWidth = 'min(1080px, 96vw)'

const gradeOptions = computed(() => knowledgeGradesForLevel(form.education_level).map(item => ({
  label: item.label,
  value: item.value,
})))
const keyPointsText = computed({
  get: () => (form.key_points || []).join('\n'),
  set: (value) => { form.key_points = value.split(/\r?\n/).map(item => item.trim()).filter(Boolean) },
})
const difficultiesText = computed({
  get: () => (form.difficulties || []).join('\n'),
  set: (value) => { form.difficulties = value.split(/\r?\n/).map(item => item.trim()).filter(Boolean) },
})
const commonMistakesText = computed({
  get: () => (form.common_mistakes || []).join('\n'),
  set: (value) => { form.common_mistakes = value.split(/\r?\n/).map(item => item.trim()).filter(Boolean) },
})
const previewContent = computed(() => {
  const content = form.content_html || ''
  if (!content.trim())
    return '<span class="preview-placeholder">暂无讲解内容</span>'
  return renderRichText(content)
})

function defaultForm() {
  return {
    id: 0,
    subject: '数学',
    education_level: 'junior',
    grade: '',
    textbook_version: '',
    chapter: '',
    title: '',
    summary: '',
    content_html: '',
    key_points: [],
    difficulties: [],
    common_mistakes: [],
    sort_order: 0,
    status: 'draft',
  }
}

function emptyMaterial(index = 0) {
  return {
    material_type: 'text',
    title: '',
    content: '',
    media_url: '',
    sort_order: index + 1,
  }
}

function resetForm() {
  Object.assign(form, defaultForm())
  materials.value = []
  selectedQuestionIds.value = []
  questionOptions.value = []
  contentMode.value = 'preview'
  originalStatus.value = 'draft'
}

watch(
  () => props.show,
  async (visible) => {
    if (visible)
      await initialise()
  },
)

watch(
  () => form.education_level,
  (level) => {
    if (initializing.value)
      return
    if (form.grade && !knowledgeGradesForLevel(level).some(item => item.value === form.grade))
      form.grade = ''
  },
)

watch(
  () => form.subject,
  (value, oldValue) => {
    if (initializing.value || value === oldValue)
      return
    selectedQuestionIds.value = []
    questionOptions.value = []
    if (oldValue)
      window.$message?.info('已切换学科，请重新选择关联题目')
  },
)

async function initialise() {
  resetForm()
  loading.value = true
  initializing.value = true
  try {
    if (props.knowledgeId) {
      const result = await phpAdminKnowledgeApi.get(props.knowledgeId)
      const data = result.data || {}
      const knowledge = data.knowledge || {}
      Object.assign(form, {
        id: Number(knowledge.id) || props.knowledgeId,
        subject: knowledge.subject || '数学',
        education_level: knowledge.education_level || 'junior',
        grade: knowledge.grade || '',
        textbook_version: knowledge.textbook_version || '',
        chapter: knowledge.chapter || '',
        title: knowledge.title || '',
        summary: knowledge.summary || '',
        content_html: knowledge.content_html || '',
        key_points: knowledge.key_points || [],
        difficulties: knowledge.difficulties || [],
        common_mistakes: knowledge.common_mistakes || [],
        sort_order: Number(knowledge.sort_order) || 0,
        status: knowledge.status || 'draft',
      })
      originalStatus.value = knowledge.status || 'draft'
      materials.value = (data.materials || []).map((item, index) => ({
        material_type: item.material_type || 'text',
        title: item.title || '',
        content: item.content || '',
        media_url: item.media_url || '',
        sort_order: Number(item.sort_order) || index + 1,
      }))
      selectedQuestionIds.value = (data.question_ids || []).map(id => Number(id)).filter(Boolean)
      questionOptions.value = (data.linked_questions || []).map(item => ({
        label: questionOptionLabel(item),
        value: Number(item.id),
      }))
    }
  }
  catch (error) {
    window.$message?.error(error.message || '知识点加载失败')
    emit('update:show', false)
  }
  finally {
    loading.value = false
    initializing.value = false
  }
}

function onLevelChange(level) {
  if (form.grade && !knowledgeGradesForLevel(level).some(item => item.value === form.grade))
    form.grade = ''
}

function addMaterial() {
  materials.value.push(emptyMaterial(materials.value.length))
}

function removeMaterial(index) {
  materials.value.splice(index, 1)
}

function showMaterialContent(material) {
  return material.material_type === 'text' || material.material_type === 'reading'
}

function showMaterialUrl(material) {
  return material.material_type !== 'text'
}

function showMaterialVideoUpload(material) {
  return material.material_type === 'video' || material.material_type === 'animation'
}

function showMaterialAudioUpload(material) {
  return material.material_type === 'audio'
}

function isInternalMediaUrl(value) {
  return /^\/api\.php\?action=knowledge_media&token=[a-f0-9]{32}(?:&format=hls)?$/.test(String(value || '').trim())
}

async function waitTranscode(jobId) {
  if (!jobId)
    throw new Error('缺少转码任务')
  for (let i = 0; i < 300; i++) {
    await new Promise(resolve => setTimeout(resolve, 2000))
    const result = await phpAdminKnowledgeApi.transcodeStatus(jobId)
    const status = result.data || {}
    if (status.status === 'done') {
      if (!status.url)
        throw new Error('转码完成但没有播放地址')
      return status.url
    }
    if (status.status === 'failed')
      throw new Error(status.error || '媒体转码失败')
  }
  throw new Error('转码超时，请稍后重试')
}

async function uploadMaterialVideo(index, options = {}) {
  const raw = options?.file?.file
  if (!raw)
    return
  if (raw.size > 50 * 1024 * 1024) {
    window.$message?.warning('视频文件不能超过 50MB')
    options.onError?.(new Error('文件过大'))
    return
  }
  uploadingMedia[index] = true
  try {
    const result = await phpAdminKnowledgeApi.uploadMedia(raw, 'material')
    const material = materials.value[index]
    const jobId = result.data?.job_id
    window.$message?.success('视频已上传，正在转码')
    const url = await waitTranscode(jobId)
    if (material) {
      material.media_url = url
      if (!material.title)
        material.title = result.data?.filename || ''
    }
    window.$message?.success('视频转码完成')
    options.onFinish?.()
  }
  catch (error) {
    window.$message?.error(error.message || '视频上传失败')
    options.onError?.(error)
  }
  finally {
    uploadingMedia[index] = false
  }
}

async function uploadMaterialAudio(index, options = {}) {
  const raw = options?.file?.file
  if (!raw)
    return
  if (raw.size > 50 * 1024 * 1024) {
    window.$message?.warning('音频文件不能超过 50MB')
    options.onError?.(new Error('文件过大'))
    return
  }
  uploadingMedia[index] = true
  try {
    const result = await phpAdminKnowledgeApi.uploadMedia(raw, 'material')
    const material = materials.value[index]
    const jobId = result.data?.job_id
    window.$message?.success('音频已上传，正在转码')
    const url = await waitTranscode(jobId)
    if (material) {
      material.media_url = url
      if (!material.title)
        material.title = result.data?.filename || ''
    }
    window.$message?.success('音频转码完成')
    options.onFinish?.()
  }
  catch (error) {
    window.$message?.error(error.message || '音频上传失败')
    options.onError?.(error)
  }
  finally {
    uploadingMedia[index] = false
  }
}

function questionOptionLabel(question) {
  const summary = plainTextSummary(question.content, 42)
  return `Q${question.id} · ${questionTypeLabel(question.question_type)} · ${summary || '无题干摘要'}`
}

async function searchQuestions(keyword = '') {
  if (!form.subject)
    return
  questionSearching.value = true
  try {
    const result = await phpQuestionsApi.list({
      scope: 'manage_all',
      subject: form.subject,
      education_level: form.education_level || '',
      keyword,
      page: 1,
      page_size: 20,
    })
    const previous = new Map(questionOptions.value.map(item => [item.value, item]))
    const selected = selectedQuestionIds.value
      .map(id => previous.get(id))
      .filter(Boolean)
    const found = (result.data?.items || []).map(item => ({
      label: questionOptionLabel(item),
      value: Number(item.id),
    }))
    const merged = new Map()
    for (const item of [...selected, ...found])
      merged.set(item.value, item)
    questionOptions.value = [...merged.values()]
  }
  catch (error) {
    window.$message?.error(error.message || '题目搜索失败')
  }
  finally {
    questionSearching.value = false
  }
}

function onQuestionSearch(keyword) {
  window.clearTimeout(questionSearchTimer)
  questionSearchTimer = window.setTimeout(searchQuestions, 300, keyword)
}

function onQuestionFocus() {
  window.clearTimeout(questionSearchTimer)
  questionSearchTimer = window.setTimeout(searchQuestions, 200, '')
}

function close() {
  emit('update:show', false)
}

function validateBeforeSave() {
  if (!form.title.trim()) {
    window.$message?.warning('请填写知识点标题')
    return false
  }
  if (!form.subject || !form.education_level) {
    window.$message?.warning('请选择学科和学段')
    return false
  }
  for (let index = 0; index < materials.value.length; index++) {
    const material = materials.value[index]
    if (material.material_type === 'text' && !String(material.content || '').trim()) {
      window.$message?.warning(`第 ${index + 1} 条文字资料需要填写内容`)
      return false
    }
    if (material.material_type === 'reading' && !String(material.content || '').trim() && !String(material.media_url || '').trim()) {
      window.$message?.warning(`第 ${index + 1} 条补充阅读需要填写内容或链接`)
      return false
    }
    if (['animation', 'video', 'audio'].includes(material.material_type) && !String(material.media_url || '').trim()) {
      window.$message?.warning(`第 ${index + 1} 条资料需要上传 MP4 或填写媒体链接`)
      return false
    }
    const mediaUrl = String(material.media_url || '').trim()
    if (showMaterialUrl(material) && mediaUrl && !isInternalMediaUrl(mediaUrl) && !/^https?:\/\//i.test(mediaUrl)) {
      window.$message?.warning(`第 ${index + 1} 条媒体链接必须以 http:// 或 https:// 开头`)
      return false
    }
  }
  return true
}

async function save(status) {
  if (!validateBeforeSave())
    return
  form.status = status
  saving.value = true
  try {
    const payload = {
      ...form,
      materials: materials.value.map((item, index) => ({
        material_type: item.material_type,
        title: item.title,
        content: item.content,
        media_url: item.media_url,
        sort_order: Number(item.sort_order) || index + 1,
      })),
      question_ids: selectedQuestionIds.value,
    }
    const result = await phpAdminKnowledgeApi.save(payload)
    window.$message?.success(result.message || '已保存')
    emit('update:show', false)
    emit('saved', result.data)
  }
  catch (error) {
    window.$message?.error(error.message || '保存失败')
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.status-alert {
  margin-bottom: 14px;
}
.editor-form {
  padding-bottom: 8px;
}
.content-tabs {
  width: 100%;
}
.content-preview {
  min-height: 180px;
  max-height: 360px;
  overflow-y: auto;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.content-preview :deep(img) {
  max-width: 100%;
  max-height: 280px;
  object-fit: contain;
}
.content-preview :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
.material-editor-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.material-editor {
  background: var(--n-color-embedded);
}
.material-editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.material-empty {
  padding: 16px 0;
}
.add-material-btn {
  margin-top: 10px;
}
.upload-hint {
  color: var(--n-text-color-3);
  font-size: 12px;
}
.question-hint {
  margin-top: -10px;
  color: var(--n-text-color-3);
  font-size: 12px;
}
.preview-placeholder {
  color: var(--n-text-color-3);
}
</style>
