<template>
  <AppPage show-footer>
    <div class="hero">
      <div>
        <p class="eyebrow">
          今日学习台
        </p>
        <h1>今天该做什么</h1>
        <p class="muted">
          {{ today.date || '今天' }} · 把复习、错题与课程串成一条清晰的学习路线
        </p>
      </div>
      <n-space>
        <n-button secondary :loading="loading" @click="loadAll">
          刷新
        </n-button>
        <n-button type="primary" @click="router.push('/app/practice')">
          开始刷题
        </n-button>
      </n-space>
    </div>

    <n-card class="mt-16" title="行动建议" segmented>
      <template #header-extra>
        <span class="muted">按紧迫度排序 · 最多 3 条</span>
      </template>
      <div v-if="loading && !today.date" class="state-wrap">
        <n-spin size="medium" />
      </div>
      <n-empty v-else-if="!tasks.length" description="今天的任务都完成啦，可以自由安排学习" />
      <n-list v-else>
        <n-list-item v-for="(task, index) in tasks" :key="task.key">
          <div class="task-row">
            <span class="task-index">{{ index + 1 }}</span>
            <div class="task-body">
              <b>{{ task.text }}</b>
              <span class="muted">{{ taskLabel(task.key) }}</span>
            </div>
            <n-button size="small" secondary type="primary" @click="openTask(task.key)">
              去完成
            </n-button>
          </div>
        </n-list-item>
      </n-list>
    </n-card>

    <n-grid class="mt-16" :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
      <n-gi v-for="item in stats" :key="item.label" span="4 m:2 l:1">
        <n-card size="small">
          <div class="stat-label">
            {{ item.label }}
          </div>
          <div class="stat-value">
            {{ item.value }}
          </div>
          <div class="muted stat-hint">
            {{ item.hint }}
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <n-grid class="mt-16" :cols="2" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
      <n-gi span="2 l:1">
        <n-card title="到复习期的知识点" segmented>
          <template #header-extra>
            <n-button v-if="today.review?.due_count" size="tiny" quaternary @click="router.push('/app/knowledge')">
              全部 {{ today.review.due_count }}
            </n-button>
          </template>
          <n-list v-if="reviewItems.length">
            <n-list-item v-for="item in reviewItems" :key="item.knowledge_id">
              <div class="row-between">
                <div>
                  <b>{{ item.title }}</b>
                  <div class="muted">
                    {{ item.subject }} · 掌握度 {{ item.mastery }}%
                  </div>
                </div>
                <n-button size="tiny" secondary @click="router.push(`/app/knowledge/${item.knowledge_id}`)">
                  复习
                </n-button>
              </div>
            </n-list-item>
          </n-list>
          <n-empty v-else description="暂无到期复习的知识点" />
        </n-card>
      </n-gi>
      <n-gi span="2 l:1">
        <n-card title="待消灭的错题" segmented>
          <template #header-extra>
            <n-button v-if="today.wrong?.pending" size="tiny" quaternary @click="router.push('/app/knowledge/wrong')">
              全部 {{ today.wrong.pending }}
            </n-button>
          </template>
          <n-list v-if="wrongItems.length">
            <n-list-item v-for="item in wrongItems" :key="item.question_id">
              <div class="row-between">
                <div>
                  <b>{{ item.knowledge_title || `题目 #${item.question_id}` }}</b>
                  <div class="muted">
                    {{ item.source || '错题本' }} · {{ item.added_at || '最近加入' }}
                  </div>
                </div>
                <n-button size="tiny" secondary @click="router.push('/app/knowledge/wrong')">
                  重做
                </n-button>
              </div>
            </n-list-item>
          </n-list>
          <n-empty v-else description="错题本已全部攻克" />
        </n-card>
      </n-gi>
    </n-grid>

    <n-card v-if="today.lesson" class="mt-16" size="small" :bordered="false">
      <div class="row-between">
        <div>
          <b>🎓 下一课时：{{ today.lesson.course_title }} · {{ today.lesson.lesson_title }}</b>
          <div class="muted">
            上次学习 {{ today.lesson.updated_at || '最近' }}，继续从断点学起
          </div>
        </div>
        <n-button size="small" type="primary" secondary @click="router.push(`/app/courses/${today.lesson.course_id}`)">
          继续学习
        </n-button>
      </div>
    </n-card>

    <n-card class="mt-16" title="学习报告" segmented>
      <template #header-extra>
        <n-button-group size="small">
          <n-button
            v-for="option in [7, 30, 90]"
            :key="option"
            :type="days === option ? 'primary' : 'default'"
            @click="switchDays(option)"
          >
            {{ option }} 天
          </n-button>
        </n-button-group>
      </template>

      <div v-if="reportLoading && !report.days" class="state-wrap">
        <n-spin size="medium" />
      </div>
      <template v-else>
        <n-grid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
          <n-gi v-for="item in reportStats" :key="item.label" span="4 m:2 l:1">
            <div class="report-stat">
              <span class="muted">{{ item.label }}</span>
              <b>{{ item.value }}</b>
            </div>
          </n-gi>
        </n-grid>

        <div v-if="daily.length" class="chart-wrap mt-16">
          <VChart class="trend-chart" :option="trendOption" autoresize />
        </div>
        <n-empty v-else class="mt-16" description="这段时间还没有作答记录" />

        <n-grid class="mt-16" :cols="2" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
          <n-gi span="2 l:1">
            <div class="sub-title">
              薄弱知识点 Top5
            </div>
            <n-list v-if="weakItems.length" size="small">
              <n-list-item v-for="item in weakItems" :key="item.knowledge_id">
                <div class="row-between">
                  <div>
                    <b>{{ item.title }}</b>
                    <div class="muted">
                      {{ item.subject }} · 错 {{ item.wrong }}/{{ item.total }} 题
                    </div>
                  </div>
                  <n-tag size="small" :type="item.accuracy < 60 ? 'error' : 'warning'">
                    {{ item.accuracy }}%
                  </n-tag>
                </div>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无薄弱知识点" size="small" />
          </n-gi>
          <n-gi span="2 l:1">
            <div class="sub-title">
              分学科分布
            </div>
            <n-list v-if="subjectItems.length" size="small">
              <n-list-item v-for="item in subjectItems" :key="item.subject">
                <div class="row-between">
                  <b>{{ item.subject }}</b>
                  <span class="muted">
                    {{ item.total }} 题 · 正确率 {{ item.accuracy ?? 0 }}%
                  </span>
                </div>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无学科数据" size="small" />
          </n-gi>
        </n-grid>
      </template>
    </n-card>
  </AppPage>
