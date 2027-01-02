<template>
  <n-card class="boss-panel-card" :bordered="false">
    <template #header>
      <n-space align="center" size="small">
        <span class="boss-panel-title">🐉 元素领主讨伐</span>
        <n-tag size="tiny" type="warning">
          每日轮换
        </n-tag>
      </n-space>
    </template>
    <template #header-extra>
      <n-space align="center" size="small">
        <n-button size="tiny" quaternary class="boss-refresh-btn" :loading="loading" @click="reload">
          刷新
        </n-button>
        <n-button size="small" class="boss-board-btn" @click="openBoard">
          🏆 讨伐榜
        </n-button>
      </n-space>
    </template>

    <div v-if="errorMsg && !boss" class="boss-error">
      <span class="muted">{{ errorMsg }}</span>
      <n-button size="small" @click="reload">
        重试
      </n-button>
    </div>
    <div v-else-if="loading && !boss" class="boss-loading muted">
      正在感知元素领主的踪迹…
    </div>

    <div v-else-if="boss" class="boss-body">
      <div class="boss-art-col">
        <BossAvatar :boss-id="boss.id" :color="boss.color" :phase="bossPhase" :size="isMobile ? 124 : 156" />
        <div class="boss-subtitle muted">
          {{ boss.title }}
        </div>
      </div>

      <div class="boss-info-col">
        <div class="boss-name-row">
          <h3 class="boss-name">
            {{ boss.name }}
          </h3>
          <n-tag v-if="state.cleared || state.hp_left <= 0" size="small" type="success">
            今日已讨伐 🎉
          </n-tag>
          <n-tag v-else-if="bossPhase === 2" size="small" type="error">
            🔥 狂暴阶段
          </n-tag>
          <n-tag v-else size="small" type="info">
            {{ boss.element }}系领主
          </n-tag>
        </div>
        <div class="boss-desc">
          {{ boss.desc }}
        </div>
        <div class="boss-skill">
          ⚡ 领主技能：{{ boss.skill_name }} · 每局 {{ boss.questions_per_run || 10 }} 题 · 答对按连击与速度造成伤害
        </div>
        <div class="boss-mechanics">
          <div class="bm-line">
            🛡️ 狂暴护甲：生命降至 ≤50% 时展开 <b>{{ boss.armor_max || 120 }}</b> 点元素护甲（先扣护甲再扣血），击破护甲追加 <b>+{{ boss.armor_break_bonus || 40 }}</b> 伤害并回复 1⚡ 能量
          </div>
          <div v-if="boss.skill_desc" class="bm-line bm-skill">
            🔥 {{ boss.skill_badge || boss.skill_name }}：{{ boss.skill_desc }}
          </div>
          <div v-if="boss.skill_rules?.length" class="bm-steps muted">
            触发题号（第 {{ boss.skill_rules.map(r => r.question_no).join(' / ') }} 题）· 开局有 2⚡ 能量，答对 +1⚡，可在战局中释放「🧪 催化护盾（2⚡）」「❤️ 生命药剂（3⚡）」「⚡ 元素爆裂（3⚡，220 真实伤害无视护甲）」
          </div>
        </div>

        <div class="boss-hp-wrap">
          <div class="boss-hp-head">
            <span>HP</span>
            <span class="boss-hp-text">{{ state.hp_left }} / {{ state.max_hp }}（{{ hpPercent }}%）</span>
          </div>
          <div
            class="boss-hp-track"
            role="progressbar"
            :aria-valuenow="state.hp_left"
            aria-valuemin="0"
            :aria-valuemax="state.max_hp"
            :data-hp="state.hp_left"
          >
            <div class="boss-hp-fill" :style="{ width: `${hpPercent}%`, background: bossHpGradient }" />
          </div>
        </div>

        <div class="weak-box">
          <div class="weak-title">
            💡 弱点克制（伤害 +30%）：{{ boss.weak_label }}
          </div>
          <div class="weak-status" :class="{ matched: my.weak_matched }">
            {{ my.weak_matched ? '✅ 当前出战战队已触发克制！' : '当前战队未携带克制元素，可在「元素图鉴与战队」调整' }}
          </div>
        </div>

        <div class="boss-stats">
          <span>累计伤害 <b>{{ state.total_damage }}</b></span>
          <span>单局最高 <b>{{ state.best_damage }}</b></span>
          <span>挑战 <b>{{ state.attempts }}</b> 次</span>
          <span>累计讨伐 <b>{{ my.boss_kills }}</b> 次</span>
        </div>

        <div class="boss-rewards" :class="{ done: state.cleared }">
          <template v-if="state.cleared">
            ✅ 今日首杀奖励已到账（+{{ reward.points }} 积分 · +{{ reward.dust }} ✦ · +{{ reward.essence }} ✨）· 可继续挑战刷新高伤害与讨伐榜
          </template>
          <template v-else>
            <div class="reward-line">
              <b>讨伐成功奖励：</b>
              <span class="reward-chip">+{{ reward.points }} 积分</span>
              <span class="reward-chip">+{{ reward.dust }} ✦ 星尘</span>
              <span class="reward-chip">+{{ reward.essence }} ✨ 精华</span>
            </div>
            <div class="muted reward-note">
              每次挑战结算按答对题数再发星尘补给（今日剩余 {{ state.grind_dust_left ?? 36 }} / {{ state.grind_dust_cap || 36 }} ✦）· HP 当天跨局保留，随时回来补刀！
            </div>
          </template>
        </div>

        <div class="boss-cta">
          <n-button type="primary" size="large" class="boss-fight-btn" :loading="loading" @click="emit('fight')">
            {{ fightLabel }}
          </n-button>
        </div>
      </div>
    </div>

    <!-- 讨伐榜 -->
    <n-modal
      :show="boardShow"
      preset="card"
      class="boss-board-modal"
      title="🏆 今日元素领主讨伐榜"
      style="width:min(580px,94vw)"
      @update:show="v => (boardShow = v)"
    >
      <div class="muted board-desc">
        先按今日是否击败领主，再按剩余血量（越低越强）、单局最高伤害排名。
      </div>
      <n-spin :show="boardLoading">
        <n-list v-if="boardRows.length" size="small">
          <n-list-item v-for="(row, i) in boardRows" :key="row.user_id">
            <div class="board-row" :class="{ 'me-row': row.is_me }">
              <span class="board-rank">{{ rankLabel(i + 1) }}</span>
              <n-avatar round :size="30" :src="row.avatar || undefined">
                {{ (row.name || 'U').slice(0, 1) }}
              </n-avatar>
              <span class="board-name">
                {{ row.name || '无名岛主' }}
                <n-tag v-if="row.is_me" size="tiny" type="info">
                  我
                </n-tag>
              </span>
              <span class="board-right">
                <n-tag v-if="row.cleared" size="tiny" type="success">
                  已击败
                </n-tag>
                <n-tag v-else size="tiny" type="warning">
                  剩 {{ row.hp_left }} HP
                </n-tag>
                <span class="board-dmg muted">最高伤害 {{ row.best_damage }}</span>
              </span>
            </div>
          </n-list-item>
        </n-list>
        <n-empty v-else description="今天还没有人挑战领主，快来当第一个屠龙勇士！" />
      </n-spin>
      <div class="muted board-footer">
        {{ boardMyRank ? `我的排名：第 ${boardMyRank} 名` : '我暂未上榜' }}
      </div>
    </n-modal>
  </n-card>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'
