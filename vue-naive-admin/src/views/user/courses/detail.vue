<template>
  <AppPage class="student-overview">
    <n-spin :show="loading">
      <div v-if="course" class="course-detail">
        <section class="course-hero" aria-labelledby="course-detail-heading">
          <div class="course-hero-main">
            <span class="course-kicker"><i class="i-fe-book-open" aria-hidden="true" /> 课程详情</span>
            <div class="course-title-row">
              <h1 id="course-detail-heading">
                {{ course.title }}
              </h1>
              <n-tag v-if="access.needs_vip" type="warning" size="small">
                💎 VIP 课程
              </n-tag>
              <n-tag v-else size="small" type="success">
                免费
              </n-tag>
            </div>
            <p class="course-hero-summary">
              {{ course.summary || '暂无简介' }}
            </p>
            <div class="course-meta">
              <span class="course-chip">{{ course.subject || '综合' }}</span>
              <span class="course-chip">{{ course.education_level === 'senior' ? '高中' : '初中' }}</span>
              <span v-for="tag in (course.tags || [])" :key="tag" class="course-chip course-chip--accent">{{ tag }}</span>
              <span v-if="course.theme" class="course-chip">主题：{{ course.theme }}</span>
            </div>
            <n-collapse v-if="course.description" class="course-intro">
              <n-collapse-item title="课程介绍" name="desc">
                <div class="course-intro-text">
                  {{ course.description }}
                </div>
              </n-collapse-item>
            </n-collapse>
            <div v-if="course.knowledge_points?.length" class="course-knowledge">
              <span class="course-knowledge-label">关联知识点</span>
              <div class="course-knowledge-tags">
                <button
                  v-for="kp in course.knowledge_points" :key="kp.id" type="button" class="course-knowledge-tag"
                  @click="$router.push(`/app/knowledge/${kp.id}`)"
                >
                  {{ kp.title }}
                </button>
              </div>
            </div>
          </div>
          <div class="course-hero-side">
            <div class="course-progress-box">
              <n-progress type="circle" :percentage="progress.percent" :width="86" color="var(--ss-accent)" />
              <div class="muted">
                {{ progress.lesson_completed }}/{{ progress.lesson_total }} 课时
              </div>
            </div>
            <n-button size="tiny" quaternary @click="$router.push('/app/vip')">
              VIP 中心
            </n-button>
          </div>
        </section>

        <n-alert v-if="access.needs_vip" type="warning" :show-icon="false" class="course-vip-note">
          VIP 课程：可试看前 {{ access.trial_lessons }} 个课时，开通 VIP 后解锁全部。
        </n-alert>

        <div class="course-columns">
          <section class="course-panel course-outline" aria-labelledby="course-outline-heading">
            <header class="course-panel-head">
              <h2 id="course-outline-heading">
                课程目录
              </h2>
              <span class="muted">共 {{ lessons.length }} 课时</span>
            </header>
            <div v-if="lessons.length" class="lesson-groups">
              <div v-for="group in lessonGroups" :key="group.unit || 'default'">
                <div v-if="group.unit" class="unit-title">
                  {{ group.unit }}
                </div>
                <div class="lesson-list">
                  <button
                    v-for="item in group.items" :key="item.id" type="button" class="lesson-item"
                    :class="{ active: currentLessonId === item.id }"
                    :aria-current="currentLessonId === item.id ? 'true' : undefined"
                    @click="openLesson(item)"
                  >
                    <span class="lesson-index">{{ item.index }}</span>
                    <span class="lesson-copy">
                      <span class="lesson-name">{{ item.title }}</span>
                      <span class="muted">{{ item.duration_minutes ? `${item.duration_minutes} 分钟` : '时长未标注' }}</span>
                    </span>
                    <span v-if="!item.accessible" class="lesson-badge" aria-label="需要 VIP">🔒</span>
                    <span v-else-if="item.progress_status === 'completed'" class="lesson-badge lesson-badge--done" aria-label="已完成">✓</span>
                  </button>
                </div>
              </div>
            </div>
            <n-empty v-else description="暂无课时" />
          </section>

          <section class="course-panel course-lesson" aria-labelledby="course-lesson-heading">
            <header class="course-panel-head course-lesson-head">
              <div class="course-lesson-title">
                <span class="course-lesson-kicker"><i class="i-fe-play-circle" aria-hidden="true" /> 当前课时</span>
                <h2 id="course-lesson-heading">
                  {{ lesson?.title || '选择课时开始学习' }}
                </h2>
                <n-tag v-if="lesson?.index" size="tiny">
                  第 {{ lesson.index }} 课
                </n-tag>
              </div>
              <div v-if="lesson && !locked" class="course-lesson-nav">
                <n-button size="tiny" :disabled="!prevId" @click="openLessonById(prevId)">
                  上一课
                </n-button>
                <n-button size="tiny" :disabled="!nextId" @click="openLessonById(nextId)">
                  下一课
                </n-button>
              </div>
            </header>

            <n-skeleton v-if="lessonLoading" text :repeat="8" />
            <div v-else-if="locked" class="locked-box">
              <div class="locked-icon">
                🔒
              </div>
              <h3>该课时需要 VIP</h3>
              <p class="muted">
                本课程为 VIP 课程，试看课时已结束。开通 VIP 或使用积分兑换即可解锁。
              </p>
              <n-space justify="center">
                <n-button type="primary" @click="$router.push('/app/vip')">
                  前往 VIP 中心
                </n-button>
                <n-button @click="openLessonById(lessons[0]?.id)">
                  回到第一课
                </n-button>
              </n-space>
            </div>

            <template v-else-if="lesson">
              <p v-if="lesson.summary" class="lesson-summary">
                {{ lesson.summary }}
              </p>
              <HybridVideoPlayer
                v-if="playbackUrl"
                :src="playbackUrl"
                :start-at="resumePosition"
                @timeupdate="onVideoTime"
                @ended="markCompleted"
              />
              <n-alert v-else type="info" :show-icon="false" class="lesson-novideo">
                本课时没有视频，直接阅读图文内容即可。
              </n-alert>
              <div class="lesson-toolbar">
                <n-button size="small" :loading="savingProgress" @click="savePosition">
                  保存进度
                </n-button>
                <n-button size="small" type="success" :loading="savingProgress" @click="markCompleted">
                  {{ progressStatus === 'completed' ? '已完成' : '标记完成' }}
                </n-button>
                <span class="muted">观看 {{ watchedSeconds }} 秒</span>
              </div>
              <div v-if="lesson.content_html" class="lesson-content" v-html="renderRichText(lesson.content_html)" />
              <template v-if="lessonMaterials.length">
                <n-divider />
                <div class="lesson-practice-title">
                  课时资料
                </div>
                <n-list size="small">
                  <n-list-item v-for="m in lessonMaterials" :key="m.id">
                    <n-thing :title="m.filename" :description="`${formatSize(m.file_size)}${m.access_level === 'vip' ? ' · VIP 专区' : ''}`" />
                    <template #suffix>
                      <n-button size="small" :loading="downloadingId === m.id" @click="downloadMaterial(m)">
                        下载
                      </n-button>
                    </template>
                  </n-list-item>
                </n-list>
              </template>
              <n-divider />
              <div class="lesson-practice">
                <div>
                  <div class="lesson-practice-title">
                    课后练习
                  </div>
                  <div class="muted">
                    {{ questionCount }} 道关联题目，提交后可看解析并加入错题本。
                  </div>
                </div>
                <n-button type="primary" :disabled="!questionCount" :loading="startingPractice" @click="startPractice">
                  开始练习
                </n-button>
              </div>
            </template>
            <n-empty v-else description="从左侧目录选择课时" />
          </section>
        </div>
      </div>
      <n-empty v-else-if="!loading" description="课程不存在或未发布" class="course-missing" />
    </n-spin>
  </AppPage>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { phpMaterialsApi } from '@/api/php-modules'