</template>

<script setup>
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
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
const loading = ref(false)
const reportLoading = ref(false)
const days = ref(30)
let todayRequestId = 0
let reportRequestId = 0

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
  { label: '待复习知识点', value: today.review?.due_count ?? 0, hint: '到期需回顾' },
  { label: '待消灭错题', value: today.wrong?.pending ?? 0, hint: `已攻克 ${today.wrong?.conquered ?? 0} 道` },
  { label: '今日正确率', value: today.answers?.accuracy == null ? '—' : `${today.answers.accuracy}%`, hint: `今日作答 ${today.answers?.total ?? 0} 题` },
  { label: '连续打卡', value: `${today.checkin?.streak ?? 0} 天`, hint: `今日积分 ${today.points?.today ?? 0}` },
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

function openTask(key) {
  router.push(taskRoutes[key] || '/app/practice')
}

async function loadToday() {
  const requestId = ++todayRequestId
  loading.value = true

  try {
    const result = await phpStudyApi.today()
    if (requestId !== todayRequestId)
      return
    Object.assign(today, result.data || {})
  }
  catch (error) {
    if (requestId === todayRequestId)
      window.$message.error(error.message || '今日学习台加载失败')
  }
  finally {
    if (requestId === todayRequestId)
      loading.value = false
  }
}

async function loadReport() {
  const requestId = ++reportRequestId
  reportLoading.value = true

  try {
    const result = await phpStudyApi.report(days.value)
    if (requestId !== reportRequestId)
      return
    Object.assign(report, result.data || {})
  }
  catch (error) {
    if (requestId === reportRequestId)
      window.$message.error(error.message || '学习报告加载失败')
  }
  finally {
    if (requestId === reportRequestId)
      reportLoading.value = false
  }
}

function switchDays(value) {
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
.hero {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 28px;
  margin-bottom: 20px;
  border-radius: 20px;
  border: 1px solid var(--glass-border);
  background: linear-gradient(120deg, rgba(var(--primary-color, 49, 108, 114), 0.14), transparent 62%), var(--glass-bg);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  box-shadow: var(--glass-shadow), var(--glass-highlight);
}
:global(html.dark) .hero {
  border: 1px solid var(--glass-border);
  background: linear-gradient(120deg, rgba(var(--primary-color, 49, 108, 114), 0.24), transparent 62%), var(--glass-bg);
}
.eyebrow {
  margin: 0 0 8px;
  color: #3b82f6;
}
:global(html.dark) .eyebrow {
  color: #7aa7ff;
}
.hero h1 {
  margin: 0 0 6px;
}
.task-row,
.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
.task-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 28px;
  height: 28px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  color: #fff;
  font-weight: 700;
  font-size: 13px;
}
.task-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.stat-label {
  color: var(--app-text-3);
  font-size: 12px;
}
.stat-value {
  margin: 6px 0 2px;
  font-size: 24px;
  font-weight: 700;
  color: var(--primary-color);
}
.stat-hint {
  font-size: 12px;
}
.state-wrap {
  display: flex;
  justify-content: center;
  padding: 32px 0;
}
.chart-wrap {
  height: 260px;
}
.trend-chart {
  width: 100%;
  height: 100%;
}
.report-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--app-fill-soft);
}
.report-stat b {
  font-size: 18px;
}
.sub-title {
  margin-bottom: 8px;
  font-weight: 600;
}
@media (max-width: 640px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
    padding: 20px;
  }
}
</style>
