<template>
  <AppPage>
    <n-card title="课程管理" :bordered="false">
      <template #header-extra>
        <NSpace wrap>
          <n-select
            v-model:value="filters.status"
            :options="statusFilterOptions"
            style="width: 130px"
            @update:value="reload"
          />
          <n-input
            v-model:value="filters.keyword"
            clearable
            placeholder="标题 / 学科关键词"
            style="width: 220px"
            @keyup.enter="reload"
          />
          <NButton :loading="loading" @click="reload">
            刷新
          </NButton>
          <NButton type="primary" @click="openCreate">
            新建课程
          </NButton>
        </NSpace>
      </template>

      <n-data-table
        :columns="columns"
        :data="courses"
        :loading="loading"
        :row-key="row => row.id"
        :pagination="false"
        :scroll-x="1450"
        bordered
        size="small"
      />
      <n-empty v-if="!loading && !courses.length" class="empty-state" description="暂无课程，点击右上角新建" />
      <div v-if="total > pageSize" class="pagination-wrap">
        <n-pagination
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          :page-slot="5"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>
    </n-card>

    <!-- 新建 / 编辑课程 -->
    <n-modal
      v-model:show="showCourseModal"
      preset="card"
      :title="courseForm.id ? '编辑课程' : '新建课程'"
      style="width: 780px; max-width: 94vw"
      :mask-closable="false"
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
          <NButton @click="showCourseModal = false">
            取消
          </NButton>
          <NButton type="primary" :loading="courseSaving" :disabled="courseLoading" @click="saveCourse">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <!-- 课时管理 -->
    <n-drawer v-model:show="showLessonDrawer" :width="drawerWidth" placement="right">
      <n-drawer-content :title="lessonDrawerTitle" closable :native-scrollbar="false">
        <NSpace vertical size="medium">
          <NSpace justify="space-between" align="center">
            <NButton type="primary" @click="openLessonCreate">
              新增课时
            </NButton>
            <NButton :loading="lessonsLoading" @click="refreshLessons">
              刷新
            </NButton>
          </NSpace>

          <n-data-table
            :columns="lessonColumns"
            :data="lessons"
            :loading="lessonsLoading"
            :row-key="row => row.id"
            :pagination="false"
            :scroll-x="960"
            size="small"
          />
          <n-empty v-if="!lessonsLoading && !lessons.length" description="暂无课时，点击「新增课时」" />
        </NSpace>
      </n-drawer-content>
    </n-drawer>

    <!-- 新建 / 编辑课时 -->
    <n-modal
      v-model:show="showLessonModal"
      preset="card"
      :title="lessonForm.id ? '编辑课时' : '新增课时'"
      style="width: 760px; max-width: 94vw"
      :mask-closable="false"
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
          <NButton @click="showLessonModal = false">
            取消
          </NButton>
          <NButton type="primary" :loading="lessonSaving" @click="saveLesson">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <!-- 学习进度 -->
    <n-drawer v-model:show="showProgressDrawer" :width="drawerWidth" placement="right">
      <n-drawer-content :title="progressDrawerTitle" closable :native-scrollbar="false">
        <n-spin :show="progressLoading">
          <NSpace vertical size="large">
            <n-card title="用户汇总" size="small" :bordered="false">
              <n-data-table
                :columns="progressUserColumns"
                :data="progressPerUser"
                :pagination="false"
                size="small"
              />
              <n-empty v-if="!progressLoading && !progressPerUser.length" description="暂无学习汇总" />
            </n-card>
            <n-card title="学习明细" size="small" :bordered="false">
              <n-data-table
                :columns="progressDetailColumns"
                :data="progressRows"
                :pagination="false"
                :scroll-x="1050"
                size="small"
              />
              <n-empty v-if="!progressLoading && !progressRows.length" description="暂无学习明细" />
            </n-card>
          </NSpace>
        </n-spin>
      </n-drawer-content>
    </n-drawer>
  </AppPage>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { computed, h, onMounted, reactive, ref } from 'vue'
import { courseApi } from '@/api/courses'
import { phpKnowledgeApi } from '@/api/php-modules'
import { useSessionStore } from '@/store'

const session = useSessionStore()
const drawerWidth = 'min(920px, 94vw)'

// ===== 列表 =====
const loading = ref(false)
const courses = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filters = reactive({ status: 'all', keyword: '' })

