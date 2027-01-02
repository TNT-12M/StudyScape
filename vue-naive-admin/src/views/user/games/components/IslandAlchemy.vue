<template>
  <n-card class="alchemy-card" :bordered="false">
    <template #header>
      <span class="alchemy-title">⚗️ 炼金工坊</span>
    </template>
    <template #header-extra>
      <n-space size="small" wrap class="alchemy-head-space">
        <n-tag size="small" type="success">
          配方 {{ stats.discovered_recipes }}/{{ stats.total_recipes }}
        </n-tag>
        <n-tag size="small" type="info">
          物质 {{ stats.unlocked_items }}/{{ stats.total_items }}
        </n-tag>
        <n-tag size="small" type="warning">
          ✦ {{ localDust }}
        </n-tag>
      </n-space>
    </template>

    <div v-if="loading && !items.length" class="alch-loading">
      <n-spin size="small" />
      <span class="muted">正在整理炼金台…</span>
    </div>

    <template v-else>
      <div class="alchemy-buffs">
        <div class="alchemy-buffs-line">
          <span class="alchemy-buff-text">✨ 工坊祝福（永久生效）：</span>
          <span class="alchemy-buff-text">✦ 星尘收益 +{{ buffs.dust_pct }}%</span>
          <span class="alchemy-buff-text">·</span>
          <span class="alchemy-buff-text">⚔️ 领主伤害 +{{ buffs.boss_pct }}%</span>
        </div>
        <p class="alchemy-buffs-desc">
          借鉴《小小炼金术》：挑选两种物质合成真实化合物，产物自动加入原料架并可继续多级合成。每种新化合物都会带来永久祝福！
        </p>
      </div>

      <div class="mix-bench">
        <div class="cauldron" :class="{ shake: shaking }" aria-hidden="true">
          <span class="cauldron-emoji">⚗️</span>
        </div>

        <div class="mix-slots-row">
          <button
            type="button"
            class="mix-slot slot-a"
            :class="{ 'filled': !!slotA, 'drag-over': dragOverSlot === 'a' }"
            :disabled="mixing"
            @click="clearSlot('a')"
            @dragover.prevent="onSlotDragOver('a')"
            @dragleave="onSlotDragLeave('a')"
            @drop.prevent="onSlotDrop($event, 'a')"
          >
            <template v-if="slotA">
              <span class="slot-clear-hint" aria-hidden="true">×</span>
              <span class="slot-formula">{{ slotA.formula }}</span>
              <span class="slot-name">{{ slotA.name }}</span>
            </template>
            <template v-else>
              <span class="slot-label">原料 A</span>
              <span class="slot-empty muted">点击原料填入</span>
            </template>
          </button>

          <div class="slot-mid">
            <span class="plus-sign" aria-hidden="true">＋</span>
            <button
              type="button"
              class="swap-slots"
              title="交换左右原料"
              aria-label="交换左右原料"
              :disabled="mixing || (!slotA && !slotB)"
              @click="swapSlots"
            >
              ⇄
            </button>
          </div>

          <button
            type="button"
            class="mix-slot slot-b"
            :class="{ 'filled': !!slotB, 'drag-over': dragOverSlot === 'b' }"
            :disabled="mixing"
            @click="clearSlot('b')"
            @dragover.prevent="onSlotDragOver('b')"
            @dragleave="onSlotDragLeave('b')"
            @drop.prevent="onSlotDrop($event, 'b')"
          >
            <template v-if="slotB">
              <span class="slot-clear-hint" aria-hidden="true">×</span>
              <span class="slot-formula">{{ slotB.formula }}</span>
              <span class="slot-name">{{ slotB.name }}</span>
            </template>
            <template v-else>
              <span class="slot-label">原料 B</span>
              <span class="slot-empty muted">点击原料填入</span>
            </template>
          </button>
        </div>

        <div v-if="sameSlotItem" class="slot-same-warning">
          ⚠️ 请选择两种不同的物质
        </div>

        <div class="mix-actions">
          <n-button
            type="primary"
            class="mix-btn"
            :loading="mixing"
            :disabled="!slotA || !slotB || mixing"
            @click="startMix"
          >
            🔥 开始合成
          </n-button>
          <n-button class="random-mix-btn" :disabled="mixing" @click="randomMix">
            🎲 随机灵感
          </n-button>
          <n-button class="clear-slots-btn" :disabled="mixing || (!slotA && !slotB)" @click="clearSlots">
            清空
          </n-button>
          <n-button
            class="hint-btn"
            :loading="hintBusyKey === 'random'"
            :disabled="hintBusy || mixing || localDust < hintCost"
            :title="localDust < hintCost ? '星尘不足' : ''"
            @click="buyHint('')"
          >
            💡 灵感线索 · {{ hintCost }} ✦
          </n-button>
        </div>
        <div v-if="localDust < hintCost" class="mix-dust-tip muted">
          星尘不足，合成新物质可以获得星尘奖励哦
        </div>

        <div
          v-if="lastResult"
          class="mix-result"
          :class="resultClass"
          :data-outcome="lastResult.outcome"
        >
          <template v-if="lastResult.outcome === 'fail'">
            <div class="result-title">
              🧪 还没有发现反应
            </div>
            <p class="result-msg">
              {{ lastResult.message || '这两种物质暂时没有反应，换个组合再试试吧！' }}
            </p>
            <n-button
              v-if="failStreak >= 3"
              size="small"
              class="fail-hint-btn"
              :loading="hintBusyKey === 'random'"
              :disabled="hintBusy || localDust < hintCost"
              @click="buyHint('')"
            >
              连续没思路？点这里花 {{ hintCost }} ✦ 买条线索
            </n-button>
          </template>

          <template v-else-if="lastResult.outcome === 'known'">
            <div class="result-title">
              📖 已掌握的反应
            </div>
            <div class="known-product" :style="accentStyle(resultItem?.color)">
              <span class="product-dot" aria-hidden="true" />
              <span class="known-formula">{{ resultItem?.formula || lastResult.recipe?.product_name || '' }}</span>
              <span class="known-name">{{ resultItem?.name || lastResult.recipe?.product_name || '' }}</span>
            </div>
            <div v-if="lastResult.recipe?.equation" class="eq-box">
              {{ lastResult.recipe.equation }}
            </div>
            <p class="result-note muted">
              该配方首次发现奖励已领取过啦，试试其他组合吧
            </p>
          </template>

          <template v-else>
            <div class="reveal-title">
              {{ lastResult.outcome === 'new_item' ? '🎉 发现新物质！' : '🎉 解锁新合成路线！' }}
            </div>
            <div class="reveal-main">
              <div class="reveal-formula-wrap" :style="accentStyle(resultItem?.color)">
                <span class="reveal-formula">{{ resultItem?.formula || lastResult.recipe?.product_name || '' }}</span>
              </div>
              <div class="reveal-info">
                <div class="reveal-name-row">
                  <span class="reveal-name">{{ resultItem?.name || lastResult.recipe?.product_name || '' }}</span>
                  <n-tag v-if="resultItem?.cat" size="small" :bordered="false">
                    {{ resultItem.cat }}
                  </n-tag>
                  <n-tag v-if="resultItem?.buff_text" size="small" type="success" :bordered="false">
                    {{ resultItem.buff_text }}
                  </n-tag>
                </div>
                <div v-if="lastResult.recipe?.equation" class="eq-box">
                  {{ lastResult.recipe.equation }}
                </div>
                <p v-if="resultItem?.fact" class="reveal-fact">
                  {{ resultItem.fact }}
                </p>
                <div class="reveal-reward">
                  +{{ lastResult.reward.dust }} ✦ 星尘 · +{{ lastResult.reward.essence }} ✨ 精华
                </div>
              </div>
            </div>
            <ul v-if="lastResult.chain_hints.length" class="chain-hints">
              <li
                v-for="(tip, idx) in lastResult.chain_hints"
                :key="`chain-${idx}-${tip}`"
                class="chain-hint"
              >
                {{ withBulb(tip) }}
              </li>
            </ul>
            <div class="reveal-actions">
              <n-button type="primary" size="small" class="chain-next-btn" @click="chainNext">
                以此继续合成
              </n-button>
              <n-button size="small" class="next-pair-btn" @click="nextPair">
                再来一组
              </n-button>
            </div>
          </template>
        </div>
      </div>

      <div v-if="targetItem && !targetItem.unlocked" class="target-panel">
        <div class="target-head">
          <span class="target-color-dot" :style="accentStyle(targetItem.color)" aria-hidden="true" />
          <span class="target-formula">{{ targetItem.formula }}</span>
          <span class="target-name">{{ targetItem.name }}</span>
          <n-tag v-if="targetItem.cat" size="small" :bordered="false">
            {{ targetItem.cat }}
          </n-tag>
          <button type="button" class="target-close" aria-label="关闭目标详情" @click="closeTarget">
            ×
          </button>
        </div>
        <div class="target-desc muted">
          合成这个物质就能解锁它，去原料架找找配方灵感吧～
        </div>
        <div class="target-actions">
          <n-button
            size="small"
            type="primary"
            class="target-hint-btn"
            :loading="hintBusyKey === targetItem.id"
            :disabled="hintBusy || localDust < hintCost"
            @click="buyHint(targetItem.id)"
          >
            🔍 获取它的合成线索（{{ hintCost }} ✦）
          </n-button>
          <span v-if="localDust < hintCost" class="muted hint-insufficient">
            星尘不足
          </span>
        </div>
        <div v-if="targetHint && targetHint.hint" class="target-hint-result">
          <div class="target-hint-text">
            {{ targetHint.hint.text }}
          </div>
          <div v-if="targetHint.product_item" class="target-hint-product muted">
            目标产物：{{ targetHint.product_item.name }} {{ targetHint.product_item.formula }}
          </div>
          <n-button
            v-if="canApplyHint(targetHint.hint)"
            size="small"
            class="apply-hint-btn"
            @click="applyHint(targetHint.hint)"
          >
            填入已知原料
          </n-button>
          <span v-else class="target-lock-note muted">
            线索中部分原料还未合成出来哦
          </span>
        </div>
      </div>

      <details v-if="hintList.length" class="hint-list-panel" :open="!isCompactViewport">
        <summary>💡 已获得线索（{{ hintList.length }}）</summary>
        <ul class="hint-ul">
          <li v-for="hint in hintList" :key="hint.pair_key" class="hint-item">
            <span class="hint-text">{{ hint.text }}</span>
            <span class="hint-action">
              <n-button
                v-if="canApplyHint(hint)"
                size="tiny"
                class="apply-hint-btn"
                @click="applyHint(hint)"
              >
                填入合成槽
              </n-button>
              <span v-else class="hint-locked-note muted">
                线索中部分原料还未合成出来哦
              </span>
            </span>
          </li>
        </ul>
      </details>

      <div class="ingredient-shelf">
        <div class="shelf-head">
          <div class="shelf-title-group">
            <span class="shelf-title">🧪 原料架</span>
            <span class="shelf-count muted">已解锁 {{ stats.unlocked_items }} / {{ stats.total_items }}</span>
          </div>
          <div class="shelf-tools">
            <div class="cat-filters">
              <button
                v-for="cat in categories"
                :key="cat"
                type="button"
                class="cat-filter"
                :class="{ active: activeCat === cat }"
                @click="activeCat = cat"
              >
                {{ cat }}
              </button>
            </div>
            <button
              type="button"
              class="toggle-locked-btn"
              :class="{ active: showLocked }"
              @click="showLocked = !showLocked"
            >
              {{ showLocked ? '隐藏未解锁目标' : '显示未解锁目标' }}
            </button>
            <input
              v-model="kw"
              class="alch-search"
              type="text"
              placeholder="搜索名称或化学式"
            >
          </div>
        </div>

        <div class="ing-grid">
          <button
            v-for="item in filteredItems"
            :key="item.id"
            type="button"
            class="ing-chip"
            :class="{
              'is-base': item.is_base,
              'locked': !item.unlocked,
              'in-slot': isInSlot(item),
              'is-target': targetItem && targetItem.id === item.id,
            }"
            :draggable="item.unlocked"
            :title="item.unlocked ? `${item.name} · ${item.formula}` : `${item.name} · 点击查看合成线索`"
            @click="onChipClick(item)"
            @dragstart="onChipDragStart($event, item)"
            @dragend="onChipDragEnd"
          >
            <span v-if="item.is_base" class="base-badge">单质</span>
            <span
              v-if="item.unlocked && item.buff_text"
              class="buff-mark"
              :title="item.buff_text"
            >
              {{ buffIcon(item) }}
            </span>
            <span v-if="!item.unlocked" class="lock-mark" aria-hidden="true">🔒</span>
            <span class="chip-formula">{{ item.formula }}</span>
            <span class="chip-name">{{ item.name }}</span>
          </button>
          <div v-if="!filteredItems.length" class="ing-empty muted">
            没有找到匹配的物质，换个关键词或分类试试～
          </div>
        </div>
      </div>

      <details class="recipe-book">
        <summary>
          📜 反应方程式图鉴（已发现 {{ stats.discovered_recipes }} / {{ stats.total_recipes }}）
        </summary>
        <div v-if="recipeList.length" class="recipe-grid">
          <div v-for="recipe in recipeList" :key="recipe.pair_key" class="recipe-card">
            <div class="recipe-head">
              <span class="recipe-dot" :style="accentStyle(recipe.accent)" aria-hidden="true" />
              <span class="recipe-formula">{{ recipe.display_formula }}</span>
              <span class="recipe-name">{{ recipe.display_name }}</span>
            </div>
            <div class="eq-box recipe-eq">
              {{ recipe.equation }}
            </div>
            <div v-if="recipe.display_buff" class="recipe-buff">
              ✦ {{ recipe.display_buff }}
            </div>
          </div>
        </div>
        <div v-else class="recipe-empty muted">
          还没有发现任何反应，快去合成第一份化合物吧～
        </div>
      </details>
    </template>
  </n-card>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { gameApi } from '@/api/games'

