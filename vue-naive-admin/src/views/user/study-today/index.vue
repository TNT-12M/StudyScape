<template>
  <AppPage class="student-overview" show-footer>
    <section class="student-banner" aria-labelledby="today-heading">
      <div class="student-banner-copy">
        <span class="student-banner-kicker"><i class="i-fe-calendar" aria-hidden="true" /> {{ today.date || '今日' }}</span>
        <h1 id="today-heading">
          今天该做什么
        </h1>
        <p>按顺序处理待复习知识点和错题，或继续上次的课程。</p>
      </div>
      <div class="student-banner-actions">
        <RouterLink class="student-banner-action" to="/app/practice">
          开始刷题 <i class="i-fe-arrow-right" aria-hidden="true" />
        </RouterLink>
        <button type="button" class="student-banner-action student-banner-action--quiet" :disabled="loading || reportLoading" @click="loadAll">
          <i class="i-fe-refresh-cw" aria-hidden="true" /> 刷新数据
        </button>
      </div>
    </section>

    <div class="student-stack">
      <NCard class="student-panel" title="行动建议" :aria-busy="loading">
        <template #header-extra>
          <span class="student-muted">按紧迫度排序</span>
        </template>
        <div v-if="loading && !today.date" class="state-wrap">
          <NSpin size="medium" />
        </div>
        <NEmpty v-else-if="todayFailed && !today.date" description="暂时无法加载行动建议，请刷新重试" />
        <NEmpty v-else-if="!tasks.length" description="今天的任务都完成啦，可以自由安排学习" />
        <ol v-else class="task-list">
          <li v-for="(task, index) in tasks" :key="task.key" class="task-row" :class="{ 'task-row--first': index === 0 }">
            <span class="task-index" aria-hidden="true">{{ index + 1 }}</span>
            <div class="task-body">
              <span class="student-muted">{{ taskLabel(task.key) }}</span>
              <b>{{ task.text }}</b>
            </div>
            <RouterLink class="task-action" :to="taskRoutes[task.key] || '/app/practice'" :aria-label="`去完成：${taskLabel(task.key)}`">
              去完成 <i class="i-fe-arrow-right" aria-hidden="true" />
            </RouterLink>
          </li>
        </ol>
      </NCard>

      <section aria-labelledby="today-stats-heading">
        <h2 id="today-stats-heading" class="student-section-title">
          今天的进度
        </h2>
        <div class="student-metrics">
          <div v-for="item in stats" :key="item.label" class="student-metric">
            <span class="student-metric-label"><i :class="item.icon" aria-hidden="true" /> {{ item.label }}</span>
            <strong>{{ item.value }}</strong>
            <span class="student-muted">{{ item.hint }}</span>
          </div>
        </div>
      </section>
    </div>

    <div class="student-stack">
      <div class="student-columns">
        <NCard class="student-panel" title="到期复习">
          <template #header-extra>
            <NButton v-if="today.review?.due_count" size="tiny" quaternary @click="router.push('/app/knowledge')">
              全部 {{ today.review.due_count }}
            </NButton>
          </template>
          <NList v-if="reviewItems.length">
            <NListItem v-for="item in reviewItems" :key="item.knowledge_id">
              <div class="row-between">
                <div>
                  <b>{{ item.title }}</b>
                  <div class="student-muted">
                    {{ item.subject }} · 掌握度 {{ item.mastery }}%
                  </div>
                </div>
                <NButton size="tiny" secondary @click="router.push(`/app/knowledge/${item.knowledge_id}`)">
                  复习
                </NButton>
              </div>
            </NListItem>
          </NList>
          <NEmpty v-else :description="today.date ? '暂无到期复习的知识点' : '暂无复习数据'" />
        </NCard>
        <NCard class="student-panel" title="待重做的错题">
          <template #header-extra>
            <NButton v-if="today.wrong?.pending" size="tiny" quaternary @click="router.push('/app/knowledge/wrong')">
              全部 {{ today.wrong.pending }}
            </NButton>
          </template>
          <NList v-if="wrongItems.length">
            <NListItem v-for="item in wrongItems" :key="item.question_id">
              <div class="row-between">
                <div>
                  <b>{{ item.knowledge_title || `题目 #${item.question_id}` }}</b>
                  <div class="student-muted">
                    {{ item.source || '错题本' }} · {{ item.added_at || '最近加入' }}
                  </div>
                </div>
                <NButton size="tiny" secondary @click="router.push('/app/knowledge/wrong')">
                  重做
                </NButton>
              </div>
            </NListItem>
          </NList>
          <NEmpty v-else :description="today.date ? '暂无待重做的错题' : '暂无错题数据'" />
        </NCard>
      </div>

      <NCard v-if="today.lesson" class="student-panel" title="下一课时">
        <div class="row-between">
          <div>
            <b>{{ today.lesson.course_title }} · {{ today.lesson.lesson_title }}</b>
            <div class="student-muted">
              上次学习：{{ today.lesson.updated_at || '最近' }}
            </div>
          </div>
          <NButton size="small" type="primary" secondary @click="router.push(`/app/courses/${today.lesson.course_id}`)">
            继续学习
          </NButton>
        </div>
      </NCard>
    </div>

    <NCard class="student-panel" title="学习报告" :aria-busy="reportLoading">
      <template #header-extra>
        <div class="report-period" role="group" aria-label="学习报告时间范围">
          <button
            v-for="option in [7, 30, 90]"
            :key="option"
            type="button"
            :aria-pressed="days === option"
            :disabled="reportLoading"
            @click="switchDays(option)"
          >
            {{ option }} 天
          </button>
        </div>
      </template>

      <div v-if="reportLoading" class="state-wrap">
        <NSpin size="medium" />
      </div>
      <NEmpty v-else-if="reportFailed" description="暂时无法加载学习报告，请刷新重试" />
      <div v-else class="report-content">
        <div class="student-metrics">
          <div v-for="item in reportStats" :key="item.label" class="report-stat">
            <span class="student-muted">{{ item.label }}</span>
            <b>{{ item.value }}</b>
          </div>
        </div>

        <VChart v-if="daily.length" class="trend-chart" :option="trendOption" autoresize />
        <NEmpty v-else description="这段时间还没有作答记录" />

        <div class="student-columns">
          <section>
            <div class="sub-title">
              薄弱知识点 Top5
            </div>
            <NList v-if="weakItems.length" size="small">
              <NListItem v-for="item in weakItems" :key="item.knowledge_id">
                <div class="row-between">
                  <div>
                    <b>{{ item.title }}</b>
                    <div class="student-muted">
                      {{ item.subject }} · 错 {{ item.wrong }}/{{ item.total }} 题
                    </div>
                  </div>
                  <NTag size="small" :type="item.accuracy < 60 ? 'error' : 'warning'">
                    {{ item.accuracy }}%
                  </NTag>
                </div>
              </NListItem>
            </NList>
            <NEmpty v-else description="暂无薄弱知识点" size="small" />
          </section>
          <section>
            <div class="sub-title">
              分学科分布
            </div>
            <NList v-if="subjectItems.length" size="small">
              <NListItem v-for="item in subjectItems" :key="item.subject">
                <div class="row-between">
                  <b>{{ item.subject }}</b>
                  <span class="student-muted">
                    {{ item.total }} 题 · 正确率 {{ item.accuracy ?? 0 }}%
                  </span>
                </div>
              </NListItem>
            </NList>
            <NEmpty v-else description="暂无学科数据" size="small" />
          </section>
        </div>
      </div>
    </NCard>
  </AppPage>
