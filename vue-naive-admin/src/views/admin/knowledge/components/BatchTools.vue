<template>
  <n-drawer :show="show" :width="760" @update:show="emit('update:show', $event)">
    <n-drawer-content title="知识点批量生产" closable :native-scrollbar="false">
      <n-tabs v-model:value="tab" type="line" animated>
        <n-tab-pane name="import" tab="批量导入">
          <n-space vertical :size="12">
            <n-alert type="info" :bordered="false">
              支持 CSV 或 JSON。CSV 表头：subject, education_level, grade, textbook_version, chapter, title, summary, content_html, key_points, difficulties, common_mistakes。列表字段可用 <code>|</code> 分隔。
            </n-alert>
            <n-space align="center">
              <n-select v-model:value="importStatus" :options="statusOptions" style="width: 160px" />
              <n-button size="small" secondary @click="fillSample">
                填入 JSON 示例
              </n-button>
              <span class="muted">单次最多 200 条</span>
            </n-space>
            <n-input v-model:value="importPayload" type="textarea" :rows="12" placeholder="粘贴 CSV 或 JSON..." />
            <n-button type="primary" :loading="importing" @click="doImport">
              开始导入
            </n-button>
            <n-alert v-if="importResult" :type="importResult.failed ? 'warning' : 'success'" :bordered="false">
              {{ importResult.message }}
              <div v-if="importResult.errors?.length" class="muted">
                失败行：{{ importResult.errors.map(item => `第${item.row}行 ${item.message}`).join('；') }}
              </div>
            </n-alert>
          </n-space>
        </n-tab-pane>

        <n-tab-pane name="publish" tab="批量发布">
          <n-space vertical :size="12">
            <n-alert type="info" :bordered="false">
              选择草稿知识点，批量发布到学生端。
            </n-alert>
            <n-select
              v-model:value="publishIds"
              multiple
              filterable
              :options="draftOptions"
              :loading="draftsLoading"
              placeholder="选择草稿知识点"
              max-tag-count="responsive"
            />
            <n-space align="center">
              <n-button secondary :loading="draftsLoading" @click="loadDrafts">
                刷新草稿
              </n-button>
              <n-button type="primary" :loading="publishing" :disabled="!publishIds.length" @click="doPublish">
                批量发布
              </n-button>
            </n-space>
          </n-space>
        </n-tab-pane>

        <n-tab-pane name="link" tab="批量关联题目">
          <n-space vertical :size="12">
            <n-alert type="info" :bordered="false">
              填写知识点 ID 和题目 ID，逗号或换行分隔。只允许同学科关联，已存在的关联会自动跳过。
            </n-alert>
            <n-input v-model:value="linkKnowledgeIds" type="textarea" :rows="4" placeholder="知识点 ID，例如：1, 2, 3" />
            <n-input v-model:value="linkQuestionIds" type="textarea" :rows="4" placeholder="题目 ID，例如：101, 102, 103" />
            <n-button type="primary" :loading="linking" @click="doLink">
              批量关联
            </n-button>
            <n-alert v-if="linkResult" type="success" :bordered="false">
              {{ linkResult.message }}
            </n-alert>
          </n-space>
        </n-tab-pane>

        <n-tab-pane name="coverage" tab="覆盖度">
          <n-space vertical :size="12">
            <n-space align="center">
              <n-button secondary :loading="coverageLoading" @click="loadCoverage">
                刷新覆盖度
              </n-button>
              <span class="muted">按学科 / 学段 / 状态统计</span>
            </n-space>
            <n-data-table
              :columns="coverageColumns"
              :data="coverageItems"
              :loading="coverageLoading"
              :pagination="false"
              size="small"
            />
          </n-space>
        </n-tab-pane>
      </n-tabs>
    </n-drawer-content>
  </n-drawer>
</template>

<script setup>
import { ref, watch } from 'vue'
import { phpAdminKnowledgeApi } from '@/api/php-modules'

const props = defineProps({
  show: { type: Boolean, default: false },
})
const emit = defineEmits(['update:show', 'done'])

const tab = ref('import')
const statusOptions = [
  { label: '导入为草稿', value: 'draft' },
  { label: '导入并发布', value: 'published' },
]
const importStatus = ref('draft')
const importPayload = ref('')
const importing = ref(false)
const importResult = ref(null)

const draftsLoading = ref(false)
const publishing = ref(false)
const draftOptions = ref([])
const publishIds = ref([])

const linkKnowledgeIds = ref('')
const linkQuestionIds = ref('')
const linking = ref(false)
const linkResult = ref(null)

