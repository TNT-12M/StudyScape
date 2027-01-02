import { ref } from 'vue'

const currentQuestion = ref(null)

function cloneQuestion(question) {
  if (!question || !Number(question.id))
    return null
  try {
    return JSON.parse(JSON.stringify(question))
  }
  catch {
    return { ...question }
  }
}

export function setCurrentQuestion(question) {
  currentQuestion.value = cloneQuestion(question)
}

export function clearCurrentQuestion(questionId = 0) {
  if (!questionId || Number(currentQuestion.value?.id) === Number(questionId))
    currentQuestion.value = null
}

export function useCurrentQuestion() {
  return currentQuestion
}
