<template>
  <n-modal
    :show="show"
    preset="card"
    class="island-summon-modal"
    title="🔮 元素祈愿 · 星尘召唤"
    style="width:min(860px,95vw)"
    :mask-closable="true"
    @update:show="v => emit('update:show', v)"
  >
    <div class="summon-modal">
      <!-- 池子信息 -->
      <div class="pool-banner">
        <div class="pool-title-row">
          <div>
            <div class="pool-title">
              星尘汇聚，唤醒元素精灵
            </div>
            <div class="pool-sub muted">
              前四周期 36 种元素 · 常驻祈愿池 · 重复卡自动转化为元素精华
            </div>
          </div>
          <div class="pool-chips">
            <span class="res-chip summon-dust">✦ 星尘 {{ localDust }}</span>
            <span class="res-chip summon-essence">✨ 精华 {{ essence }}</span>
            <span class="res-chip summon-tickets">🎫 祈愿券 {{ tickets }}</span>
          </div>
        </div>

        <div class="rate-row">
          <span class="rate-chip rate-ssr">SSR {{ rates.SSR }}%</span>
          <span class="rate-chip rate-sr">SR {{ rates.SR }}%</span>
          <span class="rate-chip rate-r">R {{ rates.R }}%</span>
          <span class="rate-note muted">SSR 4 张：H 氢 / C 碳 / O 氧 / Fe 铁</span>
        </div>

        <div class="pity-box">
          <div class="pity-head">
            <span>SSR 保底进度 <b class="pity-count">{{ pity }} / {{ pitySsr }}</b></span>
            <span class="pity-left muted">再抽 {{ pityLeft }} 次必出 SSR</span>
          </div>
          <div class="pity-track" role="progressbar" :aria-valuenow="pity" aria-valuemin="0" :aria-valuemax="pitySsr">
            <div class="pity-fill" :style="{ width: `${pityPercent}%` }" />
          </div>
        </div>

        <details class="rate-rules">
          <summary>概率与保底规则公示</summary>
          <div class="rate-rules-body muted">
            <p>· 单抽概率：SSR 6%（每种 1.5%）、SR 24%（每种 2.4%）、R 70%。</p>
            <p>· 保底：每累计 30 抽必出 1 张 SSR（中途出 SSR 会重置保底计数）；每次十连必含至少 1 张 SR 及以上。</p>
            <p>· 重复卡自动转化为元素精华（R +8 / SR +20 / SSR +50），精华与星尘可在图鉴中升级元素卡，提升出战效果。</p>
            <p>· 每日首次单抽免费；🎫 祈愿券可抵扣 1 次单抽（不扣星尘、不占每日免费，照常累计保底）；单抽 20 ✦ 星尘，十连 180 ✦ 星尘（9 折）。祈愿券可通过每日全勤宝箱与成长手册获得。</p>
          </div>
        </details>
      </div>

      <!-- 召唤按钮 -->
      <div class="summon-actions">
        <n-button
          class="pull-btn pull-free"
          size="medium"
          :disabled="!freePullAvailable || pulling"
          :loading="pulling && lastUseFree"
          @click="doPull(1, 1)"
        >
          {{ freePullAvailable ? '🎁 每日免费单抽（1 次/天）' : '今日免费已领' }}
        </n-button>
        <n-button
          class="pull-btn pull-one"
          type="primary"
          ghost
          :disabled="pulling || localDust < prices.single"
          @click="doPull(1, 0, 0)"
        >
          召唤 1 次 · {{ prices.single }} ✦
        </n-button>
        <n-button
          class="pull-btn pull-ticket"
          type="warning"
          ghost
          :disabled="pulling || tickets < 1"
          :loading="pulling && lastUseTicket"
          @click="doPull(1, 0, 1)"
        >
          🎫 祈愿券单抽（剩 {{ tickets }} 张）
        </n-button>
        <n-button
          class="pull-btn pull-ten"
          type="primary"
          :disabled="pulling || localDust < prices.ten"
          @click="doPull(10, 0)"
        >
          十连召唤 · {{ prices.ten }} ✦（必出 SR+）
        </n-button>
      </div>
      <div v-if="localDust < prices.single && freePullAvailable === false" class="muted funds-tip">
        星尘不够啦：去闯关拿首通/升星奖励、炼金发现新配方，或挂机收取星尘后再来召唤吧！
      </div>

      <!-- 充能动画 -->
      <div v-if="phase === 'charging'" class="summon-charging" aria-live="polite">
        <div class="magic-circle">
          <div class="ring-outer ring" />
          <div class="ring-mid ring" />
          <div class="ring-inner ring" />
          <div class="core-orb" />
          <span v-for="n in 14" :key="n" class="charge-particle" :style="particleStyle(n)" />
        </div>
        <div class="charging-text">
          ✨ 元素之力凝聚中…
        </div>
        <n-button size="small" quaternary class="skip-charge" @click="skipCharge">
          跳过动画
        </n-button>
      </div>

      <!-- 抽卡结果 -->
      <div v-else-if="phase === 'result' && results.length" class="summon-results" :data-count="results.length">
        <div class="summon-summary">
          <span class="summary-chip new-chip">获得 {{ summary.newCount }} 张新卡</span>
          <span v-if="summary.essenceGained > 0" class="summary-chip essence-chip">重复转化 +{{ summary.essenceGained }} ✨ 精华</span>
          <span v-if="summary.hasSsr" class="summary-chip ssr-chip">🌟 欧气爆发 · 喜提 SSR</span>
          <span v-else-if="summary.hasSrOrUp" class="summary-chip sr-chip">💜 命中 SR 及以上</span>
        </div>
        <div class="result-grid">
          <div
            v-for="(r, idx) in results"
            :key="`${r.no}-${idx}`"
            class="result-card"
            :class="[`rarity-${r.rarity}`, { 'is-new': r.is_new, 'is-ssr': r.rarity === 'SSR' }]"
            :data-no="r.no"
            :style="{ animationDelay: `${Math.min(idx, 10) * 55}ms` }"
          >
            <div class="rc-top">
              <span class="rc-no">{{ r.no }}</span>
              <span class="rc-rarity">{{ r.rarity }}</span>
            </div>
            <div class="rc-symbol">
              {{ r.symbol }}
            </div>
            <div class="rc-name">
              {{ r.name }}
            </div>
            <div class="rc-cat muted">
              {{ catOf(r.no) }}
            </div>
            <div class="rc-foot">
              <span v-if="r.is_new" class="new-badge">NEW</span>
              <span v-else class="dup-badge">+{{ r.essence_gained }} ✨</span>
            </div>
            <div v-if="r.is_new && autoSquadNos.includes(r.no)" class="rc-auto muted">
              已自动编入战队
            </div>
          </div>
        </div>
        <div class="result-actions">
          <n-button
            class="again-ten-btn"
            type="primary"
            :disabled="pulling || localDust < prices.ten"
            @click="doPull(10, 0)"
          >
            再来一次十连 · {{ prices.ten }} ✦
          </n-button>
          <n-button
            class="again-one-btn"
            ghost
            :disabled="pulling || localDust < prices.single"
            @click="doPull(1, 0)"
          >
            单抽 · {{ prices.single }} ✦
          </n-button>
          <n-button class="go-cards-btn" @click="goCards">
            前往编队 / 升级
          </n-button>
          <n-button class="close-summon-btn" @click="close">
            收下奖励
          </n-button>
        </div>
      </div>

      <div v-else class="summon-idle muted">
        点击上方按钮，让星尘之光点亮元素精灵吧！每次召唤都会推进 SSR 保底进度。
      </div>
    </div>
  </n-modal>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { gameApi } from '@/api/games'

