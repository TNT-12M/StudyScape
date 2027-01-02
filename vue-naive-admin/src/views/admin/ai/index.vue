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

      <n-alert v-if="!loading && !keyConfigured" type="warning" :show-icon="false">
        尚未配置 API Key，AI 答疑、悬浮球规划与模型列表暂时不可用。请在下方填写 API Key 并保存，无需登录服务器。
      </n-alert>

      <n-card title="AI 服务配置" segmented>
        <n-spin :show="loading">
          <n-form label-placement="left" label-width="140" class="config-form">
            <n-form-item label="API Base URL">
              <div class="field">
                <n-input
                  v-model:value="form.base_url"
                  clearable
                  :placeholder="`留空使用平台默认：${DEFAULT_BASE_URL}`"
                  @input="onBaseUrlInput"
                />
                <n-button v-if="!form.base_url" text type="primary" size="small" @click="fillDefaultBaseUrl">
                  恢复平台默认地址
                </n-button>
              </div>
            </n-form-item>
            <n-form-item label="API Key">
              <div class="field">
                <n-input
                  v-model:value="form.api_key"
                  type="password"
                  show-password-on="click"
                  :maxlength="4096"
                  :placeholder="keyConfigured ? '留空则保留当前 API Key' : '请输入 API Key'"
                />
                <n-tag :type="keyConfigured ? 'success' : 'warning'" size="small">
                  {{ keyConfigured ? `已配置${maskedKey ? `（${maskedKey}）` : ''}` : '未配置' }}
                </n-tag>
              </div>
            </n-form-item>
            <n-form-item label="模型">
              <div class="field">
                <n-select
                  v-model:value="form.model"
                  :options="modelOptions"
                  filterable
                  tag
                  clearable
                  :placeholder="`可直接输入模型名，默认 ${defaultModel}`"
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

const DEFAULT_BASE_URL = 'https://ai.88wk.org/v1'
const DEFAULT_MODEL = 'gpt-6.1-sol'
const MAX_BASE_URL_LENGTH = 2048
const MAX_MODEL_LENGTH = 200

const message = window.$message
const loading = ref(false)
const saving = ref(false)
const modelsLoading = ref(false)
const keyConfigured = ref(false)
const maskedKey = ref('')
const defaultModel = ref(DEFAULT_MODEL)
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

function baseUrlError(value) {
  const url = String(value || '').trim()
  if (!url)
    return ''
  if (url.length > MAX_BASE_URL_LENGTH)
    return `Base URL 不能超过 ${MAX_BASE_URL_LENGTH} 个字符`
  let parsed
  try {
    parsed = new URL(url)
  }
  catch {
    return 'Base URL 必须是有效的 http(s) 地址'
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
    return 'Base URL 必须是有效的 http(s) 地址'
  if (!parsed.hostname || parsed.username || parsed.password)
    return 'Base URL 不能包含账号密码'
  if (parsed.search || parsed.hash)
    return 'Base URL 不能带查询参数或 # 片段'
  return ''
}

function modelError(value) {
  const model = String(value || '').trim()
  if (!model)
    return '请选择或输入模型名称'
  if (model.length > MAX_MODEL_LENGTH)
    return `模型名称不能超过 ${MAX_MODEL_LENGTH} 个字符`
  if (/\s/.test(model))
    return '模型名称不能包含空白字符'
  return ''
}

function effectiveBaseUrl() {
  return form.base_url.trim() || DEFAULT_BASE_URL
}

function onBaseUrlInput() {
  // 切换上游地址后，旧的模型列表不再可信
  if (modelOptions.value.length > 1)
    modelOptions.value = form.model ? [{ label: form.model, value: form.model }] : []
}

function fillDefaultBaseUrl() {
  form.base_url = ''
  message.info(`已使用平台默认地址：${DEFAULT_BASE_URL}`)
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
    defaultModel.value = String(config.default_model || DEFAULT_MODEL)
    keyConfigured.value = Boolean(config.configured ?? config.api_key_configured ?? config.has_api_key ?? config.api_key_set ?? safeKeyStatus.configured ?? config.api_key_masked ?? config.masked_api_key)
    maskedKey.value = String(config.api_key_masked || config.masked_api_key || config.api_key_hint || safeKeyStatus.masked || safeKeyStatus.hint || '')
    stats.outputTokens = Number(usage.output_tokens ?? data.today_output_tokens ?? 0)
    stats.userCount = Number(usage.user_count ?? usage.users ?? data.today_user_count ?? data.today_users ?? 0)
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
  const urlError = baseUrlError(form.base_url)
  if (urlError) {
    message.warning(urlError)
    return
  }
  if (!form.api_key.trim() && !keyConfigured.value) {
    message.warning('请先填写 API Key')
    return
  }
  modelsLoading.value = true
  try {
    const data = payloadData(await phpAdminAiApi.fetchModels({
      base_url: effectiveBaseUrl(),
      api_key: form.api_key.trim(),
    }))
    const models = normalizeModels(data)
    if (!models.length) {
      message.warning('接口未返回可用模型')
      return
    }
    modelOptions.value = models
    if (form.model && !models.some(item => item.value === form.model)) {
      modelOptions.value = [{ label: form.model, value: form.model }, ...models]
    }
    message.success(`已获取 ${models.length} 个模型，请手动选择`)
  }
  catch (error) {
    message.error(error.message || '模型列表获取失败')
  }
  finally {
    modelsLoading.value = false
  }
}

async function save() {
  const urlError = baseUrlError(form.base_url)
  if (urlError) {
    message.warning(urlError)
    return
  }
  const model = form.model.trim()
  const mError = modelError(model)
  if (mError) {
    message.warning(mError)
    return
  }
  if (!form.api_key.trim() && !keyConfigured.value) {
    message.warning('尚未配置 API Key，请填写后再保存')
    return
  }
  saving.value = true
  try {
    await phpAdminAiApi.save({
      base_url: effectiveBaseUrl(),
      api_key: form.api_key.trim(),
      model,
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
.field {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
}
.field .n-input,
.field .n-select {
  flex: 1;
  min-width: 0;
}
.field .n-tag,
.field .n-button {
  flex-shrink: 0;
}
@media (max-width: 600px) {
  .field {
    align-items: stretch;
    flex-direction: column;
  }
  .field .n-tag {
    align-self: flex-start;
  }
}
</style>