const props = defineProps({
  dust: {
    type: Number,
    default: 0,
  },
})
const emit = defineEmits(['dust-change', 'discovered', 'mixed'])

const DUST_CHANGE_EVENT = 'dust-change'

const loading = ref(true)
// 窄屏下线索列表默认折叠，避免一长串线索把原料架推下屏幕；用户点开后再收拢不受影响
const isCompactViewport = typeof window !== 'undefined' ? window.innerWidth < 768 : false
const items = ref([])
const discovered = ref({})
const hints = ref({})
const buffs = ref({ dust_pct: 0, boss_pct: 0 })
const stats = ref({
  unlocked_items: 0,
  total_items: 0,
  discovered_recipes: 0,
  total_recipes: 0,
})
const rules = ref({ hint_cost: 5 })
const localDust = ref(Number(props.dust) || 0)

const slotA = ref(null)
const slotB = ref(null)
const mixing = ref(false)
const lastResult = ref(null)
const failStreak = ref(0)
const shaking = ref(false)
let shakeTimer = null
let shakeSeq = 0

const hintBusyKey = ref('')
const targetItem = ref(null)
const targetHint = ref(null)

const activeCat = ref('全部')
const showLocked = ref(true)
const kw = ref('')

const dragItemId = ref('')
const dragOverSlot = ref('')

