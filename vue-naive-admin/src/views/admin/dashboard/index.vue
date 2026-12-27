<template>
  <AppPage>
    <n-space vertical size="large">
      <n-alert v-if="loadError" type="warning" closable>
        {{ loadError }}
      </n-alert>

      <DailyQuote />

      <!-- 顶部统计卡片 -->
      <n-grid :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
        <n-gi v-for="item in statCards" :key="item.label" span="4 s:2 m:1">
          <div class="stat-card" :style="{ '--accent': item.color }">
            <div class="stat-icon" :style="{ background: `${item.color}20`, color: item.color }">
              <span v-html="item.icon" />
            </div>
            <div class="stat-info">
              <div class="stat-label">
                {{ item.label }}
              </div>
              <div class="stat-value">
                {{ item.valueText }}
              </div>
              <div v-if="item.sub" class="stat-sub">
                {{ item.sub }}
              </div>
            </div>
          </div>
        </n-gi>
      </n-grid>

      <!-- 平台运营（积分 / VIP / 限额 / 审核 / 功能使用） -->
      <n-card title="平台运营概览" segmented>
        <template #header-extra>
          <n-space>
            <n-tag :type="platformStats.quota_enabled ? 'warning' : 'success'" size="small">
              限额{{ platformStats.quota_enabled ? '已开启' : '未开启' }}
            </n-tag>
            <n-button size="tiny" @click="router.push('/StudyScape/center/operations')">
              运营中心
            </n-button>
            <n-button size="tiny" @click="router.push('/StudyScape/center/audit')">
              审核中心
            </n-button>
          </n-space>
        </template>
        <n-grid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">
                {{ platformStats.totals?.online ?? 0 }}
              </div>
              <div class="month-label">
                当前在线
              </div>
            </div>
          </n-gi>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">
                {{ platformStats.totals?.today_uv ?? 0 }} / {{ platformStats.totals?.today_pv ?? 0 }}
              </div>
              <div class="month-label">
                今日访客 / 浏览
              </div>
            </div>
          </n-gi>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">
                {{ platformStats.totals?.vip_users ?? 0 }}
              </div>
              <div class="month-label">
                VIP 用户
              </div>
            </div>
          </n-gi>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">
                {{ pendingAudit }}
              </div>
              <div class="month-label">
                待审核内容
              </div>
            </div>
          </n-gi>
        </n-grid>
        <n-data-table
          size="small"
          :columns="platformTrendColumns"
          :data="platformStats.trend || []"
          :pagination="false"
          style="margin-top:14px"
        />
      </n-card>

      <!-- 图表区：访问趋势 -->
      <n-card :title="`近 ${trendDays} 天访问趋势`" segmented>
        <template #header-extra>
          <div class="chart-legend">
            <span class="legend-item"><i class="legend-dot" style="background:#3C2ECA" />浏览量</span>
            <span class="legend-item"><i class="legend-dot" style="background:#27D2BF" />访客数</span>
            <n-radio-group v-model:value="trendDays" size="small" class="trend-switch" @update:value="loadStatistics">
              <n-radio-button :value="7">
                7 天
              </n-radio-button>
              <n-radio-button :value="30">
                30 天
              </n-radio-button>
              <n-radio-button :value="90">
                90 天
              </n-radio-button>
            </n-radio-group>
          </div>
        </template>
        <div class="chart-wrap">
          <VChart v-if="trendRows.length" class="trend-chart" :option="trendOption" autoresize />
          <n-empty v-else-if="!loading" description="暂无趋势数据" />
          <n-skeleton v-else text :round="false" />
        </div>
      </n-card>

      <!-- 本月运行总结 -->
      <n-card :title="`本月运行总结（${monthSummary.month || '本月'}）`" segmented>
        <n-grid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
          <n-gi v-for="item in monthItems" :key="item.label" span="2 m:1">
            <div class="month-stat">
              <div class="month-value" :style="{ color: item.color }">
                {{ item.value }}
              </div>
              <div class="month-label">
                {{ item.label }}
              </div>
            </div>
          </n-gi>
        </n-grid>
      </n-card>

      <!-- 题库分布 + 资料分布 -->
      <n-grid :cols="2" :x-gap="16" responsive="screen" item-responsive>
        <n-gi span="2 m:1">
          <n-card title="题库构成" segmented>
            <div class="chart-wrap chart-wrap--sm">
              <VChart v-if="subjectData.length" class="subject-chart" :option="subjectOption" autoresize />
              <n-skeleton v-else-if="loading" text :round="false" />
            </div>
          </n-card>
        </n-gi>
        <n-gi span="2 m:1">
          <n-card title="资料构成" segmented>
            <div class="chart-wrap chart-wrap--sm">
              <VChart v-if="materialSubjectData.length" class="subject-chart" :option="materialSubjectOption" autoresize />
              <n-skeleton v-else-if="loading" text :round="false" />
            </div>
          </n-card>
        </n-gi>
      </n-grid>

      <!-- 快捷入口 -->
      <n-card title="后台功能" segmented>
        <div class="shortcut-grid">
          <div
            v-for="item in shortcuts"
            :key="item.path"
            class="shortcut-item"
            @click="router.push(item.path)"
          >
            <div class="shortcut-icon" :style="{ color: item.color, background: `${item.color}18` }">
              <span v-html="item.icon" />
            </div>
            <span class="shortcut-label">{{ item.label }}</span>
          </div>
        </div>
      </n-card>

      <!-- 安全监控：异常 IP -->
      <SecurityMonitor v-if="session.isRoot" />
    </n-space>
  </AppPage>
