<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card :bordered="false" class="hub-hero">
        <div class="hub-hero-inner">
          <div class="hub-badge">
            🎮
          </div>
          <div>
            <h2>学习小游戏</h2>
            <p>把刷题、复习和同伴互动变成一局游戏。两款小游戏都在持续扩充内容。</p>
          </div>
        </div>
      </n-card>

      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16">
        <n-gi>
          <n-card :bordered="false" class="game-card">
            <div class="game-cover pk-cover">
              <span class="cover-emoji">⚔️</span>
              <span class="cover-title">PK 擂台赛</span>
            </div>
            <h3>做题 PK 擂台赛</h3>
            <p class="muted">
              双人同屏抢答：Q/P 抢答、5 秒作答、答对加分。框架已搭好，题目可随时填入。
            </p>
            <n-space align="center" justify="space-between">
              <n-tag size="small" type="info">
                HTML 小游戏
              </n-tag>
              <n-button type="primary" size="small" @click="$router.push('/app/games/pk')">
                进入擂台
              </n-button>
            </n-space>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card :bordered="false" class="game-card">
            <div class="game-cover island-cover">
              <span class="cover-emoji">🪐</span>
              <span class="cover-title">化学星球</span>
            </div>
            <h3>化学星球</h3>
            <p class="muted">
              六座化学关卡串成一颗星球：通关保存进度、每天打卡、参与星球榜单。
            </p>
            <n-space align="center" justify="space-between">
              <n-tag size="small" type="success">
                <template v-if="island">
                  已通关 {{ island.cleared }} 关 · 排名 {{ island.rank || '未上榜' }}
                </template>
                <template v-else>
                  实时进度
                </template>
              </n-tag>
              <n-button type="primary" size="small" @click="$router.push('/app/games/chemistry-island')">
                登上星球
              </n-button>
            </n-space>
          </n-card>
        </n-gi>
      </n-grid>

      <n-card title="接下来" :bordered="false">
        <n-list>
          <n-list-item><n-thing title="更多学科星球" description="物理星球、生物星球、数学星球会复用同一套进度/打卡/榜单底座。" /></n-list-item>
          <n-list-item><n-thing title="题库联动" description="PK 擂台赛的题目可从 StudyScape 题库按学科/难度自动取题。" /></n-list-item>
          <n-list-item><n-thing title="班级对战" description="后续可加入房间码、班级榜单与赛季。" /></n-list-item>
        </n-list>
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'

const { isMobile } = useIsMobile()
const island = ref(null)

onMounted(async () => {
  try {
    const res = await gameApi.islandBootstrap()
    island.value = {
      cleared: Number(res.data?.aggregate?.cleared || 0),
      rank: Number(res.data?.my_rank || 0),
      score: Number(res.data?.aggregate?.score || 0),
    }
  }
  catch { /* 未登录或接口失败时保持默认 */ }
})
</script>

<style scoped>
.hub-hero {
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--n-primary-color) 22%, transparent), transparent 65%),
    var(--glass-bg);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow), var(--glass-highlight);
  color: var(--n-text-color);
}
.hub-hero-inner {
  display: flex;
  gap: 18px;
  align-items: center;
}
.hub-badge {
  font-size: 52px;
  line-height: 1;
}
.hub-hero h2 {
  margin: 0 0 6px;
  font-size: 26px;
}
.hub-hero p {
  margin: 0;
  color: var(--n-text-color-2);
  line-height: 1.8;
}
.game-card {
  height: 100%;
}
.game-cover {
  height: 150px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: #fff;
  margin-bottom: 14px;
  position: relative;
  overflow: hidden;
}
.game-cover::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 20% 10%, rgba(255, 255, 255, 0.25), transparent 55%);
  pointer-events: none;
}
.pk-cover {
  background: linear-gradient(135deg, #3c9cff, #7c4dff);
}
.island-cover {
  background: linear-gradient(135deg, #0f9b8e, #27d2bf 55%, #f5c542);
}
.cover-emoji {
  font-size: 48px;
  line-height: 1;
}
.cover-title {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 2px;
}
.game-card h3 {
  margin: 0 0 6px;
}
.muted {
  color: var(--n-text-color-3);
  font-size: 13px;
  line-height: 1.8;
  min-height: 48px;
}
</style>