let loadSeq = 0

watch(() => props.dust, (value) => {
  localDust.value = Number(value) || 0
})

const unlockedItems = computed(() => items.value.filter(item => item && item.unlocked))

const categories = computed(() => {
  const seen = new Set()
  const list = ['全部']
  for (const item of items.value) {
    const cat = item?.cat
    if (cat && !seen.has(cat)) {
      seen.add(cat)
      list.push(cat)
    }
  }
  return list
})

const filteredItems = computed(() => {
  const keyword = kw.value.trim().toLowerCase()
  return items.value.filter((item) => {
    if (!item)
      return false
    if (activeCat.value !== '全部' && item.cat !== activeCat.value)
      return false
    if (!showLocked.value && !item.unlocked)
      return false
    if (!keyword)
      return true
    const name = String(item.name || '').toLowerCase()
    const formula = String(item.formula || '').toLowerCase()
    const plain = String(item.formula_plain || '').toLowerCase()
    return name.includes(keyword) || formula.includes(keyword) || plain.includes(keyword)
  })
})

const hintList = computed(() => Object.entries(hints.value || {}).map(([key, hint]) => ({
  ...(hint || {}),
  pair_key: hint?.pair_key || key,
})))

const recipeList = computed(() => Object.entries(discovered.value || {}).map(([key, recipe]) => {
  const data = recipe || {}
  const product = findItem(data.product)
  return {
    ...data,
    pair_key: data.pair_key || key,
    display_formula: product?.formula || data.product_formula || '',
    display_name: product?.name || data.product_name || '',
    display_buff: product?.buff_text || data.product_buff_text || '',
    accent: product?.color || '',
  }
}))

