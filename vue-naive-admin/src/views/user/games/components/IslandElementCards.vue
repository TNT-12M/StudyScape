<template>
  <n-card class="element-cards-card" :bordered="false">
    <template #header>
      <span class="ec-title">🃏 元素图鉴与战队</span>
    </template>
    <template #header-extra>
      <n-space size="small" align="center" wrap>
        <n-tag size="small" type="success" class="ec-owned-tag">
          已收集 {{ ownedCount }} / 36
        </n-tag>
        <n-tag size="small" type="info">
          ✨ 精华 {{ essence }}
        </n-tag>
        <n-tag size="small" type="warning">
          ✦ 星尘 {{ localDust }}
        </n-tag>
        <n-tag size="small" type="success">
          🎫 {{ tickets }} 券
        </n-tag>
      </n-space>
    </template>

    <div v-if="errorMsg && !catalog.length" class="ec-error">
      <span class="muted">{{ errorMsg }}</span>
      <n-button size="small" @click="reload">
        重试
      </n-button>
    </div>

    <div v-else-if="loading && !catalog.length" class="ec-loading muted">
      正在翻开元素图鉴…
    </div>

    <template v-else>
      <!-- 出战编队 -->
      <div class="squad-panel">
        <div class="squad-slots">
          <button
            v-for="slot in 3"
            :key="slot"
            type="button"
            class="squad-slot"
            :class="{ empty: !squadCards[slot - 1] }"
            :aria-label="squadCards[slot - 1] ? `下阵 ${squadCards[slot - 1].name}` : `空槽位 ${slot}`"
            @click="onSlotClick(slot - 1)"
          >
            <template v-if="squadCards[slot - 1]">
              <span class="slot-no">{{ squadCards[slot - 1].no }}</span>
              <span class="slot-symbol">{{ squadCards[slot - 1].symbol }}</span>
              <span class="slot-name">{{ squadCards[slot - 1].name }}</span>
              <span class="slot-level">Lv.{{ squadCards[slot - 1].level }}<template v-if="squadCards[slot - 1].awaken > 0"> · {{ '★'.repeat(squadCards[slot - 1].awaken) }}</template></span>
              <span class="slot-remove" title="点击下阵">×</span>
            </template>
            <template v-else>
              <span class="slot-plus">＋</span>
              <span class="slot-empty-text">空槽位</span>
            </template>
          </button>
        </div>

        <div class="squad-side">
          <n-space size="small" align="center" wrap>
            <n-button type="primary" size="small" class="summon-entry-btn" @click="emit(OPEN_SUMMON_EVENT)">
              🔮 元素召唤
            </n-button>
            <n-button size="small" class="auto-squad-btn" :loading="busy === 'auto'" @click="doAction('auto')">
              ✨ 一键最强编队
            </n-button>
            <n-button v-if="freePullAvailable" size="small" type="warning" class="free-pull-btn" @click="emit(OPEN_SUMMON_EVENT)">
              🎁 今日免费单抽
            </n-button>
          </n-space>
          <div class="pity-line muted">
            SSR 保底进度 {{ pity }} / {{ pitySsr }} · 再抽 {{ Math.max(0, pitySsr - pity) }} 次必出 SSR · 精华可用于升级卡牌
          </div>
          <div class="bonus-chips">
            <span v-if="bonuses.heart_bonus" class="bonus-chip">❤️ 额外爱心 +{{ bonuses.heart_bonus }}</span>
            <span v-if="bonuses.shield_bonus" class="bonus-chip">🛡️ 护心盾 +{{ bonuses.shield_bonus }}</span>
            <span v-if="bonuses.eliminate_bonus" class="bonus-chip">🔍 排除两项 +{{ bonuses.eliminate_bonus }}</span>
            <span v-if="bonuses.swap_bonus" class="bonus-chip">⏭️ 换一题 +{{ bonuses.swap_bonus }}</span>
            <span v-if="bonuses.boss_pct" class="bonus-chip">⚔️ 领主伤害 +{{ bonuses.boss_pct }}%</span>
            <span v-if="bonuses.dust_pct" class="bonus-chip">✦ 星尘收益 +{{ bonuses.dust_pct }}%</span>
            <span v-if="!hasAnyBonus" class="muted">
              尚未获得加成：编入元素卡可获得额外爱心、护心盾、排除次数与领主伤害加成
            </span>
            <span v-for="r in activeResonances" :key="r.key" class="active-res-tag">
              {{ r.icon }} {{ r.name }}
            </span>
          </div>
        </div>
      </div>

      <!-- 标签页 -->
      <div class="ec-tabs" role="tablist" aria-label="元素图鉴页签">
        <button
          type="button"
          class="ec-tab ec-tab-catalog"
          :class="{ active: tab === 'catalog' }"
          :aria-selected="tab === 'catalog'"
          role="tab"
          @click="tab = 'catalog'"
        >
          元素图鉴
        </button>
        <button
          type="button"
          class="ec-tab ec-tab-res"
          :class="{ active: tab === 'res' }"
          :aria-selected="tab === 'res'"
          role="tab"
          @click="tab = 'res'"
        >
          元素羁绊
        </button>
        <button
          type="button"
          class="ec-tab ec-tab-specimen"
          :class="{ active: tab === 'specimen' }"
          :aria-selected="tab === 'specimen'"
          role="tab"
          @click="tab = 'specimen'"
        >
          关卡标本
        </button>
      </div>

      <!-- 图鉴 -->
      <div v-if="tab === 'catalog'" class="ec-catalog-pane">
        <div class="ec-toolbar">
          <div class="filter-group rarity-filter">
            <button
              v-for="r in rarityOptions"
              :key="r.value"
              type="button"
              class="filter-btn"
              :class="{ active: rarityFilter === r.value }"
              :data-rarity="r.value"
              @click="rarityFilter = r.value"
            >
              {{ r.label }}
            </button>
          </div>
          <div class="filter-group own-filter">
            <button
              v-for="o in ownOptions"
              :key="o.value"
              type="button"
              class="filter-btn"
              :class="{ active: ownFilter === o.value }"
              :data-own="o.value"
              @click="ownFilter = o.value"
            >
              {{ o.label }}
            </button>
          </div>
          <input
            v-model="keyword"
            class="ec-search"
            type="text"
            placeholder="搜索名称或符号（如 Fe）"
            aria-label="搜索元素"
          >
        </div>

        <div class="ec-grid">
          <button
            v-for="card in filteredCatalog"
            :key="card.no"
            type="button"
            class="ec-card"
            :class="[`rarity-${card.rarity}`, { 'locked': !card.owned, 'in-squad': isInSquad(card.no) }]"
            :data-no="card.no"
            :aria-label="`${card.no}号 ${card.symbol} ${card.name} ${card.rarity} ${card.owned ? `Lv.${card.level} 星魂${card.awaken || 0}星` : '未解锁'}`"
            @click="openDetail(card)"
          >
            <span class="ec-top">
              <span class="ec-no">{{ card.no }}</span>
              <span class="ec-rarity">{{ card.rarity }}</span>
            </span>
            <span class="ec-symbol">{{ card.symbol }}</span>
            <span class="ec-name">{{ card.name }}</span>
            <span class="ec-bottom">
              <span class="ec-level">{{ card.owned ? `Lv.${card.level}` : '未解锁' }}<span v-if="card.owned && card.awaken" class="ec-awaken">{{ '★'.repeat(card.awaken) }}</span></span>
              <span v-if="isInSquad(card.no)" class="squad-badge">出战</span>
            </span>
            <span class="ec-color-bar" :style="{ background: card.color }" />
          </button>
        </div>
        <div v-if="!filteredCatalog.length" class="muted ec-empty">
          没有符合条件的元素卡，换个筛选条件试试～
        </div>
        <div v-else class="muted ec-grid-note">
          点击任意元素卡查看化学档案、升级、星魂与编队 · 重复卡累计获得 2/4/6 张自动点亮 ★/★★/★★★ 星魂并提升属性 · 收集前四周期 36 种元素，组建你的专属战队！
        </div>
      </div>

      <!-- 元素羁绊 -->
      <div v-else-if="tab === 'res'" class="ec-res-pane">
        <div class="res-intro">
          <b>⚡ 元素羁绊 · 把化学知识变成战斗力</b>
          <div class="muted">
            战队最多出战 3 张已拥有的元素卡。特定元素同队会触发真实化学反应羁绊，在本站关卡、每日试炼与元素领主讨伐中自动生效！
          </div>
          <div class="res-summary">
            <span class="bonus-chip">❤️ 额外爱心 +{{ bonuses.heart_bonus }}</span>
            <span class="bonus-chip">🛡️ 护心盾 +{{ bonuses.shield_bonus }}</span>
            <span class="bonus-chip">🔍 排除两项 +{{ bonuses.eliminate_bonus }}</span>
            <span class="bonus-chip">⏭️ 换一题 +{{ bonuses.swap_bonus }}</span>
            <span class="bonus-chip">⚔️ 领主伤害 +{{ bonuses.boss_pct }}%</span>
            <span class="bonus-chip">✦ 星尘收益 +{{ bonuses.dust_pct }}%</span>
          </div>
        </div>
        <div class="res-grid">
          <div
            v-for="r in bonuses.resonances"
            :key="r.key"
            class="res-card"
            :class="{ active: r.active }"
          >
            <div class="res-head">
              <span class="res-icon">{{ r.icon }}</span>
              <b class="res-name">{{ r.name }}</b>
              <n-tag size="tiny" :type="r.active ? 'success' : 'default'">
                {{ r.active ? '已激活' : '未激活' }}
              </n-tag>
            </div>
            <div class="res-need">
              {{ r.need_text }}
            </div>
            <div class="res-bonus">
              {{ r.bonus_text }}
            </div>
            <div class="eq-text">
              {{ r.equation }}
            </div>
            <div class="res-desc muted">
              {{ r.desc }}
            </div>
          </div>
        </div>
      </div>

      <!-- 关卡标本 -->
      <div v-else class="ec-specimen-pane">
        <div class="specimen-grid">
          <div
            v-for="cell in specimenCells"
            :key="cell.key"
            class="specimen-cell"
            :class="{ got: cell.cleared }"
            :title="cell.title"
          >
            <span class="specimen-icon">{{ cell.cleared ? cell.icon : '❔' }}</span>
            <span class="specimen-name">{{ cell.label }}</span>
            <span class="specimen-stars" :class="{ zero: !cell.stars }">
              {{ cell.stars ? '★'.repeat(cell.stars) + '☆'.repeat(3 - cell.stars) : '未通关' }}
            </span>
          </div>
        </div>
        <div class="muted specimen-note">
          通关 6 站 × 3 关点亮 18 枚关卡标本；每关按分数获得 1★（≥60）、2★（≥80）、3★（100 分）。升星还会奖励星尘与精华！
        </div>
      </div>
    </template>

    <!-- 元素卡详情 -->
    <n-modal
      :show="detailOpen"
      preset="card"
      class="ec-detail-modal"
      :title="detail ? `${detail.symbol} · ${detail.name}（${detail.rarity}）` : '元素卡详情'"
      style="width:min(600px,94vw)"
      @update:show="v => (detailOpen = v)"
    >
      <div v-if="detail" class="ec-detail">
        <div class="detail-hero" :style="{ borderColor: detail.color }">
          <div class="detail-cell" :style="{ background: `${detail.color}22` }">
            <span class="detail-no">{{ detail.no }}</span>
            <span class="detail-rarity" :class="`rarity-${detail.rarity}`">{{ detail.rarity }}</span>
            <span class="detail-symbol">{{ detail.symbol }}</span>
            <span class="detail-name">{{ detail.name }}</span>
          </div>
          <div class="detail-meta">
            <div class="detail-tags">
              <n-tag size="small" :bordered="false">
                {{ detail.cat }}
              </n-tag>
              <n-tag size="small" :bordered="false">
                {{ detail.group }}
              </n-tag>
              <n-tag size="small" :bordered="false">
                第 {{ detail.period }} 周期
              </n-tag>
              <n-tag size="small" type="warning" :bordered="false">
                {{ detail.rarity }} · {{ { SSR: '传说元素', SR: '稀有元素', R: '普通元素' }[detail.rarity] }}
              </n-tag>
            </div>
            <div class="detail-state muted">
              {{ detail.owned ? `已拥有 · Lv.${detail.level} / 10 · 星魂 ${detail.awaken || 0}/3 ${'★'.repeat(detail.awaken || 0)}${'☆'.repeat(3 - (detail.awaken || 0))} · 累计获得 ${detail.copies} 张` : '尚未拥有 · 可通过元素祈愿召唤获得' }}
            </div>
          </div>
        </div>

        <div class="detail-fact">
          <b>🧪 化学档案</b>
          <p>{{ detail.fact }}</p>
        </div>

        <div class="detail-effect">
          <b>⚡ 出战效果（{{ detail.stat_label }}）</b>
          <p class="detail-skill-cur">
            当前（Lv.{{ detail.level || 1 }} + 星魂{{ detail.awaken || 0 }}★）：{{ detail.skill }}
          </p>
          <p v-if="detail.skill_next" class="muted detail-skill-next">
            下一级：{{ detail.skill_next }}
          </p>
          <p v-else class="muted">
            已达最高等级 Lv.10
          </p>
          <p v-if="detail.owned && detail.awaken_next_skill" class="muted detail-awaken-next">
            ⭐ 星魂突破预告：再获得 {{ detail.next_awaken_copies - detail.copies }} 张（累计 {{ detail.next_awaken_copies }} 张）点亮下一颗星魂 → {{ detail.awaken_next_skill }}
          </p>
          <p v-else-if="detail.owned" class="detail-awaken-max">
            ⭐ 已达满星魂 ★★★（累计获得 6 张以上）
          </p>
        </div>

        <div class="detail-actions">
          <n-button
            v-if="detail.owned && detail.upgrade_cost"
            type="primary"
            class="upgrade-btn"
            :loading="busy === 'upgrade'"
            :disabled="Boolean(busy)"
            @click="doAction('upgrade', { element_no: detail.no })"
          >
            升级 · {{ detail.upgrade_cost.essence }} ✨ + {{ detail.upgrade_cost.dust }} ✦
          </n-button>
          <n-button v-else-if="detail.owned" disabled>
            已满级
          </n-button>
          <n-button v-else disabled>
            未拥有（去召唤获取）
          </n-button>

          <n-button
            v-if="detail.owned && isInSquad(detail.no)"
            class="toggle-equip-btn"
            type="warning"
            :disabled="Boolean(busy)"
            @click="doAction('unequip', { element_no: detail.no })"
          >
            下阵
          </n-button>
          <n-button
            v-else-if="detail.owned && squad.length < 3"
            class="toggle-equip-btn"
            type="success"
            :disabled="Boolean(busy)"
            @click="doAction('equip', { element_no: detail.no })"
          >
            编入战队
          </n-button>
        </div>

        <div v-if="detail.owned && !isInSquad(detail.no) && squad.length >= 3" class="replace-row">
          <span class="muted">战队已满 3 人，选择要替换的槽位：</span>
          <div class="replace-btns">
            <button
              v-for="slotNo in squad"
              :key="slotNo"
              type="button"
              class="replace-slot-btn"
              :disabled="Boolean(busy)"
              @click="doAction('equip', { element_no: detail.no, replace_no: slotNo })"
            >
              替换 {{ symbolOf(slotNo) }} {{ nameOf(slotNo) }}
            </button>
          </div>
        </div>
      </div>
    </n-modal>
  </n-card>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { gameApi } from '@/api/games'

