<template>
  <n-modal
    :show="show"
    preset="card"
    :title="form.id ? '编辑标签' : '新建标签'"
    style="width: min(480px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-form label-placement="top">
      <n-form-item label="标签名称" required>
        <n-input v-model:value="form.name" maxlength="30" show-count placeholder="如：二次函数" />
      </n-form-item>
      <n-form-item label="科目">
        <n-select v-model:value="form.subject" :options="subjectOptions" filterable tag placeholder="选择或输入科目" />
      </n-form-item>
      <n-form-item label="类型">
        <n-select v-model:value="form.kind" :options="tagKindOptions" />
      </n-form-item>
    </n-form>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="close">
          取消
        </NButton>
        <NButton type="primary" :loading="saving" @click="save">
          保存
        </NButton>
      </NSpace>
    </template>
  </n-modal>
</template>

<script setup>
import { NButton, NSpace } from 'naive-ui'
import { reactive, ref } from 'vue'
import { platformApi } from '@/api/platform'

defineProps({
  show: Boolean,
  subjectOptions: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:show', 'done'])

const tagKindOptions = [
  { label: '知识点', value: 'knowledge' },
  { label: '题型', value: 'type' },
  { label: '考试', value: 'exam' },
]
const form = reactive({ id: null, name: '', subject: '', kind: 'knowledge' })
const saving = ref(false)

function open(row) {
  Object.assign(form, {
    id: row?.id ?? null,
    name: row?.name || '',
    subject: row?.subject || '',
    kind: row?.kind || 'knowledge',
  })
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function save() {
  if (!form.name.trim()) {
    $message.warning('请填写标签名')
    return
  }
  saving.value = true
  try {
    const payload = { name: form.name.trim(), subject: (form.subject || '').trim(), kind: form.kind }
    if (form.id)
      payload.id = form.id
    await platformApi.adminTagSave(payload)
    $message.success('标签已保存')
    close()
    emit('done')
  }
  catch (e) {
    $message.error(e.message || '请求失败')
  }
  finally {
    saving.value = false
  }
}

defineExpose({ open })
</script>
