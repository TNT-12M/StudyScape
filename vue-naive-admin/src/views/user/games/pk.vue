<template>
  <AppPage>
    <n-card :bordered="false">
      <template #header>
        <span>做题 PK 擂台赛</span>
      </template>
      <template #header-extra>
        <n-space>
          <n-tag size="small" type="info">
            双人同屏 · 抢答
          </n-tag>
          <n-button size="small" @click="openNew">
            新窗口打开
          </n-button>
        </n-space>
      </template>

      <n-space wrap align="center" style="margin-bottom:12px">
        <n-select v-model:value="filters.education_level" :options="levelOptions" style="width:120px" @update:value="loadSubjects" />
        <n-select v-model:value="filters.subject" :options="subjectOptions" placeholder="全部科目" clearable style="width:140px" />
        <n-select v-model:value="filters.difficulty" :options="difficultyOptions" placeholder="全部难度" clearable style="width:130px" />
        <n-input-number v-model:value="filters.count" :min="1" :max="30" style="width:120px" />
        <n-button type="primary" :loading="loadingBank" :disabled="!iframeReady" @click="loadFromBank">
          从题库取题
        </n-button>
        <n-button :disabled="!iframeReady" @click="useDemo">
          使用示例题
        </n-button>
        <n-tag v-if="bankInfo" size="small" type="success">
          {{ bankInfo }}
        </n-tag>
      </n-space>

      <iframe ref="iframeRef" :src="src" class="pk-frame" title="做题 PK 擂台赛" allow="autoplay" @load="iframeReady = true" />
      <div class="muted">
        题目也可以直接写在 <code>vue-naive-admin/public/games/pk-arena.html</code> 的 <code>QUESTIONS</code> 数组里；本页通过 <code>window.SS_PK.setQuestions([...])</code> 注入题库题目。
      </div>
    </n-card>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { gameApi } from '@/api/games'
import { phpQuestionsApi } from '@/api/php-modules'
import { useSessionStore } from '@/store'

const session = useSessionStore()
const src = `${import.meta.env.BASE_URL}games/pk-arena.html`
const iframeRef = ref(null)
const iframeReady = ref(false)
const loadingBank = ref(false)
const bankInfo = ref('')
const subjects = ref([])
const filters = reactive({ education_level: 'junior', subject: null, difficulty: null, count: 10 })

const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
const difficultyOptions = [{ label: '基础', value: 1 }, { label: '中等', value: 2 }, { label: '困难', value: 3 }]
const subjectOptions = computed(() => subjects.value.map(s => ({ label: s, value: s })))

function openNew() {
  window.open(src, '_blank', 'noopener')
}

async function loadSubjects() {
  filters.subject = null
  try {
    const res = await phpQuestionsApi.subjects({ education_level: filters.education_level })
    subjects.value = res.data?.subjects || []
  }
  catch { subjects.value = [] }
}

async function loadFromBank() {
  loadingBank.value = true
  try {
    const res = await gameApi.pkQuestions({ ...filters })
    const items = res.data?.items || []
    if (!items.length) {
      $message.warning('没有取到可用题目，换个科目或难度试试')
      return
    }
    iframeRef.value?.contentWindow?.SS_PK?.setQuestions(items)
    bankInfo.value = `已载入 ${items.length} 道题库单选题`
    $message.success(bankInfo.value)
  }
  catch (e) { $message.error(e.message || '取题失败') }
  finally { loadingBank.value = false }
}

function useDemo() {
  iframeRef.value?.contentWindow?.SS_PK?.setQuestions([])
  bankInfo.value = '使用内置示例题'
}

onMounted(() => {
  if (session.defaultEducationLevel)
    filters.education_level = session.defaultEducationLevel
  loadSubjects()
})
</script>

<style scoped>
.pk-frame {
  width: 100%;
  height: 78vh;
  min-height: 560px;
  border: 0;
  border-radius: 12px;
  background: #0d1424;
}
.muted {
  margin-top: 10px;
  color: var(--n-text-color-3);
  font-size: 12px;
}
</style>