const props = defineProps({
  show: { type: Boolean, default: false },
  dust: { type: Number, default: 0 },
})
const emit = defineEmits(['update:show', 'pulled', 'go-cards'])
const GO_CARDS_EVENT = 'go-cards'
const loading = ref(false)
const pulling = ref(false)
const lastUseFree = ref(false)
const lastUseTicket = ref(false)
const phase = ref('idle')
const results = ref([])
const summary = ref({ newCount: 0, essenceGained: 0, hasSsr: false, hasSrOrUp: false })
const autoSquadNos = ref([])
const localDust = ref(Number(props.dust) || 0)
const essence = ref(0)
const tickets = ref(0)
const pity = ref(0)
const pitySsr = ref(30)
const freePullAvailable = ref(false)
const prices = ref({ single: 20, ten: 180 })
const rates = ref({ SSR: 6, SR: 24, R: 70 })
const catalog = ref([])

let chargeTimer = null
let pendingResult = null
let chargeStartedAt = 0
let audioCtx = null

const pityLeft = computed(() => Math.max(0, pitySsr.value - pity.value))
const pityPercent = computed(() => {
  if (!pitySsr.value)
    return 0
  return Math.max(0, Math.min(100, Math.round((pity.value / pitySsr.value) * 100)))
})

watch(
  () => props.dust,
  (v) => {
    if (Number.isFinite(Number(v)))
      localDust.value = Number(v)
  },
)

