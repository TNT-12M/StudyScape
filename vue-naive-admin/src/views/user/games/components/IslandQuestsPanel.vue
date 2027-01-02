<template>
  <n-card id="island-quests-card" class="quests-card" :bordered="false">
    <template #header>
      <n-space align="center" size="small" wrap>
        <span class="quests-title">📋 每日委托与成长手册</span>
        <n-tag size="small" type="warning" class="quests-claimable-tag">
          可领 {{ stateData.claimable_count || 0 }} 项
        </n-tag>
      </n-space>
    </template>
    <template #header-extra>
      <n-space size="small" align="center" wrap>
        <n-tag size="small" type="info" class="quests-tickets-tag">
          🎫 祈愿券 {{ stateData.tickets ?? 0 }}
        </n-tag>
        <n-button
          size="small" type="primary" class="claim-all-btn"
          :disabled="!(stateData.claimable_count > 0) || claiming"
          :loading="claiming"
          @click="claim('all', '')"
        >
          🎉 一键领取{{ stateData.claimable_count > 0 ? `（${stateData.claimable_count}）` : '' }}
        </n-button>
      </n-space>
    </template>

    <div class="q-tabs" role="tablist" aria-label="委托与成长手册页签">
      <button
        type="button" class="q-tab quest-tab" role="tab"
        :class="{ active: tab === 'quest' }" :aria-selected="tab === 'quest'"
        @click="switchTab('quest')"
      >
        📅 今日委托（{{ stateData.completed }}/{{ stateData.total }}）
        <span v-if="questTabClaimable" class="tab-badge">{{ questTabClaimable }}</span>
      </button>
      <button
        type="button" class="q-tab guide-tab" role="tab"
        :class="{ active: tab === 'guide' }" :aria-selected="tab === 'guide'"
        @click="switchTab('guide')"
      >
        🧭 成长手册（{{ stateData.guide?.claimed_count || 0 }}/{{ stateData.guide?.total || 6 }}）
        <span v-if="guideTabClaimable" class="tab-badge">{{ guideTabClaimable }}</span>
      </button>
      <span class="q-date muted">{{ stateData.today }} · 0 点刷新</span>
    </div>

    <!-- 今日委托 -->
    <template v-if="tab === 'quest'">
      <div class="chest-banner" :class="{ ready: stateData.chest_ready, claimed: stateData.chest_claimed }">
        <div class="chest-left">
          <span class="chest-icon">{{ stateData.chest_claimed ? '✅' : (stateData.chest_ready ? '🎁' : '📦') }}</span>
          <div>
            <b>全勤宝箱</b>
            <div class="muted chest-desc">
              {{ stateData.chest_reward_text || '+25 ✦ 星尘 · +15 ✨ 精华 · +1 🎫 祈愿券' }} · 已达成 {{ stateData.completed }} / {{ stateData.total }} 条
            </div>
          </div>
        </div>
        <n-button
          size="small" :type="stateData.chest_ready ? 'warning' : 'default'" class="chest-btn"
          :disabled="!stateData.chest_ready || claiming" :loading="claimingKey === 'chest'"
          @click="claim('chest', '')"
        >
          {{ stateData.chest_claimed ? '今日宝箱已开' : (stateData.chest_ready ? '🎁 开启全勤宝箱' : '完成后开启') }}
        </n-button>
      </div>

      <div class="quest-grid">
        <div v-for="item in stateData.quests || []" :key="item.key" class="quest-item" :class="{ done: item.done, claimed: item.claimed }" :data-key="item.key">
          <div class="qi-head">
            <span class="qi-icon">{{ item.icon }}</span>
            <b class="qi-title">{{ item.title }}</b>
            <span class="qi-num">{{ item.progress }} / {{ item.target }}</span>
          </div>
          <div class="qi-bar" role="progressbar" :aria-valuenow="item.progress" aria-valuemin="0" :aria-valuemax="item.target">
            <div class="qi-bar-fill" :style="{ width: `${pct(item.progress, item.target)}%` }" />
          </div>
          <div class="qi-desc muted">
            {{ item.desc }}
          </div>
          <div class="qi-foot">
            <span class="qi-reward">{{ item.reward_text }}</span>
            <n-button
              size="tiny" class="quest-claim-btn" :data-key="item.key"
              :type="item.can_claim ? 'primary' : 'default'"
              :quaternary="item.claimed"
              :disabled="!item.can_claim || claiming"
              @click="claim('quest', item.key)"
            >
              {{ item.claimed ? '已领取' : (item.can_claim ? '领取' : '进行中') }}
            </n-button>
          </div>
        </div>
      </div>
      <div class="q-foot muted">
        💡 委托进度由服务端自动记录（闯关、试炼、领主、炼金、祈愿与岛屿日常都会计入）。未领取的奖励请在今日内领取哦！
      </div>
    </template>

    <!-- 成长手册 -->
    <template v-else>
      <div class="guide-intro muted">
        🧭 六步带你玩转化学小岛：从首次通关、免费祈愿、组队炼金到家园建设与领主讨伐。进度直接按你的真实存档计算，老玩家已达成的阶段可以直接补领！
      </div>
      <div class="guide-grid">
        <div v-for="(g, idx) in stateData.guide?.stages || []" :key="g.key" class="guide-item" :class="{ done: g.done, claimed: g.claimed }" :data-key="g.key">
          <div class="gi-top">
            <span class="gi-step">{{ idx + 1 }}</span>
            <span class="gi-icon">{{ g.icon }}</span>
            <div class="gi-head-text">
              <b>{{ g.title }}</b>
              <div class="muted gi-sub">
                {{ g.progress }} / {{ g.target }} {{ g.unit }}
              </div>
            </div>
          </div>
          <div class="qi-bar">
            <div class="qi-bar-fill guide-fill" :style="{ width: `${pct(g.progress, g.target)}%` }" />
          </div>
          <div class="qi-desc muted">
            {{ g.desc }}
          </div>
          <div class="qi-foot guide-foot">
            <span class="qi-reward">{{ g.reward_text }}</span>
            <n-space size="small" :wrap="false">
              <n-button
                v-if="!g.done" size="tiny" ghost class="guide-cta-btn" :data-cta="g.cta"
                @click="emit('cta', g.cta)"
              >
                {{ g.cta_label }}
              </n-button>
              <n-button
                size="tiny" class="guide-claim-btn" :data-key="g.key"
                :type="g.can_claim ? 'primary' : 'default'"
                :disabled="!g.can_claim || claiming"
                @click="claim('guide', g.key)"
              >
                {{ g.claimed ? '已领取' : (g.can_claim ? '领取奖励' : '未达成') }}
              </n-button>
            </n-space>
          </div>
        </div>
      </div>
      <div v-if="stateData.guide?.all_claimed" class="guide-done-banner">
        🏆 恭喜完成全部成长手册！接下来就是每天做委托、收星尘、攒保底抽 SSR、合成全部 35 种物质、冲击讨伐榜啦！
      </div>
    </template>
  </n-card>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { gameApi } from '@/api/games'

