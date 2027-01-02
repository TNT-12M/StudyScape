<template>
  <AppPage>
    <n-space vertical size="large" class="games-hub">
      <n-card :bordered="false" class="hub-hero">
        <div class="hub-hero-inner">
          <div class="hub-badge">
            🎮
          </div>
          <div class="hub-hero-body">
            <h2>学习小游戏</h2>
            <p>把刷题、复习和同伴互动变成一局游戏：PK 擂台赛 3D 立体舞台随时开打，化学小岛 3D 领主战场、元素战队、元素祈愿（流星许愿 · 心愿定轨 · 星魂觉醒）、20 层题塔挑战与「元素秘境 · 3D 晶洞共鸣」等你探秘。</p>
            <n-space class="hub-quick" wrap>
              <n-button size="small" type="success" @click="$router.push('/app/games/chemistry-island?realm=1')">
                💎 元素秘境
              </n-button>
              <n-button size="small" secondary @click="$router.push('/app/games/chemistry-island?summon=1')">
                🔮 元素祈愿
              </n-button>
              <n-button v-if="resumeCount" size="small" type="warning" @click="$router.push('/app/games/chemistry-island?resume=1')">
                ▶️ 继续冒险（{{ resumeCount }} 局未完成）
              </n-button>
              <n-button size="small" type="primary" @click="$router.push('/app/games/chemistry-island?daily=1')">
                {{ island?.dailyCleared ? '✅ 今日试炼已达标 · 再刷一次' : '⚡ 今日岛主试炼' }}
              </n-button>
              <n-button size="small" secondary type="error" @click="$router.push('/app/games/chemistry-island?tower=1')">
                🗼 题塔挑战
              </n-button>
              <n-button size="small" secondary type="info" @click="$router.push('/app/games/chemistry-island?quests=1')">
                📋 今日委托<template v-if="questClaimable">
                  （{{ questClaimable }} 可领）
                </template>
              </n-button>
              <n-button v-if="recommendation" size="small" secondary type="success" @click="goRecommend">
                🧭 继续闯关：{{ recommendation.node_name }} 第 {{ recommendation.level }} 关
              </n-button>
              <n-button size="small" secondary @click="$router.push('/app/games/pk?mode=sprint')">
                ⏱️ 60 秒冲刺
              </n-button>
              <n-button v-if="wrongCount" size="small" tertiary type="warning" @click="$router.push('/app/games/chemistry-island?review=1')">
                📕 重练 {{ wrongCount }} 道错题
              </n-button>
            </n-space>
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
              176 道九大学科精选题，3D 透视擂台舞台 + 立体选手席与 3D 奖杯；支持双人抢答、人机对战、好友挑战与 60 秒限时冲刺；8 位短码挑战链接一复制就能发给好友，排除两项/冻结对手道具、双倍回合与评级让每局都有新打法。
            </p>
            <n-space align="center" justify="space-between" wrap class="card-foot">
              <n-tag size="small" type="info">
                <template v-if="pkStats.games">
                  最高 {{ pkStats.best_score }} 分 · 全站第 {{ pkRank || '-' }} 名
                  <template v-if="pkStats.sprint_best > 0">
                    · 冲刺 {{ pkStats.sprint_best }}
                  </template>
                  <template v-if="pkAch">
                    · 🏆 {{ pkAch.earned }}/{{ pkAch.total }}
                  </template>
                </template>
                <template v-else>
                  176 道精选题 · 4 种玩法
                </template>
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
              <span class="cover-title">化学小岛</span>
            </div>
            <h3>化学小岛</h3>
            <p class="muted">
              3D 化学小岛 + 元素祈愿战队 + 炼金工坊 + 每日领主讨伐；全新实时 3D 领主战场（元素精灵投射物、护盾泡、龙息/紫电/酸雨演出）与 3D 晶洞新玩法「元素秘境」：按化学式点水晶合成物质，限时 120 秒冲秘境榜拿每日奖励！
            </p>
            <n-space align="center" justify="space-between" wrap class="card-foot">
              <n-space align="center" size="small" wrap class="card-foot-tags">
                <n-tag size="small" type="success">
                  <template v-if="island">
                    已通关 {{ island.cleared }} 关 · 排名 {{ island.rank || '未上榜' }}
                  </template>
                  <template v-else>
                    实时进度
                  </template>
                </n-tag>
                <n-tag v-if="island?.dailyCleared" size="small" type="success">
                  ⚡ 今日试炼已达标
                </n-tag>
                <n-tag v-else-if="island?.dailyStreak" size="small" type="warning">
                  ⚡ 试炼连胜 {{ island.dailyStreak }} 天
                </n-tag>
                <n-tag v-if="wrongCount" size="small" type="warning">
                  📕 错题本 {{ wrongCount }} 题
                </n-tag>
                <n-tag v-if="questClaimable" size="small" type="error">
                  🎁 {{ questClaimable }} 份委托奖励待领
                </n-tag>
                <n-tag v-if="resumeCount" size="small" type="info">
                  ▶️ {{ resumeCount }} 局可续玩
                </n-tag>
                <n-tag v-if="island?.towerBestFloor" size="small" type="error">
                  🗼 最佳 {{ island.towerBestFloor }} 层
                </n-tag>
              </n-space>
              <n-button type="primary" size="small" @click="$router.push('/app/games/chemistry-island')">
                登岛闯关
              </n-button>
            </n-space>
          </n-card>
        </n-gi>
      </n-grid>

      <n-card v-if="summon" :bordered="false" class="summon-strip">
        <div class="summon-strip-inner">
          <span class="summon-emoji">🔮</span>
          <div class="summon-body">
            <h3>元素祈愿战队</h3>
            <p class="muted">
              流星许愿、3D 逐张翻牌与出金庆祝；心愿定轨指哪打哪，星魂觉醒点亮重复卡，「欧气实验室」还能免费模拟抽卡预演手气。
            </p>
          </div>
          <n-space align="center" size="small" wrap class="summon-tags">
            <n-tag size="small" type="success">
              ✦ {{ summon.dust }} 星尘
            </n-tag>
            <n-tag v-if="summon.tickets" size="small" type="info">
              🎟️ 祈愿券 ×{{ summon.tickets }}
            </n-tag>
            <n-tag v-if="summon.free_pull_available" size="small" type="warning">
              🎁 今日免费单抽
            </n-tag>
            <n-tag v-if="summon.pity > 0" size="small" type="error">
              🛡️ 距硬保底 {{ 30 - summon.pity }} 抽
            </n-tag>
            <n-tag v-if="wishLabel" size="small" type="success">
              🎯 {{ wishLabel }}
            </n-tag>
            <n-tag v-if="summon.pull_stats?.total_pulls" size="small" type="info">
              🏅 {{ summon.pull_stats.luck?.title || '祈愿旅人' }}
            </n-tag>
          </n-space>
          <n-button type="primary" size="small" @click="$router.push('/app/games/chemistry-island?summon=1')">
            {{ summon.free_pull_available ? '🎁 免费单抽' : '进入祈愿' }}
          </n-button>
        </div>
      </n-card>

      <n-card title="玩法速览" :bordered="false">
        <n-grid :cols="isMobile ? 1 : 3" :x-gap="12" :y-gap="12" class="hub-highlights-grid">
          <n-gi v-for="item in highlights" :key="item.title">
            <div class="highlight">
              <span class="hl-icon">{{ item.icon }}</span>
              <div class="hl-main">
                <b>{{ item.title }}</b>
                <p>{{ item.text }}</p>
              </div>
            </div>
          </n-gi>
        </n-grid>
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'