const statusFilterOptions = [
  { label: '全部', value: 'all' },
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已归档', value: 'archived' },
]
const levelOptions = [
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]
const accessOptions = [
  { label: '免费', value: 'free' },
  { label: 'VIP 专区', value: 'vip' },
]
const courseStatusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已归档', value: 'archived' },
]
const lessonStatusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
]

const COURSE_STATUS_MAP = {
  draft: { label: '草稿', type: 'default' },
  published: { label: '已发布', type: 'success' },
  archived: { label: '已归档', type: 'warning' },
}
const LESSON_STATUS_MAP = {
  draft: { label: '草稿', type: 'default' },
  published: { label: '已发布', type: 'success' },
}
const PROGRESS_STATUS_MAP = {
  learning: { label: '学习中', type: 'info' },
  completed: { label: '已完成', type: 'success' },
}

function levelLabel(value) {
  if (value === 'senior')
    return '高中'
  if (value === 'junior')
    return '初中'
  return value || '—'
}

function statusTag(status, map) {
  const item = map[status] || { label: status || '未知', type: 'default' }
  return h(NTag, { size: 'small', type: item.type }, { default: () => item.label })
}

function utcToLocal(value) {
  const text = String(value || '').trim()
  if (!text)
    return '—'
  const date = new Date(`${text.replace(' ', 'T')}Z`)
  if (Number.isNaN(date.getTime()))
    return text
  return date.toLocaleString('zh-CN', { hour12: false })
}

function formatSeconds(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60
  if (hours)
    return `${hours} 时 ${minutes} 分`
  if (minutes)
    return `${minutes} 分 ${rest} 秒`
  return `${rest} 秒`
}

function normalizeIdList(list) {
  const seen = new Set()
  const out = []
  for (const item of list || []) {
    const id = Number(String(item).trim())
    if (!Number.isInteger(id) || id <= 0 || seen.has(id))
      continue
    seen.add(id)
    out.push(id)
  }
  return out
}

function confirmDialog({ title, content, positiveText = '确定', type = 'warning' }) {
  return new Promise((resolve) => {
    const open = type === 'error' ? $dialog.error : $dialog.warning
    open({
      title,
      content,
      positiveText,
      negativeText: '取消',
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      onClose: () => resolve(false),
    })
  })
}

const columns = [
  { title: 'ID', key: 'id', width: 60 },
  {
    title: '标题',
    key: 'title',
    minWidth: 220,
    render: row => h('div', [
      h('div', { style: 'font-weight:600' }, row.title || '未命名课程'),
      h('div', { style: 'font-size:12px;color:var(--n-text-color-3)' }, row.summary || ''),
    ]),
  },
  {
    title: '学科 / 学段',
    key: 'subject',
    width: 140,
    render: row => `${row.subject || '—'} · ${levelLabel(row.education_level)}`,
  },
  {
    title: '访问',
    key: 'access_level',
    width: 80,
    render: row => h(NTag, { size: 'small', type: row.access_level === 'vip' ? 'warning' : 'default' }, {
      default: () => (row.access_level === 'vip' ? 'VIP' : '免费'),
    }),
  },
  { title: '状态', key: 'status', width: 90, render: row => statusTag(row.status, COURSE_STATUS_MAP) },
  {
    title: '课时（发布/总）',
    key: 'lessons',
    width: 110,
    render: row => `${Number(row.published_lessons) || 0} / ${Number(row.lesson_count) || 0}`,
  },
  { title: '学习记录', key: 'progress_rows', width: 90, render: row => Number(row.progress_rows) || 0 },
  { title: '排序', key: 'sort_order', width: 70 },
  {
    title: '更新时间',
    key: 'updated_at',
    width: 170,
    render: row => (row.updated_at ? utcToLocal(row.updated_at) : (row.created_at || '—')),
  },
  { title: '操作', key: 'actions', width: 330, fixed: 'right', render: renderActions },
]