const props = defineProps({
  initial: { type: Object, default: null },
})
const emit = defineEmits(['change', 'cta'])

function defaultState() {
  return {
    today: '',
    quests: [],
    completed: 0,
    total: 4,
    chest_ready: false,
    chest_claimed: false,
    chest_reward_text: '+25 ✦ 星尘 · +15 ✨ 精华 · +1 🎫 祈愿券',
    guide: { stages: [], claimed_count: 0, total: 6 },
    claimable_count: 0,
    dust: 0,
    essence: 0,
    tickets: 0,
  }
}

const stateData = ref(defaultState())
const tab = ref('quest')
const claiming = ref(false)
const claimingKey = ref('')
const questTabClaimable = computed(() => (stateData.value.quests || []).filter(q => q.can_claim).length + (stateData.value.chest_ready ? 1 : 0))
const guideTabClaimable = computed(() => (stateData.value.guide?.stages || []).filter(g => g.can_claim).length)
function switchTab(name) {
  tab.value = name
  reload(true)
}

function applyData(d) {
  if (!d || !Array.isArray(d.quests))
    return
  stateData.value = {
    ...defaultState(),
    ...d,
    guide: { ...defaultState().guide, ...(d.guide || {}), stages: Array.isArray(d.guide?.stages) ? d.guide.stages : [] },
  }
}

watch(() => props.initial, (v) => {
  if (v && Array.isArray(v.quests))
    applyData(v)
}, { immediate: true })

function pct(val, target) {
  const t = Math.max(1, Number(target) || 1)
  return Math.max(0, Math.min(100, Math.round((Number(val) || 0) * 100 / t)))
}

async function reload(silent = true) {
  try {
    const res = await gameApi.islandQuests()
    applyData(res?.data)
    return stateData.value
  }
  catch (e) {
    if (!silent)
      window.$message?.warning(e.message || '委托加载失败')
    return null
  }
}

