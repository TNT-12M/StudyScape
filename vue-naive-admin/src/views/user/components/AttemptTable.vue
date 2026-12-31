<template>
  <!-- 手机端：卡片列表，避免 7 列表格横向滚动 -->
  <div v-if="isMobile" class="attempt-cards">
    <n-spin :show="loading">
      <div v-if="!loading && !attempts.length" class="attempt-empty-wrap">
        <n-empty :description="emptyText" class="attempt-empty" />
      </div>
      <div
        v-for="row in pagedAttempts"
        :key="row.id"
        class="attempt-card"
      >
        <div class="attempt-card-head">
          <div class="attempt-card-title">
            {{ row.paper_name || row.subject || '综合' }}
          </div>
          <n-tag
            :type="row.status === 'submitted' ? 'success' : 'warning'"
            size="small"
            :bordered="false"
          >
            {{ row.status === 'submitted' ? '已提交' : '进行中' }}
          </n-tag>
        </div>
        <div class="attempt-card-meta">
          <span><strong>{{ row.question_count ?? 0 }}</strong> 题</span>
          <span><strong>{{ row.duration_minutes ? `${row.duration_minutes} 分钟` : '不限时' }}</strong></span>
          <span>自评 <strong>{{ row.self_score_total ?? '—' }}</strong></span>
        </div>
        <div class="attempt-card-time">
          开始于 {{ formatDate(row.started_at) }}
        </div>
        <div class="attempt-card-actions">
          <n-button
            :type="row.status === 'submitted' ? 'default' : 'primary'"
            size="small"
            block
            @click="row.status === 'submitted' ? emit('result', row) : emit('resume', row)"
          >
            {{ row.status === 'submitted' ? '查看结果' : '继续作答' }}
          </n-button>
        </div>
      </div>
      <div v-if="attempts.length > PAGE_SIZE" class="attempt-cards-pager">
        <n-pagination
          v-model:page="page"
          :page-count="Math.ceil(attempts.length / PAGE_SIZE)"
          size="small"
        />
      </div>
    </n-spin>
  </div>
  <n-data-table
    v-else
    :columns="columns"
    :data="attempts"
    :loading="loading"
    :pagination="attempts.length > 10 ? { pageSize: 10 } : false"
    :bordered="false"
    :single-line="false"
    :scroll-x="760"
  >
    <template #empty>
      <n-empty :description="emptyText" class="attempt-empty" />
    </template>
  </n-data-table>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { computed, h, ref, watch } from 'vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { formatDate } from './question-utils'

const PAGE_SIZE = 10
const props = defineProps({
  attempts: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  emptyText: { type: String, default: '暂无学习记录' },
})
const emit = defineEmits(['resume', 'result'])
const { isMobile } = useIsMobile()
const page = ref(1)
const pagedAttempts = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return props.attempts.slice(start, start + PAGE_SIZE)
})
watch(() => props.attempts.length, (len) => {
  const maxPage = Math.max(1, Math.ceil(len / PAGE_SIZE))
  if (page.value > maxPage)
    page.value = maxPage
})

const columns = [
  { title: '科目 / 试卷', key: 'name', minWidth: 170, render: row => row.paper_name || row.subject || '综合' },
  { title: '题数', key: 'question_count', width: 70 },
  { title: '时长', key: 'duration_minutes', width: 90, render: row => row.duration_minutes ? `${row.duration_minutes} 分钟` : '不限时' },
  { title: '开始时间', key: 'started_at', minWidth: 155, render: row => formatDate(row.started_at) },
  { title: '状态', key: 'status', width: 90, render: row => h(NTag, { type: row.status === 'submitted' ? 'success' : 'warning', size: 'small' }, { default: () => row.status === 'submitted' ? '已提交' : '进行中' }) },
  { title: '自评得分', key: 'self_score_total', width: 90, render: row => row.self_score_total ?? '—' },
  { title: '操作', key: 'actions', width: 150, render: row => h(NSpace, { size: 'small' }, { default: () => [h(NButton, { size: 'small', type: row.status === 'submitted' ? 'default' : 'primary', onClick: () => row.status === 'submitted' ? emit('result', row) : emit('resume', row) }, { default: () => row.status === 'submitted' ? '查看结果' : '继续作答' })] }) },
]
</script>

<style scoped>
.attempt-empty {
  padding: 24px 0;
}
.attempt-empty-wrap {
  padding: 12px 0 24px;
}
.attempt-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 40px;
}
.attempt-card {
  border: 1px solid var(--glass-border-soft, rgba(0, 0, 0, 0.08));
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--app-fill-soft, rgba(0, 0, 0, 0.03));
}
.attempt-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.attempt-card-title {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.attempt-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 8px;
  font-size: 13px;
  color: var(--app-text-3, #777);
}
.attempt-card-meta strong {
  color: var(--n-text-color, inherit);
  font-weight: 600;
}
.attempt-card-time {
  margin-top: 4px;
  font-size: 12px;
  color: var(--app-text-3, #777);
}
.attempt-card-actions {
  margin-top: 10px;
}
.attempt-cards-pager {
  display: flex;
  justify-content: center;
  padding: 12px 0 4px;
}
</style>