const { isMobile } = useIsMobile()
const router = useRouter()
const island = ref(null)
const recommendation = ref(null)
const wrongCount = ref(0)
const pkStats = reactive({ games: 0, best_score: 0 })
const pkRank = ref(0)
const pkAch = ref(null)
const resumeCount = ref(0)
const questClaimable = ref(0)
const summon = ref(null)

// 心愿目标只可能是四张 SSR（1 H / 6 C / 8 O / 26 Fe）
const WISH_SSR = { 1: 'H 氢', 6: 'C 碳', 8: 'O 氧', 26: 'Fe 铁' }
const wishLabel = computed(() => {
  const no = summon.value?.wish_no
  if (!no)
    return ''
  return `${WISH_SSR[no] || `#${no}`} · 心愿值 ${summon.value.wish_points || 0}%`
})

function goRecommend() {
  const r = recommendation.value
  if (!r)
    return
  router.push({ path: '/app/games/chemistry-island', query: { node: r.node_key, level: String(r.level) } })
}

const highlights = computed(() => [
  { icon: '⚔️', title: '四种对战模式', text: '双人同屏抢答、人机对战、好友挑战与 60 秒限时冲刺，每 5 回合触发双倍得分。' },
  { icon: '💎', title: '元素秘境 · 3D 晶洞共鸣', text: '在 3D 晶洞中点击 9 种元素水晶，按化学式原子个数合成 H₂SO₄、Ca(OH)₂ 等 32 种化合物；5 题 120 秒，连击加分、全对拼手速，每日首胜领星尘精华，还能冲总榜/周榜。' },
  {
    icon: '🗼',
    title: '题塔挑战 · 20 层递进',
    text: '站内化学题库（内置 328 道化学小岛精选题作离线兜底）混编 20 题越爬越难：每答对 1 题登 1 层、爱心用完即止，层数+连对+剩余爱心计入塔榜（总榜/本周）；首次突破 10 层 +15✦、登顶 20 层 +25✦，每日登至 10 层再领 +10✦ +2✨ 登塔礼。',
  },
  { icon: '🐉', title: '实时 3D 领主战场', text: '六位领主各有程序化 3D 造型与动画：元素精灵按连击发射元素弹、催化护盾泡、爆裂金球，领主狂暴护甲光环与酸雨/龙息/紫电/洪流/棱镜折射技能演出，可拖动旋转视角。' },
  { icon: '🧚', title: '出战元素精灵跟随', text: '编入战队的元素卡会在 3D 小岛上空化作发光水晶精灵环绕基地，点击可跳到元素图鉴；参观好友小岛时还能看到好友的出战队。' },
  { icon: '🔗', title: '好友挑战短链接', text: '挑战内容存在服务端，链接只带 8 位短码（24 小时内有效），不含题目与答案；好友打开即与你同题 PK，还能看到挑战人数与名次。' },
  { icon: '🏝️', title: '小岛建设与每日试炼', text: '通关与打卡得星尘：自动建成站点、用星尘升级建筑与研究基地，挂机产出星尘、每天还能捡一次漂流瓶。每天一套固定跨站 5 题，达标 60 分累计连胜。' },
  { icon: '🔮', title: '祈愿战队 × 炼金工坊', text: '36 种元素卡抽卡保底，流星演出与 3D 逐张翻牌揭晓；心愿定轨、星魂觉醒盘活重复卡，「欧气实验室」免费模拟抽卡；38 条真实配平反应自由合成，答对攒能量释放催化护盾、生命药剂与元素爆裂战技。' },
  { icon: '📋', title: '每日委托 × 成长手册', text: '每天 4 条全维度委托送星尘精华，全勤再开宝箱拿祈愿券；六步成长手册带你零门槛上手，中途退出自动保留战局随时续玩。' },
  {
    icon: '📕',
    title: '错题重练',
    text: wrongCount.value
      ? `错题本待复习 ${wrongCount.value} 题（已同步到账号），重练答对自动移出。`
      : '答错自动收进错题本并同步到账号，换设备也能继续练，当前没有待复习错题。',
  },
  { icon: '🏆', title: '总榜 / 本周榜', text: 'PK 与小岛的排行榜都支持「总榜 / 本周」切换，看看这周谁最活跃。' },
  { icon: '💾', title: '进度实时保存', text: '小岛每答一题即保存进度，换设备登录可接着闯关；打卡日历记录近 14 天。' },
])

