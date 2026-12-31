<template>
  <AppPage>
    <n-spin :show="loading">
      <n-space v-if="course" vertical size="large">
        <n-card :bordered="false">
          <div class="course-head">
            <div>
              <n-space align="center" size="small">
                <h2 class="course-title">
                  {{ course.title }}
                </h2>
                <n-tag v-if="access.needs_vip" type="warning" size="small">
                  💎 VIP 课程
                </n-tag>
                <n-tag v-else size="small" type="success">
                  免费
                </n-tag>
                <n-button size="tiny" quaternary @click="$router.push('/app/vip')">
                  VIP 中心
                </n-button>
              </n-space>
              <p class="muted">
                {{ course.summary || '暂无简介' }}
              </p>
              <n-space size="small" wrap>
                <n-tag size="tiny" type="info">
                  {{ course.subject || '综合' }}
                </n-tag>
                <n-tag size="tiny">
                  {{ course.education_level === 'senior' ? '高中' : '初中' }}
                </n-tag>
                <n-tag v-for="tag in course.tags" :key="tag" size="tiny" type="success">
                  {{ tag }}
                </n-tag>
                <n-tag v-if="course.theme" size="tiny">
                  主题：{{ course.theme }}
                </n-tag>
              </n-space>
              <n-collapse v-if="course.description" style="margin-top:10px">
                <n-collapse-item title="课程介绍" name="desc">
                  <div class="muted" style="white-space:pre-wrap">
                    {{ course.description }}
                  </div>
                </n-collapse-item>
              </n-collapse>
            </div>
            <div class="course-progress-box">
              <n-progress type="circle" :percentage="progress.percent" :width="82" />
              <div class="muted">
                {{ progress.lesson_completed }}/{{ progress.lesson_total }} 课时
              </div>
            </div>
          </div>
          <n-alert v-if="access.needs_vip" type="warning" :show-icon="false" style="margin-top:16px">
            VIP 课程：可试看前 {{ access.trial_lessons }} 个课时，开通 VIP 后解锁全部。
          </n-alert>
          <div v-if="course.knowledge_points?.length" style="margin-top:14px">
            <span class="muted">关联知识点：</span>
            <n-space size="small" style="margin-top:6px">
              <RouterLink
                v-for="kp in course.knowledge_points" :key="kp.id"
                class="kp-link"
                :to="`/app/knowledge/${kp.id}`"
              >
                <n-tag size="small" type="info">
                  {{ kp.title }}
                </n-tag>
              </RouterLink>
            </n-space>
          </div>
        </n-card>

        <n-grid :cols="isMobile ? 1 : 3" :x-gap="16" :y-gap="16">
          <n-gi>
            <n-card title="课程目录" :bordered="false">
              <div v-for="group in lessonGroups" :key="group.unit || 'default'">
                <div v-if="group.unit" class="unit-title">
                  {{ group.unit }}
                </div>
                <n-list clickable>
                  <n-list-item
                    v-for="item in group.items" :key="item.id"
                    :class="{ active: currentLessonId === item.id }"
                    role="button"
                    tabindex="0"
                    :aria-current="currentLessonId === item.id ? 'true' : undefined"
                    @click="openLesson(item)"
                    @keydown.enter="openLesson(item)"
                    @keydown.space.prevent="openLesson(item)"
                  >
                    <n-thing>
                      <template #header>
                        <n-space align="center" size="small">
                          <span class="lesson-index">{{ item.index }}</span>
                          <span>{{ item.title }}</span>
                          <n-tag v-if="!item.accessible" size="tiny">
                            🔒
                          </n-tag>
                          <n-tag v-else-if="item.progress_status === 'completed'" size="tiny" type="success">
                            ✓
                          </n-tag>
                        </n-space>
                      </template>
                      <template #description>
                        <span class="muted">{{ item.duration_minutes ? `${item.duration_minutes} 分钟` : '时长未标注' }}</span>
                      </template>
                    </n-thing>
                  </n-list-item>
                </n-list>
              </div>
              <n-empty v-if="!lessons.length" description="暂无课时" />
            </n-card>
          </n-gi>

          <n-gi span="1 m:2">
            <n-card :bordered="false">
              <template #header>
                <n-space align="center" size="small">
                  <span>{{ lesson?.title || '选择课时开始学习' }}</span>
                  <n-tag v-if="lesson?.index" size="tiny">
                    第 {{ lesson.index }} 课
                  </n-tag>
                </n-space>
              </template>
              <template #header-extra>
                <n-space v-if="lesson && !locked">
                  <n-button size="tiny" :disabled="!prevId" @click="openLessonById(prevId)">
                    上一课
                  </n-button>
                  <n-button size="tiny" :disabled="!nextId" @click="openLessonById(nextId)">
                    下一课
                  </n-button>
                </n-space>
              </template>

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
                <p v-if="lesson.summary" class="muted" style="margin:0 0 10px">
                  {{ lesson.summary }}
                </p>
                <HybridVideoPlayer
                  v-if="playbackUrl"
                  :src="playbackUrl"
                  :start-at="resumePosition"
                  @timeupdate="onVideoTime"
                  @ended="markCompleted"
                />
                <n-alert v-else type="info" :show-icon="false" style="margin-bottom:12px">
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
                <n-space align="center" justify="space-between">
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
                </n-space>
              </template>
              <n-empty v-else description="从左侧目录选择课时" />
            </n-card>
          </n-gi>
        </n-grid>
      </n-space>
      <n-empty v-else-if="!loading" description="课程不存在或未发布" style="padding:80px 0" />
    </n-spin>
  </AppPage>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { phpMaterialsApi } from '@/api/php-modules'
