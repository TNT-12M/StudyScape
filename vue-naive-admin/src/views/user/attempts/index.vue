<template>
  <AppPage class="student-overview" show-footer>
    <section class="records-hero" aria-labelledby="records-heading">
      <div>
        <span class="records-kicker"><i class="i-fe-bar-chart-2" aria-hidden="true" /> 学习回顾</span>
        <h1 id="records-heading">
          我的作答
        </h1>
        <p>继续未完成的练习或考试，回顾已提交的答卷。</p>
      </div>
      <div class="records-count">
        <strong>{{ loading && !attempts.length ? '—' : attempts.length }}</strong><span>条记录</span>
      </div>
    </section>
    <NCard class="records-panel" title="学习记录">
      <template #header-extra>
        <NButton secondary :loading="loading" @click="loadAttempts">
          刷新
        </NButton>
      </template>
      <NTabs v-model:value="tab" type="line">
        <NTabPane name="all" tab="全部记录">
          <AttemptTable
            :attempts="attempts"
            :loading="loading"
            @resume="resume"
            @result="showResult"
          />
        </NTabPane>
        <NTabPane name="exam" tab="组卷考试">
          <AttemptTable
            :attempts="examAttempts"
            :loading="loading"
            empty-text="还没有参加考试"
            @resume="resume"
            @result="showResult"
          />
        </NTabPane>
        <NTabPane name="crazy" tab="疯狂刷题">
          <AttemptTable
            :attempts="crazyAttempts"
            :loading="loading"
            empty-text="还没有疯狂刷题记录"
            @resume="resume"
            @result="showResult"
          />
        </NTabPane>
        <NTabPane name="practice" tab="自由刷题">
          <AttemptTable
            :attempts="practiceAttempts"
            :loading="loading"
            empty-text="还没有刷题记录"
            @resume="resume"
            @result="showResult"
          />
        </NTabPane>
      </NTabs>
    </NCard>
    <NModal
      v-model:show="resultVisible"
      preset="card"
      style="width: min(960px, calc(100vw - 32px))"
      :title="resultTitle"
    >
      <ResultPanel
        :title="resultTitle"
        :attempt="resultData.attempt"
        :questions="resultData.questions"
        :summary="resultData.summary"
        :saving="savingGrade"
        @back="resultVisible = false"
        @save="saveGrades"
      />
    </NModal>
  </AppPage>
</template>

<script setup>
import { NButton, NCard, NModal, NTabPane, NTabs } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpExamApi, phpPracticeApi } from '@/api/php-modules'
import AttemptTable from '@/views/user/components/AttemptTable.vue'
import ResultPanel from '@/views/user/components/ResultPanel.vue'

const router = useRouter()
const attempts = ref([])
const loading = ref(true)
const savingGrade = ref(false)
const tab = ref('all')
const resultVisible = ref(false)
const resultTitle = ref('答题结果')
const resultData = ref({ attempt: null, questions: [], summary: {} })
const examAttempts = computed(() =>
  attempts.value.filter(attempt => attempt.paper_id),
)
const crazyAttempts = computed(() =>
  attempts.value.filter(attempt => !attempt.paper_id && attempt.practice_mode === 'crazy'),
)
const practiceAttempts = computed(() =>
  attempts.value.filter(attempt => !attempt.paper_id && attempt.practice_mode !== 'crazy'),
)

async function loadAttempts() {
  loading.value = true
  try {
    attempts.value = (await phpExamApi.mine()).data?.attempts || []
  }
  catch (error) {
    window.$message?.error(error.message || '记录加载失败')
  }
  finally {
    loading.value = false
  }
}

function resume(attempt) {
  if (attempt.practice_mode === 'crazy')
    return router.push({ path: '/app/crazy', query: { attempt_id: attempt.id } })
  return router.push({ name: attempt.paper_id ? 'AppPapers' : 'AppPractice', query: { attempt: attempt.id } })
}

async function showResult(attempt) {
  try {
    const result = attempt.paper_id
      ? await phpExamApi.result(attempt.id)
      : await phpPracticeApi.result(attempt.id)
    resultData.value = result.data || {
      attempt: null,
      questions: [],
      summary: {},
    }
    const titleSource = result.data?.paper?.name || result.data?.title || attempt.paper_name || attempt.title || attempt.subject || '自由刷题'
    resultTitle.value = `${titleSource} · 结果`
    resultVisible.value = true
  }
  catch (error) {
    window.$message?.error(error.message || '结果加载失败')
  }
}

async function saveGrades(grades) {
  if (!resultData.value.attempt?.id)
    return
  savingGrade.value = true
  const id = resultData.value.attempt.id
  try {
    if (resultData.value.attempt.paper_id)
      await phpExamApi.selfGrade({ attempt_id: id, grades })
    else await phpPracticeApi.selfGrade({ attempt_id: id, grades })
    window.$message?.success('自评已保存')
    await showResult({
      id,
      paper_id: resultData.value.attempt.paper_id,
      subject: resultTitle.value,
    })
  }
  catch (error) {
    window.$message?.error(error.message || '自评保存失败')
  }
  finally {
    savingGrade.value = false
  }
}

onMounted(loadAttempts)
</script>

<style scoped>
.records-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  padding: 26px clamp(20px, 4vw, 36px);
  color: var(--ss-hero-ink);
  border-radius: 18px;
  background: linear-gradient(115deg, var(--ss-hero), var(--ss-hero-end));
}
.records-kicker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ss-hero-accent);
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
}
.records-hero h1 {
  margin: 8px 0 6px;
  font-size: clamp(24px, 4vw, 34px);
}
.records-hero p {
  margin: 0;
  color: var(--ss-hero-muted);
  font-size: 14px;
}
.records-count {
  display: grid;
  gap: 2px;
  min-width: 92px;
  padding: 12px 14px;
  border: 1px solid rgb(194 240 217 / 34%);
  border-radius: 12px;
  background: rgb(11 47 43 / 30%);
}
.records-count strong {
  font-size: 25px;
  font-variant-numeric: tabular-nums;
}
.records-count span {
  color: var(--ss-hero-muted);
  font-size: 12px;
}
.records-panel {
  padding: 0 !important;
}
.records-panel :deep(.n-card-header) {
  padding: 18px 20px 12px !important;
}
.records-panel :deep(.n-card-content) {
  padding: 0 20px 20px !important;
}
@media (max-width: 640px) {
  .records-hero {
    align-items: flex-start;
    flex-direction: column;
  }
  .records-count {
    width: 100%;
  }
}
</style>
