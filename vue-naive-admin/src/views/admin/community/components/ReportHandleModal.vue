<template>
  <n-modal
    :show="show"
    preset="card"
    :title="handleRow ? `处理举报 #${handleRow.id}` : '处理举报'"
    style="width: min(620px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <div v-if="handleRow">
      <n-descriptions bordered :column="1" size="small" label-placement="left">
        <n-descriptions-item label="举报人">
          {{ handleRow.reporter_name || `用户 ${handleRow.reporter_id}` }}
        </n-descriptions-item>
        <n-descriptions-item label="举报目标">
          {{ targetTypeLabel(handleRow.target_type) }} #{{ handleRow.target_id }}
        </n-descriptions-item>
        <n-descriptions-item label="举报原因">
          {{ reasonLabel(handleRow.reason) }}
        </n-descriptions-item>
        <n-descriptions-item label="补充说明">
          {{ handleRow.detail || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="目标摘要">
          <template v-if="handleRow.target">
            <NTag
              size="small"
              :type="statusTagType(handleRow.target.status)"
              :bordered="false"
              style="margin-right: 6px"
            >
              {{ statusLabel(handleRow.target.status) }}
            </NTag>
            <span>{{ handleRow.target.excerpt || '（无摘要）' }}</span>
          </template>
          <span v-else class="detail-meta">目标不存在或已删除</span>
        </n-descriptions-item>
        <n-descriptions-item label="举报时间">
          {{ handleRow.created_at }}
        </n-descriptions-item>
        <n-descriptions-item v-if="handleRow.handled_at" label="处理时间">
          {{ handleRow.handled_at }}
        </n-descriptions-item>
        <n-descriptions-item v-if="handleRow.resolution_note" label="处理备注">
          {{ handleRow.resolution_note }}
        </n-descriptions-item>
      </n-descriptions>

      <template v-if="handleRow.status === 'open'">
        <n-form label-placement="top" style="margin-top: 16px">
          <n-form-item label="处理方式" required>
            <n-radio-group v-model:value="handleForm.decision">
              <n-space vertical :size="6">
                <n-radio value="dismiss">
                  驳回举报（目标内容保持不变）
                </n-radio>
                <n-radio value="resolve">
                  已处理（仅标记举报为已处理）
                </n-radio>
                <n-radio value="hide_target">
                  隐藏目标内容
                </n-radio>
                <n-radio value="delete_target">
                  删除目标内容
                </n-radio>
              </n-space>
            </n-radio-group>
          </n-form-item>
          <n-form-item label="处理备注">
            <n-input
              v-model:value="handleForm.note"
              type="textarea"
              :rows="3"
              maxlength="200"
              show-count
              placeholder="可选：说明处理依据，会记录在举报记录中"
            />
          </n-form-item>
        </n-form>
        <n-alert v-if="handleForm.decision === 'delete_target'" type="warning" :show-icon="false">
          删除后目标内容不可恢复，请确认后再提交。
        </n-alert>
      </template>
      <n-alert v-else type="info" :show-icon="false" style="margin-top: 16px">
        该举报已处理，仅可查看记录。
      </n-alert>
    </div>
    <template #footer>
      <n-space justify="end">
        <NButton @click="close">
          关闭
        </NButton>
        <NButton
          v-if="handleRow && handleRow.status === 'open'"
          type="primary"
          :loading="handling"
          @click="submitHandle"
        >
          提交处理
        </NButton>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup>
import { NButton, NTag } from 'naive-ui'
import { reactive, ref } from 'vue'
import { communityApi } from '@/api/community'
import { reasonLabel, statusLabel, statusTagType, targetTypeLabel } from '../meta'

defineProps({ show: Boolean })
const emit = defineEmits(['update:show', 'done'])

const handleRow = ref(null)
const handling = ref(false)
const handleForm = reactive({ decision: 'resolve', note: '' })

function open(row) {
  handleRow.value = row
  handleForm.decision = 'resolve'
  handleForm.note = ''
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function submitHandle() {
  const row = handleRow.value
  if (!row)
    return
  handling.value = true
  try {
    await communityApi.adminReportHandle({
      id: row.id,
      decision: handleForm.decision,
      note: handleForm.note.trim(),
    })
    $message.success('举报已处理')
    close()
    emit('done', handleForm.decision)
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    handling.value = false
  }
}

defineExpose({ open })
</script>

<style scoped>
.detail-meta {
  font-size: 12px;
  color: var(--app-text-3);
}
</style>