const hintCost = computed(() => {
  const cost = Number(rules.value?.hint_cost)
  return Number.isFinite(cost) ? cost : 5
})

const hintBusy = computed(() => hintBusyKey.value !== '')

const sameSlotItem = computed(() => !!(slotA.value && slotB.value && slotA.value.id === slotB.value.id))

const resultItem = computed(() => {
  const result = lastResult.value
  if (!result)
    return null
  const id = result.item?.id || result.product_id || result.recipe?.product
  if (id) {
    const found = findItem(id)
    if (found)
      return found
  }
  return result.item || null
})

const resultClass = computed(() => {
  const outcome = lastResult.value?.outcome
  return {
    'is-new-item': outcome === 'new_item',
    'is-new-recipe': outcome === 'new_recipe',
    'is-known': outcome === 'known',
    'is-fail': outcome === 'fail',
  }
})

function findItem(id) {
  if (!id)
    return null
  return items.value.find(item => item.id === id) || null
}

function accentStyle(color) {
  return { '--ing-color': color || 'rgb(var(--primary-color, 49, 108, 114))' }
}

function buffIcon(item) {
  const buff = item?.buff || {}
  const hasDust = Number(buff.dust_pct) > 0
  const hasBoss = Number(buff.boss_pct) > 0
  if (hasDust && hasBoss)
    return '✦⚔'
  if (hasBoss)
    return '⚔'
  return '✦'
}

function withBulb(text) {
  const content = String(text || '').trim()
  if (!content)
    return ''
  return content.startsWith('💡') ? content : `💡 ${content}`
}

function isInSlot(item) {
  return !!item && (slotA.value?.id === item.id || slotB.value?.id === item.id)
}

function canApplyHint(hint) {
  if (!hint)
    return false
  const a = findItem(hint.a)
  const b = findItem(hint.b)
  return !!(a && b && a.unlocked && b.unlocked)
}

function clearFeedback() {
  shakeSeq += 1
  if (shakeTimer) {
    clearTimeout(shakeTimer)
    shakeTimer = null
  }
  shaking.value = false
  lastResult.value = null
}

function triggerShake() {
  if (shakeTimer) {
    clearTimeout(shakeTimer)
    shakeTimer = null
  }
  shakeSeq += 1
  const seq = shakeSeq
  shaking.value = false
  nextTick(() => {
    if (seq !== shakeSeq)
      return
    shaking.value = true
    shakeTimer = setTimeout(() => {
      shaking.value = false
      shakeTimer = null
    }, 450)
  })
}

function refreshRefs() {
  const map = new Map(items.value.map(item => [item.id, item]))
  slotA.value = slotA.value ? map.get(slotA.value.id) || null : null
  slotB.value = slotB.value ? map.get(slotB.value.id) || null : null
  if (targetItem.value) {
    const latest = map.get(targetItem.value.id) || null
    targetItem.value = latest && !latest.unlocked ? latest : null
    if (!targetItem.value)
      targetHint.value = null
  }
}

function syncDustFromState(data) {
  const raw = data?.state?.dust
  if (raw === undefined || raw === null || raw === '')
    return
  const next = Number(raw)
  if (!Number.isFinite(next))
    return
  localDust.value = next
  emit(DUST_CHANGE_EVENT, next)
}

async function reload(silent = false) {
  const seq = ++loadSeq
  if (!silent && !items.value.length)
    loading.value = true
  try {
    const res = await gameApi.islandAlchemyBootstrap()
    if (seq !== loadSeq)
      return
    const data = res?.data
    if (!data)
      return
    items.value = Array.isArray(data.items) ? data.items : []
    discovered.value = data.discovered && typeof data.discovered === 'object' ? data.discovered : {}
    hints.value = data.hints && typeof data.hints === 'object' ? data.hints : {}
    const nextBuffs = data.buffs || {}
    buffs.value = {
      dust_pct: Number(nextBuffs.dust_pct) || 0,
      boss_pct: Number(nextBuffs.boss_pct) || 0,
    }
    const nextStats = data.stats || {}
    stats.value = {
      unlocked_items: Number(nextStats.unlocked_items) || 0,
      total_items: Number(nextStats.total_items) || items.value.length,
      discovered_recipes: Number(nextStats.discovered_recipes) || Object.keys(discovered.value).length,
      total_recipes: Number(nextStats.total_recipes) || 0,
    }
    if (data.rules && typeof data.rules === 'object') {
      rules.value = { hint_cost: 5, ...data.rules }
    }
    refreshRefs()
    if (activeCat.value !== '全部' && !categories.value.includes(activeCat.value)) {
      activeCat.value = '全部'
    }
  }
  catch (error) {
    if (seq === loadSeq && !silent) {
      window.$message?.error(error?.message || '炼金工坊加载失败')
    }
  }
  finally {
    if (seq === loadSeq)
      loading.value = false
  }
}

function clearSlot(slot) {
  if (mixing.value)
    return
  if (slot === 'a')
    slotA.value = null
  else slotB.value = null
  clearFeedback()
}

function swapSlots() {
  if (mixing.value)
    return
  const previousA = slotA.value
  slotA.value = slotB.value
  slotB.value = previousA
  clearFeedback()
}

function clearSlots() {
  if (mixing.value)
    return
  slotA.value = null
  slotB.value = null
  clearFeedback()
}

function randomMix() {
  if (mixing.value)
    return
  const pool = unlockedItems.value
  if (pool.length < 2) {
    window.$message?.warning('可用的物质还不够两种，先去解锁更多物质吧')
    return
  }
  const first = Math.floor(Math.random() * pool.length)
  let second = Math.floor(Math.random() * (pool.length - 1))
  if (second >= first)
    second += 1
  slotA.value = pool[first]
  slotB.value = pool[second]
  clearFeedback()
}

