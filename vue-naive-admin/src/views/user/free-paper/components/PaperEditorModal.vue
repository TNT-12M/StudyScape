<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="modeTitle"
    :style="{ width: 'min(920px, 96vw)' }"
    :mask-closable="false"
    :closable="!saving"
    class="paper-editor-modal"
    :segmented="{ content: true, footer: true }"
  >
    <template #header-extra>
      <div class="pe-header-badge">
        <span>{{ localItems.length }} 题</span>
        <i />
        <span>共 {{ totalPointsText }} 分</span>
      </div>
    </template>

    <div class="pe-body">
      <section class="pe-info">
        <div class="pe-field pe-field--name">
          <label for="pe-name">试卷名称 <i>*</i></label>
          <n-input
            id="pe-name"
            v-model:value="form.name"
            size="large"
            :maxlength="80"
            show-count
            placeholder="例如：数学有理数专项练习"
          />
        </div>
        <div class="pe-info-row">
          <div class="pe-field pe-field--duration">
            <label>考试时长</label>
            <div class="pe-duration-wrap">
              <n-input-number v-model:value="form.duration_minutes" :min="0" :max="300" :step="5" />
              <span>分钟<small> · 0 表示不限时</small></span>
            </div>
          </div>
          <div class="pe-score-preview">
            <div>
              <span>题目数量</span>
              <strong>{{ localItems.length }}</strong>
            </div>
            <i />
            <div>
              <span>试卷总分</span>
              <strong class="is-accent">{{ totalPointsText }}</strong>
            </div>
          </div>
        </div>
        <div class="pe-field">
          <label>试卷说明 <small>选填</small></label>
          <n-input
            v-model:value="form.description"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 3 }"
            :maxlength="500"
            placeholder="给这份试卷写一句说明，例如：期中复习、错题重练……"
          />
        </div>
      </section>

      <section class="pe-questions">
        <div class="pe-list-head">
          <div>
            <h4>题目清单</h4>
            <p>拖动左侧手柄或点击箭头调整顺序，分值可按需修改。</p>
          </div>
          <button type="button" class="pe-reset-points" title="把所有题目恢复为题库存入的默认分值" @click="resetPoints">
            恢复默认分值
          </button>
        </div>
        <div v-if="localItems.length" class="pe-question-list">
          <div
            v-for="(item, index) in localItems"
            :key="item.id"
            class="pe-question"
            :class="{
              'is-dragging': dragIndex === index,
              'is-drag-over': dragOverIndex === index && dragIndex !== index,
            }"
            @dragover.prevent="onDragOver(index, $event)"
            @drop.prevent="onDrop"
          >
            <div class="pe-order-cell">
              <span class="pe-order">{{ index + 1 }}</span>
              <button
                type="button"
                class="pe-drag-handle"
                draggable="true"
                title="拖动排序"
                aria-label="拖动排序"
                @dragstart="onDragStart(index, $event)"
                @dragend="onDragEnd"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="3.5" r="1.3" /><circle cx="11" cy="3.5" r="1.3" />
                  <circle cx="5" cy="8" r="1.3" /><circle cx="11" cy="8" r="1.3" />
                  <circle cx="5" cy="12.5" r="1.3" /><circle cx="11" cy="12.5" r="1.3" />
                </svg>
              </button>
            </div>
            <div class="pe-question-main">
              <div class="pe-question-meta">
                <span class="pe-type-badge" :class="`pe-type--${item.question_type}`">{{ questionTypeLabel(item.question_type) }}</span>
                <span>{{ item.subject || '综合' }}</span>
                <i>·</i>
                <span>题库默认 {{ formatPoints(item.default_points) }} 分</span>
              </div>
              <div class="pe-question-text">
                {{ item.preview || '点击预览题目内容' }}
              </div>
            </div>
            <div class="pe-question-actions">
              <div class="pe-point-input">
                <span>分值</span>
                <n-input-number v-model:value="item.points" :min="0.5" :max="100" :step="0.5" size="small" style="width: 84px" />
              </div>
              <div class="pe-move-buttons">
                <n-button size="tiny" quaternary :disabled="index === 0" aria-label="上移" title="上移" @click="move(index, -1)">
                  ↑
                </n-button>
                <n-button size="tiny" quaternary :disabled="index === localItems.length - 1" aria-label="下移" title="下移" @click="move(index, 1)">
                  ↓
                </n-button>
              </div>
              <n-button size="tiny" quaternary type="error" aria-label="移除" title="从试卷移除" @click="remove(index)">
                移除
              </n-button>
            </div>
          </div>
        </div>
        <n-empty v-else description="还没有选择题目" />
      </section>
    </div>

    <template #footer>
      <div class="pe-footer">
        <p class="pe-footer-tip">
          保存后可在「我的试卷」中 <b>开始考试</b>，也可以直接 <b>疯狂刷题</b>。
        </p>
        <n-space align="center" :size="10">
          <n-button :disabled="saving" @click="visible = false">
            取消
          </n-button>
          <n-button type="primary" :loading="saving" :disabled="!canSave" @click="submit">
            保存试卷
          </n-button>
        </n-space>
      </div>
    </template>
  </n-modal>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { questionTypeLabel } from '@/views/user/components/question-utils'