const coverageLoading = ref(false)
const coverageItems = ref([])
const coverageColumns = [
  { title: '学科', key: 'subject', width: 90 },
  { title: '学段', key: 'level_label', width: 90 },
  { title: '状态', key: 'status', width: 100, render: row => row.status === 'published' ? '已发布' : '草稿' },
  { title: '知识点数', key: 'count', width: 100 },
  { title: '关联题数', key: 'question_count', width: 100 },
]

const sample = [
  {
    subject: '化学',
    education_level: 'senior',
    grade: 'high1',
    textbook_version: '人教版',
    chapter: '第一章 物质及其变化',
    title: '氧化还原反应',
    summary: '从化合价升降和电子转移角度认识氧化还原反应。',
    content_html: '<p>氧化还原反应的本质是电子转移。</p>',
    key_points: ['化合价升降', '电子转移'],
    difficulties: ['氧化剂与还原剂的判断'],
    common_mistakes: ['把氧化反应等同于得氧'],
    sort_order: 10,
  },
]

function fillSample() {
  importPayload.value = JSON.stringify(sample, null, 2)
}

async function doImport() {
  if (!importPayload.value.trim()) {
    window.$message?.warning('请先粘贴导入内容')
    return
  }
  importing.value = true
  importResult.value = null
  try {
    const result = await phpAdminKnowledgeApi.batchImport({
      payload: importPayload.value,
      status: importStatus.value,
    })
    importResult.value = {
      message: result.message || '导入完成',
      failed: Number(result.data?.failed || 0),
      errors: result.data?.errors || [],
    }
    window.$message?.success(result.message || '导入完成')
    emit('done')
  }
  catch (error) {
    importResult.value = { message: error.message || '导入失败', failed: 1, errors: [] }
    window.$message?.error(error.message || '导入失败')
  }
  finally {
    importing.value = false
  }
}

async function loadDrafts() {
  draftsLoading.value = true
  try {
    const result = await phpAdminKnowledgeApi.list({ status: 'draft', page: 1, page_size: 200 })
    draftOptions.value = (result.data?.items || []).map(item => ({
      label: `#${item.id} ${item.title}`,
      value: Number(item.id),
    }))
  }
  catch (error) {
    window.$message?.error(error.message || '草稿加载失败')
  }
  finally {
    draftsLoading.value = false
  }
}

async function doPublish() {
  if (!publishIds.value.length) {
    window.$message?.warning('请选择草稿知识点')
    return
  }
  publishing.value = true
  try {
    const result = await phpAdminKnowledgeApi.batchPublish(publishIds.value)
    window.$message?.success(result.message || '发布完成')
    publishIds.value = []
    await loadDrafts()
    emit('done')
  }
  catch (error) {
    window.$message?.error(error.message || '批量发布失败')
  }
  finally {
    publishing.value = false
  }
}

function parseIds(text) {
  return String(text || '')
    .split(/[\s,，]+/)
    .map(item => Number(item))
    .filter(item => Number.isInteger(item) && item > 0)
}

async function doLink() {
  const knowledgeIds = parseIds(linkKnowledgeIds.value)
  const questionIds = parseIds(linkQuestionIds.value)
  if (!knowledgeIds.length || !questionIds.length) {
    window.$message?.warning('请填写知识点 ID 和题目 ID')
    return
  }
  linking.value = true
  linkResult.value = null
  try {
    const result = await phpAdminKnowledgeApi.batchLink({ knowledge_ids: knowledgeIds, question_ids: questionIds })
    linkResult.value = result
    window.$message?.success(result.message || '关联完成')
    emit('done')
  }
  catch (error) {
    window.$message?.error(error.message || '批量关联失败')
  }
  finally {
    linking.value = false
  }
}

async function loadCoverage() {
  coverageLoading.value = true
  try {
    const result = await phpAdminKnowledgeApi.coverage()
    coverageItems.value = result.data?.items || []
  }
  catch (error) {
    window.$message?.error(error.message || '覆盖度加载失败')
  }
  finally {
    coverageLoading.value = false
  }
}

watch(() => props.show, (visible) => {
  if (!visible)
    return
  if (tab.value === 'publish')
    loadDrafts()
  if (tab.value === 'coverage')
    loadCoverage()
})

watch(tab, (value) => {
  if (!props.show)
    return
  if (value === 'publish')
    loadDrafts()
  if (value === 'coverage')
    loadCoverage()
})
</script>

<style scoped>
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
</style>