import { formatFileSize as formatSize } from '@/utils/format'
import { renderRichText } from '@/views/user/components/question-utils'
import HybridVideoPlayer from '@/views/user/knowledge/components/HybridVideoPlayer.vue'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const course = ref(null)
const access = ref({ needs_vip: false, trial_lessons: 0 })
const lessons = ref([])
const lessonGroups = computed(() => {
  const groups = []
  const map = new Map()
  for (const item of lessons.value) {
    const key = item.unit || ''
    if (!map.has(key)) {
      const group = { unit: key, items: [] }
      map.set(key, group)
      groups.push(group)
    }
    map.get(key).items.push(item)
  }
  return groups
})
const progress = ref({ lesson_total: 0, lesson_completed: 0, percent: 0 })
const lesson = ref(null)
const locked = ref(false)
const lessonLoading = ref(false)
const playbackUrl = ref('')
const prevId = ref(null)
const nextId = ref(null)
const questionCount = ref(0)
const progressStatus = ref('learning')
const watchedSeconds = ref(0)
const resumePosition = ref(0)
const lessonMaterials = ref([])
const downloadingId = ref(null)
const savingProgress = ref(false)
const startingPractice = ref(false)
const currentLessonId = ref(0)
let lastPosition = 0
let lastSavedAt = 0

onMounted(load)

onBeforeUnmount(() => {
  if (currentLessonId.value)
    courseApi.saveProgress({ lesson_id: currentLessonId.value, position: lastPosition }).catch(() => {})
})

