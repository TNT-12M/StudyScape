<template>
  <n-modal
    :show="show"
    preset="card"
    :title="lessonForm.id ? '编辑课时' : '新增课时'"
    style="width: 760px; max-width: 94vw"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <div class="modal-body">
      <n-form :model="lessonForm" label-placement="top">
        <n-form-item label="课时标题" required>
          <n-input v-model:value="lessonForm.title" placeholder="例如：第一讲 · 正负数的意义" maxlength="120" show-count />
        </n-form-item>
        <n-form-item label="简介">
          <n-input v-model:value="lessonForm.summary" type="textarea" :rows="2" placeholder="一句话介绍本课时" maxlength="300" show-count />
        </n-form-item>
        <n-form-item label="所属单元">
          <n-input v-model:value="lessonForm.unit" placeholder="例如：第一单元 · 数与式（可留空）" maxlength="60" />
        </n-form-item>
        <n-form-item label="图文内容（支持 HTML）">
          <n-input
            v-model:value="lessonForm.content_html"
            type="textarea"
            :rows="8"
            placeholder="支持基础 HTML，例如 &lt;p&gt;…&lt;/p&gt;、&lt;img src=&quot;…&quot;&gt;"
          />
        </n-form-item>

        <n-grid :cols="2" :x-gap="16" responsive="screen" item-responsive>
          <n-gi span="2 m:1">
            <n-form-item label="时长（分钟）">
              <n-input-number v-model:value="lessonForm.duration_minutes" :min="0" :max="600" style="width: 100%" />
            </n-form-item>
          </n-gi>
          <n-gi span="2 m:1">
            <n-form-item label="排序（越小越靠前）">
              <n-input-number v-model:value="lessonForm.sort_order" :min="0" :max="100000" style="width: 100%" />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-form-item label="状态">
          <n-select v-model:value="lessonForm.status" :options="lessonStatusOptions" style="width: 200px" />
        </n-form-item>

        <n-form-item label="视频">
          <NSpace vertical style="width: 100%">
            <NSpace align="center">
              <n-upload
                :show-file-list="false"
                :custom-request="noopRequest"
                @before-upload="handleVideoBeforeUpload"
              >
                <NButton :loading="videoUploading" :disabled="videoUploading">
                  选择视频文件
                </NButton>
              </n-upload>
              <span class="field-hint">上传用途为 course，成功后自动填入 token</span>
            </NSpace>
            <n-input
              v-model:value="lessonForm.video_token"
              clearable
              :maxlength="32"
              placeholder="32 位视频 token，可手动粘贴"
            />
            <NSpace v-if="lessonForm.video_token" align="center">
              <NTag size="small" type="success">
                已设置视频
              </NTag>
              <NButton size="tiny" text type="error" @click="lessonForm.video_token = ''">
                清空
              </NButton>
            </NSpace>
          </NSpace>
        </n-form-item>

        <n-form-item label="课后练习题目 ID">
          <NSpace vertical style="width: 100%">
            <n-dynamic-tags v-model:value="lessonQuestionTags" />
            <span class="field-hint">输入题目 ID 后回车，提交时转为数字数组</span>
          </NSpace>
        </n-form-item>
        <n-form-item label="关联资料 ID">
          <NSpace vertical style="width: 100%">
            <n-dynamic-tags v-model:value="lessonMaterialTags" />
            <span class="field-hint">讲义/试卷等资料中心文件 ID，学生可在课时页下载</span>
          </NSpace>
        </n-form-item>
      </n-form>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">
          取消
        </NButton>
        <NButton type="primary" :loading="lessonSaving" @click="saveLesson">
          保存
        </NButton>
      </NSpace>
    </template>
  </n-modal>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { reactive, ref } from 'vue'
import { courseApi } from '@/api/courses'
import { phpKnowledgeApi } from '@/api/php-modules'
import { lessonStatusOptions, normalizeIdList } from '../meta'

