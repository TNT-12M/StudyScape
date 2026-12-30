<template>
  <AppPage class="student-overview" show-footer>
    <div class="courses-page">
      <section class="courses-hero" aria-labelledby="courses-heading">
        <div class="courses-hero-copy">
          <span class="courses-kicker"><i class="i-fe-play-circle" aria-hidden="true" /> 课程中心</span>
          <h1 id="courses-heading">
            跟着课程，把知识点逐一打通
          </h1>
          <p>按学段与学科挑选课程，随时接着上次的进度继续学习。</p>
        </div>
        <div class="courses-hero-note" aria-label="课程总数">
          <strong>{{ total || courses.length }}</strong>
          <span>门可学习课程</span>
        </div>
      </section>

      <section class="courses-panel" aria-labelledby="courses-list-heading">
        <header class="courses-panel-head">
          <h2 id="courses-list-heading">
            全部课程
          </h2>
          <div class="courses-panel-tools">
            <n-tag v-if="vipActive" type="warning" size="small">
              ✨ VIP 已生效
            </n-tag>
            <n-button size="small" secondary :loading="loading" @click="load">
              <template #icon>
                <i class="i-fe-refresh-cw" aria-hidden="true" />
              </template>
              刷新
            </n-button>
          </div>
        </header>

        <div class="courses-filters">
          <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" class="filter-select" @update:value="search" />
          <n-select v-model:value="filters.subject" clearable filterable :options="subjectOptions" placeholder="全部学科" class="filter-select" @update:value="search" />
          <n-input v-model:value="filters.keyword" clearable placeholder="搜索课程" class="filter-keyword" @keyup.enter="search" />
          <n-button type="primary" @click="search">
            搜索
          </n-button>
        </div>

        <n-alert v-if="error" type="error" closable class="courses-error" @close="error = ''">
          {{ error }}
          <n-button size="tiny" class="courses-retry" @click="load">
            重试
          </n-button>
        </n-alert>

        <n-spin :show="loading">
          <div v-if="courses.length" class="course-grid">
            <article
              v-for="course in courses" :key="course.id" class="course-card" role="button" tabindex="0"
              :aria-label="`查看课程：${course.title}`"
              @click="openCourse(course)" @keydown.enter.prevent="openCourse(course)" @keydown.space.prevent="openCourse(course)"
            >
              <div class="cover" :class="{ 'cover--image': !!course.cover }">
                <img v-if="course.cover" :src="course.cover" alt="" loading="lazy" decoding="async" @error="course.cover = ''">
                <div v-else class="cover-fallback">
                  <span class="cover-theme">{{ course.theme || course.subject || '学境课程' }}</span>
                  <span class="cover-title">{{ course.title.slice(0, 2) }}</span>
                </div>
                <div class="cover-tags">
                  <n-tag v-if="course.access.access_level === 'vip'" type="warning" size="tiny">
                    💎 VIP
                  </n-tag>
                  <n-tag v-else size="tiny">
                    免费
                  </n-tag>
                </div>
              </div>
              <div class="course-body">
                <h3 class="course-title">
                  {{ course.title }}
                </h3>
                <p class="course-summary">
                  {{ course.summary || '暂无简介' }}
                </p>
                <div class="course-meta">
                  <span class="course-chip">{{ course.subject || '综合' }}</span>
                  <span class="course-chip">{{ course.education_level === 'senior' ? '高中' : '初中' }}</span>
                  <span v-for="tag in (course.tags || []).slice(0, 2)" :key="tag" class="course-chip course-chip--accent">{{ tag }}</span>
                </div>
                <div class="course-progress">
                  <n-progress
                    type="line" :percentage="course.progress_percent" :show-indicator="false"
                    color="var(--ss-accent)"
                  />
                  <span class="muted">{{ course.lesson_completed }}/{{ course.lesson_total }} 课时</span>
                </div>
              </div>
            </article>
          </div>
          <n-skeleton v-else-if="loading" text :repeat="6" class="courses-skeleton" />
          <n-empty v-else description="暂无课程" class="empty" />
        </n-spin>

        <n-pagination
          v-if="total > pageSize"
          v-model:page="page" class="courses-pager"
          :item-count="total" :page-size="pageSize" @update:page="load"
        />
      </section>

      <section v-if="myLearning.length" class="courses-panel" aria-labelledby="courses-continue-heading">
        <header class="courses-panel-head">
          <h2 id="courses-continue-heading">
            继续学习
          </h2>
        </header>
        <div class="continue-grid">
          <button v-for="item in myLearning" :key="item.id" type="button" class="continue-card" @click="openCourse(item)">
            <span class="continue-copy">
              <strong>{{ item.title }}</strong>
              <span class="muted">已学 {{ item.done }}/{{ item.touched }} 课时 · 最近 {{ item.last_at || '' }}</span>
            </span>
            <span class="continue-go" aria-hidden="true"><i class="i-fe-arrow-right" /></span>
          </button>
        </div>
      </section>
    </div>
  </AppPage>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'

const router = useRouter()
const loading = ref(false)
const error = ref('')
const courses = ref([])
const myLearning = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 12
const vipActive = ref(false)
// 空字符串会被 Naive 当成已选值（占位符不显示），未选择统一用 null
const filters = reactive({ education_level: null, subject: null, keyword: '' })
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]

const subjectOptions = ['语文', '数学', '英语', '物理', '化学', '生物', '道德与法治', '历史', '地理']
  .map(s => ({ label: s, value: s }))

