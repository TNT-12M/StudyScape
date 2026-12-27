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
              <div class="month-value">{{ platformStats.totals?.online ?? 0 }}</div>
              <div class="month-label">当前在线</div>
            </div>
          </n-gi>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">{{ platformStats.totals?.today_uv ?? 0 }} / {{ platformStats.totals?.today_pv ?? 0 }}</div>
              <div class="month-label">今日访客 / 浏览</div>
            </div>
          </n-gi>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">{{ platformStats.totals?.vip_users ?? 0 }}</div>
              <div class="month-label">VIP 用户</div>
            </div>
          </n-gi>
          <n-gi span="2 m:1">
            <div class="month-stat">
              <div class="month-value">{{ pendingAudit }}</div>
              <div class="month-label">待审核内容</div>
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
      <n-card v-if="session.isRoot" title="安全监控 · 异常请求 IP" segmented>
        <template #header-extra>
          <div class="sec-header">
            <span v-if="secStatus.last_scan" class="sec-scan-time">
              上次扫描：{{ formatScanTime(secStatus.last_scan.finished_at || secStatus.last_scan.started_at) }}
              <n-tag v-if="secStatus.last_scan.status === 'running'" size="small" type="info" round>扫描中</n-tag>
              <n-tag v-else-if="secStatus.last_scan.status === 'finished'" size="small" type="success" round>已完成</n-tag>
              <n-tag v-else-if="secStatus.last_scan.status === 'failed'" size="small" type="error" round>失败</n-tag>
            </span>
            <n-button size="small" type="primary" :loading="secScanning" @click="quickScan">
              立即扫描
            </n-button>
            <n-tooltip trigger="hover" placement="bottom">
              <template #trigger>
                <n-button size="small" :loading="secScanningFull" quaternary @click="forceScan">
                  完整扫描
                </n-button>
              </template>
              Python 模式，含 IP 地理位置查询（较慢）
            </n-tooltip>
            <n-button size="small" :loading="secChecking" @click="runCheck">
              自检
            </n-button>
          </div>
          <n-alert v-if="secStatus.last_scan?.status === 'failed' && secStatus.last_scan.result_info" type="error" :show-icon="true" size="small">
            扫描失败：{{ secStatus.last_scan.result_info }}
          </n-alert>
          <n-alert v-if="checkResult && checkVisible" type="info" :show-icon="true" size="small" @on-close="checkVisible = false">
            <div style="font-size:12px; line-height:1.8;">
              <div>日志文件：{{ checkResult.log_path }} ({{ checkResult.log_exists ? '存在' : '不存在' }}, {{ formatSize(checkResult.log_size) }})</div>
              <div>扫描脚本：{{ checkResult.script_path }} ({{ checkResult.script_exists ? '存在' : '不存在' }})</div>
              <div>数据库：{{ checkResult.db_path }} ({{ checkResult.db_exists ? '存在' : '不存在' }})</div>
              <div>操作系统：{{ checkResult.php_os }} | Python：{{ checkResult.python_version || '未检测到' }}</div>
              <div>popen：{{ checkResult.popen_available ? '可用' : '禁用' }} | shell_exec：{{ checkResult.shell_exec_available ? '可用' : '禁用' }}</div>
            </div>
          </n-alert>
        </template>
        <n-space vertical size="medium">
          <div class="sec-summary">
            <div class="sec-stat sec-stat--warn">
              <div class="sec-stat-value">
                {{ secStatus.total_abnormal ?? 0 }}
              </div>
              <div class="sec-stat-label">
                异常 IP 总数
              </div>
            </div>
            <div class="sec-stat sec-stat--danger">
              <div class="sec-stat-value">
                {{ secStatus.high_risk ?? 0 }}
              </div>
              <div class="sec-stat-label">
                高度可疑
              </div>
            </div>
            <div class="sec-stat sec-stat--info">
              <div class="sec-stat-value">
                {{ secStatus.total_ip_count ?? '-' }}
              </div>
              <div class="sec-stat-label">
                总 IP 数
              </div>
            </div>
          </div>
          <n-data-table
            :columns="secColumns"
            :data="secIpList"
            :pagination="secPaginationProps"
            :loading="secLoading"
            :bordered="false"
            size="small"
            scroll-x="1500"
          />
        </n-space>
      </n-card>

      <!-- IP 请求日志全屏弹窗 -->
      <n-modal
        v-model:show="logDrawerVisible"
        preset="card"
        title=""
        :bordered="false"
        :mask-closable="true"
        :closable="true"
        :close-on-escape="true"
        style="width: 95vw; max-width: 1800px;"
        body-content-style="padding: 0; max-height: 88vh; display: flex; flex-direction: column;"
      >
        <div style="padding: 16px 20px; border-bottom: 1px solid var(--n-border-color); display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap;">
          <div>
            <div style="font-weight:600; font-size:15px;">
              IP {{ logDrawerIp }} — 请求日志
            </div>
            <div style="font-size:12px; color:var(--app-text-3); margin-top:4px;">
              日志文件：{{ logDrawerFile || '未检测到' }} | 共匹配 {{ logDrawerTotal.toLocaleString() }} 条，当前显示最后 {{ logLines.length }} 条
              <span style="margin-left:12px; opacity:.7;">按 Esc 或点右上角 ✕ 关闭</span>
            </div>
          </div>
          <n-space>
            <n-button size="small" :disabled="!logLines.length" @click="copyLogs">
              📋 一键复制全部
            </n-button>
            <n-button size="small" type="primary" ghost :disabled="!logLines.length" @click="downloadLogs">
              ⬇️ 下载 .log 文件
            </n-button>
            <n-button size="small" @click="logDrawerVisible = false">
              ❌ 关闭
            </n-button>
          </n-space>
        </div>
        <div v-if="logDrawerTotal > logLines.length" style="padding:12px 20px; border-bottom:1px solid var(--n-border-color);">
          <n-button size="small" :loading="logLoading" @click="loadMoreLogs">
            加载更多（已显示 {{ logLines.length }} / {{ logDrawerTotal }}）
          </n-button>
        </div>
        <div v-if="logLoading" style="padding:60px; text-align:center;">
          <n-spin />
        </div>
        <div v-else-if="!logLines.length" style="padding:60px; text-align:center; color:var(--app-text-3);">
          未找到该 IP 的请求日志记录
        </div>
        <n-scrollbar v-else style="flex:1; min-height:400px;">
          <pre class="log-pre">{{ logLines.join('\n') }}</pre>
        </n-scrollbar>
      </n-modal>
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
import { createThemeColorReader } from '@/utils/cssVar'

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

const subjectOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(23, 23, 23, 0.92)',
    borderWidth: 0,
    textStyle: { color: '#fff', fontSize: 12 },
    padding: [10, 14],
    formatter: '{b}: {c} 题 ({d}%)',
  },
  legend: {
    type: 'scroll',
    orient: 'vertical',
    right: 10,
    top: 'center',
    textStyle: { color: chartColor('--app-text-2', '#333639'), fontSize: 12 },
    itemWidth: 10,
    itemHeight: 10,
    itemGap: 10,
  },
  color: ['#3C2ECA', '#FF7A45', '#27D2BF', '#F6A623', '#6C5CE7', '#E8463A', '#1DC981', '#9B59B6'],
  series: [{
    type: 'pie',
    radius: ['55%', '78%'],
    center: ['35%', '50%'],
    avoidLabelOverlap: true,
    itemStyle: {
      borderRadius: 4,
      borderColor: chartColor('--n-color', '#ffffff'),
      borderWidth: 2,
    },
    label: { show: false },
    emphasis: {
      label: { show: true, fontSize: 14, fontWeight: 600 },
      itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.2)' },
    },
    labelLine: { show: false },
    data: subjectData.value,
  }],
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

const materialSubjectOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(23, 23, 23, 0.92)',
    borderWidth: 0,
    textStyle: { color: '#fff', fontSize: 12 },
    padding: [10, 14],
    formatter: '{b}: {c} 份 ({d}%)',
  },
  legend: {
    type: 'scroll',
    orient: 'vertical',
    right: 10,
    top: 'center',
    textStyle: { color: chartColor('--app-text-2', '#333639'), fontSize: 12 },
    itemWidth: 10,
    itemHeight: 10,
    itemGap: 10,
  },
  color: ['#27D2BF', '#FF7A45', '#3C2ECA', '#F6A623', '#6C5CE7', '#E8463A', '#1DC981', '#9B59B6'],
  series: [{
    type: 'pie',
    radius: ['55%', '78%'],
    center: ['35%', '50%'],
    avoidLabelOverlap: true,
    itemStyle: {
      borderRadius: 4,
      borderColor: chartColor('--n-color', '#ffffff'),
      borderWidth: 2,
    },
    label: { show: false },
    emphasis: {
      label: { show: true, fontSize: 14, fontWeight: 600 },
      itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.2)' },
    },
    labelLine: { show: false },
    data: materialSubjectData.value,
  }],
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