const props = defineProps({
  dust: { type: Number, default: 0 },
  nodes: { type: Array, default: () => [] },
})
const emit = defineEmits(['open-summon', 'dust-change', 'squad-change', 'squad-updated'])
const OPEN_SUMMON_EVENT = 'open-summon'
const DUST_CHANGE_EVENT = 'dust-change'
const SQUAD_CHANGE_EVENT = 'squad-change'
const SQUAD_UPDATED_EVENT = 'squad-updated'
const loading = ref(false)
const errorMsg = ref('')
const busy = ref('')
const catalog = ref([])
const essence = ref(0)
const tickets = ref(0)
const localDust = ref(Number(props.dust) || 0)
const squad = ref([])
const pity = ref(0)
const pitySsr = ref(30)
const freePullAvailable = ref(false)
const bonuses = ref({
  heart_bonus: 0,
  shield_bonus: 0,
  eliminate_bonus: 0,
  swap_bonus: 0,
  boss_pct: 0,
  dust_pct: 0,
  resonances: [],
})

const tab = ref('catalog')
const detailOpen = ref(false)
const detailNo = ref(0)
const rarityFilter = ref('all')
const ownFilter = ref('all')
const keyword = ref('')
const rarityOptions = [
  { value: 'all', label: '全部' },
  { value: 'SSR', label: 'SSR' },
  { value: 'SR', label: 'SR' },
  { value: 'R', label: 'R' },
]
const ownOptions = [
  { value: 'all', label: '全部' },
  { value: 'owned', label: '已拥有' },
  { value: 'missing', label: '未获得' },
]

