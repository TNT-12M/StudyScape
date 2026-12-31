<template>
  <section class="tray-panel" :class="{ 'tray-panel--drawer': inDrawer }" aria-label="试题栏">
    <header v-if="!inDrawer" class="tray-head">
      <div class="tray-heading">
        <span class="tray-heading-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 8h12l1 12H5L6 8Z" />
            <path d="M9 9V6a3 3 0 0 1 6 0v3" />
          </svg>
        </span>
        <div>
          <h3>试题栏</h3>
          <p>挑出想练的题，组一份自己的试卷</p>
        </div>
      </div>
      <span class="tray-count-pill" :class="{ 'has-items': items.length }">{{ items.length }}</span>
    </header>

    <template v-if="items.length">
      <div class="tray-overview">
        <div class="tray-stat">
          <strong>{{ items.length }}</strong>
          <span>道题</span>
        </div>
        <i class="tray-sep" />
        <div class="tray-stat">
          <strong>{{ totalPointsText }}</strong>
          <span>总分</span>
        </div>
        <i class="tray-sep" />
        <div class="tray-stat">
          <strong>{{ subjectNames.length || '—' }}</strong>
          <span>科目</span>
        </div>
      </div>

      <div class="tray-type-chips">
        <span v-for="group in typeGroups" :key="group.type" class="tray-type-chip">
          <i :class="`type-dot type-dot--${group.type}`" />
          {{ group.label }}
          <b>{{ group.count }}</b>
        </span>
      </div>

      <div class="tray-list" role="list">
        <div v-for="(item, index) in items" :key="item.id" class="tray-item" role="listitem">
          <span class="tray-order">{{ index + 1 }}</span>
          <button type="button" class="tray-item-main" :title="`查看第 ${index + 1} 题`" @click="$emit('preview', item)">
            <span class="tray-item-meta">
              <em :class="`type-text--${item.question_type}`">{{ questionTypeLabel(item.question_type) }}</em>
              <i>·</i>
              <span>{{ item.subject || '综合' }}</span>
            </span>
            <span class="tray-item-text">{{ item.preview || '点击查看题目' }}</span>
          </button>
          <div class="tray-item-side">
            <span class="tray-points">{{ formatPoints(item.points) }}<small>分</small></span>
            <button type="button" class="tray-remove" :aria-label="`移出第 ${index + 1} 题`" title="移出试题栏" @click="$emit('remove', item)">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="tray-capacity">
        <div class="tray-capacity-row">
          <span>已选 {{ items.length }} / {{ max }} 题</span>
          <button type="button" class="tray-clear" @click="$emit('clear')">
            清空试题栏
          </button>
        </div>
        <div class="tray-capacity-track">
          <i :style="{ width: `${Math.min(100, Math.round(items.length / Math.max(1, max) * 100))}%` }" />
        </div>
      </div>
    </template>

    <div v-else class="tray-empty">
      <div class="tray-empty-visual" aria-hidden="true">
        <span class="tray-empty-ring ring-a" />
        <span class="tray-empty-ring ring-b" />
        <svg viewBox="0 0 96 96" width="88" height="88" fill="none">
          <rect x="20" y="34" width="56" height="44" rx="12" fill="currentColor" opacity=".08" />
          <path d="M32 39V29a16 16 0 0 1 32 0v10" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
          <rect x="23" y="37" width="50" height="42" rx="11" stroke="currentColor" stroke-width="4" />
          <path d="M39 55h18M48 46v18" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity=".55" />
        </svg>
      </div>
      <h4>试题栏还是空的</h4>
      <p>在左侧浏览题库，点击题目下方的<br><b>「＋ 加入试题栏」</b>，就能在这里集中管理。</p>
      <div class="tray-empty-tips">
        <span><i>1</i> 按学段 / 题型筛选</span>
        <span><i>2</i> 加入试题栏</span>
        <span><i>3</i> 去组卷或疯狂刷题</span>
      </div>
    </div>

    <footer v-if="items.length" class="tray-foot">
      <button type="button" class="tray-btn-crazy" :disabled="busy" @click="$emit('crazy')">
        <span class="tray-btn-crazy-icon">⚡</span>
        <span class="tray-btn-copy">
          <strong>{{ busy ? '正在准备…' : '疯狂刷题' }}</strong>
          <small>答一题 · 判一题 · 看解析</small>
        </span>
        <span class="tray-btn-arrow">→</span>
      </button>
      <button type="button" class="tray-btn-create" :disabled="busy" @click="$emit('create')">
        <span>去组卷</span>
        <small>调整顺序与分值，保存为我的试卷</small>
        <span class="tray-btn-arrow">→</span>
      </button>
    </footer>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { questionTypeLabel } from '@/views/user/components/question-utils'

const props = defineProps({
  items: { type: Array, default: () => [] },
  max: { type: Number, default: 100 },
  inDrawer: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
})
defineEmits(['remove', 'clear', 'create', 'crazy', 'preview'])

