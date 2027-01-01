<template>
  <n-card class="knowledge-question" :bordered="true">
    <template #header>
      <div class="question-head">
        <span class="question-index">练习 {{ index + 1 }}</span>
        <n-space size="small" align="center">
          <n-tag size="small" type="info">
            {{ questionTypeLabel(question.question_type) }}
          </n-tag>
          <n-tag v-if="points" size="small" type="warning">
            {{ points }} 分
          </n-tag>
          <n-tag v-if="question.display_id" size="small" :bordered="false">
            {{ question.display_id }}
          </n-tag>
        </n-space>
      </div>
    </template>

    <div class="question-content" v-html="questionContent" />

    <template v-if="showInput">
      <div class="answer-area">
        <n-radio-group v-if="question.question_type === 'single'" :value="answer" @update:value="value => update(value)">
          <n-space vertical>
            <n-radio v-for="(option, optionIndex) in question.options || []" :key="optionIndex" :value="letter(optionIndex)">
              <span class="option-letter">{{ letter(optionIndex) }}.</span>
              <span v-html="renderOption(option)" />
            </n-radio>
          </n-space>
        </n-radio-group>
        <n-checkbox-group v-else-if="isMultipleQuestion(question)" :value="Array.isArray(answer) ? answer : []" @update:value="value => update([...value].sort())">
          <n-space vertical>
            <n-checkbox v-for="(option, optionIndex) in question.options || []" :key="optionIndex" :value="letter(optionIndex)">
              <span class="option-letter">{{ letter(optionIndex) }}.</span>
              <span v-html="renderOption(option)" />
            </n-checkbox>
          </n-space>
        </n-checkbox-group>
        <n-radio-group v-else-if="question.question_type === 'judge'" :value="answer" @update:value="value => update(value)">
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
            @update:value="value => updateBlank(blankIndex, value)"
          />
        </n-space>
        <n-input v-else-if="question.question_type === 'fill'" :value="typeof answer === 'string' ? answer : ''" placeholder="请输入答案" @update:value="update" />
        <n-input v-else type="textarea" :rows="4" :value="typeof answer === 'string' ? answer : ''" placeholder="请输入答案" @update:value="update" />
      </div>
      <div class="question-actions">
        <n-text depth="3" class="question-hint">
          提交后可查看参考答案与解析
        </n-text>
        <n-button type="primary" :loading="submitting" :disabled="!answerFilled" @click="submitAnswer">
          提交答案
        </n-button>
      </div>
    </template>

    <template v-else>
      <n-alert :type="resultType" :show-icon="true" class="result-alert">
        <template #header>
          {{ resultTitle }}
        </template>
        <span v-if="question.is_correct === null" class="muted">该题为开放题，请对照参考答案自查。</span>
      </n-alert>
      <!-- 作答完成后仍展示完整选项，方便对照解析复盘 -->
      <ReviewOptions :question="question" />
      <div class="review-row">
        <b>你的答案：</b><span v-html="renderAnswer(question, question.student_answer)" />
      </div>
      <div class="review-row">
        <b>参考答案：</b><span v-html="renderAnswer(question, question.correct_answer)" />
      </div>
      <div v-if="question.explanation" class="explanation-row">
        <div class="review-label">
          解析
        </div>
        <div class="rich-text" v-html="renderRichText(question.explanation)" />
      </div>
      <div class="question-actions">
        <n-button v-if="question.is_correct === 0" size="small" type="warning" :loading="adding" :disabled="added" @click="addToWrongBook">
          {{ added ? '已加入错题本' : '加入错题本' }}
        </n-button>
        <n-button size="small" quaternary @click="startRetry">
          再练一次
        </n-button>
      </div>
    </template>
  </n-card>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { phpWrongBookApi } from '@/api/php-modules'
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
  renderRichText,
} from '@/views/user/components/question-utils'
import ReviewOptions from '@/views/user/components/ReviewOptions.vue'

const props = defineProps({
  question: { type: Object, required: true },
  index: { type: Number, default: 0 },
  submitting: { type: Boolean, default: false },
})
const emit = defineEmits(['submit'])

const answer = ref('')
const retrying = ref(false)
const points = computed(() => Number(props.question.points || 0))
const questionContent = computed(() => renderQuestionContent(props.question))
const hasResult = computed(() => Object.hasOwn(props.question, 'correct_answer'))
const showInput = computed(() => !hasResult.value || retrying.value)
const answerFilled = computed(() => answerIsFilled(props.question, { [props.question.id]: answer.value }))
const resultType = computed(() => {
  if (props.question.is_correct === 1)
    return 'success'
  if (props.question.is_correct === 0)
    return 'error'
  return 'info'
})
const resultTitle = computed(() => {
  if (props.question.is_correct === 1)
    return '回答正确'
  if (props.question.is_correct === 0)
    return '回答错误，看看解析吧'
  return '已提交'
})

watch(
  () => [props.question.id, props.question.student_answer],
  () => {
    answer.value = normalizeAnswer(props.question, props.question.student_answer)
  },
  { immediate: true },
)

watch(
  () => props.submitting,
  (now, before) => {
    if (before === true && now === false && hasResult.value)
      retrying.value = false
  },
)

function update(value) {
  answer.value = value
}

function updateBlank(index, value) {
  const values = normalizeAnswer(props.question, answer.value)
  values[index] = value
  answer.value = values
}

function submitAnswer() {
  if (!answerFilled.value) {
    window.$message?.warning('请先作答')
    return
  }
  emit('submit', { answer: answer.value, retrying: retrying.value })
}

function startRetry() {
  retrying.value = true
}

const adding = ref(false)
const added = ref(false)
async function addToWrongBook() {
  adding.value = true
  try {
    await phpWrongBookApi.add({
      question_id: props.question.id,
      knowledge_id: props.question.knowledge_id || props.question.knowledge_point_id || 0,
      source: 'knowledge',
      student_answer: typeof props.question.student_answer === 'string' ? props.question.student_answer : JSON.stringify(props.question.student_answer ?? ''),
    })
    added.value = true
    window.$message?.success('已加入错题本')
  }
  catch (err) {
    window.$message?.error(err.message || '加入失败')
  }
  finally {
    adding.value = false
  }
}
</script>

<style scoped>
.knowledge-question {
  margin-bottom: 16px;
}
.question-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.question-index {
  font-weight: 650;
  font-size: 15px;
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
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
.answer-area {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.option-letter {
  margin-right: 6px;
  font-weight: 600;
}
.question-actions {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--n-divider-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.question-hint {
  font-size: 12px;
}
.result-alert {
  margin-bottom: 12px;
}
.review-row {
  padding: 10px 12px;
  margin-top: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow-wrap: anywhere;
}
.review-row :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
  vertical-align: middle;
}
.explanation-row {
  padding: 12px;
  margin-top: 10px;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  background: var(--n-color-embedded);
}
.review-label {
  font-weight: 600;
  margin-bottom: 6px;
}
.rich-text {
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.rich-text :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
}
.muted {
  color: var(--app-text-3);
}
</style>
