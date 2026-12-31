<template>
  <AppPage class="student-overview" show-footer>
    <NAlert
      v-if="platform.activityEnabled"
      type="warning"
      closable
      style="margin-bottom:16px;cursor:pointer"
      @click="router.push('/app/activity')"
    >
      🎂 {{ platform.activity?.title || '一周岁活动' }} 进行中：
      {{ platform.activity?.description || '点击查看活动玩法与奖励' }}
    </NAlert>
    <section class="student-banner" aria-labelledby="home-heading">
      <div class="student-banner-copy">
        <span class="student-banner-kicker"><i class="i-fe-compass" aria-hidden="true" /> 学习首页</span>
        <h1 id="home-heading">
          {{ learnerName ? `欢迎回来，${learnerName}` : '欢迎回来' }}
        </h1>
        <p>在学习台查看待复习知识点、错题和下一节课。</p>
      </div>
      <div class="student-banner-actions">
        <RouterLink class="student-banner-action" to="/app/study-today">
          打开今日学习台 <i class="i-fe-arrow-right" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <div class="student-stack">
      <section aria-labelledby="quick-links-heading">
        <h2 id="quick-links-heading" class="student-section-title">
          快速开始
        </h2>
        <div class="quick-links">
          <RouterLink v-for="item in shortcuts" :key="item.to" :to="item.to" class="quick-link">
            <span class="quick-icon" aria-hidden="true"><i :class="item.icon" /></span>
            <span class="quick-copy"><strong>{{ item.label }}</strong><small>{{ item.description }}</small></span>
            <i class="quick-arrow i-fe-chevron-right" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <section aria-labelledby="resources-heading">
        <h2 id="resources-heading" class="student-section-title">
          学习资源概览
        </h2>
        <div class="student-metrics">
          <div v-for="item in stats" :key="item.label" class="student-metric">
            <span class="student-metric-label"><i :class="item.icon" aria-hidden="true" /> {{ item.label }}</span>
            <strong>{{ item.value }}</strong>
          </div>
        </div>
      </section>

      <div class="student-columns">
        <NCard class="student-panel" title="题库分布">
          <VChart v-if="subjectData.length" class="subject-chart" :option="subjectOption" autoresize />
          <NEmpty v-else description="暂无题库数据" />
        </NCard>
        <NCard class="student-panel" title="资料分布">
          <VChart v-if="materialData.length" class="subject-chart" :option="materialOption" autoresize />
          <NEmpty v-else description="暂无资料数据" />
        </NCard>
      </div>

      <NCard class="student-panel" title="最近发布的试卷">
        <NList v-if="overview.published_papers?.length">
          <NListItem v-for="paper in overview.published_papers" :key="paper.id">
            <div class="paper-row">
              <div>
                <b>{{ paper.name }}</b>
                <div class="student-muted">
                  {{ paper.question_count }} 题 · {{ paper.duration_minutes }} 分钟
                </div>
              </div>
              <NButton size="small" @click="router.push('/app/papers')">
                查看
              </NButton>
            </div>
          </NListItem>
        </NList>
        <NEmpty v-else description="暂无已发布试卷" />
      </NCard>

      <NCard size="small" class="student-panel" title="我的账户">
        <NSpace align="center" justify="space-between">
          <NSpace align="center" :size="14">
            <NTag v-if="platform.vipActive" type="warning" size="small">
              VIP {{ platform.vipLevel }} 级 · 剩余 {{ platform.user?.vip?.days_left || 0 }} 天
            </NTag>
            <NTag v-else size="small">
              普通用户
            </NTag>
            <span class="student-muted">积分 {{ platform.points }}</span>
            <span class="student-muted">用户 ID #{{ session.user?.id }}</span>
            <span v-if="session.user?.is_member && session.user?.member_until" class="student-muted">
              会员有效期至 {{ session.user.member_until }}
            </span>
            <NTag v-if="platform.identity" size="small" type="info">
              {{ platform.identity }}
            </NTag>
            <span v-if="platform.quotaEnabled" class="student-muted">
              今日刷题 {{ platform.quota?.practice?.used ?? 0 }}/{{ platform.quota?.practice?.limit ?? 0 }} ·
              下载 {{ platform.quota?.download?.used ?? 0 }}/{{ platform.quota?.download?.limit ?? 0 }}
            </span>
          </NSpace>
          <NSpace>
            <NButton size="small" @click="router.push('/app/vip')">
              VIP 中心
            </NButton>
            <NButton size="small" @click="router.push('/app/uploads')">
              我的上传
            </NButton>
            <NButton v-if="platform.activityEnabled" size="small" @click="router.push('/app/activity')">
              一周岁活动
            </NButton>
          </NSpace>
        </NSpace>
      </NCard>
      <DailyQuote />
    </div>
  </AppPage>
</template>