function placeIntoSlot(slot, item) {
  if (mixing.value || !item || !item.unlocked)
    return
  if (slot === 'a')
    slotA.value = item
  else slotB.value = item
  clearFeedback()
}

function onChipClick(item) {
  if (!item || mixing.value)
    return
  if (!item.unlocked) {
    if (!targetItem.value || targetItem.value.id !== item.id)
      targetHint.value = null
    targetItem.value = item
    return
  }
  if (!slotA.value) {
    slotA.value = item
  }
  else if (!slotB.value) {
    slotB.value = item
  }
  else {
    slotB.value = item
  }
  clearFeedback()
}

function onChipDragStart(event, item) {
  if (!item?.unlocked || mixing.value) {
    event.preventDefault()
    return
  }
  dragItemId.value = item.id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData('text/plain', item.id)
  }
}

function onChipDragEnd() {
  dragItemId.value = ''
  dragOverSlot.value = ''
}

function onSlotDragOver(slot) {
  if (mixing.value || !dragItemId.value)
    return
  dragOverSlot.value = slot
}

function onSlotDragLeave(slot) {
  if (dragOverSlot.value === slot)
    dragOverSlot.value = ''
}

function onSlotDrop(event, slot) {
  dragOverSlot.value = ''
  if (mixing.value)
    return
  let id = dragItemId.value
  if (!id && event?.dataTransfer) {
    id = event.dataTransfer.getData('text/plain') || ''
  }
  const item = findItem(id)
  if (!item || !item.unlocked)
    return
  placeIntoSlot(slot, item)
  dragItemId.value = ''
}

function closeTarget() {
  targetItem.value = null
  targetHint.value = null
}

function applyHint(hint) {
  if (!canApplyHint(hint))
    return
  slotA.value = findItem(hint.a)
  slotB.value = findItem(hint.b)
  clearFeedback()
}

async function buyHint(itemId = '') {
  if (hintBusy.value || mixing.value)
    return
  const busyKey = itemId || 'random'
  hintBusyKey.value = busyKey
  try {
    const res = await gameApi.islandAlchemyHint({ item_id: itemId || '' })
    const data = res?.data
    if (!data)
      return
    syncDustFromState(data)
    const rawHint = data.hint || (data.pair_key && data.hints ? data.hints[data.pair_key] : null)
    const hint = rawHint ? { ...rawHint, pair_key: rawHint.pair_key || data.pair_key || '' } : null
    const nextHints = data.hints && typeof data.hints === 'object' ? { ...data.hints } : { ...hints.value }
    if (hint && hint.pair_key)
      nextHints[hint.pair_key] = hint
    hints.value = nextHints
    if (itemId) {
      if (targetItem.value?.id === itemId)
        targetHint.value = hint ? { ...data, hint } : null
    }
    else {
      window.$message?.success(hint?.text || '已获得一条线索')
    }
  }
  catch (error) {
    window.$message?.warning(error?.message || '暂时没有新的线索了')
  }
  finally {
    if (hintBusyKey.value === busyKey)
      hintBusyKey.value = ''
  }
}

async function startMix() {
  if (mixing.value)
    return
  if (!slotA.value || !slotB.value) {
    window.$message?.warning('请先选择两种不同的物质')
    return
  }
  if (slotA.value.id === slotB.value.id) {
    window.$message?.warning('请选择两种不同的物质')
    return
  }
  mixing.value = true
  const a = slotA.value.id
  const b = slotB.value.id
  try {
    const res = await gameApi.islandAlchemyMix({ a, b })
    const data = res?.data
    if (!data)
      return
    syncDustFromState(data)
    const outcome = data.outcome || 'fail'
    const reward = data.reward || {}
    lastResult.value = {
      outcome,
      product_id: data.product_id || null,
      item: data.item || null,
      recipe: data.recipe || null,
      reward: {
        dust: Number(reward.dust) || 0,
        essence: Number(reward.essence) || 0,
      },
      chain_hints: Array.isArray(data.chain_hints)
        ? data.chain_hints.filter(tip => typeof tip === 'string' && tip.trim())
        : [],
      message: data.message || '',
    }
    if (outcome === 'fail') {
      failStreak.value += 1
      triggerShake()
    }
    else {
      failStreak.value = 0
    }
    if (outcome === 'new_item' || outcome === 'new_recipe') {
      emit('discovered', data)
      await reload(true)
    }
    if (outcome !== 'fail')
      emit('mixed', data)
  }
  catch (error) {
    window.$message?.error(error?.message || '合成失败，请稍后再试')
  }
  finally {
    mixing.value = false
  }
}

function chainNext() {
  const item = resultItem.value
  if (!item)
    return
  slotA.value = findItem(item.id) || item
  slotB.value = null
  clearFeedback()
}

function nextPair() {
  slotA.value = null
  slotB.value = null
  clearFeedback()
}

onMounted(() => {
  reload()
})

onUnmounted(() => {
  if (shakeTimer) {
    clearTimeout(shakeTimer)
    shakeTimer = null
  }
})

defineExpose({ reload })
</script>

<style scoped>
.alchemy-card {
  color: inherit;
}

.alchemy-title {
  font-size: 17px;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: 0.3px;
}

.alchemy-card :deep(.n-card-header) {
  flex-wrap: wrap;
  gap: 8px;
}

.alchemy-card :deep(.n-card-header__main) {
  flex: 0 0 auto;
}

.alchemy-card :deep(.n-card-header__extra) {
  min-width: 0;
  max-width: 100%;
}

.alchemy-head-space {
  justify-content: flex-end;
}

.muted {
  color: inherit;
  opacity: 0.68;
}

.alch-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 12px;
  font-size: 13px;
}