function renderActions(row) {
  const actions = [
    h(NButton, { size: 'small', type: 'primary', ghost: true, onClick: () => openEdit(row) }, { default: () => '编辑' }),
    h(NButton, { size: 'small', onClick: () => openLessons(row) }, { default: () => '课时' }),
    h(NButton, { size: 'small', onClick: () => openProgress(row) }, { default: () => '进度' }),
    h(NButton, { size: 'small', type: 'warning', ghost: true, onClick: () => archiveCourse(row) }, { default: () => '归档' }),
  ]
  if (session.isRoot) {
    actions.push(h(NButton, { size: 'small', type: 'error', ghost: true, onClick: () => removeCourse(row) }, { default: () => '删除' }))
  }
  return h(NSpace, { size: 'small', wrap: false }, { default: () => actions })
}

async function loadList() {
  loading.value = true
  try {
    const res = await courseApi.adminList({
      status: filters.status,
      keyword: filters.keyword.trim(),
      page: page.value,
      page_size: pageSize.value,
    })
    const data = res.data || {}
    courses.value = data.courses || []
    total.value = Number(data.total) || 0
    if (!courses.value.length && page.value > 1) {
      page.value -= 1
      await loadList()
    }
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    loading.value = false
  }
}

function reload() {
  page.value = 1
  loadList()
}

function handlePageChange(value) {
  page.value = value
  loadList()
}

// ===== 课程表单 =====
const showCourseModal = ref(false)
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

function openCreate() {
  courseEditSeq += 1
  resetCourseForm()
  showCourseModal.value = true
}

async function openEdit(row) {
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
  showCourseModal.value = true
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
    showCourseModal.value = false
    await loadList()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    courseSaving.value = false
  }
}

async function archiveCourse(row) {
  const ok = await confirmDialog({
    title: '归档课程',
    content: `确定归档「${row.title}」？归档后学生端不再展示，可再编辑改回已发布。`,
    positiveText: '归档',
  })
  if (!ok)
    return
  try {
    await courseApi.adminDelete({ id: row.id, hard: 0 })
    $message.success('课程已归档')
    await loadList()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
}

async function removeCourse(row) {
  const ok = await confirmDialog({
    title: '彻底删除课程',
    content: `确定彻底删除「${row.title}」？课时、题目关联与学习记录会一并删除，且不可恢复。`,
    positiveText: '彻底删除',
    type: 'error',
  })
  if (!ok)
    return
  try {
    await courseApi.adminDelete({ id: row.id, hard: 1 })
    $message.success('课程已彻底删除')
    await loadList()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
}

// ===== 课时 =====
const showLessonDrawer = ref(false)
const lessonsLoading = ref(false)
const lessons = ref([])
const lessonCourse = ref(null)
const lessonDrawerTitle = computed(() => (lessonCourse.value?.title ? `课时管理 · ${lessonCourse.value.title}` : '课时管理'))

const lessonColumns = [
  { title: 'ID', key: 'id', width: 60 },
  { title: '标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '时长', key: 'duration_minutes', width: 90, render: row => `${Number(row.duration_minutes) || 0} 分钟` },
  {
    title: '视频',
    key: 'video_token',
    width: 80,
    render: row => (row.video_token ? h(NTag, { size: 'small', type: 'success' }, { default: () => '有' }) : '—'),
  },
  { title: '状态', key: 'status', width: 90, render: row => statusTag(row.status, LESSON_STATUS_MAP) },
  { title: '排序', key: 'sort_order', width: 70 },
  { title: '关联题目', key: 'question_ids', width: 90, render: row => (row.question_ids || []).length },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, { size: 'small', onClick: () => openLessonEdit(row) }, { default: () => '编辑' }),
        h(NButton, { size: 'small', type: 'error', ghost: true, onClick: () => deleteLesson(row) }, { default: () => '删除' }),
      ],
    }),
  },
]

async function openLessons(row) {
  lessonCourse.value = { id: row.id, title: row.title }
  showLessonDrawer.value = true
  await loadLessons(row.id)
}

async function loadLessons(courseId) {
  if (!courseId)
    return
  lessonsLoading.value = true
  try {
    const res = await courseApi.adminGet(courseId)
    const data = res.data || {}
    if (data.course)
      lessonCourse.value = data.course
    lessons.value = data.lessons || []
  }
  catch (e) {
    $message.error(e.message || '请求失败')
    lessons.value = []
  }
  finally {
    lessonsLoading.value = false
  }
}

function refreshLessons() {
  if (lessonCourse.value?.id)
    loadLessons(lessonCourse.value.id)
}

// ===== 课时表单 =====
const showLessonModal = ref(false)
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

