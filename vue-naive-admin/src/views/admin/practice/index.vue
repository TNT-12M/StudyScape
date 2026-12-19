<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card title="刷题分析" :bordered="false">
        <template #header-extra>
          <n-space>
            <n-input-number v-model:value="userId" :min="0" placeholder="用户 ID（0=全部）" style="width:170px" clearable />
            <n-button type="primary" :loading="loading" @click="load">
              查询
            </n-button>
          </n-space>
        </template>
        <n-alert type="info" :show-icon="false" style="margin-bottom:14px">
          仅 root 可见：每个用户的刷题次数、题目数与实际用时。用时由开始/提交时间计算。
        </n-alert>
        <n-data-table
          size="small"
          :columns="userColumns"
          :data="perUser"
          :loading="loading"
          :pagination="false"
          :row-key="row => row.user_id"
        />
      </n-card>

      <n-card title="最近作答记录" :bordered="false">
        <n-data-table
          size="small"
          :columns="attemptColumns"
          :data="attempts"
          :loading="loading"
          :pagination="{ pageSize: 15 }"
          :row-key="row => row.id"
        />
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { NTag } from 'naive-ui'
import { h, onMounted, ref } from 'vue'
import { platformApi } from '@/api/platform'

const loading = ref(false)
const userId = ref(0)
const attempts = ref([])
const perUser = ref([])

function formatDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0)
  const m = Math.floor(s / 60)
  if (m < 60)
    return `${m} 分 ${s % 60} 秒`
  return `${Math.floor(m / 60)} 时 ${m % 60} 分`
}

const userColumns = [
  { title: '用户 ID', key: 'user_id', width: 100 },
  { title: '用户名', key: 'username', width: 160 },
  { title: '刷题次数', key: 'count', width: 110 },
  { title: '累计题目', key: 'questions', width: 110 },
  { title: '累计用时', key: 'seconds', render: row => formatDuration(row.seconds) },
  { title: '平均用时', key: 'avg', render: row => formatDuration(row.count ? row.seconds / row.count : 0) },
]

const attemptColumns = [
  { title: '作答 ID', key: 'id', width: 90 },
  { title: '用户', key: 'username', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => h(NTag, { size: 'small', type: row.status === 'submitted' ? 'success' : 'warning' }, { default: () => (row.status === 'submitted' ? '已提交' : '进行中') }),
  },
  { title: '题目数', key: 'question_count', width: 90 },
  { title: '已作答', key: 'answered_count', width: 90 },
  { title: '自动判对', key: 'correct_count', width: 90 },
  { title: '用时', key: 'elapsed_seconds', render: row => formatDuration(row.elapsed_seconds) },
  { title: '开始时间', key: 'started_at', width: 170 },
  { title: '提交时间', key: 'submitted_at', width: 170 },
]

async function load() {
  loading.value = true
  try {
    const res = await platformApi.adminPracticeList({ user_id: Number(userId.value) || 0 })
    attempts.value = res.data?.attempts || []
    perUser.value = res.data?.per_user || []
  }
  catch (e) { $message.error(e.message || '刷题分析加载失败') }
  finally { loading.value = false }
}

onMounted(load)
</script>
