<template>
  <n-card class="question-card" :bordered="true">
    <template #header>
      <div class="question-header">
        <span class="qnum-label">第 {{ index + 1 }} 题</span>
        <button
          v-if="question.display_id || question.id"
          type="button"
          class="qid-label"
          :title="`点击复制反馈编号，方便举报问题题目：${questionCode(question)}`"
          :aria-label="`复制题目编号 ${questionCode(question)}`"
          @click="copyDisplayId(question)"
        >
          {{ questionCode(question) }}
        </button>
        <n-space size="small">
          <n-button size="tiny" tertiary type="primary" @click="askAi">
            问 AI
          </n-button>
          <n-tag size="small" type="info">
            {{ questionTypeLabel(question.question_type) }}
          </n-tag>
          <n-tag v-if="points" size="small" type="warning">
            {{ points }} 分
          </n-tag>
        </n-space>
      </div>
    </template>
    <div class="question-content" v-html="renderQuestionContent(question)" />
    <div v-if="mode === 'answer'" class="answer-area">
      <n-radio-group
        v-if="question.question_type === 'single'"
        :value="answer"
        @update:value="(value) => update(value)"
      >
        <n-space vertical>
          <n-radio
            v-for="(option, optionIndex) in question.options || []"
            :key="optionIndex"
            :value="letter(optionIndex)"
          >
            <span class="option-letter">{{ letter(optionIndex) }}.</span>
            <span v-html="renderOption(option)" />
          </n-radio>
        </n-space>
      </n-radio-group>
      <n-checkbox-group
        v-else-if="isMultipleQuestion(question)"
        :value="Array.isArray(answer) ? answer : []"
        @update:value="(value) => update([...value].sort())"
      >
        <n-space vertical>
          <n-checkbox
            v-for="(option, optionIndex) in question.options || []"
            :key="optionIndex"
            :value="letter(optionIndex)"
          >
            <span class="option-letter">{{ letter(optionIndex) }}.</span>
            <span v-html="renderOption(option)" />
          </n-checkbox>
        </n-space>
      </n-checkbox-group>
      <n-radio-group
        v-else-if="question.question_type === 'judge'"
        :value="answer"
        @update:value="(value) => update(value)"
      >
        <n-space>
          <n-radio value="T">
            对（T）
          </n-radio>
          <n-radio value="F">
            错（F）
          </n-radio>
        </n-space>
      </n-radio-group>
      <n-space v-else-if="question.question_type === 'multi_fill'" vertical>
        <n-input
          v-for="(_, blankIndex) in blankCount(question)"
          :key="blankIndex"
          :value="Array.isArray(answer) ? answer[blankIndex] : ''"
          :placeholder="`第 ${blankIndex + 1} 空`"
          @update:value="(value) => updateBlank(blankIndex, value)"
        />
      </n-space>
      <n-input
        v-else-if="question.question_type === 'fill'"
        :value="typeof answer === 'string' ? answer : ''"
        placeholder="请输入答案"
        @update:value="update"
      />
      <n-input
        v-else
        type="textarea"
        :value="typeof answer === 'string' ? answer : ''"
        :rows="4"
        placeholder="请输入答案"
        @update:value="update"
      />
    </div>
    <template v-else>
      <!-- 自动判题徽章（如果有 auto_correct） -->
      <n-alert
        v-if="
          question.auto_correct !== null && question.auto_correct !== undefined
        "
        :type="question.auto_correct === 1 ? 'success' : 'error'"
        :show-icon="true"
        class="auto-grade-badge"
      >
        <template #header>
          <n-space align="center" size="small">
            <span>{{
              question.auto_correct === 1 ? "✅ 自动判正确" : "❌ 自动判错误"
            }}</span>
            <span v-if="question.auto_score !== null" class="muted">（得 {{ question.auto_score }} / {{ maxPoints }} 分）</span>
          </n-space>
        </template>
      </n-alert>

      <!-- 答题完成后仍展示完整选项：正确项标绿，选错的项标红 -->
      <ReviewOptions :question="question" />

      <n-alert
        v-if="
          !answerIsFilled(question, { [question.id]: question.student_answer })
        "
        type="warning"
        :show-icon="false"
        class="review-row"
      >
        未作答
      </n-alert>
      <div v-else class="review-row">
        <b>你的答案：</b><span v-html="renderAnswer(question, question.student_answer)" />
      </div>
      <div class="review-row">
        <b>参考答案：</b><span v-html="renderAnswer(question, question.correct_answer)" />
      </div>
      <!-- 系统已自动判分的客观题不再显示自评；只有主观题/无标准答案题才需要自评 -->
      <n-space v-if="canSelfGrade" align="center" class="grade-row">
        <span>自评：</span>
        <n-select
          v-model:value="grade.correct"
          clearable
          placeholder="未评"
          :options="gradeOptions"
        />
        <n-input-number
          v-model:value="grade.score"
          :min="0"
          :max="maxPoints"
          :step="0.5"
          placeholder="得分"
        />
        <span class="muted">/ {{ maxPoints }} 分</span>
      </n-space>
    </template>
  </n-card>
</template>