const props = defineProps({
  show: { type: Boolean, default: false },
  initialPaper: { type: Object, default: null },
  initialItems: { type: Array, default: () => [] },
  saving: { type: Boolean, default: false },
})
const emit = defineEmits(['update:show', 'save'])

const visible = computed({
  get: () => props.show,
  set: value => emit('update:show', value),
})
const form = reactive({ name: '', description: '', duration_minutes: 45 })
const localItems = ref([])
const dragIndex = ref(-1)
const dragOverIndex = ref(-1)

const modeTitle = computed(() => props.initialPaper?.id ? '编辑我的试卷' : '去组卷 · 确认试卷')
const totalPoints = computed(() => localItems.value.reduce((sum, item) => sum + (Number(item.points) || 0), 0))
const totalPointsText = computed(() => formatPoints(totalPoints.value))
const canSave = computed(() => {
  if (!form.name.trim() || !localItems.value.length)
    return false
  return localItems.value.every((item) => {
    const value = Number(item.points)
    return Number.isFinite(value) && value >= 0.5 && value <= 100
  })
})

watch(
  () => [props.show, props.initialPaper?.id],
  ([show]) => {
    if (!show)
      return
    const paper = props.initialPaper || {}
    form.name = paper.name || ''
    form.description = paper.description || ''
    form.duration_minutes = paper.duration_minutes ?? 45
    localItems.value = (props.initialItems || []).map(item => ({
      ...item,
      default_points: Number(item.default_points ?? item.points ?? 1),
      points: Number(item.points ?? item.default_points ?? 1),
    }))
    dragIndex.value = -1
    dragOverIndex.value = -1
  },
  { immediate: true },
)

function formatPoints(value) {
  const number = Number(value)
  if (!Number.isFinite(number))
    return '0'
  return Number.isInteger(number) ? String(number) : number.toFixed(1)
}
function resetPoints() {
  localItems.value = localItems.value.map(item => ({ ...item, points: Number(item.default_points || 1) }))
}
function move(index, delta) {
  if (props.saving)
    return
  const target = index + delta
  if (target < 0 || target >= localItems.value.length)
    return
  const list = [...localItems.value]
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
  localItems.value = list
}
function remove(index) {
  if (props.saving)
    return
  const list = [...localItems.value]
  list.splice(index, 1)
  localItems.value = list
}
function onDragStart(index, event) {
  if (props.saving) {
    event.preventDefault()
    return
  }
  dragIndex.value = index
  dragOverIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}
function onDragOver(index, event) {
  if (dragIndex.value < 0)
    return
  dragOverIndex.value = index
  if (event.dataTransfer)
    event.dataTransfer.dropEffect = 'move'
}
function onDrop() {
  if (dragIndex.value >= 0 && dragOverIndex.value >= 0 && dragIndex.value !== dragOverIndex.value) {
    const list = [...localItems.value]
    const [moved] = list.splice(dragIndex.value, 1)
    list.splice(dragOverIndex.value, 0, moved)
    localItems.value = list
  }
  onDragEnd()
}
function onDragEnd() {
  dragIndex.value = -1
  dragOverIndex.value = -1
}
function submit() {
  if (!form.name.trim())
    return window.$message?.warning('请输入试卷名称')
  if (!localItems.value.length)
    return window.$message?.warning('请至少保留一道题目')
  if (!canSave.value)
    return window.$message?.warning('每道题的分值需在 0.5–100 分之间')
  const duration = Number(form.duration_minutes)
  emit('save', {
    paper_id: props.initialPaper?.id || 0,
    name: form.name.trim(),
    description: form.description.trim(),
    duration_minutes: Number.isFinite(duration) ? Math.max(0, Math.round(duration)) : 0,
    question_ids: localItems.value.map((item, index) => ({
      id: item.id,
      points: Number(item.points),
      sort: index,
    })),
  })
}
</script>