watch(
  () => props.dust,
  (v) => {
    if (Number.isFinite(Number(v)))
      localDust.value = Number(v)
  },
)

const ownedCount = computed(() => catalog.value.filter(c => c.owned).length)
const detail = computed(() => catalog.value.find(c => c.no === detailNo.value) || null)
const hasAnyBonus = computed(() =>
  ['heart_bonus', 'shield_bonus', 'eliminate_bonus', 'swap_bonus', 'boss_pct', 'dust_pct']
    .some(k => Number(bonuses.value[k]) > 0),
)
const activeResonances = computed(() => (bonuses.value.resonances || []).filter(r => r.active))
const squadCards = computed(() => squad.value.map(no => catalog.value.find(c => c.no === no) || null))
const filteredCatalog = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return catalog.value.filter((card) => {
    if (rarityFilter.value !== 'all' && card.rarity !== rarityFilter.value)
      return false
    if (ownFilter.value === 'owned' && !card.owned)
      return false
    if (ownFilter.value === 'missing' && card.owned)
      return false
    if (kw) {
      const hay = `${card.name} ${card.symbol} ${card.no} ${card.group} ${card.cat}`.toLowerCase()
      if (!hay.includes(kw))
        return false
    }
    return true
  })
})

const specimenCells = computed(() => {
  const out = []
  for (const node of props.nodes || []) {
    for (const lv of node.levels || []) {
      const cleared = lv.status === 'cleared'
      const stars = cleared ? Math.max(0, Math.min(3, Number(lv.stars) || 0)) : 0
      const levelLabel = { 1: '基础关', 2: '进阶关', 3: '挑战关' }[lv.level] || `第${lv.level}关`
      out.push({
        key: `${node.key}:${lv.level}`,
        icon: node.icon || '🏝️',
        label: `${String(node.name || '').slice(0, 2)}·${lv.level}关`,
        cleared,
        stars,
        title: `${node.name} · ${levelLabel}${cleared ? `（${stars} 星，最好 ${lv.best_score} 分）` : '（通关点亮）'}`,
      })
    }
  }
  return out
})