async function claim(type, key) {
  if (claiming.value)
    return
  claiming.value = true
  claimingKey.value = type === 'chest' ? 'chest' : (type === 'all' ? 'all' : `${type}:${key}`)
  try {
    const res = await gameApi.islandQuestClaim({ type, key })
    const d = res?.data || {}
    if (d.quests)
      applyData(d.quests)
    if (Number(d.claimed_count || 0) > 0) {
      window.$message?.success(res.message || '奖励领取成功')
      emit('change', {
        dust: Number(stateData.value.dust || 0),
        essence: Number(stateData.value.essence || 0),
        tickets: Number(stateData.value.tickets || 0),
        claimable_count: Number(stateData.value.claimable_count || 0),
      })
    }
    else {
      window.$message?.info(res.message || '当前没有新的可领取奖励')
    }
  }
  catch (e) {
    window.$message?.warning(e.message || '领取失败，请稍后再试')
  }
  finally {
    claiming.value = false
    claimingKey.value = ''
  }
}

defineExpose({ reload })

onMounted(() => {
  reload(true)
})
</script>

<style scoped>
.muted {
  color: inherit;
  opacity: 0.68;
}
.quests-title {
  font-weight: 700;
  font-size: 16px;
}
.quests-card {
  background:
    linear-gradient(135deg, rgba(var(--primary-color, 49, 108, 114), 0.12), transparent 60%),
    var(--glass-bg, transparent);
  border: 1px solid var(--glass-border, rgba(128, 128, 128, 0.18));
}
.q-tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.q-tab {
  border: 1px solid rgba(128, 128, 128, 0.26);
  background: transparent;
  color: inherit;
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
  min-height: 34px;
  transition:
    background 0.2s,
    border-color 0.2s;
}
.q-tab.active {
  background: rgba(var(--primary-color, 49, 108, 114), 0.18);
  border-color: rgb(var(--primary-color, 49, 108, 114));
  font-weight: 600;
}
.tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  margin-left: 4px;
  border-radius: 999px;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  vertical-align: middle;
}
.q-date {
  font-size: 12px;
  margin-left: auto;
}
.chest-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px dashed rgba(245, 197, 66, 0.5);
  background: rgba(245, 197, 66, 0.08);
  margin-bottom: 12px;
}
.chest-banner.ready {
  border-style: solid;
  background: rgba(245, 197, 66, 0.18);
  box-shadow: 0 0 0 2px rgba(245, 197, 66, 0.18);
}
.chest-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.chest-icon {
  font-size: 28px;
}
.chest-desc {
  font-size: 12px;
}
.quest-grid,
.guide-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
  gap: 10px;
}
.quest-item,
.guide-item {
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 12px;
  padding: 11px 12px;
  background: rgba(128, 128, 128, 0.05);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.quest-item.done:not(.claimed),
.guide-item.done:not(.claimed) {
  border-color: rgba(46, 213, 115, 0.55);
  background: rgba(46, 213, 115, 0.07);
}
.qi-head {
  display: flex;
  align-items: center;
  gap: 7px;
}
.qi-icon {
  font-size: 18px;
}
.qi-title {
  font-size: 14px;
}
.qi-num {
  margin-left: auto;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  opacity: 0.8;
}
.qi-bar {
  height: 6px;
  border-radius: 999px;
  background: rgba(128, 128, 128, 0.2);
  overflow: hidden;
}
.qi-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, rgb(var(--primary-color, 49, 108, 114)), #2ed573);
  transition: width 0.35s ease;
}
.qi-desc {
  font-size: 12px;
  line-height: 1.5;
  min-height: 36px;
}
.qi-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.qi-reward {
  font-size: 12px;
  font-weight: 600;
  color: #d48806;
}
.q-foot {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
}
.guide-intro {
  font-size: 12px;
  line-height: 1.7;
  margin-bottom: 10px;
}
.gi-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gi-step {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(var(--primary-color, 49, 108, 114), 0.18);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}
.gi-icon {
  font-size: 20px;
}
.gi-sub {
  font-size: 12px;
}
.guide-done-banner {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(46, 213, 115, 0.12);
  color: #1f8f4d;
  font-size: 13px;
  line-height: 1.6;
}
@media (max-width: 640px) {
  .q-date {
    width: 100%;
    margin-left: 0;
  }
  .qi-desc {
    min-height: 0;
  }
}

/* ==================== 化学小岛手机/窄容器适配 ==================== */

@media (prefers-color-scheme: dark) {
  .qi-reward {
    color: #fbbf24;
  }
  .guide-done-banner {
    color: #6ee7b7;
  }
}
</style>
