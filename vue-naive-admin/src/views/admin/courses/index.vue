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
    <CourseFormModal ref="courseModalRef" v-model:show="courseModalShow" @done="onCourseSaved" />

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
    <LessonFormModal ref="lessonModalRef" v-model:show="lessonModalShow" @done="onLessonSaved" />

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
import { useSessionStore } from '@/store'
import CourseFormModal from './components/CourseFormModal.vue'
import LessonFormModal from './components/LessonFormModal.vue'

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
      h('div', { style: 'font-size:12px;color:var(--app-text-3)' }, row.summary || ''),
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
const courseModalRef = ref(null)
const courseModalShow = ref(false)

function openCreate() {
  courseModalRef.value?.open()
}

function openEdit(row) {
  courseModalRef.value?.open(row)
}

async function onCourseSaved() {
  await loadList()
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
const lessonModalRef = ref(null)
const lessonModalShow = ref(false)

function openLessonCreate() {
  lessonModalRef.value?.open({ courseId: lessonCourse.value?.id, sortOrder: lessons.value.length })
}

function openLessonEdit(row) {
  lessonModalRef.value?.open({ courseId: lessonCourse.value?.id, lesson: row })
}

async function onLessonSaved(courseId) {
  await loadLessons(courseId)
  await loadList()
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
</style>
