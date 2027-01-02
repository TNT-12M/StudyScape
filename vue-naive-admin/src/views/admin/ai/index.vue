<template>
  <AppPage>
    <n-space vertical size="large">
      <n-grid :cols="2" :x-gap="12" responsive="screen" item-responsive>
        <n-gi span="2 s:1">
          <n-card size="small">
            <n-statistic label="今日输出 token" :value="stats.outputTokens" suffix="token" />
          </n-card>
        </n-gi>
        <n-gi span="2 s:1">
          <n-card size="small">
            <n-statistic label="今日答疑用户数" :value="stats.userCount" suffix="人" />
          </n-card>
        </n-gi>
      </n-grid>

      <n-card title="AI 服务配置" segmented>
        <n-spin :show="loading">
          <n-form label-placement="left" label-width="120" class="config-form">
            <n-form-item label="API Base URL">
              <n-input v-model:value="form.base_url" clearable placeholder="https://example.com/v1" />
            </n-form-item>
            <n-form-item label="API Key">
              <div class="key-field">
                <n-input
                  v-model:value="form.api_key"
                  type="password"
                  show-password-on="click"
                  placeholder="留空则保留当前 API Key"
                />
                <n-tag :type="keyConfigured ? 'success' : 'warning'" size="small">
                  {{ keyConfigured ? `已配置${maskedKey ? `（${maskedKey}）` : ''}` : '未配置' }}
                </n-tag>
              </div>
            </n-form-item>
            <n-form-item label="模型">
              <div class="model-field">
                <n-select
                  v-model:value="form.model"
                  :options="modelOptions"
                  filterable
                  tag
                  clearable
                  placeholder="请获取模型列表后选择"
                />
                <n-button :loading="modelsLoading" @click="loadModels">
                  获取模型列表
                </n-button>
              </div>
            </n-form-item>
            <n-form-item label="AI 功能开关">
              <n-switch v-model:value="form.enabled" />
            </n-form-item>
            <n-form-item label="深入答题需要 VIP">
              <n-switch v-model:value="form.vip_required" />
            </n-form-item>
            <n-form-item label="普通用户每日输出 token">
              <n-input-number v-model:value="form.user_daily_tokens" :min="1" :max="100000" />
            </n-form-item>
            <n-form-item label="VIP 每日输出 token">
              <n-input-number v-model:value="form.vip_daily_tokens" :min="1" :max="100000" />
            </n-form-item>
          </n-form>
          <n-space justify="end">
            <n-button type="primary" :loading="saving" @click="save">
              保存配置
            </n-button>
          </n-space>
        </n-spin>
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { phpAdminAiApi } from '@/api/php-modules'

const message = window.$message
const loading = ref(false)
const saving = ref(false)
const modelsLoading = ref(false)
const keyConfigured = ref(false)
const maskedKey = ref('')
const modelOptions = ref([])
const form = reactive({
  base_url: '',
  api_key: '',
  model: '',
  enabled: true,
  vip_required: true,
  user_daily_tokens: 500,
  vip_daily_tokens: 1000,
})
const stats = reactive({
  answerCount: 0,
  outputTokens: 0,
  userCount: 0,
})

function payloadData(result) {
  return result?.data || result || {}
}

function normalizeModels(data) {
  const source = Array.isArray(data) ? data : data.models || data.items || data.data || []
  if (!Array.isArray(source))
    return []
  return source
    .map(item => typeof item === 'string' ? item : item.id || item.name || item.model)
    .filter(Boolean)
    .map(value => ({ label: String(value), value: String(value) }))
}

async function load() {
  loading.value = true
  try {
    const data = payloadData(await phpAdminAiApi.get())
    const config = data.config || data
    const usage = data.stats || data.today_stats || data.usage || {}
    const keyStatus = data.api_key || config.api_key
    const safeKeyStatus = typeof keyStatus === 'object' && keyStatus ? keyStatus : {}
    form.base_url = String(config.base_url || config.api_base_url || '')
    form.model = String(config.model || '')
    form.enabled = Boolean(Number(config.enabled ?? 1))
    form.vip_required = Boolean(Number(config.vip_required ?? 1))
    form.user_daily_tokens = Number(config.user_daily_tokens || 500)
    form.vip_daily_tokens = Number(config.vip_daily_tokens || 1000)
    form.api_key = ''
    keyConfigured.value = Boolean(config.configured ?? config.api_key_configured ?? config.has_api_key ?? config.api_key_set ?? safeKeyStatus.configured ?? config.api_key_masked ?? config.masked_api_key)
    maskedKey.value = String(config.api_key_masked || config.masked_api_key || config.api_key_hint || safeKeyStatus.masked || safeKeyStatus.hint || '')
    stats.answerCount = Number(usage.answer_count ?? usage.request_count ?? usage.used_count ?? usage.today_usage_count ?? data.today_success_count ?? data.today_answer_count ?? data.today_usage_count ?? data.today_count ?? 0)
    stats.outputTokens = Number(usage.output_tokens ?? data.today_output_tokens ?? 0)
    stats.userCount = Number(usage.user_count ?? usage.users ?? usage.today_user_count ?? data.today_user_count ?? data.today_users ?? 0)
    if (form.model)
      modelOptions.value = [{ label: form.model, value: form.model }]
  }
  catch (error) {
    message.error(error.message || 'AI 配置加载失败')
  }
  finally {
    loading.value = false
  }
}

async function loadModels() {
  if (!form.base_url.trim()) {
    message.warning('请先填写 API Base URL')
    return
  }
  modelsLoading.value = true
  try {
    const data = payloadData(await phpAdminAiApi.fetchModels({
      base_url: form.base_url.trim(),
      api_key: form.api_key,
    }))
    modelOptions.value = normalizeModels(data)
    if (!modelOptions.value.length) {
      message.warning('接口未返回可用模型')
      return
    }
    message.success(`已获取 ${modelOptions.value.length} 个模型，请手动选择`)
  }
  catch (error) {
    message.error(error.message || '模型列表获取失败')
  }
  finally {
    modelsLoading.value = false
  }
}

async function save() {
  if (!form.base_url.trim()) {
    message.warning('请填写 API Base URL')
    return
  }
  if (!form.model) {
    message.warning('请选择模型')
    return
  }
  saving.value = true
  try {
    await phpAdminAiApi.save({
      base_url: form.base_url.trim(),
      api_key: form.api_key,
      model: form.model,
      enabled: form.enabled ? 1 : 0,
      vip_required: form.vip_required ? 1 : 0,
      user_daily_tokens: form.user_daily_tokens,
      vip_daily_tokens: form.vip_daily_tokens,
    })
    message.success('AI 配置已保存')
    await load()
  }
  catch (error) {
    message.error(error.message || 'AI 配置保存失败')
  }
  finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.config-form {
  max-width: 800px;
}
.key-field,
.model-field {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
}
.key-field .n-input,
.model-field .n-select {
  flex: 1;
  min-width: 0;
}
.key-field .n-tag,
.model-field .n-button {
  flex-shrink: 0;
}
@media (max-width: 600px) {
  .key-field,
  .model-field {
    align-items: stretch;
    flex-direction: column;
  }
  .key-field .n-tag {
    align-self: flex-start;
  }
}
</style>