onMounted(async () => {
  try {
    const raw = JSON.parse(localStorage.getItem('ss-island-wrong-v1') || '[]')
    wrongCount.value = Array.isArray(raw) ? raw.length : 0
  }
  catch { wrongCount.value = 0 }
  // 五个接口互相独立，并行请求缩短大厅首屏时间；单个失败不影响其余模块
  await Promise.allSettled([
    gameApi.islandBootstrap().then((res) => {
      island.value = {
        cleared: Number(res.data?.aggregate?.cleared || 0),
        rank: Number(res.data?.my_rank || 0),
        score: Number(res.data?.aggregate?.score || 0),
        dailyStreak: Number(res.data?.daily?.streak || 0),
        dailyCleared: Boolean(res.data?.daily?.record?.points_awarded),
        towerBestFloor: Number(res.data?.tower?.best_floor || 0),
      }
      recommendation.value = res.data?.recommendation || null
    }),
    gameApi.pkStats().then((res) => {
      Object.assign(pkStats, res.data?.stats || {})
      pkRank.value = Number(res.data?.my_rank || 0)
      pkAch.value = res.data?.achievements || null
    }),
    gameApi.islandRunsActive().then((res) => {
      resumeCount.value = (res.data?.runs || []).length
    }),
    gameApi.islandQuests().then((res) => {
      questClaimable.value = Number(res.data?.claimable_count || 0)
    }),
    // 错题本显示取「本地与云端并集」口径：换设备后云端可能比本机多
    gameApi.islandWrongList().then((res) => {
      const cloudCount = Number(res.data?.count || 0)
      if (cloudCount > wrongCount.value)
        wrongCount.value = cloudCount
    }),
    gameApi.islandCardsBootstrap().then((res) => {
      summon.value = res.data || null
    }),
  ])
})
</script>