<script setup>
import { PieChart } from 'echarts/charts'
import { LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { NAlert, NButton, NCard, NEmpty, NList, NListItem, NSpace, NTag } from 'naive-ui'
import { computed, onMounted, reactive } from 'vue'
import VChart from 'vue-echarts'
import { useRouter } from 'vue-router'
import { phpPublicApi } from '@/api/php-modules'
import DailyQuote from '@/components/common/DailyQuote.vue'
import { useAppStore, usePlatformStore, useSessionStore } from '@/store'
import { buildDistributionPieOption, MATERIAL_PIE_COLORS, QUESTION_PIE_COLORS } from '@/utils/chartOptions'
import { createThemeColorReader } from '@/utils/cssVar'

use([CanvasRenderer, PieChart, TitleComponent, TooltipComponent, LegendComponent])

const router = useRouter()
const session = useSessionStore()
const platform = usePlatformStore()
const appStore = useAppStore()
// ECharts 是 Canvas 渲染，不解析 CSS 的 var()：必须读出计算后的真实颜色
const chartColor = createThemeColorReader(() => appStore.isDark)

const overview = reactive({ stats: {}, subjects: [], by_subject: [], published_papers: [], materials: [] })

const learnerName = computed(() => session.user?.nickname || session.user?.username)
const numberFormat = new Intl.NumberFormat('zh-CN')
const shortcuts = [
  { to: '/app/practice', label: '开始刷题', description: '按学科与难度练习', icon: 'i-fe-edit-2' },
  { to: '/app/free-paper', label: '自由组卷', description: '挑题组建自己的试卷', icon: 'i-fe-clipboard' },
  { to: '/app/crazy', label: '疯狂刷题', description: '逐题即时判分与错题重练', icon: 'i-fe-zap' },
  { to: '/app/knowledge', label: '知识点学习', description: '回顾概念与例题', icon: 'i-fe-book-open' },
  { to: '/app/games/pk', label: '抢答 PK', description: '限时抢答，挑战手速', icon: 'i-fe-zap' },
  { to: '/app/games/chemistry-island', label: '化学小岛', description: '闯关练习与每日打卡', icon: 'i-fe-map' },
]

const stats = computed(() => [
  { label: '题库题目', value: numberFormat.format(overview.stats?.question_count || 0), icon: 'i-fe-layers' },
  { label: '科目数量', value: numberFormat.format(overview.stats?.subject_count || 0), icon: 'i-fe-grid' },
  { label: '已发布试卷', value: numberFormat.format(overview.stats?.published_paper_count || 0), icon: 'i-fe-file-text' },
  { label: '学习资料', value: numberFormat.format(overview.stats?.material_count || 0), icon: 'i-fe-folder' },
])

const subjectData = computed(() => {
  const list = overview.by_subject || []
  if (Array.isArray(list) && list.length) {
    return list.map(item => ({
      name: item.subject ?? item.name ?? '未分类',
      value: Number(item.count ?? item.total ?? item.value) || 0,
    })).filter(item => item.value > 0)
  }
  return []
})

const materialData = computed(() => {
  const list = overview.materials || []
  if (Array.isArray(list) && list.length) {
    return list.map(item => ({
      name: item.subject ?? item.name ?? '未分类',
      value: Number(item.count ?? item.total ?? item.value) || 0,
    })).filter(item => item.value > 0)
  }
  return []
})

const materialOption = computed(() => buildDistributionPieOption({
  data: materialData.value,
  unit: '份',
  colors: MATERIAL_PIE_COLORS,
  colorReader: chartColor,
}))

const subjectOption = computed(() => buildDistributionPieOption({
  data: subjectData.value,
  unit: '题',
  colors: QUESTION_PIE_COLORS,
  colorReader: chartColor,
}))

onMounted(async () => {
  platform.load()
  try {
    Object.assign(overview, (await phpPublicApi.overview()).data || {})
  }
  catch (error) { window.$message.error(error.message || '概览加载失败') }
})
</script>

<style scoped>
.quick-links {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.quick-link {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 70px;
  padding: 11px;
  border: 1px solid var(--ss-line);
  border-radius: 13px;
  background: var(--ss-surface);
  box-shadow: var(--ss-shadow);
  color: var(--ss-ink);
  text-decoration: none;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}
.quick-link:hover {
  background: var(--ss-subtle);
  border-color: var(--ss-accent);
}
.quick-icon {
  display: grid;
  place-items: center;
  flex: 0 0 34px;
  height: 34px;
  border-radius: 9px;
  background: var(--ss-accent-soft);
  color: var(--ss-accent);
  font-size: 18px;
}
.quick-copy {
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;
  line-height: 1.4;
}
.quick-copy strong {
  font-size: 14px;
}
.quick-copy small {
  color: var(--ss-muted);
  font-size: 12px;
}
.quick-arrow {
  color: var(--ss-muted);
  flex: 0 0 auto;
}
.paper-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.paper-row > div {
  min-width: 0;
  overflow-wrap: anywhere;
}
.paper-row :deep(.n-button) {
  flex-shrink: 0;
}
.subject-chart {
  width: 100%;
  height: 260px;
}
@media (max-width: 1180px) {
  .quick-links {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 420px) {
  .quick-links {
    gap: 8px;
  }
  .quick-link {
    gap: 7px;
    padding: 9px;
  }
  .quick-arrow {
    display: none;
  }
}
</style>
