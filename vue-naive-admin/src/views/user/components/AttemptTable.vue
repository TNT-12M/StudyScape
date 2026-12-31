<template>
  <div v-if="!loading && attempts.length" class="attempt-summary">
    <span><strong>{{ attempts.length }}</strong> 条记录</span>
  </div>
  <div v-if="isMobile" :aria-busy="loading">
    <NSpin :show="loading">
      <ul v-if="attempts.length" class="attempt-cards" aria-label="作答记录">
        <li v-for="row in visibleAttempts" :key="row.id" class="attempt-card">
          <div class="attempt-card-heading">
            <strong>{{ attemptName(row) }}</strong>
            <NTag :type="row.status === 'submitted' ? 'success' : 'warning'" size="small">
              {{ row.status === 'submitted' ? '已提交' : '进行中' }}
            </NTag>
          </div>
          <p class="attempt-card-meta">
            {{ row.question_count ?? '—' }} 题 · {{ row.duration_minutes ? `${row.duration_minutes} 分钟` : '不限时' }}
          </p>
          <p class="attempt-card-meta">
            开始时间：{{ formatDate(row.started_at) }}
          </p>
          <div class="attempt-card-footer">
            <span v-if="row.status === 'submitted'" class="attempt-card-meta">得分：{{ renderScore(row) }}</span>
            <NButton size="small" :type="row.status === 'submitted' ? 'default' : 'primary'" @click="openAttempt(row)">
              {{ row.status === 'submitted' ? '查看结果' : '继续作答' }}
            </NButton>
          </div>
        </li>
      </ul>
      <NEmpty v-else-if="!loading" :description="emptyText" class="attempt-empty" />
      <div v-else class="attempt-empty">
        正在加载记录…
      </div>
    </NSpin>
    <NPagination v-if="pageCount > 1" v-model:page="mobilePage" :page-count="pageCount" :page-slot="3" class="attempt-pagination" />
  </div>
  <NDataTable
    v-else
    :columns="columns"
    :data="attempts"
    :loading="loading"
    :pagination="attempts.length > pageSize ? { pageSize } : false"
    :bordered="false"
    :single-line="false"
    :scroll-x="760"
  >
    <template #empty>
      <NEmpty :description="emptyText" class="attempt-empty" />
    </template>
  </NDataTable>
</template>

<script setup>
import { useMediaQuery } from '@vueuse/core'
import { NButton, NDataTable, NEmpty, NPagination, NSpin, NTag } from 'naive-ui'
import { computed, h, ref, watch } from 'vue'
import { formatDate } from './question-utils'

const props = defineProps({
  attempts: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无学习记录' },
})
const emit = defineEmits(['resume', 'result'])
const isMobile = useMediaQuery('(max-width: 767px)')
const pageSize = 10
const mobilePage = ref(1)
const pageCount = computed(() => Math.ceil(props.attempts.length / pageSize))
const visibleAttempts = computed(() => props.attempts.slice((mobilePage.value - 1) * pageSize, mobilePage.value * pageSize))
watch(pageCount, (count) => {
  mobilePage.value = Math.min(mobilePage.value, Math.max(count, 1))
})

function openAttempt(row) {
  if (row.status === 'submitted')
    emit('result', row)
  else
    emit('resume', row)
}

function attemptName(row) {
  if (row.paper_id)
    return row.paper_name || row.subject || '考试'
  if (row.practice_mode === 'crazy' || row.title)
    return row.title || row.paper_name || row.subject || '疯狂刷题'
  return row.subject ? `${row.subject} · 自由刷题` : '自由刷题'
}

function renderScore(row) {
  if (row.status !== 'submitted')
    return '—'
  const hasAuto = row.auto_score_total !== null && row.auto_score_total !== undefined
  const hasSelf = row.self_score_total !== null && row.self_score_total !== undefined
  if (!hasAuto && !hasSelf)
    return '—'
  const total = (hasAuto ? Number(row.auto_score_total) : 0) + (hasSelf ? Number(row.self_score_total) : 0)
  return `${Math.round(total * 100) / 100} 分`
}

const columns = [
  { title: '科目 / 试卷', key: 'name', minWidth: 170, render: attemptName },
  { title: '题数', key: 'question_count', width: 70 },
  { title: '时长', key: 'duration_minutes', width: 90, render: row => row.duration_minutes ? `${row.duration_minutes} 分钟` : '不限时' },
  { title: '开始时间', key: 'started_at', minWidth: 155, render: row => formatDate(row.started_at) },
  { title: '状态', key: 'status', width: 90, render: row => h(NTag, { type: row.status === 'submitted' ? 'success' : 'warning', size: 'small' }, { default: () => row.status === 'submitted' ? '已提交' : '进行中' }) },
  { title: '得分', key: 'score_total', width: 90, render: renderScore },
  { title: '操作', key: 'actions', width: 150, render: row => h(NButton, { size: 'small', type: row.status === 'submitted' ? 'default' : 'primary', onClick: () => openAttempt(row) }, { default: () => row.status === 'submitted' ? '查看结果' : '继续作答' }) },
]
</script>

<style scoped>
.attempt-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 2px 10px;
  color: var(--ss-muted, var(--app-text-3));
  font-size: 12px;
}
.attempt-summary strong {
  color: var(--ss-accent, rgb(var(--primary-color, 49, 108, 114)));
  font-size: 16px;
}
.attempt-cards {
  display: grid;
  gap: 9px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.attempt-card {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--ss-line);
  border-radius: 12px;
  background: var(--ss-surface);
}
.attempt-card-heading,
.attempt-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.attempt-card-heading strong {
  min-width: 0;
  color: var(--ss-ink);
  overflow-wrap: anywhere;
}
.attempt-card-heading :deep(.n-tag) {
  flex-shrink: 0;
}
.attempt-card-meta {
  margin: 4px 0 0;
  color: var(--ss-muted);
  font-size: 12px;
}
.attempt-card-footer {
  flex-wrap: wrap;
  margin-top: 8px;
}
.attempt-card-footer :deep(.n-button) {
  margin-inline-start: auto;
  min-height: 36px;
}
.attempt-pagination {
  justify-content: center;
  margin-top: 12px;
}
.attempt-empty {
  padding: 24px 0;
  text-align: center;
}
</style>
