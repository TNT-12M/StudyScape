<template>
  <n-modal
    :show="show"
    preset="card"
    :title="courseForm.id ? '编辑课程' : '新建课程'"
    style="width: 780px; max-width: 94vw"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-spin :show="courseLoading">
      <div class="modal-body">
        <n-form :model="courseForm" label-placement="top">
          <n-form-item label="课程标题" required>
            <n-input v-model:value="courseForm.title" placeholder="例如：初中数学 · 有理数精讲" maxlength="120" show-count />
          </n-form-item>
          <n-form-item label="简介">
            <n-input v-model:value="courseForm.summary" type="textarea" :rows="2" placeholder="一句话介绍课程" maxlength="300" show-count />
          </n-form-item>
          <n-form-item label="描述">
            <n-input v-model:value="courseForm.description" type="textarea" :rows="3" placeholder="课程详细介绍" maxlength="2000" show-count />
          </n-form-item>

          <n-grid :cols="2" :x-gap="16" responsive="screen" item-responsive>
            <n-gi span="2 m:1">
              <n-form-item label="学科" required>
                <n-input v-model:value="courseForm.subject" placeholder="例如：数学" maxlength="30" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="学段">
                <n-select v-model:value="courseForm.education_level" :options="levelOptions" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="年级">
                <n-input v-model:value="courseForm.grade" placeholder="例如：七年级 / 高一" maxlength="20" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="主题">
                <n-input v-model:value="courseForm.theme" placeholder="例如：同步提升" maxlength="60" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="访问级别">
                <n-select v-model:value="courseForm.access_level" :options="accessOptions" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="试看课时数">
                <n-input-number v-model:value="courseForm.trial_lessons" :min="0" :max="999" style="width: 100%" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="状态">
                <n-select v-model:value="courseForm.status" :options="courseStatusOptions" />
              </n-form-item>
            </n-gi>
            <n-gi span="2 m:1">
              <n-form-item label="排序（越小越靠前）">
                <n-input-number v-model:value="courseForm.sort_order" :min="0" :max="100000" style="width: 100%" />
              </n-form-item>
            </n-gi>
          </n-grid>

          <n-form-item label="封面 URL">
            <n-input v-model:value="courseForm.cover" placeholder="https://… 或 /uploads/…" maxlength="500" />
          </n-form-item>
          <n-form-item label="标签">
            <n-dynamic-tags v-model:value="courseTags" />
          </n-form-item>
          <n-form-item label="关联知识点 ID">
            <NSpace vertical style="width: 100%">
              <n-dynamic-tags v-model:value="knowledgeIdTags" />
              <span class="field-hint">输入知识点 ID 后回车，提交时转为数字数组；留空则解除全部关联</span>
            </NSpace>
          </n-form-item>
        </n-form>
      </div>
    </n-spin>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">
          取消
        </NButton>
        <NButton type="primary" :loading="courseSaving" :disabled="courseLoading" @click="saveCourse">
          保存
        </NButton>
      </NSpace>
    </template>
  </n-modal>
</template>

<script setup>
import { NButton, NSpace } from 'naive-ui'
import { reactive, ref } from 'vue'
import { courseApi } from '@/api/courses'
import { accessOptions, courseStatusOptions, levelOptions, normalizeIdList } from '../meta'

defineProps({ show: Boolean })
const emit = defineEmits(['update:show', 'done'])

const courseLoading = ref(false)
const courseSaving = ref(false)
const courseTags = ref([])
const knowledgeIdTags = ref([])
const courseForm = reactive({
  id: 0,
  title: '',
  summary: '',
  description: '',
  subject: '',
  education_level: 'junior',
  grade: '',
  cover: '',
  theme: '',
  access_level: 'free',
  trial_lessons: 0,
  status: 'draft',
  sort_order: 0,
})

function resetCourseForm() {
  Object.assign(courseForm, {
    id: 0,
    title: '',
    summary: '',
    description: '',
    subject: '',
    education_level: 'junior',
    grade: '',
    cover: '',
    theme: '',
    access_level: 'free',
    trial_lessons: 0,
    status: 'draft',
    sort_order: 0,
  })
  courseTags.value = []
  knowledgeIdTags.value = []
}

function fillCourseForm(course = {}, knowledgeIds = []) {
  Object.assign(courseForm, {
    id: Number(course.id) || 0,
    title: course.title || '',
    summary: course.summary || '',
    description: course.description || '',
    subject: course.subject || '',
    education_level: course.education_level || 'junior',
    grade: course.grade || '',
    cover: course.cover || '',
    theme: course.theme || '',
    access_level: course.access_level === 'vip' ? 'vip' : 'free',
    trial_lessons: Number(course.trial_lessons) || 0,
    status: course.status || 'draft',
    sort_order: Number(course.sort_order) || 0,
  })
  courseTags.value = Array.isArray(course.tags) ? course.tags.map(item => String(item)) : []
  knowledgeIdTags.value = (knowledgeIds || []).map(id => String(id))
}

let courseEditSeq = 0

function close() {
  emit('update:show', false)
}

function open(row) {
  courseEditSeq += 1
  resetCourseForm()
  emit('update:show', true)
  if (row)
    loadCourse(row)
}

async function loadCourse(row) {
  const seq = ++courseEditSeq
  resetCourseForm()
  Object.assign(courseForm, {
    id: Number(row.id) || 0,
    title: row.title || '',
    summary: row.summary || '',
    subject: row.subject || '',
    education_level: row.education_level || 'junior',
    grade: row.grade || '',
    cover: row.cover || '',
    theme: row.theme || '',
    access_level: row.access_level === 'vip' ? 'vip' : 'free',
    trial_lessons: Number(row.trial_lessons) || 0,
    status: row.status || 'draft',
    sort_order: Number(row.sort_order) || 0,
  })
  courseTags.value = Array.isArray(row.tags) ? row.tags.map(item => String(item)) : []
  courseLoading.value = true
  try {
    const res = await courseApi.adminGet(row.id)
    if (seq !== courseEditSeq)
      return
    const data = res.data || {}
    fillCourseForm(data.course || {}, data.knowledge_point_ids || [])
  }
  catch (e) {
    if (seq === courseEditSeq)
      $message.error(e.message || '请求失败')
  }
  finally {
    if (seq === courseEditSeq)
      courseLoading.value = false
  }
}

async function saveCourse() {
  if (!courseForm.title.trim()) {
    $message.warning('请填写课程标题')
    return
  }
  if (!courseForm.subject.trim()) {
    $message.warning('请填写课程学科')
    return
  }
  courseSaving.value = true
  try {
    await courseApi.adminSave({
      id: courseForm.id || undefined,
      title: courseForm.title.trim(),
      summary: courseForm.summary,
      description: courseForm.description,
      subject: courseForm.subject.trim(),
      education_level: courseForm.education_level,
      grade: courseForm.grade,
      cover: courseForm.cover,
      theme: courseForm.theme,
      tags: courseTags.value.map(item => String(item).trim()).filter(Boolean),
      access_level: courseForm.access_level,
      trial_lessons: Number(courseForm.trial_lessons) || 0,
      status: courseForm.status,
      sort_order: Number(courseForm.sort_order) || 0,
      knowledge_point_ids: normalizeIdList(knowledgeIdTags.value),
    })
    $message.success('课程已保存')
    close()
    emit('done')
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    courseSaving.value = false
  }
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