</template>

<script setup>
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import VChart from 'vue-echarts'
import { phpAdminApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import DailyQuote from '@/components/common/DailyQuote.vue'
import { useAppStore, useSessionStore } from '@/store'
import { buildDistributionPieOption, MATERIAL_PIE_COLORS, QUESTION_PIE_COLORS } from '@/utils/chartOptions'
import { createThemeColorReader } from '@/utils/cssVar'
import SecurityMonitor from './components/SecurityMonitor.vue'

use([CanvasRenderer, LineChart, PieChart, BarChart, TitleComponent, TooltipComponent, LegendComponent, GridComponent])

const router = useRouter()
const session = useSessionStore()
const appStore = useAppStore()
// ECharts 是 Canvas 渲染，不解析 CSS 的 var()：必须读出计算后的真实颜色
const chartColor = createThemeColorReader(() => appStore.isDark)
const loading = ref(false)
const loadError = ref('')
const statistics = ref({})
const platformStats = ref({})
const pendingAudit = computed(() => {
  const counts = platformStats.value.audit_counts || {}
  return Object.values(counts).reduce((sum, item) => sum + Number(item?.pending || 0), 0)
})
const platformTrendColumns = [
  { title: '日期', key: 'date', width: 110 },
  { title: '访客', key: 'uv', width: 80 },
  { title: '浏览', key: 'pv', width: 80 },
  { title: '刷题', key: 'practice', width: 80 },
  { title: '下载', key: 'download', width: 80 },
  { title: '考试', key: 'exam', width: 80 },
  { title: '知识学习', key: 'knowledge', width: 90 },
  { title: '登录', key: 'login', width: 80 },
  { title: '签到', key: 'checkin', width: 80 },
  { title: '积分', key: 'points', width: 80 },
  { title: '审核提交', key: 'audit', width: 90 },
]

const shortcuts = computed(() => {
  const items = []
  if (session.isRoot)
    items.push({ label: '用户管理', path: '/StudyScape/users', icon: '👥', color: '#3C2ECA' })
  items.push({ label: '题库管理', path: '/StudyScape/questions', icon: '📚', color: '#FF7A45' })
  if (session.isRoot)
    items.push({ label: '考试管理', path: '/StudyScape/papers', icon: '📝', color: '#6C5CE7' })
  items.push({ label: '资料管理', path: '/StudyScape/materials', icon: '📁', color: '#27D2BF' })
  items.push({ label: 'OCR 审核', path: '/StudyScape/ocr', icon: '🔍', color: '#F6A623' })
  if (session.isAdmin)
    items.push({ label: '反馈处理', path: '/StudyScape/feedback', icon: '💬', color: '#E8463A' })
  return items
})

const trendDays = ref(7)

const monthSummary = computed(() => statistics.value.month_summary || {})

const monthItems = computed(() => {
  const m = monthSummary.value
  return [
    { label: '本月浏览量', value: numberValue(m.pv).toLocaleString(), color: '#3C2ECA' },
    { label: '本月访客数', value: numberValue(m.uv).toLocaleString(), color: '#27D2BF' },
    { label: '本月新增用户', value: numberValue(m.new_users).toLocaleString(), color: '#FF7A45' },
    { label: '本月刷题量', value: numberValue(m.answers).toLocaleString(), color: '#F6A623' },
  ]
})

const statCards = computed(() => {
  const data = statistics.value
  const today = data.today || {}
  const summary = data.summary || {}
  return [
    { label: '用户总数', value: numberValue(data.user_count ?? data.users ?? data.total_users), icon: '👥', color: '#3C2ECA', sub: `在线 ${numberValue(data.online_count)} 人` },
    { label: '在线用户', value: numberValue(data.online_count), icon: '🟢', color: '#27D2BF', sub: '最近 10 分钟活跃' },
    { label: '题目总数', value: numberValue(data.question_count ?? data.questions ?? data.total_questions), icon: '📚', color: '#FF7A45', sub: `${numberValue(data.subject_count ?? data.subjects)} 个科目` },
    { label: '资料数', value: numberValue(data.material_count), icon: '📁', color: '#6C5CE7', sub: `累计下载 ${numberValue(data.download_count).toLocaleString()} 次` },
    { label: '刷题量', value: numberValue(data.answer_count), icon: '✍️', color: '#F6A623', sub: `${numberValue(data.attempt_count).toLocaleString()} 次练习` },
    { label: '今日浏览', value: numberValue(today.pv), icon: '📈', color: '#1DC981', sub: `今日访客 ${numberValue(today.uv)}` },
    { label: '近 7 日浏览', value: numberValue(summary.pv_7d), icon: '📊', color: '#9B59B6', sub: `近 7 日访客 ${numberValue(summary.uv_7d)}` },
    { label: '待处理反馈', value: numberValue(data.feedback_open_count), icon: '💬', color: '#E8463A', sub: '需要及时回复' },
  ].map(item => ({
    ...item,
    valueText: item.value >= 10000 ? `${(item.value / 10000).toFixed(1)}w` : item.value.toLocaleString(),
  }))
})

const trendRows = computed(() => normalizeTrend(statistics.value))

// 访问趋势折线图配置
const trendOption = computed(() => {
  const dates = trendRows.value.map(item => item.date.slice(5)) // MM-DD
  const visits = trendRows.value.map(item => item.visits)
  const users = trendRows.value.map(item => item.users)
  return {
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(23, 23, 23, 0.92)',
      borderWidth: 0,
      textStyle: { color: '#fff', fontSize: 12 },
      padding: [10, 14],
    },
    legend: { show: false },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: false,
      axisLine: { lineStyle: { color: 'rgba(23, 23, 23, 0.12)' } },
      axisLabel: { color: chartColor('--app-text-3', '#767c82'), fontSize: 12 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(23, 23, 23, 0.06)', type: 'dashed' } },
      axisLabel: { color: chartColor('--app-text-3', '#767c82'), fontSize: 12 },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series: [
      {
        name: '访问量',
        type: 'line',
        data: visits,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: false,
        lineStyle: { width: 2.5, color: '#3C2ECA' },
        itemStyle: { color: '#3C2ECA', borderWidth: 2, borderColor: '#fff' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(60, 46, 202, 0.22)' },
              { offset: 1, color: 'rgba(60, 46, 202, 0.02)' },
            ],
          },
        },
        emphasis: { focus: 'series' },
      },
      {
        name: '独立用户',
        type: 'line',
        data: users,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: false,
        lineStyle: { width: 2.5, color: '#27D2BF' },
        itemStyle: { color: '#27D2BF', borderWidth: 2, borderColor: '#fff' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(39, 210, 191, 0.18)' },
              { offset: 1, color: 'rgba(39, 210, 191, 0.02)' },
            ],
          },
        },
        emphasis: { focus: 'series' },
      },
    ],
  }
})

