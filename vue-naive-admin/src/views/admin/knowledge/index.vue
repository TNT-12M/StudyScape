<template>
  <AppPage>
    <n-tabs v-model:value="tab" type="line" animated>
      <n-tab-pane name="points" tab="知识点管理">
        <n-card :bordered="false" class="list-card">
          <template #header>
            <div class="card-head">
              <span>知识点列表</span>
              <NSpace>
                <NButton secondary :loading="loading" @click="loadList">
                  刷新
                </NButton>
                <NButton secondary @click="showBatch = true">
                  批量生产
                </NButton>
                <NButton type="primary" @click="openCreate">
                  新建知识点
                </NButton>
              </NSpace>
            </div>
          </template>

          <n-form inline label-placement="left" class="filter-form">
            <n-form-item label="状态">
              <n-select v-model:value="filters.status" clearable :options="statusOptions" placeholder="全部状态" style="width: 140px" @update:value="reload" />
            </n-form-item>
            <n-form-item label="学科">
              <n-select v-model:value="filters.subject" clearable :options="subjectOptions" placeholder="全部学科" style="width: 130px" @update:value="reload" />
            </n-form-item>
            <n-form-item label="学段">
              <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" style="width: 130px" @update:value="reload" />
            </n-form-item>
            <n-form-item label="关键词">
              <n-input v-model:value="filters.keyword" clearable placeholder="标题 / 摘要 / 章节" style="width: 220px" @keyup.enter="reload" />
            </n-form-item>
            <n-form-item>
              <NButton type="primary" @click="reload">
                搜索
              </NButton>
            </n-form-item>
          </n-form>

          <n-data-table
            :columns="columns"
            :data="items"
            :loading="loading"
            :row-key="row => row.id"
            :pagination="false"
            :scroll-x="1300"
          />
          <n-empty v-if="!loading && !items.length" description="暂无知识点，点击右上角新建" class="empty-state" />
          <div v-if="total > pageSize" class="pagination-wrap">
            <n-pagination :page="pagination.page" :page-size="pageSize" :item-count="total" :page-slot="5" @update:page="handlePageChange" />
          </div>
        </n-card>
      </n-tab-pane>

      <n-tab-pane name="explanations" tab="真人讲解审核">
        <ExplanationReview v-if="tab === 'explanations'" />
      </n-tab-pane>
    </n-tabs>

    <KnowledgeEditor v-model:show="showEditor" :knowledge-id="editingId" @saved="onSaved" />
    <BatchTools v-model:show="showBatch" @done="loadList" />
  </AppPage>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { h, onMounted, reactive, ref } from 'vue'
import { phpAdminKnowledgeApi } from '@/api/php-modules'
import {
  KNOWLEDGE_LEVELS,
  KNOWLEDGE_SUBJECT_OPTIONS,
  knowledgeGradeLabel,
  knowledgeLevelLabel,
} from '@/utils/knowledge'
import { formatDate } from '@/views/user/components/question-utils'
import BatchTools from './components/BatchTools.vue'
import ExplanationReview from './components/ExplanationReview.vue'
import KnowledgeEditor from './components/KnowledgeEditor.vue'

const tab = ref('points')
const loading = ref(false)
const items = ref([])
const total = ref(0)
const pageSize = 10
const pagination = reactive({ page: 1 })
const showEditor = ref(false)
const editingId = ref(0)
const showBatch = ref(false)
const filters = reactive({ status: null, subject: null, education_level: null, keyword: '' })
const subjectOptions = KNOWLEDGE_SUBJECT_OPTIONS
const levelOptions = KNOWLEDGE_LEVELS
const statusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
]

const columns = [
  { title: 'ID', key: 'id', width: 70 },
  { title: '标题', key: 'title', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '学科', key: 'subject', width: 90 },
  { title: '学段', key: 'education_level', width: 80, render: row => knowledgeLevelLabel(row.education_level) },
  { title: '年级', key: 'grade', width: 90, render: row => knowledgeGradeLabel(row.grade) || '-' },
  {
    title: '教材 / 章节',
    key: 'chapter',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => [row.textbook_version, row.chapter].filter(Boolean).join(' · ') || '-',
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => h(NTag, { size: 'small', type: row.status === 'published' ? 'success' : 'default' }, {
      default: () => row.status === 'published' ? '已发布' : '草稿',
    }),
  },
  { title: '关联题', key: 'question_count', width: 80 },
  { title: '资料', key: 'material_count', width: 70 },
  { title: '排序', key: 'sort_order', width: 70 },
  { title: '更新时间', key: 'updated_at', width: 170, render: row => formatDate(row.updated_at) },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, { size: 'small', onClick: () => openEdit(row) }, { default: () => '编辑' }),
        h(NButton, {
          size: 'small',
          type: row.status === 'published' ? 'warning' : 'success',
          onClick: () => togglePublish(row),
        }, { default: () => row.status === 'published' ? '转为草稿' : '发布' }),
      ],
    }),
  },
]

async function loadList() {
  loading.value = true
  try {
    const result = await phpAdminKnowledgeApi.list({
      ...filters,
      page: pagination.page,
      page_size: pageSize,
    })
    const data = result.data || {}
    items.value = data.items || []
    total.value = Number(data.total) || 0
  }
  catch (error) {
    window.$message?.error(error.message || '知识点列表加载失败')
  }
  finally {
    loading.value = false
  }
}

function reload() {
  pagination.page = 1
  loadList()
}

function handlePageChange(page) {
  pagination.page = page
  loadList()
}

function openCreate() {
  editingId.value = 0
  showEditor.value = true
}

function openEdit(row) {
  editingId.value = Number(row.id)
  showEditor.value = true
}

function onSaved() {
  loadList()
}

function togglePublish(row) {
  const next = row.status === 'published' ? 'draft' : 'published'
  window.$dialog?.warning({
    title: next === 'published' ? '发布知识点' : '转为草稿',
    content: next === 'published'
      ? `发布后学生端将可以浏览「${row.title}」及关联资料。确定发布吗？`
      : `转为草稿后学生端将不再展示「${row.title}」，确定继续吗？`,
    positiveText: next === 'published' ? '发布' : '转为草稿',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const result = await phpAdminKnowledgeApi.publish(row.id, next)
        window.$message?.success(result.message || '操作成功')
        await loadList()
      }
      catch (error) {
        window.$message?.error(error.message || '操作失败')
      }
    },
  })
}

onMounted(loadList)
</script>

<style scoped>
.list-card {
  min-height: 320px;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.filter-form {
  margin-bottom: 14px;
}
.empty-state {
  padding: 50px 0;
}
.pagination-wrap {
  display: flex;
  justify-content: center;
  padding-top: 16px;
}
</style>