const TYPE_ORDER = ['single', 'multiple', 'judge', 'fill', 'multi_fill', 'short']

const totalPoints = computed(() => props.items.reduce((sum, item) => sum + (Number(item.points) || 0), 0))
const totalPointsText = computed(() => {
  const value = Math.round(totalPoints.value * 100) / 100
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
})
const subjectNames = computed(() => [...new Set(props.items.map(item => item.subject).filter(Boolean))])
const typeGroups = computed(() => {
  const counts = {}
  props.items.forEach((item) => {
    counts[item.question_type] = (counts[item.question_type] || 0) + 1
  })
  return TYPE_ORDER
    .filter(type => counts[type])
    .map(type => ({ type, label: questionTypeLabel(type).replace('题', ''), count: counts[type] }))
})

function formatPoints(value) {
  const number = Number(value)
  if (!Number.isFinite(number))
    return '0'
  return Number.isInteger(number) ? String(number) : number.toFixed(1)
}
</script>

<style scoped>
.tray-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: calc(100vh - 118px);
  overflow: hidden;
  color: var(--fp-text, #1f2937);
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.14);
  border-radius: 20px;
  box-shadow:
    0 14px 40px rgba(15, 76, 82, 0.1),
    0 2px 8px rgba(15, 76, 82, 0.04);
}
.tray-panel--drawer {
  height: 100%;
  max-height: none;
  border: none;
  border-radius: 0;
  box-shadow: none;
}
.tray-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 18px 14px;
  background:
    radial-gradient(circle at 92% 0%, rgba(45, 212, 191, 0.16), transparent 44%),
    linear-gradient(135deg, rgba(240, 253, 250, 0.9), rgba(255, 255, 255, 0.1));
}
.tray-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.tray-heading-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 13px;
}
.tray-heading h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 750;
  line-height: 1.25;
  letter-spacing: 0.01em;
}
.tray-heading p {
  margin: 3px 0 0;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--fp-text-3, #6b7280);
}
.tray-count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  height: 28px;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 750;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 99px;
}
.tray-count-pill.has-items {
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #14b8a6);
  box-shadow: 0 4px 10px rgba(20, 184, 166, 0.25);
}
.tray-overview {
  display: flex;
  align-items: center;
  justify-content: space-around;
  margin: 0 16px;
  padding: 12px 8px;
  background: rgba(15, 118, 110, 0.055);
  border: 1px solid rgba(15, 118, 110, 0.07);
  border-radius: 14px;
}
.tray-stat {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.tray-stat strong {
  font-size: 21px;
  font-weight: 760;
  color: #115e59;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
}
.tray-stat span {
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
}
.tray-sep {
  width: 1px;
  height: 24px;
  background: rgba(15, 118, 110, 0.14);
}
.tray-type-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 11px 16px 2px;
}
.tray-type-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  font-size: 11px;
  line-height: 1.2;
  color: var(--fp-text-2, #4b5563);
  background: var(--fp-surface-2, #f3f4f6);
  border-radius: 99px;
}
.tray-type-chip b {
  color: var(--fp-text, #111827);
  font-weight: 700;
}
.type-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #14b8a6;
}
.type-dot--single {
  background: #3b82f6;
}
.type-dot--multiple {
  background: #8b5cf6;
}
.type-dot--judge {
  background: #f59e0b;
}
.type-dot--fill {
  background: #10b981;
}
.type-dot--multi_fill {
  background: #06b6d4;
}
.type-dot--short {
  background: #ec4899;
}
.type-text--single {
  color: #2563eb;
}
.type-text--multiple {
  color: #7c3aed;
}
.type-text--judge {
  color: #b45309;
}
.type-text--fill {
  color: #047857;
}
.type-text--multi_fill {
  color: #0e7490;
}
.type-text--short {
  color: #be185d;
}
.tray-list {
  flex: 1;
  min-height: 80px;
  overflow-y: auto;
  padding: 8px 12px 4px;
  overscroll-behavior: contain;
}
.tray-list::-webkit-scrollbar {
  width: 5px;
}
.tray-list::-webkit-scrollbar-thumb {
  background: rgba(15, 118, 110, 0.18);
  border-radius: 4px;
}
.tray-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 6px;
  border-bottom: 1px dashed rgba(15, 118, 110, 0.1);
  transition: background 0.15s;
}
.tray-item:last-child {
  border-bottom: none;
}
.tray-item:hover {
  background: rgba(20, 184, 166, 0.045);
  border-radius: 10px;
}
.tray-order {
  flex: 0 0 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  margin-top: 1px;
  font-size: 11px;
  font-weight: 700;
  color: #0f766e;
  background: #e6fffa;
  border-radius: 7px;
}
.tray-item-main {
  flex: 1;
  min-width: 0;
  padding: 0;
  text-align: left;
  background: transparent;
  border: none;
  cursor: pointer;
  font: inherit;
  color: inherit;
}
.tray-item-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 3px;
  font-size: 10.5px;
  color: var(--fp-text-3, #6b7280);
}
.tray-item-meta em {
  font-style: normal;
  font-weight: 700;
}
.tray-item-meta i {
  opacity: 0.45;
  font-style: normal;
}
.tray-item-text {
  display: -webkit-box;
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--fp-text-2, #374151);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}
.tray-item-main:hover .tray-item-text {
  color: #0f766e;
}
.tray-item-side {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  padding-top: 12px;
}
.tray-points {
  font-size: 13px;
  font-weight: 750;
  color: #b45309;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.tray-points small {
  margin-left: 1px;
  font-size: 10px;
  font-weight: 500;
}
.tray-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  color: var(--fp-text-3, #9ca3af);
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;
}
.tray-remove:hover {
  color: #dc2626;
  background: #fef2f2;
}
.tray-capacity {
  padding: 8px 18px 12px;
}
.tray-capacity-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
}
.tray-clear {
  padding: 0;
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: color 0.15s;
}
.tray-clear:hover {
  color: #dc2626;
}
.tray-capacity-track {
  height: 4px;
  overflow: hidden;
  background: rgba(15, 118, 110, 0.09);
  border-radius: 4px;
}
.tray-capacity-track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #14b8a6, #0f766e);
  border-radius: 4px;
  transition: width 0.25s ease;
}
.tray-foot {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 16px 16px;
}
.tray-btn-crazy,
.tray-btn-create {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  font: inherit;
  text-align: left;
  border: none;
  border-radius: 13px;
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s,
    opacity 0.15s;
}
.tray-btn-crazy:disabled,
.tray-btn-create:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.tray-btn-crazy:not(:disabled):hover,
.tray-btn-create:not(:disabled):hover {
  transform: translateY(-1px);
}
.tray-btn-crazy {
  color: #fff;
  background: linear-gradient(135deg, #f97316, #fb923c 55%, #f59e0b);
  box-shadow: 0 7px 16px rgba(249, 115, 22, 0.23);
}
.tray-btn-create {
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #0d9488 60%, #14b8a6);
  box-shadow: 0 7px 16px rgba(13, 148, 136, 0.23);
}
.tray-btn-crazy-icon {
  font-size: 20px;
  line-height: 1;
}
.tray-btn-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.tray-btn-copy strong {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.01em;
}
.tray-btn-crazy small,
.tray-btn-create small {
  font-size: 10.5px;
  line-height: 1.4;
  opacity: 0.86;
}
.tray-btn-create {
  position: relative;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  padding-right: 40px;
}
.tray-btn-create > span:first-child {
  font-size: 14px;
  font-weight: 700;
}
.tray-btn-arrow {
  position: absolute;
  right: 14px;
  font-size: 17px;
  opacity: 0.9;
}
.tray-btn-crazy .tray-btn-arrow {
  position: static;
}
.tray-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 22px 30px;
  text-align: center;
}
.tray-empty-visual {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 120px;
  height: 120px;
  margin-bottom: 6px;
  color: #0f766e;
}
.tray-empty-ring {
  position: absolute;
  border-radius: 50%;
}
.ring-a {
  inset: 4px;
  background: radial-gradient(circle at 35% 30%, #ccfbf1, #f0fdfa 65%);
}
.ring-b {
  inset: 17px;
  border: 1px dashed rgba(15, 118, 110, 0.26);
}
.tray-empty-visual svg {
  position: relative;
  z-index: 1;
}
.tray-empty h4 {
  margin: 4px 0 6px;
  font-size: 15px;
  font-weight: 750;
}
.tray-empty p {
  margin: 0;
  font-size: 12px;
  line-height: 1.75;
  color: var(--fp-text-3, #6b7280);
}
.tray-empty p b {
  font-weight: 650;
  color: #0f766e;
}
.tray-empty-tips {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 18px;
  padding: 12px 16px;
  text-align: left;
  background: rgba(20, 184, 166, 0.055);
  border-radius: 13px;
}
.tray-empty-tips span {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--fp-text-2, #4b5563);
}
.tray-empty-tips i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  font-size: 10px;
  font-style: normal;
  font-weight: 700;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 50%;
}
@media (max-width: 768px) {
  .tray-head {
    padding: 14px 14px 10px;
  }
  .tray-overview {
    margin: 0 12px;
    padding: 9px 4px;
  }
  .tray-list {
    padding: 6px 8px 2px;
  }
  .tray-foot {
    padding: 0 12px 14px;
  }
  .tray-empty {
    padding: 16px 16px 22px;
  }
  .tray-empty-visual {
    width: 96px;
    height: 96px;
  }
  .tray-empty-visual svg {
    width: 72px;
    height: 72px;
  }
  .tray-empty-tips {
    margin-top: 12px;
  }
}
</style>
