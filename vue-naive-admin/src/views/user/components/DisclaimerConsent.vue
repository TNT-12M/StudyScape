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
import { onBeforeUnmount, ref, watch } from 'vue'
import { platformApi } from '@/api/platform'
import { usePlatformStore, useSessionStore } from '@/store'

const session = useSessionStore()
const platform = usePlatformStore()
const show = ref(false)
const text = ref('')
const version = ref('v1')
const checked = ref(false)
const saving = ref(false)

async function load(userId) {
  if (!userId) {
    show.value = false
    return
  }
  await platform.ensureConsent()
  if (platform.consentData) {
    version.value = platform.consentData.version || 'v1'
    text.value = platform.consentData.text || ''
  }
  checked.value = false
  show.value = platform.consentPending
}

async function agree() {
  saving.value = true
  try {
    await platformApi.consentAgree(version.value)
    platform.consentPending = false
    platform.consentChecked = true
    if (platform.consentData)
      platform.consentData = { ...platform.consentData, agreed: true }
    show.value = false
    $message.success('已记录同意')
  }
  catch (error) { $message.error(error.message || '保存失败，请稍后重试') }
  finally { saving.value = false }
}

// 登录后不要和首屏关键请求同时抢通道：延后到首帧后再检查免责声明状态
let loadTimer = 0
watch(() => session.user?.id, (id) => {
  if (loadTimer)
    clearTimeout(loadTimer)
  if (!id) {
    show.value = false
    return
  }
  loadTimer = window.setTimeout(() => {
    load(id)
  }, 650)
}, { immediate: true })
onBeforeUnmount(() => {
  if (loadTimer)
    clearTimeout(loadTimer)
})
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