defineProps({ show: Boolean })
const emit = defineEmits(['update:show', 'done'])

const lessonSaving = ref(false)
const videoUploading = ref(false)
const lessonQuestionTags = ref([])
const lessonMaterialTags = ref([])
const lessonForm = reactive({
  id: 0,
  course_id: 0,
  title: '',
  summary: '',
  unit: '',
  content_html: '',
  video_token: '',
  duration_minutes: 0,
  sort_order: 0,
  status: 'draft',
})

function resetLessonForm(courseId) {
  Object.assign(lessonForm, {
    id: 0,
    course_id: courseId || 0,
    title: '',
    summary: '',
    unit: '',
    content_html: '',
    video_token: '',
    duration_minutes: 0,
    sort_order: 0,
    status: 'draft',
  })
  lessonQuestionTags.value = []
  lessonMaterialTags.value = []
}

function close() {
  emit('update:show', false)
}

function open({ courseId, lesson, sortOrder = 0 } = {}) {
  if (lesson) {
    Object.assign(lessonForm, {
      id: Number(lesson.id) || 0,
      course_id: Number(lesson.course_id) || courseId || 0,
      title: lesson.title || '',
      summary: lesson.summary || '',
      unit: lesson.unit || '',
      content_html: lesson.content_html || '',
      video_token: lesson.video_token || '',
      duration_minutes: Number(lesson.duration_minutes) || 0,
      sort_order: Number(lesson.sort_order) || 0,
      status: lesson.status === 'published' ? 'published' : 'draft',
    })
    lessonQuestionTags.value = (lesson.question_ids || []).map(id => String(id))
    lessonMaterialTags.value = (lesson.material_ids || []).map(id => String(id))
  }
  else {
    resetLessonForm(courseId)
    lessonForm.sort_order = sortOrder
  }
  emit('update:show', true)
}

async function saveLesson() {
  if (!lessonForm.course_id) {
    $message.warning('缺少所属课程')
    return
  }
  if (!lessonForm.title.trim()) {
    $message.warning('请填写课时标题')
    return
  }
  const token = String(lessonForm.video_token || '').trim().toLowerCase()
  if (token && !/^[a-f0-9]{32}$/.test(token)) {
    $message.warning('视频标识须为 32 位十六进制 token')
    return
  }
  lessonSaving.value = true
  try {
    await courseApi.adminLessonSave({
      id: lessonForm.id || undefined,
      course_id: lessonForm.course_id,
      title: lessonForm.title.trim(),
      summary: lessonForm.summary,
      unit: lessonForm.unit,
      content_html: lessonForm.content_html,
      video_token: token,
      duration_minutes: Number(lessonForm.duration_minutes) || 0,
      sort_order: Number(lessonForm.sort_order) || 0,
      status: lessonForm.status,
      question_ids: normalizeIdList(lessonQuestionTags.value),
      material_ids: normalizeIdList(lessonMaterialTags.value),
    })
    $message.success('课时已保存')
    close()
    emit('done', lessonForm.course_id)
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    lessonSaving.value = false
  }
}

function noopRequest() {}

async function handleVideoBeforeUpload({ file } = {}) {
  const raw = file?.file
  if (!raw)
    return false
  videoUploading.value = true
  try {
    const res = await phpKnowledgeApi.uploadMedia(raw, 'course')
    const token = String(res.data?.token || '').trim().toLowerCase()
    if (!token) {
      $message.error('上传成功但未返回视频标识')
    }
    else {
      lessonForm.video_token = token
      $message.success('视频已上传')
    }
  }
  catch (e) {
    $message.error(e.message || '视频上传失败')
  }
  finally {
    videoUploading.value = false
  }
  return false
}

defineExpose({ open })
</script>

<style scoped>
.modal-body {
  max-height: 68vh;
  overflow: auto;
  padding-right: 6px;
}

.field-hint {
  font-size: 12px;
  color: var(--app-text-3);
}
</style>