</template>

<script setup>
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { NButton, NCard, NEmpty, NList, NListItem, NSpin, NTag } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'
import VChart from 'vue-echarts'
import { useRouter } from 'vue-router'
import { phpStudyApi } from '@/api/php-modules'
import { useAppStore } from '@/store'
import { createThemeColorReader } from '@/utils/cssVar'

use([CanvasRenderer, BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent])

const router = useRouter()
const appStore = useAppStore()
const chartColor = createThemeColorReader(() => appStore.isDark)

const today = reactive({})
const report = reactive({})
const loading = ref(true)
const reportLoading = ref(true)
const todayFailed = ref(false)
const reportFailed = ref(false)
const days = ref(30)

const taskRoutes = {
  review: '/app/knowledge',
  wrong_book: '/app/knowledge/wrong',
  course: '/app/courses',
  draft: '/app/practice',
  practice: '/app/practice',
  checkin: '/app/games/chemistry-island',
}

const taskLabels = {
  review: '知识点复习',
  wrong_book: '错题回顾',
  course: '课程学习',
  draft: '刷题草稿',
  practice: '自由刷题',
  checkin: '化学小岛打卡',
}

const tasks = computed(() => today.tasks || [])
const reviewItems = computed(() => today.review?.items || [])
const wrongItems = computed(() => today.wrong?.items || [])
const daily = computed(() => report.daily || [])
const weakItems = computed(() => report.weak || [])
const subjectItems = computed(() => report.subjects || [])

const stats = computed(() => [
  { label: '待复习知识点', value: today.review?.due_count ?? '—', hint: '到期需回顾', icon: 'i-fe-book-open' },
  { label: '待重做错题', value: today.wrong?.pending ?? '—', hint: today.wrong ? `已攻克 ${today.wrong.conquered ?? 0} 道` : '错题回顾', icon: 'i-fe-edit-2' },
  { label: '今日正确率', value: today.answers?.accuracy == null ? '—' : `${today.answers.accuracy}%`, hint: today.answers ? `今日作答 ${today.answers.total ?? 0} 题` : '今日作答', icon: 'i-fe-target' },
  { label: '连续打卡', value: today.checkin ? `${today.checkin.streak ?? 0} 天` : '—', hint: today.points ? `今日积分 ${today.points.today ?? 0}` : '今日积分', icon: 'i-fe-calendar' },
])