/* 工坊祝福横幅 */
.alchemy-buffs {
  margin-bottom: 14px;
  padding: 11px 14px;
  border-radius: 14px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background-color: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  background-image: linear-gradient(
    135deg,
    rgba(var(--primary-color, 49, 108, 114), 0.1),
    rgba(var(--primary-color, 49, 108, 114), 0.03)
  );
}

.alchemy-buffs-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.6;
}

.alchemy-buff-text {
  color: inherit;
}

.alchemy-buffs-desc {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.65;
  opacity: 0.72;
}

/* 合成台 */
.mix-bench {
  position: relative;
  padding: 16px 14px 14px;
  border-radius: 18px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background-color: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  background-image: radial-gradient(circle at 50% 0%, rgba(var(--primary-color, 49, 108, 114), 0.1), transparent 62%);
  overflow: hidden;
}

.cauldron {
  width: 58px;
  height: 58px;
  margin: 0 auto 12px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background:
    radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.38), transparent 46%),
    radial-gradient(
      circle at 50% 60%,
      rgba(var(--primary-color, 49, 108, 114), 0.28),
      rgba(var(--primary-color, 49, 108, 114), 0.12)
    );
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.25),
    0 6px 18px rgba(var(--primary-color, 49, 108, 114), 0.16);
}

.cauldron-emoji {
  display: inline-block;
  font-size: 28px;
  line-height: 1;
}

.cauldron.shake {
  animation: cauldron-shake 450ms ease-in-out;
}

@keyframes cauldron-shake {
  0%,
  100% {
    transform: translateX(0) rotate(0deg);
  }
  15% {
    transform: translateX(-6px) rotate(-6deg);
  }
  30% {
    transform: translateX(6px) rotate(6deg);
  }
  45% {
    transform: translateX(-5px) rotate(-5deg);
  }
  60% {
    transform: translateX(5px) rotate(5deg);
  }
  75% {
    transform: translateX(-3px) rotate(-3deg);
  }
  90% {
    transform: translateX(2px) rotate(2deg);
  }
}

.mix-slots-row {
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: 10px;
}

.mix-slot {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  max-width: 300px;
  min-height: 104px;
  padding: 14px 10px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-radius: 16px;
  border: 1.5px dashed rgba(128, 128, 128, 0.32);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease;
}

.mix-slot:hover:not(:disabled) {
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.55);
  transform: translateY(-1px);
}

.mix-slot:focus-visible {
  outline: 2px solid rgb(var(--primary-color, 49, 108, 114));
  outline-offset: 2px;
}

.mix-slot:disabled {
  cursor: not-allowed;
}

.mix-slot.filled {
  border-style: solid;
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.45);
  background: rgba(var(--primary-color, 49, 108, 114), 0.08);
  box-shadow: inset 0 0 0 1px rgba(var(--primary-color, 49, 108, 114), 0.08);
}

.mix-slot.drag-over {
  border-color: rgb(var(--primary-color, 49, 108, 114));
  background: rgba(var(--primary-color, 49, 108, 114), 0.14);
  box-shadow: 0 0 0 3px rgba(var(--primary-color, 49, 108, 114), 0.16);
  transform: translateY(-2px);
}

.slot-clear-hint {
  position: absolute;
  top: 4px;
  right: 8px;
  font-size: 15px;
  line-height: 1;
  opacity: 0.5;
}

.slot-formula {
  font-size: clamp(20px, 4.5vw, 30px);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 0.3px;
  color: inherit;
  overflow-wrap: anywhere;
}

.slot-name {
  font-size: 13px;
  line-height: 1.4;
  opacity: 0.68;
}

.slot-label {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
}

.slot-empty {
  margin-top: 2px;
  font-size: 11px;
  line-height: 1.4;
}

.slot-mid {
  flex: 0 0 auto;
  min-width: 42px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.plus-sign {
  font-size: 21px;
  font-weight: 700;
  line-height: 1;
  color: inherit;
  opacity: 0.75;
}

.swap-slots {
  width: 30px;
  height: 30px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background 0.18s ease;
}

.swap-slots:hover:not(:disabled) {
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.55);
  background: rgba(var(--primary-color, 49, 108, 114), 0.1);
}

.swap-slots:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.slot-same-warning {
  margin-top: 8px;
  text-align: center;
  font-size: 12px;
  line-height: 1.5;
  opacity: 0.82;
}

.mix-actions {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 8px;
}

.mix-dust-tip {
  margin-top: 8px;
  text-align: center;
  font-size: 11px;
  line-height: 1.5;
}

/* 合成结果 */
.mix-result {
  margin-top: 14px;
  padding: 14px;
  border-radius: 16px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
  animation: result-pop 0.28s ease;
}

.mix-result.is-fail {
  text-align: center;
  border-style: dashed;
}

.mix-result.is-known {
  border-style: solid;
}

.mix-result.is-new-item,
.mix-result.is-new-recipe {
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.42);
  background-color: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  background-image: linear-gradient(
    135deg,
    rgba(var(--primary-color, 49, 108, 114), 0.14),
    rgba(var(--primary-color, 49, 108, 114), 0.03)
  );
  box-shadow: 0 8px 24px rgba(var(--primary-color, 49, 108, 114), 0.12);
}

.mix-result.is-new-recipe {
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.3);
}

