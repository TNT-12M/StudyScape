<template>
  <n-modal
    :show="show"
    preset="card"
    :title="form.id ? '编辑教材单元' : '新建教材单元'"
    style="width: min(620px, 94vw)"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <n-form label-placement="top">
      <n-grid :cols="2" :x-gap="16">
        <n-form-item-gi label="科目" required>
          <n-select v-model:value="form.subject" :options="subjectOptions" filterable tag placeholder="选择或输入科目" />
        </n-form-item-gi>
        <n-form-item-gi label="学段" required>
          <n-select v-model:value="form.education_level" :options="levelOptions" />
        </n-form-item-gi>
        <n-form-item-gi label="教材版本" required>
          <n-input v-model:value="form.textbook_version" placeholder="如：人教版" />
        </n-form-item-gi>
        <n-form-item-gi label="册">
          <n-input v-model:value="form.volume" placeholder="如：上册" />
        </n-form-item-gi>
        <n-form-item-gi label="单元">
          <n-input v-model:value="form.unit" placeholder="如：第一单元" />
        </n-form-item-gi>
        <n-form-item-gi label="章节">
          <n-input v-model:value="form.chapter" placeholder="如：有理数" />
        </n-form-item-gi>
        <n-form-item-gi label="排序">
          <n-input-number v-model:value="form.sort_order" :min="0" :max="100000" style="width: 100%" />
        </n-form-item-gi>
      </n-grid>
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
  levelOptions: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:show', 'done'])

const form = reactive({
  id: null,
  subject: '',
  education_level: 'junior',
  textbook_version: '',
  volume: '',
  unit: '',
  chapter: '',
  sort_order: 0,
})
const saving = ref(false)

function open(row, defaults = {}) {
  Object.assign(form, {
    id: row?.id ?? null,
    subject: row?.subject ?? defaults.subject ?? '',
    education_level: row?.education_level ?? defaults.education_level ?? 'junior',
    textbook_version: row?.textbook_version ?? defaults.textbook_version ?? '',
    volume: row?.volume || '',
    unit: row?.unit || '',
    chapter: row?.chapter || '',
    sort_order: Number(row?.sort_order) || 0,
  })
  emit('update:show', true)
}

function close() {
  emit('update:show', false)
}

async function save() {
  const subject = (form.subject || '').trim()
  const version = (form.textbook_version || '').trim()
  if (!subject || !version) {
    $message.warning('科目和教材版本不能为空')
    return
  }
  saving.value = true
  try {
    const payload = {
      subject,
      education_level: form.education_level,
      textbook_version: version,
      volume: form.volume,
      unit: form.unit,
      chapter: form.chapter,
      sort_order: Number(form.sort_order) || 0,
    }
    if (form.id)
      payload.id = form.id
    await platformApi.adminTextbookUnitSave(payload)
    $message.success('教材单元已保存')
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