import BossAvatar from './boss/BossAvatar.vue'

const emit = defineEmits(['fight', 'status'])
const { isMobile } = useIsMobile()

const loading = ref(false)
const errorMsg = ref('')
const boss = ref(null)
const state = ref({ hp_left: 0, max_hp: 1, total_damage: 0, attempts: 0, cleared: 0, best_damage: 0 })
const my = ref({ boss_kills: 0, weak_matched: false, weak_count: 0 })
const reward = ref({ points: 20, dust: 40, essence: 30 })

const boardShow = ref(false)
const boardLoading = ref(false)
const boardRows = ref([])
const boardMyRank = ref(0)

const hpPercent = computed(() => {
  if (!state.value.max_hp)
    return 0
  return Math.max(0, Math.min(100, Math.round((Number(state.value.hp_left) / Number(state.value.max_hp)) * 100)))
})
const bossPhase = computed(() => {
  if (state.value.cleared || state.value.hp_left <= 0)
    return 3
  if (state.value.hp_left <= state.value.max_hp * 0.5)
    return 2
  return 1
})
const bossHpGradient = computed(() => {
  const c = boss.value?.color || '#22d3ee'
  return `linear-gradient(90deg, ${c}, ${c}cc, #fde68a)`
})
const fightLabel = computed(() => {
  if (state.value.cleared || state.value.hp_left <= 0)
    return '⚔️ 再次挑战冲伤害'
  if (state.value.attempts > 0)
    return `⚔️ 继续讨伐（剩 ${state.value.hp_left} HP）`
  return '⚔️ 挑战领主'
})

function rankLabel(n) {
  if (n === 1)
    return '🥇'
  if (n === 2)
    return '🥈'
  if (n === 3)
    return '🥉'
  return String(n)
}

async function reload() {
  loading.value = true
  errorMsg.value = ''
  try {
    const res = await gameApi.islandBossBootstrap()
    const d = res.data || {}
    boss.value = d.boss || null
    state.value = d.state || state.value
    my.value = d.my || my.value
    reward.value = d.reward || reward.value
    boardRows.value = d.leaderboard || []
    boardMyRank.value = Number(d.my_rank || 0)
    emit('status', {
      cleared: Boolean(state.value.cleared || state.value.hp_left <= 0),
      bossId: boss.value?.id || '',
      name: boss.value?.name || '',
      color: boss.value?.color || '#22d3ee',
      hpLeft: Number(state.value.hp_left || 0),
      maxHp: Number(state.value.max_hp || 0),
    })
  }
  catch (e) {
    errorMsg.value = e.message || '领主信息加载失败'
  }
  finally {
    loading.value = false
  }
}