<script setup>
import { computed, reactive, watch } from 'vue'
import { setCurrentQuestion } from '@/components/ai-ball/current-question'
import { optionLetter as letter } from '@/utils/format'
import {
  answerIsFilled,
  blankCount,
  isMultipleQuestion,
  normalizeAnswer,
  questionTypeLabel,
  renderAnswer,
  renderOption,
  renderQuestionContent,
} from './question-utils'
import ReviewOptions from './ReviewOptions.vue'

const props = defineProps({
  question: { type: Object, required: true },
  index: { type: Number, default: 0 },
  answer: { type: [String, Array], default: '' },
  mode: { type: String, default: 'answer' },
  points: { type: [Number, String], default: 0 },
})
const emit = defineEmits(['update:answer', 'update:grade'])

const grade = reactive({
  correct: props.question.self_correct,
  score: props.question.self_score,
})
const gradeOptions = [
  { label: '正确', value: 1 },
  { label: '错误', value: 0 },
]
const canSelfGrade = computed(() => {
  const auto = props.question?.auto_correct
  return auto === null || auto === undefined
})
const maxPoints = computed(() =>
  Number(
    props.question.max_points || props.points || props.question.points || 1,
  ),
)

watch(
  () => [grade.correct, grade.score],
  () => {
    if (!canSelfGrade.value)
      return
    emit('update:grade', {
      question_id: props.question.id,
      self_correct: grade.correct ?? null,
      self_score: grade.score ?? null,
    })
  },
  { deep: true },
)
watch(
  () => [props.question.self_correct, props.question.self_score],
  ([correct, score]) => {
    grade.correct = correct
    grade.score = score
  },
)

function update(value) {
  emit('update:answer', value)
}
function questionCode(q) {
  return q.display_id || `Q${q.id}`
}

function copyDisplayId(q) {
  const id = questionCode(q)
  navigator.clipboard
    .writeText(id)
    .then(() => {
      const el = document.createElement('div')
      el.textContent = `编号 ${id} 已复制`
      Object.assign(el.style, {
        position: 'fixed',
        top: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,0.75)',
        color: '#fff',
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '13px',
        zIndex: '9999',
        pointerEvents: 'none',
      })
      document.body.appendChild(el)
      setTimeout(() => el.remove(), 1500)
    })
    .catch(() => {
      const ta = document.createElement('textarea')
      ta.value = id
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand('copy')
      }
      catch {}
      document.body.removeChild(ta)
    })
}

function askAi() {
  setCurrentQuestion(props.question)
  window.dispatchEvent(new CustomEvent('studyscape-ai-question', { detail: props.question }))
}
function updateBlank(index, value) {
  const values = normalizeAnswer(props.question, props.answer)
  values[index] = value
  update(values)
}
</script>

<style scoped>
.question-card {
  margin-bottom: 16px;
}
.question-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.qnum-label {
  font-weight: 600;
  font-size: 15px;
}
.qid-label {
  font-family: 'JetBrains Mono', Consolas, 'Courier New', monospace;
  font-size: 11px;
  line-height: 1.5;
  border: none;
  padding: 1px 6px;
  border-radius: 3px;
  background: var(--n-color-embedded, rgba(0, 0, 0, 0.04));
  color: var(--app-text-2, #555);
  cursor: pointer;
  user-select: none;
  transition: all 0.15s;
  margin-left: 4px;
}
.qid-label:hover {
  background: rgba(24, 160, 88, 0.12);
  color: #18a058;
}
.question-content {
  line-height: 1.8;
  margin-bottom: 18px;
  overflow-wrap: anywhere;
}
.question-content :deep(img),
.answer-area :deep(img) {
  max-width: 100%;
  max-height: 360px;
  object-fit: contain;
}
.question-content :deep(table),
.answer-area :deep(table) {
  max-width: 100%;
  overflow-x: auto;
  display: block;
}
.question-blank {
  display: inline-block;
  padding: 1px 8px;
  margin: 0 3px;
  color: rgb(var(--primary-color, 49, 108, 114));
  background: rgba(var(--primary-color, 49, 108, 114), 0.12);
  border-radius: 4px;
  font-size: 12px;
}
.option-letter {
  margin-right: 6px;
  font-weight: 600;
}
.review-row {
  padding: 10px 12px;
  margin-top: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.review-row :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
  vertical-align: middle;
}
.grade-row {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--n-divider-color);
}
.auto-grade-badge {
  margin-bottom: 12px;
}
.muted {
  color: var(--app-text-3);
}
/* 手机端：选项整行可点、高度 ≥ 36px，避免细小的单选圆点难以命中 */
@media (max-width: 767px) {
  .question-header {
    flex-wrap: wrap;
    gap: 6px 10px;
  }
  .question-content {
    line-height: 1.75;
    margin-bottom: 14px;
    font-size: 15px;
  }
  .answer-area :deep(.n-radio),
  .answer-area :deep(.n-checkbox) {
    min-height: 38px;
    padding: 6px 0;
    align-items: flex-start;
  }
  .answer-area :deep(.n-radio__label),
  .answer-area :deep(.n-checkbox__label) {
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.65;
    font-size: 15px;
  }
  .answer-area :deep(.n-radio__dot-wrapper),
  .answer-area :deep(.n-checkbox-box) {
    margin-top: 3px;
  }
  .grade-row :deep(.n-select) {
    flex: 1 1 100px;
    min-width: 100px;
  }
  .grade-row :deep(.n-input-number) {
    flex: 1 1 110px;
    min-width: 110px;
  }
}
</style>