const reportStats = computed(() => {
  const s = report.summary || {}

  return [
    { label: '作答总数', value: `${s.answers ?? 0} 题` },
    { label: '整体正确率', value: s.accuracy == null ? '—' : `${s.accuracy}%` },
    { label: '活跃天数', value: `${s.active_days ?? 0} 天` },
    { label: '积分净增', value: s.points_net ?? 0 },
  ]
})

const trendOption = computed(() => ({
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(23, 23, 23, 0.92)',
    borderWidth: 0,
    textStyle: { color: '#fff', fontSize: 12 },
  },
  legend: {
    data: ['作答数', '正确率'],
    textStyle: { color: chartColor('--app-text-2', '#333639'), fontSize: 12 },
  },
  color: ['#3C2ECA', '#1DC981'],
  grid: { left: 12, right: 12, top: 40, bottom: 12, containLabel: true },
  xAxis: {
    type: 'category',
    data: daily.value.map(item => item.date.slice(5)),
    axisLabel: { color: chartColor('--app-text-3', '#666'), fontSize: 11 },
    axisLine: { lineStyle: { color: chartColor('--n-border-color', '#e0e0e0') } },
  },
  yAxis: [
    {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: chartColor('--app-text-3', '#666'), fontSize: 11 },
      splitLine: { lineStyle: { color: chartColor('--n-border-color', '#e0e0e0'), type: 'dashed' } },
    },
    {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { formatter: '{value}%', color: chartColor('--app-text-3', '#666'), fontSize: 11 },
      splitLine: { show: false },
    },
  ],
  series: [
    {
      name: '作答数',
      type: 'bar',
      barMaxWidth: 22,
      data: daily.value.map(item => item.total),
    },
    {
      name: '正确率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      connectNulls: true,
      data: daily.value.map(item => item.accuracy),
    },
  ],
}))

function taskLabel(key) {
  return taskLabels[key] || '学习任务'
}

async function loadToday() {
  loading.value = true
  todayFailed.value = false

  try {
    Object.assign(today, (await phpStudyApi.today()).data || {})
  }
  catch (error) {
    todayFailed.value = true
    window.$message.error(error.message || '今日学习台加载失败')
  }
  finally {
    loading.value = false
  }
}

async function loadReport() {
  reportLoading.value = true
  reportFailed.value = false

  try {
    Object.assign(report, (await phpStudyApi.report(days.value)).data || {})
  }
  catch (error) {
    reportFailed.value = true
    window.$message.error(error.message || '学习报告加载失败')
  }
  finally {
    reportLoading.value = false
  }
}

function switchDays(value) {
  if (reportLoading.value || (days.value === value && !reportFailed.value))
    return
  days.value = value
  loadReport()
}

function loadAll() {
  loadToday()
  loadReport()
}

onMounted(loadAll)
</script>

<style scoped>
.task-list,
.report-content {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
}
.report-content {
  gap: 16px;
}
.task-row,
.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
}
.task-row {
  padding: 8px 10px;
  border: 1px solid var(--ss-line);
  border-radius: 10px;
}
.task-row--first {
  background: var(--ss-accent-soft);
}
.task-index {
  display: grid;
  place-items: center;
  flex: 0 0 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--ss-subtle);
  color: var(--ss-accent);
  font-size: 13px;
  font-weight: 750;
}
.task-row--first .task-index {
  background: var(--ss-brand);
  color: var(--ss-on-brand);
}
.task-body {
  display: grid;
  gap: 2px;
  flex: 1;
}
.task-body,
.row-between > div {
  min-width: 0;
  overflow-wrap: anywhere;
}
.task-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  padding: 3px 6px;
  flex: 0 0 auto;
  color: var(--ss-accent);
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
}
.task-action:hover {
  text-decoration: underline;
}
.row-between :deep(.n-button),
.row-between :deep(.n-tag) {
  flex-shrink: 0;
}
.state-wrap {
  display: grid;
  place-items: center;
  min-height: 104px;
}
.trend-chart {
  width: 100%;
  height: 260px;
}
.report-period {
  display: inline-flex;
  gap: 3px;
  padding: 3px;
  border-radius: 9px;
  background: var(--ss-subtle);
}
.report-period button {
  min-height: 34px;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--ss-muted);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.report-period button[aria-pressed='true'] {
  background: var(--ss-surface);
  border-color: var(--ss-line);
  color: var(--ss-accent);
  font-weight: 750;
}
.report-period button:disabled {
  cursor: wait;
}
.report-stat {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--ss-subtle);
}
.report-stat b {
  color: var(--ss-ink);
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}
.sub-title {
  margin-bottom: 8px;
  font-weight: 700;
}
@media (max-width: 420px) {
  .task-row {
    gap: 6px;
    padding-inline: 7px;
  }
  .task-action i {
    display: none;
  }
}
</style>