watch(
  () => props.show,
  (visible) => {
    if (visible) {
      phase.value = 'idle'
      results.value = []
      init()
    }
    else {
      clearTimer()
      pulling.value = false
      pendingResult = null
    }
  },
)

onBeforeUnmount(() => {
  clearTimer()
})

function clearTimer() {
  if (chargeTimer) {
    clearTimeout(chargeTimer)
    chargeTimer = null
  }
}

function catOf(no) {
  return catalog.value.find(c => c.no === no)?.cat || ''
}

function particleStyle(n) {
  const angle = (n / 14) * Math.PI * 2
  return {
    '--px': `${Math.cos(angle) * 92}px`,
    '--py': `${Math.sin(angle) * 92}px`,
    '--delay': `${(n % 7) * 120}ms`,
  }
}

async function init() {
  loading.value = true
  try {
    const res = await gameApi.islandCardsBootstrap()
    const d = res.data || {}
    essence.value = Number(d.essence ?? essence.value)
    tickets.value = Number(d.tickets ?? tickets.value)
    pity.value = Number(d.pity ?? pity.value)
    pitySsr.value = Number(d.pity_ssr ?? 30)
    freePullAvailable.value = Boolean(d.free_pull_available)
    if (d.prices)
      prices.value = d.prices
    if (d.rates)
      rates.value = d.rates
    catalog.value = d.catalog || []
  }
  catch (e) {
    $message.warning(e.message || '召唤池加载失败，请稍后重试')
  }
  finally {
    loading.value = false
  }
}

function playChime(kind) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx)
      return
    audioCtx = audioCtx || new Ctx()
    const notes = kind === 'SSR'
      ? [523, 659, 784, 1046, 1318]
      : (kind === 'SR' ? [523, 659, 784] : [660])
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = kind === 'R' ? 'sine' : 'triangle'
      osc.frequency.value = freq
      const t0 = audioCtx.currentTime + i * 0.09
      gain.gain.setValueAtTime(0.0001, t0)
      gain.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(t0)
      osc.stop(t0 + 0.24)
    })
  }
  catch {}
}

async function doPull(times, useFree, useTicket = 0) {
  if (pulling.value)
    return
  if (useTicket === 1 && tickets.value < 1) {
    $message.warning('祈愿券不足：完成每日全勤宝箱或成长手册可获得')
    return
  }
  if (!useFree && !useTicket && localDust.value < (times === 10 ? prices.value.ten : prices.value.single)) {
    $message.warning('星尘不足，先去闯关或炼金赚点星尘吧')
    return
  }
  pulling.value = true
  lastUseFree.value = useFree === 1 || useTicket === 1
  lastUseTicket.value = useTicket === 1
  phase.value = 'charging'
  results.value = []
  pendingResult = null
  chargeStartedAt = Date.now()
  clearTimer()
  try {
    const res = await gameApi.islandPull({ times, use_free: useFree, use_ticket: useTicket })
    pendingResult = res.data || null
    if (!pendingResult)
      throw new Error('召唤结果为空')
    if (phase.value === 'charging') {
      const elapsed = Date.now() - chargeStartedAt
      const wait = Math.max(0, 750 - elapsed)
      chargeTimer = setTimeout(reveal, wait)
    }
  }
  catch (e) {
    pendingResult = null
    pulling.value = false
    phase.value = results.value.length ? 'result' : 'idle'
    $message.warning(e.message || '召唤失败，请稍后再试')
  }
}

function skipCharge() {
  if (phase.value !== 'charging')
    return
  if (pendingResult)
    reveal()
  else
    phase.value = 'idle'
}