function isInSquad(no) {
  return squad.value.includes(no)
}
function squadShowcaseList() {
  return squadCards.value.filter(Boolean).map(c => ({
    no: c.no,
    symbol: c.symbol,
    name: c.name,
    color: c.color,
    level: Number(c.level || 1),
    awaken: Number(c.awaken || 0),
  }))
}
function symbolOf(no) {
  return catalog.value.find(c => c.no === no)?.symbol || no
}
function nameOf(no) {
  return catalog.value.find(c => c.no === no)?.name || ''
}

async function reload(silent = false) {
  if (!silent) {
    loading.value = true
    errorMsg.value = ''
  }
  try {
    const res = await gameApi.islandCardsBootstrap()
    const d = res.data || {}
    catalog.value = d.catalog || []
    essence.value = Number(d.essence || 0)
    tickets.value = Number(d.tickets || 0)
    squad.value = Array.isArray(d.squad) ? d.squad : []
    pity.value = Number(d.pity || 0)
    pitySsr.value = Number(d.pity_ssr || 30)
    freePullAvailable.value = Boolean(d.free_pull_available)
    if (d.bonuses)
      bonuses.value = d.bonuses
    errorMsg.value = ''
    emit(SQUAD_UPDATED_EVENT, squadShowcaseList())
  }
  catch (e) {
    if (!silent)
      errorMsg.value = e.message || '元素图鉴加载失败'
  }
  finally {
    loading.value = false
  }
}

