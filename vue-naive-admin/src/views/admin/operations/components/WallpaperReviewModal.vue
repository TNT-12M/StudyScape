<template>
  <n-modal
    :show="show"
    preset="card"
    :title="status === 'approved' ? '通过壁纸投稿' : '驳回壁纸投稿'"
    style="width: min(520px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-alert v-if="row" :type="status === 'approved' ? 'success' : 'error'" :show-icon="false" style="margin-bottom: 12px">
      #{{ row.id }} · {{ row.display_name || row.filename }} · 投稿人 {{ row.username || row.user_id }}
    </n-alert>
    <n-form label-placement="left" label-width="80">
      <n-form-item :label="status === 'approved' ? '备注' : '驳回原因'">
        <n-input
          v-model:value="note"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 5 }"
          maxlength="200"
          show-count
          :placeholder="status === 'approved' ? '可选，会通知投稿人' : '请填写原因，会通知投稿人'"
        />
      </n-form-item>
    </n-form>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">
          取消
        </NButton>
        <NButton :type="status === 'approved' ? 'success' : 'error'" :loading="saving" @click="submit">
          {{ status === 'approved' ? '确认通过' : '确认驳回' }}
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

const row = ref(null)
const status = ref('approved')
const note = ref('')
const saving = ref(false)

function open(target, nextStatus) {
  row.value = target
  status.value = nextStatus
  note.value = nextStatus === 'rejected' ? (target.review_note || '') : ''
  saving.value = false
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function submit() {
  if (!row.value)
    return
  if (status.value === 'rejected' && !note.value.trim()) {
    $message.warning('驳回请填写原因')
    return
  }
  saving.value = true
  try {
    await platformApi.adminWallpaperReview({
      id: row.value.id,
      status: status.value,
      note: note.value.trim(),
    })
    $message.success(status.value === 'approved' ? '壁纸已通过' : '壁纸已驳回')
    close()
    emit('done')
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { saving.value = false }
}

defineExpose({ open })
</script>
