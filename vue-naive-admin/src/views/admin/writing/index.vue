<template>
  <AppPage>
    <NSpace vertical size="large">
      <n-card title="素材来源" segmented>
        <div class="mode-row">
          <n-radio-group v-model:value="mode" :disabled="modeSaving">
            <n-radio value="api">
              调用免费 API
            </n-radio>
            <n-radio value="manual">
              使用手动素材
            </n-radio>
          </n-radio-group>
          <NButton type="primary" :loading="modeSaving" @click="saveMode">
            保存
          </NButton>
        </div>
        <p class="mode-tip">
          选择「调用免费 API」时，首页展示在线名言接口内容；选择「使用手动素材」时，展示下方上传的中英文素材，并按日期自动轮换。
        </p>
      </n-card>

      <n-card title="手动素材" segmented>
        <template #header-extra>
          <NButton type="primary" @click="openCreate">
            新增素材
          </NButton>
        </template>
        <n-data-table
          :columns="columns"
          :data="items"
          :loading="loading"
          :pagination="false"
          :bordered="false"
          size="small"
        />
        <n-empty v-if="!loading && !items.length" description="暂无手动素材，点击右上角新增" />
      </n-card>
    </NSpace>

    <n-modal
      v-model:show="showEditor"
      preset="card"
      :title="form.id ? '编辑素材' : '新增素材'"
      style="width: min(640px, 94vw)"
    >
      <n-form label-placement="top">
        <n-form-item label="语言">
          <n-radio-group v-model:value="form.lang">
            <n-radio value="zh">
              中文
            </n-radio>
            <n-radio value="en">
              英文
            </n-radio>
          </n-radio-group>
        </n-form-item>
        <n-form-item :label="form.lang === 'en' ? '英文素材' : '中文素材'" required>
          <n-input
            v-model:value="form.content"
            type="textarea"
            :rows="4"
            maxlength="2000"
            show-count
            placeholder="一段纯文字即可，支持换行和 emoji 😊"
          />
        </n-form-item>
        <n-form-item v-if="form.lang === 'en'" label="中文译文">
          <n-input
            v-model:value="form.translation"
            type="textarea"
            :rows="2"
            maxlength="2000"
            placeholder="英文素材的中文翻译（可选）"
          />
        </n-form-item>
        <n-form-item label="出处 / 作者（可选）">
          <n-input v-model:value="form.author" maxlength="60" placeholder="例如：荷马" />
        </n-form-item>
        <n-form-item label="启用">
          <n-switch v-model:value="form.is_active" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showEditor = false">
            取消
          </NButton>
          <NButton type="primary" :loading="saving" @click="submit">
            保存
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NSpace, NTag } from 'naive-ui'
import { h, onMounted, reactive, ref } from 'vue'
import { phpWritingMaterialApi } from '@/api/php-modules'

const message = window.$message
const dialog = window.$dialog

const mode = ref('api')
const modeSaving = ref(false)
const items = ref([])
const loading = ref(false)
const saving = ref(false)
const showEditor = ref(false)
const form = reactive({ id: null, lang: 'zh', content: '', translation: '', author: '', is_active: true })

const columns = [
  {
    title: '语言',
    key: 'lang',
    width: 90,
    render: row => h(NTag, { size: 'small', type: row.lang === 'en' ? 'info' : 'success' }, { default: () => row.lang === 'en' ? '英文' : '中文' }),
  },
  {
    title: '内容',
    key: 'content',
    minWidth: 320,
    render: row => h('div', { class: 'material-content', title: row.content }, row.content),
  },
  {
    title: '译文',
    key: 'translation',
    width: 220,
    render: row => row.translation || '-',
  },
  { title: '出处', key: 'author', width: 110, render: row => row.author || '-' },
  {
    title: '状态',
    key: 'is_active',
    width: 80,
    render: row => h(NTag, { size: 'small', type: row.is_active ? 'success' : 'default' }, { default: () => row.is_active ? '启用' : '停用' }),
  },
  { title: '更新时间', key: 'updated_at', width: 170, render: row => row.updated_at || '-' },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, { size: 'small', onClick: () => openEdit(row) }, { default: () => '编辑' }),
        h(NButton, { size: 'small', type: 'error', onClick: () => handleDelete(row) }, { default: () => '删除' }),
      ],
    }),
  },
]

async function load() {
  loading.value = true
  try {
    const result = await phpWritingMaterialApi.adminList()
    const data = result.data || {}
    items.value = Array.isArray(data.items) ? data.items : []
    if (data.mode === 'manual' || data.mode === 'api')
      mode.value = data.mode
  }
  catch (error) {
    message.error(error.message || '加载失败')
  }
  finally {
    loading.value = false
  }
}

async function saveMode() {
  modeSaving.value = true
  try {
    await phpWritingMaterialApi.setMode(mode.value)
    message.success(mode.value === 'manual' ? '已切换为手动素材' : '已切换为调用 API')
  }
  catch (error) {
    message.error(error.message || '保存失败')
  }
  finally {
    modeSaving.value = false
  }
}

function openCreate() {
  Object.assign(form, { id: null, lang: 'zh', content: '', translation: '', author: '', is_active: true })
  showEditor.value = true
}

function openEdit(row) {
  Object.assign(form, {
    id: row.id,
    lang: row.lang,
    content: row.content,
    translation: row.translation || '',
    author: row.author || '',
    is_active: !!row.is_active,
  })
  showEditor.value = true
}

async function submit() {
  if (!form.content.trim()) {
    message.error('素材内容不能为空')
    return
  }
  saving.value = true
  try {
    await phpWritingMaterialApi.save({ ...form, is_active: form.is_active ? 1 : 0 })
    message.success(form.id ? '已保存' : '已添加')
    showEditor.value = false
    load()
  }
  catch (error) {
    message.error(error.message || '保存失败')
  }
  finally {
    saving.value = false
  }
}

function handleDelete(row) {
  dialog.warning({
    title: '确认删除',
    content: '删除后不可恢复，确定删除这条素材吗？',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await phpWritingMaterialApi.remove(row.id)
        message.success('已删除')
        load()
      }
      catch (error) {
        message.error(error.message || '删除失败')
      }
    },
  })
}

onMounted(load)
</script>

<style scoped>
.mode-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.mode-tip {
  margin: 12px 0 0;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.7;
}
.material-content {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
}
</style>