function openDetail(card) {
  detailNo.value = Number(card.no)
  detailOpen.value = true
}

async function doAction(op, extra = {}) {
  if (busy.value)
    return
  busy.value = op
  try {
    const res = await gameApi.islandSquadAction({ op, ...extra })
    const d = res.data || {}
    if (Array.isArray(d.catalog))
      catalog.value = d.catalog
    if (Array.isArray(d.squad))
      squad.value = d.squad
    if (d.bonuses) {
      bonuses.value = d.bonuses
      emit(SQUAD_CHANGE_EVENT, d.bonuses)
    }
    if (d.state) {
      essence.value = Number(d.state.essence ?? essence.value)
      tickets.value = Number(d.state.tickets ?? tickets.value)
      localDust.value = Number(d.state.dust ?? localDust.value)
      pity.value = Number(d.state.pity ?? pity.value)
      freePullAvailable.value = Boolean(d.state.free_pull_available)
      emit(DUST_CHANGE_EVENT, localDust.value)
    }
    emit(SQUAD_UPDATED_EVENT, squadShowcaseList())
    if (res.message)
      $message.success(res.message)
  }
  catch (e) {
    $message.warning(e.message || '操作失败，请稍后再试')
  }
  finally {
    busy.value = ''
  }
}

function onSlotClick(index) {
  const card = squadCards.value[index]
  if (card)
    doAction('unequip', { element_no: card.no })
}