// ========== 安全监控 ==========
const secStatus = ref({})
const secIpList = ref([])
const secLoading = ref(false)
const secScanning = ref(false)
const secScanningFull = ref(false)
const secChecking = ref(false)
const checkResult = ref(null)
const checkVisible = ref(false)
const banLoadingMap = reactive({})

// IP 日志抽屉
const logDrawerVisible = ref(false)
const logDrawerIp = ref('')
const logDrawerTotal = ref(0)
const logDrawerFile = ref('')
const logLines = ref([])
const logLoading = ref(false)
const logLimit = ref(500)

const secPage = ref(1)
const secPageSize = ref(10)
const secTotal = ref(0)

const secColumns = [
  { title: 'IP 地址', key: 'ip', width: 150 },
  { title: '风险等级', key: 'risk_level', width: 100, render: (row) => {
    if (row.risk_level === 'high')
      return h('n-tag', { type: 'error', size: 'small', round: true }, { default: () => '高度可疑' })
    return h('n-tag', { type: 'warning', size: 'small', round: true }, { default: () => '异常' })
  } },
  { title: '触发场景', key: 'scenarios', width: 200, render: (row) => {
    const scenarioNames = {
      api_rate_abuse: 'API速率滥用',
      path_scanning: '路径扫描',
      high_total_volume: '高请求量',
      scan_pattern_dense: '扫描特征密集',
    }
    let list = []
    if (Array.isArray(row.scenarios)) {
      list = row.scenarios
    }
    else if (typeof row.scenarios === 'string' && row.scenarios) {
      try {
        list = JSON.parse(row.scenarios)
      }
      catch {
        list = []
      }
    }
    if (!list.length)
      return h('span', { style: 'color: var(--app-text-3)' }, '-')
    return h('div', { class: 'sec-scenarios' }, list.map(sid =>
      h('n-tag', {
        size: 'small',
        type: sid === 'path_scanning' || sid === 'scan_pattern_dense' ? 'error' : 'warning',
        style: 'margin-right: 4px; margin-bottom: 4px;',
        round: true,
      }, { default: () => scenarioNames[sid] || sid }),
    ))
  } },
  { title: 'API 请求', key: 'api_count', width: 90, render: row => row.api_count?.toLocaleString() },
  { title: '扫描特征', key: 'scan_count', width: 90, render: row => row.scan_count?.toLocaleString() },
  { title: '404 次数', key: 'status_404', width: 90, render: row => row.status_404?.toLocaleString() },
  { title: '总请求', key: 'total_count', width: 90, render: row => row.total_count?.toLocaleString() },
  { title: '地理位置', key: 'location', ellipsis: { tooltip: true } },
  { title: '关联用户', key: 'users', width: 160, render: (row) => {
    if (!row.users?.length)
      return h('span', { style: 'color: var(--app-text-3)' }, '无')
    return h('div', { class: 'sec-users' }, row.users.map(u =>
      h('n-tag', { size: 'small', style: 'margin-right: 4px; margin-bottom: 4px;' }, { default: () => u.username }),
    ))
  } },
  { title: '最近活跃', key: 'last_seen', width: 150, render: row => formatTimeAgo(row.last_seen) },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right',
    render: (row) => {
      const children = []
      if (row.banned) {
        children.push(h('n-tag', { type: 'error', size: 'small', round: true, style: 'margin-right:6px;' }, { default: () => '已封禁' }))
        children.push(h('n-button', {
          size: 'small',
          type: 'success',
          quaternary: true,
          loading: banLoadingMap[row.ip],
          onClick: () => handleUnban(row),
        }, { default: () => '解封' }))
      }
      else {
        children.push(h('n-button', {
          size: 'small',
          type: 'error',
          quaternary: true,
          loading: banLoadingMap[row.ip],
          style: 'margin-right:6px;',
          onClick: () => handleBan(row),
        }, { default: () => '一键封禁' }))
      }
      children.push(h('n-button', {
        size: 'small',
        type: 'primary',
        quaternary: true,
        onClick: () => handleViewLogs(row),
      }, { default: () => '查看日志' }))
      return h('div', { style: 'display:flex; align-items:center;' }, children)
    },
  },
]

const secPaginationProps = computed(() => ({
  page: secPage.value,
  pageSize: secPageSize.value,
  itemCount: secTotal.value,
  showSizePicker: false,
  onChange: (page) => {
    secPage.value = page
    loadSecIpList()
  },
}))