function reveal() {
  clearTimer()
  if (!pendingResult) {
    pulling.value = false
    return
  }
  const d = pendingResult
  pendingResult = null
  pulling.value = false
  const list = Array.isArray(d.results) ? d.results : []
  results.value = list
  const st = d.state || {}
  if (st.dust != null)
    localDust.value = Number(st.dust)
  essence.value = Number(st.essence ?? essence.value)
  tickets.value = Number(st.tickets ?? tickets.value)
  pity.value = Number(st.pity ?? pity.value)
  freePullAvailable.value = Boolean(st.free_pull_available)
  autoSquadNos.value = Array.isArray(st.squad) ? [...st.squad] : []
  if (Array.isArray(d.catalog))
    catalog.value = d.catalog
  summary.value = {
    newCount: list.filter(r => r.is_new).length,
    essenceGained: Number(d.essence_gained || 0),
    hasSsr: list.some(r => r.rarity === 'SSR'),
    hasSrOrUp: list.some(r => r.rarity === 'SR' || r.rarity === 'SSR'),
  }
  phase.value = 'result'
  emit('pulled', d)
  const top = summary.value.hasSsr ? 'SSR' : (summary.value.hasSrOrUp ? 'SR' : 'R')
  playChime(top)
  // 结果自动保留 6 秒的自动编队提示，不影响再次抽取
}

function goCards() {
  emit(GO_CARDS_EVENT)
  emit('update:show', false)
}

function close() {
  emit('update:show', false)
}
</script>

<style scoped>
.muted {
  color: inherit;
  opacity: 0.68;
}
.summon-modal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.pool-banner {
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(var(--primary-color, 49, 108, 114), 0.14), rgba(245, 197, 66, 0.12));
  border: 1px solid rgba(128, 128, 128, 0.2);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pool-title-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}
