<template>
  <!-- 作答完成后展示完整选项：正确项标绿，选错的项标红 -->
  <div v-if="options.length" class="review-options">
    <div
      v-for="option in options"
      :key="option.value"
      class="review-option"
      :class="optionClass(option.value)"
    >
      <span v-if="option.letter" class="option-letter">{{ option.letter }}.</span>
      <span class="option-text" v-html="option.html" />
      <span class="option-state">
        <n-tag v-if="isCorrectOption(option.value)" size="tiny" type="success">
          正确答案
        </n-tag>
        <n-tag
          v-else-if="isSelectedOption(option.value)"
          size="tiny"
          type="error"
        >
          你的选择
        </n-tag>
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { optionLetter as letter } from '@/utils/format'
import { isMultipleQuestion, normalizeAnswer, renderOption } from './question-utils'

const props = defineProps({
  question: { type: Object, required: true },
})

function normalizedOptionValues(question, value) {
  const normalized = normalizeAnswer(question, value)
  const list = Array.isArray(normalized) ? normalized : [normalized]
  // 多选题答案偶尔以 "AC" 这种紧凑字符串保存，拆成单个选项便于比对
  if (
    isMultipleQuestion(question)
    && list.length === 1
    && typeof list[0] === 'string'
    && /^[a-z]{2,}$/i.test(list[0].trim())
  ) {
    return list[0].trim().toUpperCase().split('')
  }
  return list
    .map(item => String(item ?? '').trim().toUpperCase())
    .filter(Boolean)
}

// 单选/多选渲染题库原始选项，判断题固定为对/错两项；填空、简答无选项
const options = computed(() => {
  const question = props.question
  if (!question)
    return []
  if (question.question_type === 'single' || isMultipleQuestion(question)) {
    const raw = Array.isArray(question.options) ? question.options : []
    return raw.map((option, optionIndex) => ({
      value: letter(optionIndex),
      letter: letter(optionIndex),
      html: renderOption(option),
    }))
  }
  if (question.question_type === 'judge') {
    return [
      { value: 'T', letter: '', html: '对（T）' },
      { value: 'F', letter: '', html: '错（F）' },
    ]
  }
  return []
})
const selectedValues = computed(() =>
  normalizedOptionValues(props.question, props.question?.student_answer),
)
const correctValues = computed(() =>
  normalizedOptionValues(props.question, props.question?.correct_answer),
)
function isSelectedOption(value) {
  return selectedValues.value.includes(value)
}
function isCorrectOption(value) {
  return correctValues.value.includes(value)
}
function optionClass(value) {
  return {
    'is-correct': isCorrectOption(value),
    'is-wrong': isSelectedOption(value) && !isCorrectOption(value),
  }
}
</script>

<style scoped>
.review-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 12px 0;
}
.review-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.review-option.is-correct {
  border-color: rgba(24, 160, 88, 0.55);
  background: rgba(24, 160, 88, 0.1);
}
.review-option.is-wrong {
  border-color: rgba(208, 48, 80, 0.55);
  background: rgba(208, 48, 80, 0.08);
}
.option-letter {
  margin-right: 2px;
  font-weight: 600;
}
.option-text {
  flex: 1;
  min-width: 0;
}
.option-text :deep(img) {
  max-width: 100%;
  max-height: 320px;
  object-fit: contain;
  vertical-align: middle;
}
.option-state {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}
</style>