function formatTimeAgo(t) {
  if (!t)
    return '-'
  try {
    const d = new Date(t.replace(' ', 'T'))
    if (isNaN(d.getTime()))
      return t
    const now = new Date()
    const diff = (now - d) / 1000
    if (diff < 0)
      return t.slice(5, 16)
    if (diff < 60)
      return '刚刚'
    if (diff < 3600)
      return `${Math.floor(diff / 60)} 分钟前`
    if (diff < 86400)
      return `${Math.floor(diff / 3600)} 小时前`
    if (diff < 86400 * 7)
      return `${Math.floor(diff / 86400)} 天前`
    return t.slice(0, 16) // YYYY-MM-DD HH:mm
  }
  catch {
    return t
  }
}

function formatScanTime(t) {
  if (!t)
    return '从未扫描'
  return formatTimeAgo(t)
}

async function loadSecStatus() {
  if (!session.isRoot)
    return
  try {
    const result = await phpAdminApi.securityScanStatus()
    secStatus.value = result.data || {}
  }
  catch (e) {
    console.error('[安全监控] 加载状态失败:', e)
  }
}

async function loadSecIpList() {
  if (!session.isRoot)
    return
  secLoading.value = true
  try {
    const result = await phpAdminApi.securityIpList({
      page: secPage.value,
      page_size: secPageSize.value,
    })
    secIpList.value = result.data?.list || []
    secTotal.value = result.data?.total || 0
  }
  catch (e) {
    console.error('[安全监控] 加载IP列表失败:', e)
  }
  finally {
    secLoading.value = false
  }
}

// 快速扫描（PHP模式，同步执行，秒级出结果）
async function quickScan() {
  secScanning.value = true
  try {
    await phpAdminApi.securityScanQuick()
    await loadSecStatus()
    await loadSecIpList()
    const count = secStatus.value.total_abnormal ?? 0
    $message.success(count > 0 ? `扫描完成，发现 ${count} 个异常 IP` : '扫描完成，未发现异常 IP')
  }
  catch (e) {
    console.error('快速扫描失败:', e)
    $message.error(e.message || '扫描失败')
  }
  finally {
    secScanning.value = false
  }
}

async function forceScan() {
  secScanningFull.value = true
  try {
    const result = await phpAdminApi.securityScanForce()
    $message.success(result.launch_info || '完整扫描已启动，正在后台处理...')
    // 打印调试信息到 console
    if (result.debug) {
      console.warn('[安全扫描调试信息]', result.debug)
    }
    // 轮询扫描状态，直到完成或超时
    // 注意：扫描中只查状态，不刷列表，避免频繁请求
    const maxWait = 60000 // 最多等 60 秒（主流程应该几秒就完了）
    const interval = 5000 // 每 5 秒查一次状态（避免过于频繁）
    const startTime = Date.now()

    const poll = async () => {
      try {
        await loadSecStatus()
        const status = secStatus.value.last_scan?.status
        if (status === 'finished' || status === 'failed') {
          // 扫描完成，刷新一次列表
          await loadSecIpList()
          if (status === 'finished') {
            const count = secStatus.value.total_abnormal ?? 0
            $message.success(count > 0 ? `扫描完成，发现 ${count} 个异常 IP` : '扫描完成，未发现异常 IP')
          }
          else {
            const reason = secStatus.value.last_scan?.result_info || '未知原因'
            $message.warning(`扫描失败：${reason}`)
          }
          secScanningFull.value = false
          return
        }
        // 继续轮询（只查状态，不刷列表，减少请求次数）
        if (Date.now() - startTime < maxWait) {
          setTimeout(poll, interval)
        }
        else {
          // 超时了
          secScanningFull.value = false
          $message.warning('扫描仍在进行中（补充地理位置信息较慢），请稍后刷新查看')
        }
      }
      catch (e) {
        console.error('轮询扫描状态出错:', e)
        secScanningFull.value = false
      }
    }
    poll() // 立即开始第一次轮询
  }
  catch (e) {
    console.error('启动扫描失败:', e)
    $message.error(e.message || '启动扫描失败')
    secScanningFull.value = false
  }
}

async function runCheck() {
  secChecking.value = true
  try {
    const result = await phpAdminApi.securityScanCheck()
    checkResult.value = result.data || {}
    checkVisible.value = true
  }
  catch (e) {
    $message.error(e.message || '自检失败')
  }
  finally {
    secChecking.value = false
  }
}

