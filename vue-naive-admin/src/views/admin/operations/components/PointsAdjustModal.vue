<template>
  <n-modal
    :show="show"
    preset="card"
    title="调整积分"
    style="width: min(520px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-alert v-if="user" type="default" :show-icon="false" style="margin-bottom: 12px">
      {{ user.nickname || user.username }}（#{{ user.id }}）当前积分 {{ user.points }}
    </n-alert>
    <n-form label-placement="left" label-width="90">
      <n-form-item label="变更值">
        <n-input-number v-model:value="delta" style="width: 100%" placeholder="正数增加，负数扣减" />
      </n-form-item>
      <n-form-item label="原因">
        <n-input v-model:value="reason" maxlength="100" show-count placeholder="会写入积分流水并通知用户" />
      </n-form-item>
    </n-form>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">
          取消
        </NButton>
        <NButton type="primary" :loading="saving" @click="submit">
          确定调整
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
const delta = ref(10)
const reason = ref('')
const saving = ref(false)

function open(row) {
  user.value = row
  delta.value = 10
  reason.value = ''
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function submit() {
  if (!user.value)
    return
  const d = Number(delta.value)
  if (!Number.isFinite(d) || d === 0) {
    $message.warning('积分变更不能为 0')
    return
  }
  if (!reason.value.trim()) {
    $message.warning('请填写调整原因')
    return
  }
  saving.value = true
  try {
    await platformApi.adminPointsAdjust({ user_id: user.value.id, delta: d, reason: reason.value.trim() })
    $message.success('积分已调整')
    close()
    emit('done')
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { saving.value = false }
}

defineExpose({ open })
</script>