<style scoped>
.hub-hero {
  background: linear-gradient(135deg, rgba(var(--primary-color, 49, 108, 114), 0.22), transparent 65%), var(--glass-bg);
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
.hub-hero-body {
  min-width: 0;
}
.hub-quick {
  margin-top: 12px;
}
.hub-hero h2 {
  margin: 0 0 6px;
  font-size: 26px;
}
.hub-hero p {
  margin: 0;
  color: var(--app-text-2);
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
  color: var(--app-text-3);
  font-size: 13px;
  line-height: 1.8;
  min-height: 48px;
}
.highlight {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  height: 100%;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  background: var(--app-fill-soft);
}
.summon-strip {
  background:
    linear-gradient(120deg, rgba(124, 77, 255, 0.14), rgba(60, 156, 255, 0.08) 55%, transparent), var(--glass-bg);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow), var(--glass-highlight);
}
.summon-strip-inner {
  display: flex;
  gap: 16px;
  align-items: center;
}
.summon-emoji {
  font-size: 36px;
  line-height: 1;
  flex-shrink: 0;
}
.summon-body {
  flex: 1;
  min-width: 0;
}
.summon-body h3 {
  margin: 0 0 4px;
}
.summon-body .muted {
  min-height: 0;
  margin: 0;
}
.summon-tags {
  flex-shrink: 1;
  min-width: 0;
}
.summon-strip :deep(.n-button) {
  flex-shrink: 0;
}
.hl-icon {
  font-size: 22px;
  line-height: 1.2;
  flex-shrink: 0;
}
.hl-main {
  min-width: 0;
}
.hl-main b {
  font-size: 13.5px;
}
.hl-main p {
  margin: 4px 0 0;
  color: var(--app-text-3);
  font-size: 12.5px;
  line-height: 1.7;
}