@keyframes result-pop {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.result-title {
  font-size: 16px;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: 0.2px;
}

.result-msg {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.65;
  opacity: 0.78;
  overflow-wrap: anywhere;
}

.fail-hint-btn {
  max-width: 100%;
  height: auto;
  margin-top: 10px;
  white-space: normal;
}

.fail-hint-btn :deep(.n-button__content) {
  white-space: normal;
  line-height: 1.4;
  text-align: center;
}

.result-note {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
}

.eq-box {
  margin-top: 10px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
  font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, 'Courier New', monospace;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.6;
  text-align: center;
  white-space: normal;
  overflow-wrap: anywhere;
}

/* 新发现 / 新路线庆祝 */
.reveal-title {
  font-size: 17px;
  font-weight: 800;
  line-height: 1.4;
}

.reveal-main {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
}

.reveal-formula-wrap {
  flex: 0 0 auto;
  min-width: 108px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  border-left: 4px solid var(--ing-color, rgb(var(--primary-color, 49, 108, 114)));
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
}

.reveal-formula {
  color: inherit;
  font-size: 32px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 0.3px;
  overflow-wrap: anywhere;
}

.reveal-info {
  flex: 1 1 180px;
  min-width: 0;
}

.reveal-name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}

.reveal-name-row :deep(.n-tag) {
  max-width: 100%;
  height: auto;
  white-space: normal;
  word-break: break-word;
}

.reveal-name-row :deep(.n-tag__content) {
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
  line-height: 1.35;
}

.reveal-name {
  font-size: 18px;
  font-weight: 800;
  line-height: 1.35;
}

.reveal-info .eq-box {
  text-align: left;
}