import { useIsMobile } from '@/composables/useIsMobile'
import { formatFileSize as formatSize } from '@/utils/format'
import { renderRichText } from '@/views/user/components/question-utils'
import HybridVideoPlayer from '@/views/user/knowledge/components/HybridVideoPlayer.vue'

const route = useRoute()
const router = useRouter()
const { isMobile } = useIsMobile()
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
let lessonRequestId = 0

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
  const requestId = ++lessonRequestId
  currentLessonId.value = item.id
  locked.value = false
  lesson.value = null
  playbackUrl.value = ''
  lessonLoading.value = true
  try {
    const res = await courseApi.lesson(item.id)
    if (requestId !== lessonRequestId)
      return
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
  catch (e) {
    if (requestId === lessonRequestId)
      $message.error(e.message || '课时加载失败')
  }
  finally {
    if (requestId === lessonRequestId)
      lessonLoading.value = false
  }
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
.course-head {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.course-title {
  margin: 0;
  font-size: 24px;
}
.course-progress-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 110px;
}
.muted {
  color: var(--app-text-3);
  font-size: 12.5px;
}
.lesson-index {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--n-color-embedded);
  font-size: 11px;
  flex-shrink: 0;
}
.kp-link {
  display: inline-flex;
  max-width: 100%;
  border-radius: 3px;
}
.kp-link:hover {
  opacity: 0.85;
}
.active {
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 8%, transparent);
}
.unit-title {
  margin: 10px 0 4px;
  padding: 4px 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--app-text-2);
  border-left: 3px solid rgb(var(--primary-color, 49, 108, 114));
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 6%, transparent);
  border-radius: 2px;
}
.lesson-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0;
}
.lesson-content {
  line-height: 1.9;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.lesson-content :deep(img) {
  max-width: 100%;
  height: auto;
}
.lesson-practice-title {
  font-weight: 700;
  margin-bottom: 2px;
}
.locked-box {
  text-align: center;
  padding: 40px 12px;
}
.locked-icon {
  font-size: 44px;
}
.locked-box h3 {
  margin: 8px 0;
}
</style>