/* ==================== 手机端：小游戏大厅观感升级 ==================== */
@media (max-width: 767px) {
  .games-hub {
    row-gap: 12px !important;
  }
  .games-hub > :deep(div) {
    margin-bottom: 0 !important;
  }
  .hub-hero {
    --n-padding-top: 12px !important;
    --n-padding-bottom: 12px !important;
    --n-padding-left: 12px !important;
    --n-padding-right: 12px !important;
  }
  .hub-hero-inner {
    align-items: flex-start;
    gap: 10px;
  }
  .hub-badge {
    flex: 0 0 auto;
    font-size: 30px;
    line-height: 1.15;
    margin-top: 0;
  }
  .hub-hero h2 {
    margin: 0 0 3px;
    font-size: 20px;
    line-height: 1.3;
  }
  .hub-hero p {
    font-size: 12.5px;
    line-height: 1.6;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .hub-quick {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px !important;
    width: 100%;
    margin-top: 10px;
  }
  .hub-quick > :deep(div) {
    width: 100%;
    min-width: 0;
    max-width: 100% !important;
  }
  .hub-quick > :deep(div:last-child:nth-child(odd)) {
    grid-column: 1 / -1;
  }
  .hub-quick :deep(.n-button) {
    width: 100%;
    margin: 0 !important;
    min-height: 42px;
    height: auto;
    padding: 5px 7px;
    border-radius: 11px;
    font-size: 12px;
  }
  .hub-quick :deep(.n-button__content) {
    display: block;
    overflow: visible;
    text-overflow: clip;
    white-space: normal;
    line-height: 1.25;
    text-align: center;
    overflow-wrap: anywhere;
    max-width: 100%;
  }
  .game-card {
    --n-padding-top: 10px !important;
    --n-padding-bottom: 12px !important;
    --n-padding-left: 12px !important;
    --n-padding-right: 12px !important;
  }
  .game-cover {
    height: 52px;
    flex-direction: row;
    justify-content: flex-start;
    gap: 10px;
    padding: 0 14px;
    margin-bottom: 10px;
    border-radius: 13px;
  }
  .cover-emoji {
    font-size: 27px;
  }
  .cover-title {
    font-size: 16px;
    letter-spacing: 1.5px;
  }
  .game-card h3 {
    margin: 0 0 3px;
    font-size: 16px;
  }
  .game-card .muted {
    min-height: 0;
    margin-bottom: 10px;
    font-size: 12.5px;
    line-height: 1.6;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .card-foot {
    display: flex !important;
    flex-flow: column nowrap !important;
    align-items: stretch !important;
    justify-content: flex-start !important;
    gap: 8px !important;
    width: 100%;
  }
  .card-foot > :deep(div) {
    margin: 0 !important;
    max-width: 100%;
    min-width: 0;
  }
  .card-foot-tags {
    display: flex !important;
    flex-wrap: wrap;
    justify-content: flex-start !important;
    gap: 5px !important;
  }
  .card-foot-tags > :deep(div) {
    margin: 0 !important;
  }
  .card-foot > :deep(div:last-child) {
    display: block;
    width: 100%;
    max-width: 100% !important;
  }
  .card-foot :deep(.n-button) {
    width: 100% !important;
    height: 40px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
  }
  .hub-games-grid {
    grid-template-columns: minmax(0, 1fr) !important;
  }
  .hub-highlights-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 7px !important;
  }
  .hub-highlights-grid :deep(.n-gi) {
    min-width: 0;
  }
  .summon-strip {
    --n-padding-top: 12px !important;
    --n-padding-bottom: 12px !important;
    --n-padding-left: 12px !important;
    --n-padding-right: 12px !important;
  }
  .summon-strip-inner {
    flex-flow: column nowrap;
    align-items: stretch;
    gap: 8px;
  }
  .summon-emoji {
    font-size: 26px;
  }
  .summon-body h3 {
    margin: 0 0 3px;
    font-size: 16px;
  }
  .summon-body .muted {
    font-size: 12.5px;
    line-height: 1.6;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .summon-tags {
    width: 100%;
  }
  .summon-tags > :deep(div) {
    margin: 0 !important;
  }
  .summon-strip :deep(.n-button) {
    width: 100% !important;
    height: 40px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
  }
  .highlight {
    flex-direction: column;
    align-items: flex-start;
    gap: 5px;
    padding: 8px 9px;
  }
  .hl-icon {
    font-size: 17px;
  }
  .hl-main b {
    font-size: 12.5px;
    line-height: 1.35;
  }
  .hl-main p {
    margin-top: 2px;
    font-size: 11px;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}
</style>
