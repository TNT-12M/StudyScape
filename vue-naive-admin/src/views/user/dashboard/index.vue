<template>
  <AppPage show-footer>
    <n-alert
      v-if="platform.activityEnabled"
      type="warning"
      closable
      style="margin-bottom:16px;cursor:pointer"
      @click="router.push('/app/activity')"
    >
      🎂 {{ platform.activity?.title || '一周岁活动' }} 进行中：
      {{ platform.activity?.description || '点击查看活动玩法与奖励' }}
    </n-alert>
    <div class="hero">
      <div>
        <p class="eyebrow">
          学习中心
        </p>
        <h1>{{ session.user?.is_member ? `欢迎会员用户，${session.user?.nickname || session.user?.username}` : `欢迎回来，${session.user?.username}` }}</h1>
        <p class="muted">
          {{ session.user?.is_member ? (session.user?.member_until ? `会员有效期至 ${session.user.member_until}` : '尊贵的会员用户') : '继续完成今天的练习，稳步积累每一次进步。' }}
        </p>
      </div>
      <n-space>
        <n-button type="primary" size="large" @click="router.push('/app/practice')">
          开始刷题
        </n-button>
        <n-button size="large" @click="router.push('/app/knowledge')">
          知识点学习
        </n-button>
        <n-button size="large" secondary type="primary" @click="router.push('/app/games/pk')">
          ⚔️ 抢答 PK
        </n-button>
      </n-space>
    </div>

    <n-card size="small" class="mt-16">
      <n-space align="center" justify="space-between" :wrap="true">
        <n-space align="center" :size="14" :wrap="true">
          <n-tag v-if="platform.vipActive" type="warning" size="small">
            ✨ VIP {{ platform.vipLevel }} 级 · 剩余 {{ platform.user?.vip?.days_left || 0 }} 天
          </n-tag>
          <n-tag v-else size="small">
            普通用户
          </n-tag>
          <span class="muted">积分 {{ platform.points }}</span>
          <span class="muted">用户 ID #{{ session.user?.id }}</span>
          <n-tag v-if="platform.identity" size="small" type="info">
            {{ platform.identity }}
          </n-tag>
          <span v-if="platform.quotaEnabled" class="muted">
            今日刷题 {{ platform.quota?.practice?.used ?? 0 }}/{{ platform.quota?.practice?.limit ?? 0 }} ·
            下载 {{ platform.quota?.download?.used ?? 0 }}/{{ platform.quota?.download?.limit ?? 0 }}
          </span>
        </n-space>
        <n-space>
          <n-button size="small" @click="router.push('/app/vip')">
            VIP 中心
          </n-button>
          <n-button size="small" @click="router.push('/app/uploads')">
            我的上传
          </n-button>
          <n-button v-if="platform.activityEnabled" size="small" @click="router.push('/app/activity')">
            一周岁活动
          </n-button>
        </n-space>
      </n-space>
    </n-card>

    <DailyQuote class="mt-16" />

    <n-grid :cols="4" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
      <n-gi v-for="item in stats" :key="item.label" span="4 m:2 l:1">
        <n-card size="small">
          <div class="stat-label">
            {{ item.label }}
          </div>
          <div class="stat-value">
            {{ item.value }}
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <n-card class="mt-16 game-strip" size="small" :bordered="false">
      <div class="strip-inner">
        <div class="strip-text">
          <b>🎮 学习小游戏</b>
          <span class="muted">抢答 PK、化学星球，随时来一局</span>
        </div>
        <n-space>
          <n-button size="small" type="primary" secondary @click="router.push('/app/games/pk')">
            ⚔️ 进入擂台
          </n-button>
          <n-button size="small" secondary @click="router.push('/app/games/chemistry-island')">
            🪐 登上星球
          </n-button>
        </n-space>
      </div>
    </n-card>

    <n-grid class="mt-16" :cols="2" :x-gap="16" responsive="screen" item-responsive>
      <n-gi span="2 l:1">
        <n-card title="题库分布" segmented>
          <div v-if="subjectData.length" class="chart-wrap">
            <VChart class="subject-chart" :option="subjectOption" autoresize />
          </div>
          <n-empty v-else description="暂无题库数据" />
        </n-card>
      </n-gi>
      <n-gi span="2 l:1">
        <n-card title="资料分布" segmented>
          <div v-if="materialData.length" class="chart-wrap">
            <VChart class="subject-chart" :option="materialOption" autoresize />
          </div>
          <n-empty v-else description="暂无资料数据" />
        </n-card>
      </n-gi>
    </n-grid>

    <n-card class="mt-16" title="最近发布的试卷" segmented>
      <n-list v-if="overview.published_papers?.length">
        <n-list-item v-for="paper in overview.published_papers" :key="paper.id">
          <div>
            <b>{{ paper.name }}</b>
            <div class="muted">
              {{ paper.question_count }} 题 · {{ paper.duration_minutes }} 分钟
            </div>
          </div>
          <n-button size="small" @click="router.push('/app/papers')">
            查看
          </n-button>
        </n-list-item>
      </n-list>
      <n-empty v-else description="暂无已发布试卷" />
    </n-card>
  </AppPage>
