<template>
  <n-modal
    v-model:show="show"
    preset="card"
    title="免责声明与使用条款"
    style="width: min(560px, 94vw)"
    :mask-closable="false"
    :closable="false"
  >
    <div class="consent-text">
      {{ text }}
    </div>
    <n-checkbox v-model:checked="checked">
      我已阅读并同意上述声明（版本 {{ version }}）
    </n-checkbox>
    <template #footer>
      <n-space justify="end">
        <n-button type="primary" :disabled="!checked" :loading="saving" @click="agree">
          同意并继续
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup>
import { ref, watch } from 'vue'
import { platformApi } from '@/api/platform'
import { useSessionStore } from '@/store'

const session = useSessionStore()
const show = ref(false)
const text = ref('')
const version = ref('v1')
const checked = ref(false)
const saving = ref(false)
let loadedFor = ''

async function load(userId) {
  const key = String(userId || '')
  if (!key || loadedFor === key)
    return
  loadedFor = key
  try {
    const result = await platformApi.consentStatus()
    version.value = result.data?.version || 'v1'
    text.value = result.data?.text || ''
    checked.value = false
    show.value = !result.data?.agreed
  }
  catch { /* 未登录或网络失败时静默，不打断使用 */ }
}

async function agree() {
  saving.value = true
  try {
    await platformApi.consentAgree(version.value)
    show.value = false
    $message.success('已记录同意')
  }
  catch (error) { $message.error(error.message || '保存失败，请稍后重试') }
  finally { saving.value = false }
}

watch(() => session.user?.id, (id) => {
  if (id)
    load(id)
  else
    show.value = false
}, { immediate: true })
</script>

<style scoped>
.consent-text {
  max-height: 46vh;
  overflow-y: auto;
  line-height: 1.9;
  font-size: 13.5px;
  white-space: pre-wrap;
  margin-bottom: 16px;
  padding-right: 6px;
}
</style>