.reveal-fact {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.82;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.reveal-reward {
  display: inline-block;
  max-width: 100%;
  margin-top: 10px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(var(--primary-color, 49, 108, 114), 0.12);
  color: inherit;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.chain-hints {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chain-hint {
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px dashed rgba(128, 128, 128, 0.22);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.reveal-actions {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* 已掌握 */
.known-product {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  min-width: 0;
}

.product-dot {
  flex: 0 0 auto;
  align-self: center;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--ing-color, rgb(var(--primary-color, 49, 108, 114)));
}

.known-formula {
  color: inherit;
  font-size: 26px;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.known-name {
  font-size: 14px;
  line-height: 1.4;
  opacity: 0.72;
}

/* 未解锁目标详情 */
.target-panel {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px dashed rgba(var(--primary-color, 49, 108, 114), 0.5);
  background-color: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
}

.target-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.target-color-dot {
  flex: 0 0 auto;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: var(--ing-color, rgb(var(--primary-color, 49, 108, 114)));
}

.target-formula {
  color: inherit;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.target-name {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
}

.target-close {
  margin-left: auto;
  padding: 2px 6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  opacity: 0.55;
  cursor: pointer;
}

.target-close:hover {
  opacity: 1;
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
}

.target-desc {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.55;
}

.target-actions {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.hint-insufficient {
  font-size: 11px;
  line-height: 1.4;
}

.target-hint-result {
  margin-top: 10px;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: rgba(var(--primary-color, 49, 108, 114), 0.07);
}

.target-hint-text {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.target-hint-product {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.5;
}

.target-lock-note {
  display: inline-block;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.target-hint-result .apply-hint-btn {
  margin-top: 8px;
}

/* 已获得线索 */
.hint-list-panel {
  margin-top: 14px;
  padding: 0 12px;
  border-radius: 14px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
}

.hint-list-panel > summary {
  padding: 10px 2px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  cursor: pointer;
  user-select: none;
}

.hint-list-panel[open] {
  padding-bottom: 10px;
}

.hint-ul {
  margin: 2px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.hint-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(128, 128, 128, 0.14);
  background: rgba(var(--primary-color, 49, 108, 114), 0.05);
}

.hint-text {
  flex: 1 1 200px;
  min-width: 0;
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.hint-action {
  flex: 0 0 auto;
  max-width: 100%;
}

.hint-locked-note {
  font-size: 11px;
  line-height: 1.45;
}

/* 原料架 */
.ingredient-shelf {
  margin-top: 16px;
}

.shelf-head {
  margin-bottom: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.shelf-title-group {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.shelf-title {
  font-size: 15px;
  font-weight: 800;
  line-height: 1.4;
  white-space: nowrap;
}

.shelf-count {
  font-size: 11px;
  line-height: 1.4;
  white-space: nowrap;
}

.shelf-tools {
  flex: 1 1 320px;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.cat-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.cat-filter,
.toggle-locked-btn {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1.45;
  white-space: nowrap;
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background 0.16s ease,
    color 0.16s ease;
}

.cat-filter:hover,
.toggle-locked-btn:hover {
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.55);
}

.cat-filter.active {
  border-color: transparent;
  background: rgb(var(--primary-color, 49, 108, 114));
  color: #fff;
  font-weight: 700;
}

.toggle-locked-btn.active {
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.4);
  background: rgba(var(--primary-color, 49, 108, 114), 0.08);
}

.alch-search {
  flex: 1 1 140px;
  min-width: 0;
  max-width: 210px;
  margin-left: auto;
  padding: 5px 9px;
  border-radius: 8px;
  border: 1px solid rgba(128, 128, 128, 0.22);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.alch-search::placeholder {
  color: inherit;
  opacity: 0.5;
}

.alch-search:focus {
  border-color: rgb(var(--primary-color, 49, 108, 114));
  box-shadow: 0 0 0 2px rgba(var(--primary-color, 49, 108, 114), 0.14);
}

.ing-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 8px;
}

.ing-chip {
  position: relative;
  min-width: 0;
  min-height: 72px;
  padding: 12px 6px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-radius: 12px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    background 0.16s ease,
    box-shadow 0.16s ease,
    opacity 0.16s ease;
}

.ing-chip:hover {
  transform: translateY(-1px);
  border-color: rgba(var(--primary-color, 49, 108, 114), 0.55);
  box-shadow: 0 4px 12px rgba(var(--primary-color, 49, 108, 114), 0.12);
}

.ing-chip:focus-visible {
  outline: 2px solid rgb(var(--primary-color, 49, 108, 114));
  outline-offset: 1px;
}

.ing-chip.is-base {
  padding-top: 16px;
}

.ing-chip.locked {
  border-style: dashed;
  border-color: rgba(128, 128, 128, 0.34);
  opacity: 0.66;
}

.ing-chip.locked:hover {
  opacity: 0.9;
}

.ing-chip.in-slot {
  border-style: solid;
  border-color: rgb(var(--primary-color, 49, 108, 114));
  background: rgba(var(--primary-color, 49, 108, 114), 0.1);
  box-shadow: 0 0 0 1px rgb(var(--primary-color, 49, 108, 114));
}

.ing-chip.is-target {
  border-style: dashed;
  border-color: rgb(var(--primary-color, 49, 108, 114));
}

.base-badge {
  position: absolute;
  top: 4px;
  left: 5px;
  padding: 1px 4px;
  border-radius: 4px;
  background: rgba(var(--primary-color, 49, 108, 114), 0.14);
  font-size: 9px;
  line-height: 1.3;
  letter-spacing: 0.4px;
  opacity: 0.85;
}

.buff-mark {
  position: absolute;
  top: 3px;
  right: 4px;
  padding: 1px 3px;
  border-radius: 4px;
  background: rgba(34, 197, 94, 0.18);
  font-size: 9px;
  line-height: 1.2;
  letter-spacing: -0.5px;
}

.lock-mark {
  position: absolute;
  top: 3px;
  right: 4px;
  font-size: 9px;
  line-height: 1.3;
  opacity: 0.6;
}

.chip-formula {
  max-width: 100%;
  color: inherit;
  font-size: 17px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: 0.2px;
  overflow-wrap: anywhere;
}

.chip-name {
  max-width: 100%;
  font-size: 11px;
  line-height: 1.35;
  opacity: 0.72;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ing-empty {
  grid-column: 1 / -1;
  padding: 18px 10px;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
}

/* 反应方程式图鉴 */
.recipe-book {
  margin-top: 16px;
  padding: 0 12px;
  border-radius: 14px;
  border: 1px solid rgba(128, 128, 128, 0.18);
  background: var(--app-fill-soft, rgba(127, 127, 127, 0.06));
  color: inherit;
}

.recipe-book > summary {
  padding: 10px 2px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  cursor: pointer;
  user-select: none;
}

.recipe-book[open] {
  padding-bottom: 12px;
}

.recipe-grid {
  margin-top: 2px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px;
}

.recipe-card {
  min-width: 0;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(128, 128, 128, 0.16);
  background: rgba(var(--primary-color, 49, 108, 114), 0.05);
}

.recipe-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 6px;
}

.recipe-dot {
  flex: 0 0 auto;
  align-self: center;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ing-color, rgb(var(--primary-color, 49, 108, 114)));
}

.recipe-formula {
  color: inherit;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.recipe-name {
  font-size: 12px;
  line-height: 1.4;
  opacity: 0.72;
}

.recipe-eq {
  margin-top: 6px;
  padding: 6px 8px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.55;
  text-align: left;
}

.recipe-buff {
  display: inline-block;
  max-width: 100%;
  margin-top: 6px;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(34, 197, 94, 0.14);
  color: inherit;
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.recipe-empty {
  padding: 4px 2px 0;
  font-size: 12px;
  line-height: 1.6;
}

@media (max-width: 640px) {
  .alchemy-card :deep(.n-card-header__extra) {
    flex: 1 1 100%;
  }

  .alchemy-head-space {
    justify-content: flex-start;
  }

  .alchemy-buffs {
    padding: 10px 12px;
  }

  .mix-bench {
    padding: 14px 10px 12px;
    border-radius: 14px;
  }

  .cauldron {
    width: 48px;
    height: 48px;
    margin-bottom: 10px;
  }

  .cauldron-emoji {
    font-size: 24px;
  }

  .mix-slots-row {
    gap: 4px;
  }

  .mix-slot {
    min-height: 92px;
    padding: 12px 6px 8px;
    border-radius: 12px;
  }

  .slot-mid {
    min-width: 34px;
    gap: 6px;
  }

  .plus-sign {
    font-size: 18px;
  }

  .swap-slots {
    width: 28px;
    height: 28px;
    font-size: 13px;
  }

  .slot-name {
    font-size: 12px;
  }

  .slot-empty {
    font-size: 10px;
  }

  .mix-actions {
    gap: 6px;
  }

  .mix-result {
    padding: 12px;
  }

  .reveal-main {
    gap: 10px;
  }

  .reveal-formula-wrap {
    min-width: 88px;
    padding: 9px 11px;
  }

  .reveal-formula {
    font-size: 28px;
  }

  .reveal-name {
    font-size: 16px;
  }

  .eq-box {
    padding: 8px 9px;
    font-size: 13px;
  }

  .known-formula {
    font-size: 22px;
  }

  .target-panel {
    padding: 10px 12px;
  }

  .shelf-tools {
    flex-basis: 100%;
  }

  .alch-search {
    flex: 1 1 100%;
    max-width: none;
    margin-left: 0;
  }

  .ing-grid {
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 6px;
  }

  .ing-chip {
    min-height: 68px;
    padding: 11px 4px 7px;
  }

  .ing-chip.is-base {
    padding-top: 16px;
  }

  .chip-formula {
    font-size: 16px;
  }

  .recipe-grid {
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  }

  .hint-text {
    flex-basis: 100%;
  }
}

/* ==================== 化学小岛手机/窄容器适配 ==================== */

/* 主操作「开始合成」独占一行大卡；随机灵感/清空/灵感线索三键等宽 */

/* 分类胶囊单行横滑，不再占三行；搜索框 16px 字号避免 iOS 聚焦放大 */

/* 原料架手机稳定 3 列：320px 小屏也不退化成两列 */
</style>
