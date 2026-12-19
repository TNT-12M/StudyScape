<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card title="上传题目" :bordered="false">
        <n-alert type="info" :show-icon="false" style="margin-bottom:14px">
          题目会先进入审核队列，root 审核通过后才进入题库；通过后会计入贡献值。
        </n-alert>
        <n-form ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="90">
          <n-grid :cols="isMobile ? 1 : 2" :x-gap="16">
            <n-gi>
              <n-form-item label="科目" path="subject">
                <n-input v-model:value="form.subject" placeholder="如 数学" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="学段" path="education_level">
                <n-select v-model:value="form.education_level" :options="levelOptions" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="题型" path="question_type">
                <n-select v-model:value="form.question_type" :options="typeOptions" />
              </n-form-item>
            </n-gi>
            <n-gi>
              <n-form-item label="难度">
                <n-rate v-model:value="form.difficulty" :count="3" />
              </n-form-item>
            </n-gi>
          </n-grid>
          <n-form-item label="题干" path="content">
            <n-input v-model:value="form.content" type="textarea" :rows="4" placeholder="支持纯文本与 LaTeX" />
          </n-form-item>
          <n-form-item label="选项">
            <n-input v-model:value="form.optionsText" type="textarea" :rows="3" placeholder="每行一个选项，如：A. 1&#10;B. 2（非选择题可留空）" />
          </n-form-item>
          <n-form-item label="答案" path="correct_answer">
            <n-input v-model:value="form.correct_answer" placeholder="如 B 或 2" />
          </n-form-item>
          <n-form-item label="解析">
            <n-input v-model:value="form.explanation" type="textarea" :rows="3" placeholder="解题思路（可选）" />
          </n-form-item>
          <n-space justify="end">
            <n-button type="primary" :loading="submitting" @click="submit">
              提交审核
            </n-button>
          </n-space>
        </n-form>
      </n-card>

      <n-card title="我的上传记录" :bordered="false">
        <template #header-extra>
          <n-button size="small" @click="loadRecords">
            刷新
          </n-button>
        </template>
        <n-empty v-if="!records.length && !materials.length" description="暂无上传记录" />
        <n-tabs v-else type="line">
          <n-tab-pane name="audit" :tab="`审核记录 (${records.length})`">
            <n-list>
              <n-list-item v-for="r in records" :key="r.id">
                <n-thing :title="r.title">
                  <template #description>
                    <n-space size="small" align="center">
                      <n-tag size="tiny" :type="statusType(r.status)">
                        {{ statusLabel(r.status) }}
                      </n-tag>
                      <span>{{ r.created_at }}</span>
                      <span v-if="r.review_note" class="muted">备注：{{ r.review_note }}</span>
                    </n-space>
                  </template>
                </n-thing>
              </n-list-item>
            </n-list>
          </n-tab-pane>
          <n-tab-pane name="materials" :tab="`我的资料 (${materials.length})`">
            <n-list>
              <n-list-item v-for="m in materials" :key="m.id">
                <n-thing :title="m.filename">
                  <template #description>
                    <n-space size="small">
                      <n-tag size="tiny" :type="m.audit_status === 'approved' ? 'success' : m.audit_status === 'rejected' ? 'error' : 'warning'">
                        {{ statusLabel(m.audit_status) }}
                      </n-tag>
                      <span v-if="m.reject_reason" class="muted">原因：{{ m.reject_reason }}</span>
                    </n-space>
                  </template>
                </n-thing>
              </n-list-item>
            </n-list>
          </n-tab-pane>
        </n-tabs>
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { platformApi } from '@/api/platform'
import { useIsMobile } from '@/composables/useIsMobile'

const { isMobile } = useIsMobile()
const formRef = ref(null)
const submitting = ref(false)
const records = ref([])
const materials = ref([])

const levelOptions = [
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]
const typeOptions = [
  { label: '单选题', value: 'single' },
  { label: '多选题', value: 'multiple' },
  { label: '判断题', value: 'judge' },
  { label: '填空题', value: 'fill' },
  { label: '多空填空', value: 'multi_fill' },
  { label: '简答题', value: 'short' },
]

const form = reactive({
  subject: '',
  education_level: 'junior',
  question_type: 'single',
  difficulty: 1,
  content: '',
  optionsText: '',
  correct_answer: '',
  explanation: '',
})

const rules = {
  subject: { required: true, message: '请填写科目', trigger: ['input', 'blur'] },
  content: { required: true, message: '请填写题干', trigger: ['input', 'blur'] },
  correct_answer: { required: true, message: '请填写答案', trigger: ['input', 'blur'] },
}

function statusLabel(s) {
  return ({ pending: '待审核', approved: '已通过', rejected: '已驳回' })[s] || s || '未知'
}
function statusType(s) {
  return ({ pending: 'warning', approved: 'success', rejected: 'error' })[s] || 'default'
}

async function submit() {
  try {
    await formRef.value?.validate()
  }
  catch { return }
  submitting.value = true
  try {
    const options = form.optionsText.split('\n').map(s => s.trim()).filter(Boolean)
    const res = await platformApi.uploadQuestion({
      subject: form.subject,
      education_level: form.education_level,
      question_type: form.question_type,
      difficulty: Number(form.difficulty || 1),
      content: form.content,
      options,
      correct_answer: form.correct_answer,
      explanation: form.explanation,
    })
    $message.success(res.message || '已提交审核')
    form.content = ''
    form.optionsText = ''
    form.correct_answer = ''
    form.explanation = ''
    await loadRecords()
  }
  catch (e) { $message.error(e.message || '提交失败') }
  finally { submitting.value = false }
}

async function loadRecords() {
  try {
    const res = await platformApi.myUploads()
    records.value = res.data?.items || []
    materials.value = res.data?.materials || []
  }
  catch (e) { $message.error(e.message || '记录加载失败') }
}

onMounted(loadRecords)
</script>

<style scoped>
.muted {
  color: var(--n-text-color-3);
  font-size: 12px;
}
</style>
