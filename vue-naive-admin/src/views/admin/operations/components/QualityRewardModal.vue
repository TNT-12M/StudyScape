<template>
  <n-modal
    :show="show"
    preset="card"
    title="质量问题反馈奖励"
    style="width: min(520px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-alert v-if="user" type="success" :show-icon="false" style="margin-bottom: 12px">
      {{ user.nickname || user.username }}（#{{ user.id }}）
      将按后台配置发放反馈奖励积分，并写入贡献流水。
    </n-alert>
    <n-form label-placement="left" label-width="90">
      <n-form-item label="反馈说明">
        <n-input v-model:value="note" maxlength="200" show-count placeholder="例如：指出题目答案错误并给出依据" />
      </n-form-item>
    </n-form>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">
          取消
        </NButton>
        <NButton type="primary" :loading="saving" @click="submit">
          发放奖励
        </NButton>
      </NSpace>
    </template>
  </n-modal>
</template>

<script setup>
import { NButton, NSpace } from 'naive-ui'
import { ref } from 'vue'
import { platformApi } from '@/api/platform'

defineProps({ show: Boolean })
const emit = defineEmits(['update:show', 'done'])

const user = ref(null)
const note = ref('')
const saving = ref(false)

function open(row) {
  user.value = row
  note.value = ''
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function submit() {
  if (!user.value)
    return
  saving.value = true
  try {
    const res = await platformApi.adminQualityReward({ user_id: user.value.id, note: note.value.trim() })
    $message.success(res.message || '奖励已发放')
    close()
    emit('done')
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { saving.value = false }
}

defineExpose({ open })
</script>