function handleBan(row) {
  $dialog.warning({
    title: '确认封禁 IP',
    content: `确定要封禁 IP ${row.ip} 吗？封禁后该 IP 的所有请求都会被 Nginx 直接拒绝。`,
    positiveText: '确认封禁',
    negativeText: '取消',
    loading: false,
    onPositiveClick: async () => {
      banLoadingMap[row.ip] = true
      try {
        const res = await phpAdminApi.securityIpBan(row.ip)
        if (res.success) {
          $message.success(res.message || `IP ${row.ip} 已成功封禁`)
          // 刷新列表以更新 banned 状态
          await loadSecIpList()
        }
        else {
          $message.error(res.message || '封禁失败')
        }
      }
      catch (e) {
        $message.error(e.message || '封禁请求失败')
      }
      finally {
        banLoadingMap[row.ip] = false
      }
    },
  })
}

function handleUnban(row) {
  $dialog.info({
    title: '确认解封 IP',
    content: `确定要解封 IP ${row.ip} 吗？`,
    positiveText: '确认解封',
    negativeText: '取消',
    onPositiveClick: async () => {
      banLoadingMap[row.ip] = true
      try {
        const res = await phpAdminApi.securityIpUnban(row.ip)
        if (res.success) {
          $message.success(res.message || `IP ${row.ip} 已解封`)
          await loadSecIpList()
        }
        else {
          $message.error(res.message || '解封失败')
        }
      }
      catch (e) {
        $message.error(e.message || '解封请求失败')
      }
      finally {
        banLoadingMap[row.ip] = false
      }
    },
  })
}

async function handleViewLogs(row) {
  logDrawerIp.value = row.ip
  logDrawerTotal.value = 0
  logDrawerFile.value = ''
  logLines.value = []
  logDrawerVisible.value = true
  await fetchIpLogs()
}

async function fetchIpLogs() {
  logLoading.value = true
  try {
    const res = await phpAdminApi.securityIpLogs(logDrawerIp.value, logLimit.value)
    if (res.success) {
      const data = res.data || {}
      logDrawerTotal.value = data.total || 0
      logDrawerFile.value = data.log_file || ''
      logLines.value = data.lines || []
    }
    else {
      $message.error(res.message || '加载日志失败')
    }
  }
  catch (e) {
    $message.error(e.message || '日志请求失败')
  }
  finally {
    logLoading.value = false
  }
}

async function loadMoreLogs() {
  logLimit.value = Math.min(5000, logLimit.value + 500)
  await fetchIpLogs()
}

function copyLogs() {
  const text = logLines.value.join('\n')
  if (!text) {
    $message.warning('没有可复制的日志')
    return
  }
  navigator.clipboard.writeText(text).then(() => {
    $message.success(`已复制 ${logLines.value.length} 行日志到剪贴板`)
  }).catch(() => {
    // 降级方案：用 textarea
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      $message.success('已复制到剪贴板')
    }
    catch {
      $message.error('复制失败')
    }
    document.body.removeChild(ta)
  })
}

function downloadLogs() {
  const text = logLines.value.join('\n')
  if (!text) {
    $message.warning('没有可下载的日志')
    return
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `nginx_access_${logDrawerIp.value}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.log`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  $message.success('日志文件已下载')
}

function formatSize(bytes) {
  if (!bytes)
    return '0 B'
  if (bytes < 1024)
    return `${bytes} B`
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

// 管理员才加载安全数据
if (session.isRoot) {
  loadSecStatus()
  loadSecIpList()
}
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

/* ========== 安全监控样式 ========== */
.sec-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.sec-scan-time {
  font-size: 12px;
  color: var(--app-text-3);
  display: flex;
  align-items: center;
  gap: 6px;
}
.sec-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.sec-stat {
  text-align: center;
  padding: 16px 12px;
  border-radius: 10px;
  background: var(--app-hover);
}
.sec-stat-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.sec-stat-label {
  font-size: 12px;
  color: var(--app-text-3);
  margin-top: 4px;
}
.sec-stat--warn .sec-stat-value {
  color: #f6a623;
}
.sec-stat--danger .sec-stat-value {
  color: #e8463a;
}
.sec-stat--info .sec-stat-value {
  color: #3c2eca;
}
.sec-users {
  display: flex;
  flex-wrap: wrap;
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
  .sec-summary {
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .sec-stat {
    padding: 12px 8px;
  }
  .sec-stat-value {
    font-size: 22px;
  }
}

/* IP 日志抽屉 */
.log-pre {
  margin: 0;
  padding: 12px;
  font-family: 'JetBrains Mono', 'Fira Code', Consolas, 'Courier New', monospace;
  font-size: 12px;
  line-height: 1.5;
  color: #e6edf3;
  background: #0d1117;
  border-radius: 6px;
  white-space: pre;
  word-break: break-all;
  tab-size: 2;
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