function openLessonCreate() {
  resetLessonForm(lessonCourse.value?.id)
  lessonForm.sort_order = lessons.value.length
  showLessonModal.value = true
}

function openLessonEdit(row) {
  Object.assign(lessonForm, {
    id: Number(row.id) || 0,
    course_id: Number(row.course_id) || lessonCourse.value?.id || 0,
    title: row.title || '',
    summary: row.summary || '',
    unit: row.unit || '',
    content_html: row.content_html || '',
    video_token: row.video_token || '',
    duration_minutes: Number(row.duration_minutes) || 0,
    sort_order: Number(row.sort_order) || 0,
    status: row.status === 'published' ? 'published' : 'draft',
  })
  lessonQuestionTags.value = (row.question_ids || []).map(id => String(id))
  lessonMaterialTags.value = (row.material_ids || []).map(id => String(id))
  showLessonModal.value = true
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
    showLessonModal.value = false
    await loadLessons(lessonForm.course_id)
    await loadList()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    lessonSaving.value = false
  }
}

async function deleteLesson(row) {
  const ok = await confirmDialog({
    title: '删除课时',
    content: `确定删除课时「${row.title}」？相关题目关联与学习记录会一并删除。`,
    positiveText: '删除',
    type: 'error',
  })
  if (!ok)
    return
  try {
    await courseApi.adminLessonDelete(row.id)
    $message.success('课时已删除')
    await loadLessons(lessonCourse.value?.id)
    await loadList()
  }
  catch (e) {
    $message.error(e.message || '请求失败')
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

// ===== 学习进度 =====
const showProgressDrawer = ref(false)
const progressLoading = ref(false)
const progressCourse = ref(null)
const progressRows = ref([])
const progressPerUser = ref([])
const progressDrawerTitle = computed(() => (progressCourse.value?.title ? `学习进度 · ${progressCourse.value.title}` : '学习进度'))

const userNames = computed(() => {
  const map = {}
  for (const row of progressRows.value) {
    if (row.user_id != null && row.username)
      map[row.user_id] = row.username
  }
  return map
})

function userName(userId) {
  if (userId == null)
    return '未知用户'
  return userNames.value[userId] || `用户 #${userId}`
}

const progressUserColumns = [
  { title: '用户', key: 'user_id', minWidth: 140, render: row => userName(row.user_id) },
  { title: '课时数', key: 'lessons', width: 90 },
  { title: '已完成', key: 'done', width: 90 },
  {
    title: '完成率',
    key: 'rate',
    width: 90,
    render: (row) => {
      const count = Number(row.lessons) || 0
      const done = Number(row.done) || 0
      return count ? `${Math.round((done * 100) / count)}%` : '0%'
    },
  },
  { title: '观看时长', key: 'seconds', minWidth: 120, render: row => formatSeconds(row.seconds) },
]

const progressDetailColumns = [
  { title: '用户名', key: 'username', width: 130, render: row => row.username || userName(row.user_id) },
  { title: '课时', key: 'lesson_title', minWidth: 180, ellipsis: { tooltip: true }, render: row => row.lesson_title || `#${row.lesson_id}` },
  { title: '状态', key: 'status', width: 90, render: row => statusTag(row.status, PROGRESS_STATUS_MAP) },
  { title: '观看秒数', key: 'watched_seconds', width: 100, render: row => Number(row.watched_seconds) || 0 },
  { title: '最后位置', key: 'last_position', width: 100, render: row => Number(row.last_position) || 0 },
  { title: '更新时间', key: 'updated_at', width: 170, render: row => row.updated_at || '—' },
  { title: '完成时间', key: 'completed_at', width: 170, render: row => row.completed_at || '—' },
]

async function openProgress(row) {
  progressCourse.value = row
  progressRows.value = []
  progressPerUser.value = []
  showProgressDrawer.value = true
  progressLoading.value = true
  try {
    const res = await courseApi.adminProgress(row.id)
    const data = res.data || {}
    progressRows.value = data.rows || []
    progressPerUser.value = data.per_user || []
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    progressLoading.value = false
  }
}

onMounted(loadList)
</script>

<style scoped>
.empty-state {
  margin-top: 24px;
}

.pagination-wrap {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.modal-body {
  max-height: 68vh;
  overflow: auto;
  padding-right: 6px;
}

.field-hint {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