async function load() {
  loading.value = true
  try {
    const res = await courseApi.detail(route.params.id)
    course.value = res.data?.course || null
    access.value = res.data?.access || access.value
    lessons.value = res.data?.lessons || []
    progress.value = res.data?.progress || progress.value
    const first = lessons.value.find(l => l.accessible) || lessons.value[0]
    if (first)
      await openLesson(first)
  }
  catch (e) { $message.error(e.message || '课程加载失败') }
  finally { loading.value = false }
}

async function openLesson(item) {
  if (!item)
    return
  currentLessonId.value = item.id
  locked.value = false
  lesson.value = null
  playbackUrl.value = ''
  lessonLoading.value = true
  try {
    const res = await courseApi.lesson(item.id)
    const data = res.data || {}
    locked.value = Boolean(data.locked)
    if (locked.value) {
      lesson.value = { ...data.lesson, index: data.lesson?.index }
      return
    }
    lesson.value = data.lesson
    playbackUrl.value = data.playback?.url || ''
    prevId.value = data.prev_lesson_id
    nextId.value = data.next_lesson_id
    questionCount.value = Number(data.question_count || 0)
    progressStatus.value = data.progress?.status || 'learning'
    watchedSeconds.value = Number(data.progress?.watched_seconds || 0)
    lastPosition = Number(data.progress?.last_position || 0)
    resumePosition.value = lastPosition
    lastSavedAt = lastPosition
    lessonMaterials.value = data.materials || []
  }
  catch (e) { $message.error(e.message || '课时加载失败') }
  finally { lessonLoading.value = false }
}

function openLessonById(id) {
  const item = lessons.value.find(l => l.id === id)
  if (item)
    openLesson(item)
}

function onVideoTime(position) {
  lastPosition = Math.max(lastPosition, position)
  watchedSeconds.value = Math.max(watchedSeconds.value, position)
  if (position - lastSavedAt >= 15) {
    lastSavedAt = position
    courseApi.saveProgress({ lesson_id: currentLessonId.value, position }).catch(() => {})
  }
}

async function savePosition() {
  if (!currentLessonId.value)
    return
  savingProgress.value = true
  try {
    const res = await courseApi.saveProgress({ lesson_id: currentLessonId.value, position: lastPosition })
    progress.value = res.data?.progress || progress.value
    $message.success('进度已保存')
  }
  catch (e) { $message.error(e.message || '保存失败') }
  finally { savingProgress.value = false }
}

async function markCompleted() {
  if (!currentLessonId.value)
    return
  savingProgress.value = true
  try {
    const res = await courseApi.saveProgress({ lesson_id: currentLessonId.value, position: lastPosition, completed: 1 })
    progressStatus.value = 'completed'
    progress.value = res.data?.progress || progress.value
    const item = lessons.value.find(l => l.id === currentLessonId.value)
    if (item)
      item.progress_status = 'completed'
    $message.success('课时已完成')
  }
  catch (e) { $message.error(e.message || '操作失败') }
  finally { savingProgress.value = false }
}

async function startPractice() {
  startingPractice.value = true
  try {
    const res = await courseApi.practiceStart(currentLessonId.value)
    const attemptId = res.data?.attempt_id
    if (!attemptId)
      throw new Error('未能创建练习')
    router.push({ name: 'AppPractice', query: { attempt: attemptId, from: 'course' } })
  }
  catch (e) { $message.error(e.message || '开始练习失败') }
  finally { startingPractice.value = false }
}

async function downloadMaterial(material) {
  downloadingId.value = material.id
  try {
    const result = await phpMaterialsApi.token(material.id)
    const token = result.data?.download_token
    if (!token)
      throw new Error('下载授权失败')
    let iframe = document.getElementById('course-material-download-frame')
    if (!iframe) {
      iframe = document.createElement('iframe')
      iframe.id = 'course-material-download-frame'
      iframe.style.display = 'none'
      document.body.appendChild(iframe)
    }
    iframe.src = phpMaterialsApi.downloadUrl(token)
    $message.success('已开始下载')
  }
  catch (error) { $message.error(error.message || '下载失败') }
  finally { downloadingId.value = null }
}
</script>