async function openBoard() {
  boardShow.value = true
  boardLoading.value = true
  try {
    const res = await gameApi.islandBossLeaderboard()
    const d = res.data || {}
    boardRows.value = d.leaderboard || []
    boardMyRank.value = Number(d.my_rank || 0)
  }
  catch (e) {
    $message.warning(e.message || '讨伐榜加载失败')
  }
  finally {
    boardLoading.value = false
  }
}

defineExpose({ reload })
onMounted(() => reload())
</script>

<style scoped>
.muted {
  color: inherit;
  opacity: 0.68;
}
.boss-panel-card {
  height: 100%;
}
.boss-panel-title {
  font-size: 16px;
  font-weight: 800;
}
.boss-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
}
.boss-loading {
  padding: 16px 0;
  font-size: 13px;
}
.boss-body {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.boss-art-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: none;
  width: 160px;
}
.boss-subtitle {
  font-size: 12px;
  font-weight: 700;
  text-align: center;
}
.boss-info-col {
  flex: 1;
  min-width: 240px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.boss-name-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.boss-name {
  margin: 0;
  font-size: 19px;
  font-weight: 900;
  line-height: 1.2;
}
.boss-desc {
  font-size: 13px;
  line-height: 1.6;
}
.boss-mechanics {
  margin-top: 8px;
  padding: 9px 11px;
  border-radius: 10px;
  background: rgba(var(--primary-color, 49, 108, 114), 0.08);
  border: 1px solid rgba(128, 128, 128, 0.16);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.bm-line {
  font-size: 12px;
  line-height: 1.6;
}
.bm-skill {
  color: #d97706;
}
@media (prefers-color-scheme: dark) {
  .bm-skill {
    color: #fbbf24;
  }
}
.bm-steps {
  font-size: 11px;
  line-height: 1.6;
}
.boss-skill {
  font-size: 12px;
  padding: 4px 9px;
  border-radius: 8px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.08));
  align-self: flex-start;
  line-height: 1.5;
}
.boss-hp-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.boss-hp-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 700;
  gap: 8px;
}
.boss-hp-track {
  position: relative;
  height: 16px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.25);
  overflow: hidden;
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.25);
}
.boss-hp-fill {
  position: relative;
  height: 100%;
  border-radius: 999px;
  transition: width 0.45s ease;
  background-size: 24px 24px;
  overflow: hidden;
}
.boss-hp-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image: linear-gradient(
    120deg,
    rgba(255, 255, 255, 0.22) 25%,
    transparent 25%,
    transparent 50%,
    rgba(255, 255, 255, 0.22) 50%,
    rgba(255, 255, 255, 0.22) 75%,
    transparent 75%
  );
  background-size: 24px 24px;
  animation: hpStripes 1.2s linear infinite;
  opacity: 0.6;
}
.weak-box {
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 12px;
  line-height: 1.55;
  background: rgba(245, 197, 66, 0.1);
  border: 1px solid rgba(212, 136, 6, 0.35);
}
.weak-title {
  font-weight: 700;
}
.weak-status {
  opacity: 0.85;
}
.weak-status.matched {
  color: var(--app-success, #18a058);
  font-weight: 700;
  opacity: 1;
}
.boss-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 12px;
}
.boss-stats b {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.boss-rewards {
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 12px;
  line-height: 1.55;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.08));
  border: 1px solid rgba(128, 128, 128, 0.18);
}
.boss-rewards.done {
  border-color: rgba(24, 160, 88, 0.4);
  background: rgba(24, 160, 88, 0.08);
  color: var(--app-success, #18a058);
  font-weight: 700;
}
.reward-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}
.reward-chip {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(245, 197, 66, 0.18);
  font-weight: 700;
  white-space: nowrap;
}
.reward-note {
  margin-top: 2px;
  font-size: 11px;
}
.boss-cta {
  margin-top: 2px;
}
.board-desc {
  font-size: 12px;
  margin-bottom: 10px;
  line-height: 1.5;
}
.board-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 2px 6px;
  border-radius: 8px;
}
.board-row.me-row {
  background: rgba(var(--primary-color, 49, 108, 114), 0.1);
}
.board-rank {
  width: 24px;
  text-align: center;
  font-weight: 800;
  flex: none;
}
.board-name {
  flex: 1;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.board-dmg {
  font-size: 11px;
  white-space: nowrap;
}
.board-footer {
  margin-top: 10px;
  font-size: 12px;
}
@keyframes hpStripes {
  from {
    background-position: 0 0;
  }
  to {
    background-position: 24px 0;
  }
}
@media (max-width: 640px) {
  .boss-body {
    flex-direction: column;
    align-items: center;
  }
  .boss-info-col {
    width: 100%;
    min-width: 0;
  }
  .boss-art-col {
    width: auto;
  }
}
@media (prefers-reduced-motion: reduce) {
  .boss-hp-fill::after {
    animation: none;
  }
}

/* ==================== 化学小岛手机/窄容器适配 ==================== */

/* 左头像 + 右名称/简介/技能，其余机制/HP/奖励/CTA 通栏铺满 */
</style>