// 科目分布数据
const subjectData = computed(() => {
  const bySubject = statistics.value.by_subject ?? statistics.value.subject_stats ?? []
  if (Array.isArray(bySubject) && bySubject.length) {
    return bySubject.map(item => ({
      name: item.subject ?? item.name ?? '未分类',
      value: numberValue(item.count ?? item.total ?? item.value),
    }))
  }
  // 没有数据时给个示例结构，让图表不空
  const total = numberValue(statistics.value.question_count ?? statistics.value.questions)
  if (total > 0)
    return [{ name: '题目总数', value: total }]
  return []
})

const subjectOption = computed(() => buildDistributionPieOption({
  data: subjectData.value,
  unit: '题',
  colors: QUESTION_PIE_COLORS,
  colorReader: chartColor,
}))

// 资料分布数据
const materialSubjectData = computed(() => {
  const list = statistics.value.material_by_subject ?? []
  if (Array.isArray(list) && list.length) {
    return list.map(item => ({
      name: item.subject ?? item.name ?? '未分类',
      value: numberValue(item.count ?? item.total ?? item.value),
    }))
  }
  const total = numberValue(statistics.value.material_count)
  if (total > 0)
    return [{ name: '资料总数', value: total }]
  return []
})

const materialSubjectOption = computed(() => buildDistributionPieOption({
  data: materialSubjectData.value,
  unit: '份',
  colors: MATERIAL_PIE_COLORS,
  colorReader: chartColor,
}))