<style scoped>
.pe-header-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  font-size: 12px;
  font-weight: 650;
  color: #0f766e;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 99px;
}
.pe-header-badge i {
  width: 1px;
  height: 12px;
  background: #6ee7b7;
}
.pe-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-height: 67vh;
  overflow-y: auto;
  padding: 2px 2px 4px;
}
.pe-info {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  background: linear-gradient(145deg, rgba(240, 253, 250, 0.7), rgba(248, 250, 252, 0.65));
  border: 1px solid rgba(15, 118, 110, 0.1);
  border-radius: 16px;
}
.pe-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.pe-field label {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--fp-text-2, #374151);
}
.pe-field label i {
  color: #ef4444;
  font-style: normal;
}
.pe-field label small {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 400;
  color: var(--fp-text-3, #9ca3af);
}
.pe-info-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
}
.pe-duration-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--fp-text-2, #4b5563);
}
.pe-duration-wrap :deep(.n-input-number) {
  width: 120px;
}
.pe-duration-wrap small {
  color: var(--fp-text-3, #9ca3af);
  font-size: 11px;
}
.pe-score-preview {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 18px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.1);
  border-radius: 13px;
  box-shadow: 0 2px 8px rgba(15, 118, 110, 0.04);
}
.pe-score-preview > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
}
.pe-score-preview span {
  font-size: 10.5px;
  color: var(--fp-text-3, #6b7280);
}
.pe-score-preview strong {
  font-size: 19px;
  font-weight: 750;
  color: #0f766e;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.pe-score-preview strong.is-accent {
  color: #d97706;
}
.pe-score-preview > i {
  width: 1px;
  height: 24px;
  background: rgba(15, 118, 110, 0.12);
}
.pe-list-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.pe-list-head h4 {
  margin: 0 0 3px;
  font-size: 14.5px;
  font-weight: 750;
}
.pe-list-head p {
  margin: 0;
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
}
.pe-reset-points {
  flex: 0 0 auto;
  padding: 3px 0;
  font-size: 11.5px;
  color: #0f766e;
  background: transparent;
  border: none;
  cursor: pointer;
}
.pe-reset-points:hover {
  text-decoration: underline;
}
.pe-question-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pe-question {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 10px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.11);
  border-radius: 13px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    opacity 0.15s,
    transform 0.15s;
}
.pe-question:hover {
  border-color: rgba(13, 148, 136, 0.32);
  box-shadow: 0 3px 12px rgba(15, 118, 110, 0.06);
}
.pe-question.is-dragging {
  opacity: 0.45;
}
.pe-question.is-drag-over {
  border-color: #0d9488;
  box-shadow: 0 0 0 2px rgba(20, 184, 166, 0.16);
}
.pe-order-cell {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.pe-order {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  font-size: 11.5px;
  font-weight: 750;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 8px;
}
.pe-drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 20px;
  padding: 0;
  color: var(--fp-text-3, #9ca3af);
  background: transparent;
  border: none;
  border-radius: 5px;
  cursor: grab;
  touch-action: none;
}
.pe-drag-handle:hover {
  color: #0f766e;
  background: rgba(20, 184, 166, 0.08);
}
.pe-drag-handle:active {
  cursor: grabbing;
}
.pe-question-main {
  flex: 1;
  min-width: 0;
}
.pe-question-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 3px;
  font-size: 10.5px;
  color: var(--fp-text-3, #6b7280);
}
.pe-question-meta i {
  opacity: 0.45;
  font-style: normal;
}
.pe-type-badge {
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 650;
  color: #2563eb;
  background: #eff6ff;
  border-radius: 5px;
}
.pe-type--multiple {
  color: #7c3aed;
  background: #f5f3ff;
}
.pe-type--judge {
  color: #b45309;
  background: #fffbeb;
}
.pe-type--fill {
  color: #047857;
  background: #ecfdf5;
}
.pe-type--multi_fill {
  color: #0e7490;
  background: #ecfeff;
}
.pe-type--short {
  color: #be185d;
  background: #fdf2f8;
}
.pe-question-text {
  display: -webkit-box;
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--fp-text-2, #374151);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}
.pe-question-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
}
.pe-point-input {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
}
.pe-move-buttons {
  display: flex;
  align-items: center;
  gap: 0;
}
.pe-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.pe-footer-tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--fp-text-3, #6b7280);
}
.pe-footer-tip b {
  font-weight: 650;
  color: #0f766e;
}
@media (max-width: 640px) {
  .pe-info {
    padding: 12px;
  }
  .pe-info-row {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
  }
  .pe-score-preview {
    justify-content: space-around;
  }
  .pe-question {
    flex-wrap: wrap;
    align-items: flex-start;
    padding: 10px;
  }
  .pe-order-cell {
    flex-direction: row;
    gap: 2px;
    margin-top: 1px;
  }
  .pe-question-main {
    flex-basis: calc(100% - 80px);
  }
  .pe-question-actions {
    width: 100%;
    justify-content: flex-end;
    padding-top: 2px;
  }
  .pe-list-head {
    align-items: flex-start;
  }
  .pe-footer {
    justify-content: flex-end;
  }
  .pe-footer-tip {
    flex-basis: 100%;
  }
}
</style>