<style scoped>
.course-detail {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.course-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  min-width: 0;
  padding: clamp(20px, 3.4vw, 32px);
  border: 1px solid var(--ss-line);
  border-radius: 16px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
}
.course-hero-main {
  min-width: 0;
}
.course-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ss-accent);
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
}
.course-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin: 6px 0 8px;
}
.course-title-row h1 {
  margin: 0;
  color: var(--ss-ink);
  font-size: clamp(22px, 3vw, 32px);
  font-weight: 750;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.course-hero-summary {
  margin: 0 0 12px;
  color: var(--ss-muted);
  font-size: 14px;
  line-height: 1.6;
}
.course-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.course-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ss-subtle);
  color: var(--ss-muted);
  font-size: 11.5px;
  line-height: 1.6;
}
.course-chip--accent {
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
}
.course-intro {
  max-width: 720px;
  margin-top: 10px;
}
.course-intro :deep(.n-collapse-item__header) {
  color: var(--ss-muted);
  font-size: 13px;
  font-weight: 600;
}
.course-intro-text {
  white-space: pre-wrap;
  color: var(--ss-muted);
  font-size: 13px;
  line-height: 1.7;
}
.course-knowledge {
  margin-top: 12px;
}
.course-knowledge-label {
  display: block;
  margin-bottom: 6px;
  color: var(--ss-muted);
  font-size: 12px;
}
.course-knowledge-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.course-knowledge-tag {
  padding: 3px 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
}
.course-knowledge-tag:hover {
  border-color: var(--ss-accent);
}
.course-knowledge-tag:focus-visible {
  outline: 2px solid var(--ss-accent);
  outline-offset: 1px;
}
.course-hero-side {
  display: grid;
  justify-items: center;
  gap: 4px;
  flex: 0 0 auto;
}
.course-progress-box {
  display: grid;
  justify-items: center;
  gap: 4px;
  min-width: 110px;
}
.course-vip-note {
  border-radius: 12px;
}
.course-columns {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.8fr);
  gap: 16px;
  align-items: start;
}
.course-panel {
  min-width: 0;
  padding: 16px 18px 18px;
  border: 1px solid var(--ss-line);
  border-radius: 15px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
}
.course-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.course-panel-head h2 {
  margin: 0;
  color: var(--ss-ink);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.course-lesson-head {
  align-items: flex-start;
  flex-wrap: wrap;
}
.course-lesson-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}
.course-lesson-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  color: var(--ss-accent);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
}
.course-lesson-nav {
  display: flex;
  gap: 6px;
}
.lesson-groups {
  display: grid;
  gap: 8px;
}
.unit-title {
  margin: 10px 0 6px;
  padding: 3px 0 3px 9px;
  border-left: 3px solid var(--ss-accent);
  color: var(--ss-muted);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.5;
}
.lesson-list {
  display: grid;
  gap: 4px;
}
.lesson-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--ss-ink);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}
.lesson-item:hover {
  background: var(--ss-subtle);
}
.lesson-item.active {
  border-color: var(--ss-line);
  background: var(--ss-accent-soft);
}
.lesson-item:focus-visible {
  outline: 2px solid var(--ss-accent);
  outline-offset: 1px;
}
.lesson-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background: var(--ss-subtle);
  color: var(--ss-muted);
  font-size: 11.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.lesson-item.active .lesson-index {
  background: var(--ss-accent);
  color: var(--ss-on-brand);
}
.lesson-copy {
  display: grid;
  gap: 1px;
  flex: 1;
  min-width: 0;
}
.lesson-name {
  color: var(--ss-ink);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.lesson-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  min-width: 20px;
  height: 20px;
  border-radius: 999px;
  background: var(--ss-subtle);
  font-size: 11px;
}
.lesson-badge--done {
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
  font-weight: 700;
}
.muted {
  color: var(--ss-muted);
  font-size: 12.5px;
  line-height: 1.5;
}
.lesson-summary {
  margin: 0 0 10px;
  color: var(--ss-muted);
  font-size: 13.5px;
  line-height: 1.6;
}
.lesson-novideo {
  margin-bottom: 12px;
}
.lesson-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 12px 0;
}
.lesson-content {
  color: var(--ss-ink);
  font-size: 14px;
  line-height: 1.9;
  overflow-wrap: anywhere;
}
.lesson-content :deep(p) {
  margin: 0 0 10px;
}
.lesson-content :deep(p:last-child) {
  margin-bottom: 0;
}
.lesson-content :deep(img) {
  max-width: 100%;
  height: auto;
}
.lesson-practice-title {
  margin-bottom: 2px;
  color: var(--ss-ink);
  font-size: 14px;
  font-weight: 700;
}
.lesson-practice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.locked-box {
  padding: 40px 12px;
  text-align: center;
}
.locked-icon {
  font-size: 44px;
}
.locked-box h3 {
  margin: 8px 0;
  color: var(--ss-ink);
}
.course-missing {
  padding: 80px 0;
}
@media (max-width: 1024px) {
  .course-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 640px) {
  .course-hero {
    flex-direction: column;
  }
  .course-hero-side {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .course-progress-box {
    min-width: auto;
  }
}
</style>