defineExpose({ reload })
onMounted(() => reload(false))
</script>

<style scoped>
.element-cards-card {
  height: 100%;
}
.ec-title {
  font-size: 16px;
  font-weight: 800;
}
.muted {
  color: inherit;
  opacity: 0.68;
}
.ec-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
}
.squad-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 12px;
  border-radius: 14px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  border: 1px solid rgba(128, 128, 128, 0.16);
  margin-bottom: 14px;
}
.squad-slots {
  display: flex;
  gap: 8px;
}
.squad-slot {
  position: relative;
  width: 78px;
  height: 96px;
  border-radius: 12px;
  border: 1px solid rgba(128, 128, 128, 0.28);
  background: rgba(127, 127, 127, 0.08);
  color: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  padding: 4px;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;
  font-family: inherit;
}
.squad-slot:hover {
  transform: translateY(-2px);
  border-color: rgb(var(--primary-color, 49, 108, 114));
}
.squad-slot.empty {
  border-style: dashed;
  opacity: 0.85;
}
.slot-no {
  position: absolute;
  top: 4px;
  left: 6px;
  font-size: 10px;
  opacity: 0.6;
}
.slot-symbol {
  font-size: 26px;
  font-weight: 900;
  line-height: 1.05;
}
.slot-name {
  font-size: 12px;
  font-weight: 700;
}
.slot-level {
  font-size: 10px;
  opacity: 0.72;
}
.slot-remove {
  position: absolute;
  top: 2px;
  right: 5px;
  font-size: 13px;
  opacity: 0.55;
}
.slot-plus {
  font-size: 22px;
  opacity: 0.5;
  line-height: 1;
}
.slot-empty-text {
  font-size: 11px;
  opacity: 0.6;
}
.squad-side {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pity-line {
  font-size: 12px;
  line-height: 1.5;
}
.bonus-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}
.bonus-chip {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(var(--primary-color, 49, 108, 114), 0.12);
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.28);
  font-size: 12px;
  white-space: nowrap;
}
.active-res-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(24, 160, 88, 0.14);
  border: 1px solid rgba(24, 160, 88, 0.4);
  color: var(--app-success, #18a058);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}
.ec-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.18);
  margin-bottom: 12px;
}
.ec-tab {
  appearance: none;
  border: none;
  background: transparent;
  color: inherit;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 700;
  border-radius: 8px 8px 0 0;
  cursor: pointer;
  opacity: 0.72;
  border-bottom: 2px solid transparent;
  font-family: inherit;
}
.ec-tab.active {
  opacity: 1;
  color: rgb(var(--primary-color, 49, 108, 114));
  border-bottom-color: rgb(var(--primary-color, 49, 108, 114));
  background: rgba(var(--primary-color, 49, 108, 114), 0.08);
}
.ec-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.filter-group {
  display: inline-flex;
  gap: 4px;
  flex-wrap: wrap;
}
.filter-btn {
  appearance: none;
  border: 1px solid rgba(128, 128, 128, 0.24);
  background: transparent;
  color: inherit;
  border-radius: 7px;
  padding: 3px 9px;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
}
.filter-btn.active {
  background: rgb(var(--primary-color, 49, 108, 114));
  border-color: rgb(var(--primary-color, 49, 108, 114));
  color: #fff;
  font-weight: 700;
}
.ec-search {
  flex: 1;
  min-width: 130px;
  max-width: 220px;
  border: 1px solid rgba(128, 128, 128, 0.28);
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12px;
  background: transparent;
  color: inherit;
  outline: none;
  font-family: inherit;
}
.ec-search:focus {
  border-color: rgb(var(--primary-color, 49, 108, 114));
}
.ec-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 8px;
}
.ec-card {
  position: relative;
  appearance: none;
  color: inherit;
  font-family: inherit;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 11px;
  padding: 8px 4px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  cursor: pointer;
  overflow: hidden;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    border-color 0.15s ease;
  min-height: 92px;
}
.ec-card:hover {
  transform: translateY(-2px);
  border-color: rgba(128, 128, 128, 0.5);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
}
.ec-card.rarity-SSR {
  border-color: rgba(212, 136, 6, 0.65);
  box-shadow: inset 0 0 0 1px rgba(245, 197, 66, 0.22);
}
.ec-card.rarity-SR {
  border-color: rgba(147, 51, 234, 0.55);
}
.ec-card.rarity-R {
  border-color: rgba(37, 99, 235, 0.45);
}
.ec-card.locked {
  opacity: 0.72;
  border-style: dashed;
}
.ec-card.in-squad {
  border-color: var(--app-success, #18a058);
  box-shadow: 0 0 0 1px var(--app-success, #18a058) inset;
}
.ec-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 4px;
  font-size: 9px;
  line-height: 1;
}
.ec-no {
  opacity: 0.6;
}
.ec-rarity {
  font-weight: 800;
  letter-spacing: 0.2px;
}
.ec-card.rarity-SSR .ec-rarity {
  color: #d48806;
}
.ec-card.rarity-SR .ec-rarity {
  color: #9333ea;
}
.ec-card.rarity-R .ec-rarity {
  color: #2563eb;
}
.ec-symbol {
  font-size: 23px;
  font-weight: 900;
  line-height: 1.15;
}
.ec-name {
  font-size: 12px;
  font-weight: 700;
}
.ec-bottom {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 3px;
  margin-top: 1px;
}
.ec-level {
  font-size: 10px;
  opacity: 0.72;
}
.squad-badge {
  font-size: 9px;
  padding: 0 4px;
  border-radius: 5px;
  background: var(--app-success, #18a058);
  color: #fff;
  font-weight: 700;
  line-height: 1.5;
}
.ec-color-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  opacity: 0.85;
}
.ec-grid-note,
.ec-empty {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
}
.res-intro {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  font-size: 13px;
  line-height: 1.6;
}
.res-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}
.res-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px;
}
.res-card {
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.05));
  font-size: 12px;
  opacity: 0.78;
}
.res-card.active {
  opacity: 1;
  border-color: rgba(24, 160, 88, 0.65);
  box-shadow: 0 0 0 1px rgba(24, 160, 88, 0.25) inset;
  background: rgba(24, 160, 88, 0.07);
}
.res-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.res-icon {
  font-size: 17px;
}
.res-name {
  font-size: 14px;
  flex: 1;
}
.res-need {
  opacity: 0.82;
}
.res-bonus {
  font-weight: 700;
  color: rgb(var(--primary-color, 49, 108, 114));
}
.res-card.active .res-bonus {
  color: var(--app-success, #18a058);
}
.eq-text {
  font-family: ui-monospace, Consolas, 'Courier New', monospace;
  font-size: 12px;
  padding: 5px 8px;
  border-radius: 7px;
  background: rgba(127, 127, 127, 0.12);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.res-desc {
  line-height: 1.5;
  font-size: 12px;
}
.specimen-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
}
.specimen-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 4px;
  border-radius: 10px;
  border: 1px dashed rgba(128, 128, 128, 0.3);
  font-size: 11px;
  opacity: 0.62;
}
.specimen-cell.got {
  opacity: 1;
  border-style: solid;
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.45);
  background: rgba(var(--primary-color, 49, 108, 114), 0.08);
}
.specimen-icon {
  font-size: 22px;
  line-height: 1.2;
}
.specimen-name {
  font-weight: 700;
}
.specimen-stars {
  font-size: 11px;
  color: #d48806;
  letter-spacing: 1px;
}
.specimen-stars.zero {
  color: inherit;
  opacity: 0.6;
  letter-spacing: 0;
}
.specimen-note {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
}
.ec-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.detail-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid rgba(128, 128, 128, 0.25);
  border-left-width: 4px;
  flex-wrap: wrap;
}
.detail-cell {
  position: relative;
  width: 96px;
  height: 112px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  flex: none;
}
.detail-no {
  position: absolute;
  top: 6px;
  left: 9px;
  font-size: 11px;
  opacity: 0.7;
}
.detail-rarity {
  position: absolute;
  top: 6px;
  right: 8px;
  font-size: 10px;
  font-weight: 800;
}
.detail-rarity.rarity-SSR {
  color: #d48806;
}
.detail-rarity.rarity-SR {
  color: #9333ea;
}
.detail-rarity.rarity-R {
  color: #2563eb;
}
.detail-symbol {
  font-size: 42px;
  font-weight: 900;
  line-height: 1.1;
}
.detail-name {
  font-size: 14px;
  font-weight: 700;
}
.detail-meta {
  flex: 1;
  min-width: 180px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.detail-state {
  font-size: 12px;
  line-height: 1.5;
}
.detail-fact,
.detail-effect {
  font-size: 13px;
  line-height: 1.7;
}
.detail-fact p,
.detail-effect p {
  margin: 4px 0 0;
}
.detail-skill-cur {
  font-weight: 700;
  color: rgb(var(--primary-color, 49, 108, 114));
}
.detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.replace-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}
.replace-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.replace-slot-btn {
  appearance: none;
  border: 1px solid rgba(var(--primary-color, 49, 108, 114), 0.45);
  background: rgba(var(--primary-color, 49, 108, 114), 0.1);
  color: inherit;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
}
.ec-awaken {
  margin-left: 2px;
  color: #f59e0b;
  font-weight: 900;
  opacity: 1;
  letter-spacing: -0.5px;
  text-shadow: 0 0 5px rgba(245, 158, 11, 0.45);
}
.detail-awaken-next {
  color: #b45309 !important;
  opacity: 0.95 !important;
}
.detail-awaken-max {
  color: #f59e0b;
  font-weight: 700;
}
@media (max-width: 640px) {
  .squad-panel {
    padding: 10px;
    gap: 10px;
  }
  .squad-slots {
    width: 100%;
    justify-content: space-between;
  }
  .squad-slot {
    width: calc((100vw - 90px) / 3);
    min-width: 72px;
  }
  .ec-grid {
    grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
    gap: 6px;
  }
  .ec-symbol {
    font-size: 20px;
  }
  .ec-search {
    max-width: none;
    flex-basis: 100%;
  }
}
</style>
