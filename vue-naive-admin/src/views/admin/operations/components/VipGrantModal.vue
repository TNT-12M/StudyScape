<template>
  <n-modal
    :show="show"
    preset="card"
    title="VIP 发放 / 收回"
    style="width: min(520px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-alert v-if="user" :type="user.vip?.active ? 'success' : 'default'" :show-icon="false" style="margin-bottom: 12px">
      {{ user.nickname || user.username }}（#{{ user.id }}）
      {{ user.vip?.active ? `VIP 生效中，到期 ${user.vip.expires_at || '-'}（剩 ${user.vip.days_left ?? 0} 天）` : '当前不是 VIP' }}
    </n-alert>
    <n-form label-placement="left" label-width="90">
      <n-form-item label="发放天数">
        <n-input-number v-model:value="days" :min="1" :max="3650" style="width: 100%" />
      </n-form-item>
      <n-form-item label="备注">
        <n-input v-model:value="note" maxlength="200" placeholder="可选，写入 VIP 流水" />
      </n-form-item>
    </n-form>
    <template #footer>
      <NSpace justify="space-between" style="width: 100%">
        <div>
          <n-popconfirm v-if="user?.vip?.active" @positive-click="submitRevoke">
            <template #trigger>
              <NButton type="error" ghost :loading="revoking">
                收回 VIP
              </NButton>
            </template>
            确定收回该用户的 VIP 权益？备注会一起写入流水。
          </n-popconfirm>
        </div>
        <NSpace>
          <NButton @click="close">
            取消
          </NButton>
          <NButton type="primary" :loading="saving" @click="submitGrant">
            发放
          </NButton>
        </NSpace>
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
const days = ref(30)
const note = ref('')
const saving = ref(false)
const revoking = ref(false)

function open(row) {
  user.value = row
  days.value = 30
  note.value = ''
  saving.value = false
  revoking.value = false
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function submitGrant() {
  if (!user.value)
    return
  const d = Number(days.value)
  if (!Number.isFinite(d) || d < 1) {
    $message.warning('发放天数至少为 1 天')
    return
  }
  saving.value = true
  try {
    await platformApi.adminVipGrant({ user_id: user.value.id, days: d, note: note.value.trim() })
    $message.success(`已发放 ${d} 天 VIP`)
    close()
    emit('done')
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { saving.value = false }
}

async function submitRevoke() {
  if (!user.value)
    return
  revoking.value = true
  try {
    await platformApi.adminVipRevoke({ user_id: user.value.id, note: note.value.trim() })
    $message.success('VIP 已收回')
    close()
    emit('done')
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { revoking.value = false }
}

defineExpose({ open })
</script>