.pool-title {
  font-size: 16px;
  font-weight: 800;
}
.pool-sub {
  font-size: 12px;
  margin-top: 2px;
}
.pool-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.res-chip {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.16);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}
.summon-dust {
  color: #b45309;
}
.summon-essence {
  color: #7c3aed;
}
.rate-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.rate-chip {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid transparent;
}
.rate-ssr {
  color: #b45309;
  background: rgba(245, 197, 66, 0.22);
  border-color: rgba(212, 136, 6, 0.45);
}
.rate-sr {
  color: #7c3aed;
  background: rgba(147, 51, 234, 0.12);
  border-color: rgba(147, 51, 234, 0.35);
}
.rate-r {
  color: #2563eb;
  background: rgba(37, 99, 235, 0.12);
  border-color: rgba(37, 99, 235, 0.3);
}
.rate-note {
  font-size: 12px;
}
.pity-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pity-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  gap: 8px;
  flex-wrap: wrap;
}
.pity-count {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.pity-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.22);
  overflow: hidden;
}
.pity-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f5c542, #f97316);
  transition: width 0.4s ease;
}
.rate-rules summary {
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  opacity: 0.85;
  outline: none;
}
.rate-rules-body {
  font-size: 12px;
  line-height: 1.7;
  margin-top: 4px;
}
.rate-rules-body p {
  margin: 2px 0;
}
.summon-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}
.funds-tip {
  font-size: 12px;
  text-align: center;
}
.summon-charging {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 18px 0 8px;
  min-height: 230px;
  justify-content: center;
}
.magic-circle {
  position: relative;
  width: 180px;
  height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ring {
  position: absolute;
  border-radius: 50%;
  border: 2px solid transparent;
}
.ring-outer {
  inset: 0;
  border-top-color: #f5c542;
  border-right-color: #f97316;
  animation: spin 1.6s linear infinite;
}
.ring-mid {
  inset: 20px;
  border-bottom-color: rgb(var(--primary-color, 49, 108, 114));
  border-left-color: #38bdf8;
  animation: spin-rev 1.1s linear infinite;
}
.ring-inner {
  inset: 42px;
  border-top-color: #a855f7;
  border-left-color: #f5c542;
  animation: spin 0.8s linear infinite;
}
.core-orb {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #fff7c2, #f5c542 45%, #f97316);
  box-shadow: 0 0 26px rgba(245, 197, 66, 0.75);
  animation: pulse 0.9s ease-in-out infinite alternate;
}
.charge-particle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border-radius: 50%;
  background: #fde68a;
  box-shadow: 0 0 8px #f5c542;
  animation: converge 0.9s ease-in infinite;
  animation-delay: var(--delay);
}
.charging-text {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.summon-results {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.summon-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
}
.summary-chip {
  font-size: 12px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
}
.new-chip {
  background: rgba(var(--primary-color, 49, 108, 114), 0.14);
  color: rgb(var(--primary-color, 49, 108, 114));
}
.essence-chip {
  background: rgba(147, 51, 234, 0.12);
  color: #7c3aed;
}
.ssr-chip {
  background: linear-gradient(90deg, #fde68a, #f5c542);
  color: #3a2a00;
}
.sr-chip {
  background: rgba(147, 51, 234, 0.12);
  color: #7c3aed;
}
.result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 10px;
  max-height: 52vh;
  overflow-y: auto;
  padding: 4px 2px;
}
.result-card {
  position: relative;
  border-radius: 14px;
  padding: 10px 8px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  background: linear-gradient(180deg, rgba(127, 127, 127, 0.14), rgba(127, 127, 127, 0.06));
  border: 1px solid rgba(128, 128, 128, 0.3);
  opacity: 0;
  animation: cardReveal 0.42s ease forwards;
  overflow: hidden;
}
.result-card.rarity-R {
  border-color: rgba(37, 99, 235, 0.55);
  box-shadow: inset 0 3px 0 rgba(37, 99, 235, 0.65);
}
.result-card.rarity-SR {
  border-color: rgba(147, 51, 234, 0.7);
  box-shadow:
    0 0 14px rgba(147, 51, 234, 0.22),
    inset 0 3px 0 rgba(147, 51, 234, 0.85);
  background: linear-gradient(180deg, rgba(147, 51, 234, 0.16), rgba(127, 127, 127, 0.06));
}
.result-card.rarity-SSR {
  border-color: #f5c542;
  box-shadow:
    0 0 20px rgba(245, 197, 66, 0.45),
    inset 0 3px 0 #f5c542;
  background: linear-gradient(180deg, rgba(245, 197, 66, 0.24), rgba(249, 115, 22, 0.1));
}
.rc-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  opacity: 0.85;
}
.rc-rarity {
  font-weight: 800;
}
.rarity-SSR .rc-rarity {
  color: #b45309;
}
.rarity-SR .rc-rarity {
  color: #7c3aed;
}
.rarity-R .rc-rarity {
  color: #2563eb;
}
.rc-symbol {
  font-size: 34px;
  font-weight: 900;
  line-height: 1.1;
}
.rc-name {
  font-size: 13px;
  font-weight: 700;
}
.rc-cat {
  font-size: 11px;
}
.rc-foot {
  margin-top: 2px;
  min-height: 18px;
}
.new-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 6px;
  background: linear-gradient(90deg, #ef4444, #f97316);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
}
.dup-badge {
  font-size: 11px;
  font-weight: 700;
  color: #7c3aed;
}
.rc-auto {
  font-size: 10px;
  color: var(--app-success, #18a058);
}
.result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding-top: 2px;
}
.summon-idle {
  text-align: center;
  font-size: 13px;
  padding: 14px 0;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes spin-rev {
  to {
    transform: rotate(-360deg);
  }
}
@keyframes pulse {
  from {
    transform: scale(0.9);
  }
  to {
    transform: scale(1.12);
  }
}
@keyframes converge {
  0% {
    transform: translate(var(--px), var(--py)) scale(0.6);
    opacity: 0;
  }
  35% {
    opacity: 1;
  }
  100% {
    transform: translate(0, 0) scale(0.1);
    opacity: 0;
  }
}
@keyframes cardReveal {
  0% {
    opacity: 0;
    transform: translateY(14px) scale(0.9) rotateY(28deg);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1) rotateY(0);
  }
}
@media (max-width: 640px) {
  .result-grid {
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: 8px;
  }
  .rc-symbol {
    font-size: 28px;
  }
  .pool-banner {
    padding: 10px;
  }
  .summon-actions :deep(.n-button) {
    flex: 1 1 100%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ring,
  .core-orb,
  .charge-particle,
  .result-card {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
  .result-card {
    opacity: 1;
  }
}
</style>