function search() {
  page.value = 1
  load()
}

async function load() {
  loading.value = true
  try {
    const [res, mine] = await Promise.all([
      courseApi.list({ ...filters, page: page.value, page_size: pageSize }),
      courseApi.myLearning().catch(() => null),
    ])
    courses.value = res.data?.courses || []
    total.value = Number(res.data?.total || 0)
    vipActive.value = Boolean(res.data?.vip_active)
    myLearning.value = mine?.data?.courses || []
  }
  catch (e) {
    error.value = e.message || '课程加载失败'
    $message.error(error.value)
  }
  finally { loading.value = false }
}

function openCourse(course) {
  router.push({ name: 'AppCourseDetail', params: { id: course.id } })
}

onMounted(load)
</script>

<style scoped>
.courses-page {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.courses-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  min-width: 0;
  padding: clamp(22px, 4vw, 36px);
  color: var(--ss-hero-ink);
  border-radius: 18px;
  background: linear-gradient(115deg, var(--ss-hero), var(--ss-hero-end));
}
.courses-hero-copy {
  min-width: 0;
}
.courses-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ss-hero-accent);
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
}
.courses-hero h1 {
  margin: 8px 0 6px;
  font-size: clamp(25px, 4vw, 36px);
  font-weight: 750;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.courses-hero p {
  margin: 0;
  color: var(--ss-hero-muted);
  font-size: 14px;
  line-height: 1.6;
}
.courses-hero-note {
  display: grid;
  gap: 2px;
  flex: 0 0 auto;
  min-width: 124px;
  padding: 12px 14px;
  border: 1px solid rgb(194 240 217 / 34%);
  border-radius: 12px;
  background: rgb(11 47 43 / 30%);
  text-align: center;
}
.courses-hero-note strong {
  font-size: 24px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.courses-hero-note span {
  color: var(--ss-hero-muted);
  font-size: 12px;
}
.courses-panel {
  min-width: 0;
  padding: 16px 18px 18px;
  border: 1px solid var(--ss-line);
  border-radius: 15px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
}
.courses-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 34px;
  margin-bottom: 8px;
}
.courses-panel-head h2 {
  margin: 0;
  color: var(--ss-ink);
  font-size: 16px;
  font-weight: 700;
}
.courses-panel-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}
.courses-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.filter-select {
  width: 140px;
}
.filter-keyword {
  width: 240px;
}
.courses-error {
  margin-bottom: 12px;
}
.courses-retry {
  margin-left: 8px;
}
.course-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}
.course-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--ss-line);
  border-radius: 14px;
  background: var(--ss-surface);
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
.course-card:hover {
  border-color: var(--ss-accent);
  box-shadow: var(--ss-shadow);
  transform: translateY(-1px);
}
.course-card:focus-visible {
  outline: 2px solid var(--ss-accent);
  outline-offset: 2px;
}
.cover {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 132px;
  overflow: hidden;
  border-radius: 11px;
  color: var(--ss-hero-ink);
  background:
    radial-gradient(circle at 88% 12%, rgb(194 240 217 / 26%), transparent 46%),
    linear-gradient(135deg, var(--ss-hero), var(--ss-hero-end));
}
.cover--image {
  background: var(--ss-subtle);
}
.cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cover-fallback {
  display: grid;
  justify-items: center;
  gap: 6px;
  text-align: center;
}
.cover-theme {
  color: var(--ss-hero-muted);
  font-size: 12px;
  letter-spacing: 0.04em;
}
.cover-title {
  font-size: 30px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 4px;
}
.cover-tags {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
}
.course-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  padding: 12px 2px 2px;
}
.course-title {
  margin: 0;
  color: var(--ss-ink);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.course-summary {
  display: -webkit-box;
  margin: 6px 0 0;
  min-height: 41.6px;
  overflow: hidden;
  color: var(--ss-muted);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.course-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.course-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ss-subtle);
  color: var(--ss-muted);
  font-size: 11.5px;
  line-height: 1.5;
}
.course-chip--accent {
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
}
.course-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: auto;
  padding-top: 12px;
}
.muted {
  color: var(--ss-muted);
  font-size: 12px;
}
.courses-skeleton {
  margin: 12px 0;
}
.empty {
  padding: 56px 0;
}
.courses-pager {
  display: flex;
  justify-content: center;
  margin-top: 18px;
}
.continue-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}
.continue-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--ss-line);
  border-radius: 12px;
  background: var(--ss-surface);
  color: var(--ss-ink);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s;
}
.continue-card:hover {
  border-color: var(--ss-accent);
  background: var(--ss-accent-soft);
}
.continue-card:focus-visible {
  outline: 2px solid var(--ss-accent);
  outline-offset: 2px;
}
.continue-copy {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.continue-copy strong {
  color: var(--ss-ink);
  font-size: 14px;
  font-weight: 650;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.continue-go {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
}
@media (max-width: 640px) {
  .courses-hero {
    align-items: flex-start;
    flex-direction: column;
  }
  .courses-hero h1 {
    font-size: 22px;
  }
  .courses-hero-note {
    display: flex;
    align-items: baseline;
    align-self: stretch;
    gap: 8px;
    text-align: left;
  }
  .courses-filters > :deep(.filter-select),
  .courses-filters > :deep(.filter-keyword) {
    width: 100%;
  }
  .courses-filters > :deep(.n-button) {
    width: 100%;
  }
}
</style>