function numberValue(value) {
  if (Array.isArray(value) || typeof value === 'object')
    return 0
  return Number(value) || 0
}

function normalizeTrend(data) {
  const source = data.trend ?? data.access?.trend ?? data.recent_7_days ?? data.last_7_days ?? data.daily ?? []
  if (Array.isArray(source)) {
    return source.map((item, index) => ({
      date: item.date ?? item.day ?? item.label ?? `第 ${index + 1} 天`,
      visits: numberValue(item.pv ?? item.uv ?? item.visits ?? item.visit_count ?? item.count ?? item.value),
      users: numberValue(item.uv ?? item.users ?? item.user_count ?? item.unique_users),
    }))
  }
  if (source && typeof source === 'object') {
    return Object.entries(source).map(([date, value]) => ({
      date,
      visits: numberValue(value?.visits ?? value?.count ?? value),
      users: numberValue(value?.users ?? value?.user_count),
    }))
  }
  return []
}

async function loadStatistics() {
  loading.value = true
  loadError.value = ''
  try {
    const result = await phpAdminApi.accessStats({ days: trendDays.value })
    statistics.value = result.data?.statistics || result.data?.stats || result.data || {}
  }
  catch (error) {
    loadError.value = error.message || '统计数据加载失败'
  }
  finally {
    loading.value = false
  }
}

async function loadPlatformStats() {
  try {
    const result = await platformApi.adminStats({ days: 7 })
    platformStats.value = result.data || {}
  }
  catch { /* 平台统计失败不阻断原看板 */ }
}

onMounted(() => {
  loadStatistics()
  loadPlatformStats()
})
</script>

<style scoped>
.stat-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
  background: var(--n-color);
  border-radius: 12px;
  border: 1px solid var(--n-border-color);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
  overflow: hidden;
}
.stat-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 3px;
  height: 100%;
  background: var(--accent);
  border-radius: 0 4px 4px 0;
}
.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}
.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 22px;
  flex-shrink: 0;
}
.stat-info {
  flex: 1;
  min-width: 0;
}
.stat-label {
  font-size: 13px;
  color: var(--app-text-3);
  margin-bottom: 4px;
}
.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--n-text-color);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.stat-sub {
  font-size: 12px;
  color: var(--app-text-3);
  margin-top: 4px;
}

.chart-legend {
  display: flex;
  gap: 16px;
  align-items: center;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--app-text-2);
}
.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.chart-wrap {
  width: 100%;
}
.trend-chart {
  width: 100%;
  height: 320px;
}
.chart-wrap--sm .subject-chart {
  width: 100%;
  height: 280px;
}

.shortcut-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.shortcut-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    transform 0.15s ease;
  border: 1px solid var(--n-border-color);
}
.shortcut-item:hover {
  background: var(--app-hover);
  transform: translateY(-1px);
}
.shortcut-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-size: 18px;
  flex-shrink: 0;
}
.shortcut-label {
  font-size: 13px;
  color: var(--app-text-2);
  font-weight: 500;
}

@media (max-width: 640px) {
  .trend-chart {
    height: 240px;
  }
  .chart-wrap--sm .subject-chart {
    height: 240px;
  }
  .stat-value {
    font-size: 20px;
  }
}

.trend-switch {
  margin-left: 10px;
}
.month-stat {
  padding: 14px 10px;
  text-align: center;
  background: rgba(128, 128, 128, 0.06);
  border-radius: 10px;
}
.month-value {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
}
.month-label {
  margin-top: 4px;
  font-size: 13px;
  color: var(--app-text-3);
}
</style>