</template>

<script setup>
import { PieChart } from 'echarts/charts'
import { LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { computed, onMounted, reactive } from 'vue'
import VChart from 'vue-echarts'
import { useRouter } from 'vue-router'
import { phpPublicApi } from '@/api/php-modules'
import DailyQuote from '@/components/common/DailyQuote.vue'
import { useAppStore, usePlatformStore, useSessionStore } from '@/store'
import { createThemeColorReader } from '@/utils/cssVar'

use([CanvasRenderer, PieChart, TitleComponent, TooltipComponent, LegendComponent])

const router = useRouter()
const session = useSessionStore()
const platform = usePlatformStore()
const appStore = useAppStore()
// ECharts 是 Canvas 渲染，不解析 CSS 的 var()：必须读出计算后的真实颜色
const chartColor = createThemeColorReader(() => appStore.isDark)

const overview = reactive({ stats: {}, subjects: [], by_subject: [], published_papers: [], materials: [] })

const stats = computed(() => [
  { label: '题库题目', value: overview.stats.question_count || 0 },
  { label: '科目数量', value: overview.stats.subject_count || 0 },
  { label: '已发布试卷', value: overview.stats.published_paper_count || 0 },
  { label: '学习资料', value: overview.stats.material_count || 0 },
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

const materialOption = computed(() => ({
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
  color: ['#27D2BF', '#FF7A45', '#3C2ECA', '#F6A623', '#6C5CE7', '#E8463A', '#1DC981', '#9B59B6', '#3498DB', '#E67E22'],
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
    data: materialData.value,
  }],
}))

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
  color: ['#3C2ECA', '#FF7A45', '#27D2BF', '#F6A623', '#6C5CE7', '#E8463A', '#1DC981', '#9B59B6', '#3498DB', '#E67E22'],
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

onMounted(async () => {
  platform.load()
  try {
    Object.assign(overview, (await phpPublicApi.overview()).data || {})
  }
  catch (error) { window.$message.error(error.message || '概览加载失败') }
})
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
  background:
    linear-gradient(120deg, rgba(var(--primary-color, 49, 108, 114), 0.14), transparent 62%),
    var(--glass-bg);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  box-shadow: var(--glass-shadow), var(--glass-highlight);
}
:global(html.dark) .hero {
  background:
    linear-gradient(120deg, rgba(var(--primary-color, 49, 108, 114), 0.24), transparent 62%),
    var(--glass-bg);
  border: 1px solid var(--glass-border);
}
:global(html.dark) .eyebrow {
  color: #7aa7ff;
}
.eyebrow {
  margin: 0 0 8px;
  color: #3b82f6;
  font-size: 13px;
}
.hero h1 {
  margin: 0;
  font-size: 28px;
  letter-spacing: -0.02em;
}
.muted {
  color: var(--app-text-3);
  font-size: 13px;
}
.stat-label {
  color: var(--app-text-3);
  font-size: 13px;
}
.stat-value {
  margin-top: 8px;
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  /* 关键：--n-primary-color 在 n-card 作用域内不存在，旧写法会让整条 background
     失效，而 -webkit-text-fill-color: transparent 仍然生效，导致统计数字完全隐形。
     这里改用 body 上真实存在的 --primary-color，并保证任何情况下文字都有实色可读。 */
  color: rgb(var(--primary-color, 49, 108, 114));
}
@supports ((-webkit-background-clip: text) or (background-clip: text)) {
  .stat-value {
    background: linear-gradient(135deg, rgb(var(--primary-color, 49, 108, 114)), #7c4dff);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }
}
.game-strip {
  background:
    linear-gradient(120deg, rgba(var(--primary-color, 49, 108, 114), 0.1), transparent 60%),
    var(--glass-bg);
  border: 1px solid var(--glass-border);
}
.strip-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.strip-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mt-16 {
  margin-top: 16px;
}
.chart-wrap {
  width: 100%;
}
.subject-chart {
  width: 100%;
  height: 280px;
}
@media (max-width: 768px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
  }
  .subject-chart {
    height: 240px;
  }
}
</style>
