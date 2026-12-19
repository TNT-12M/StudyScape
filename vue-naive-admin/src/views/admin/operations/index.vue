<template>
  <AppPage>
    <NSpace vertical size="large">
      <n-alert type="info" :show-icon="false">
        限额总开关默认关闭；所有价格、阈值、奖励都是配置项，修改后点「保存」生效。
      </n-alert>

      <n-tabs v-model:value="activeTab" type="line" animated>
        <!-- ==================== 1. 平台配置 ==================== -->
        <n-tab-pane name="config" tab="平台配置">
          <n-spin :show="settingsLoading">
            <NSpace vertical size="large">
              <n-card title="限额总开关" size="small" segmented>
                <NSpace align="center" justify="space-between" :wrap="true" :size="12">
                  <n-alert :type="quotaEnabled ? 'success' : 'warning'" :show-icon="false" style="flex: 1; min-width: 260px">
                    当前状态：{{ quotaEnabled ? '已开启 · 按每日限额执行' : '已关闭 · 全量放行' }}
                    <template v-if="serverNow">
                      · 服务器时间 {{ serverNow }}
                    </template>
                  </n-alert>
                  <NSpace align="center" :size="8">
                    <n-switch :value="quotaEnabled" :loading="quotaSaving" @update:value="toggleQuota" />
                    <span class="muted">{{ quotaEnabled ? '限额开启' : '限额关闭' }}</span>
                  </NSpace>
                </NSpace>
              </n-card>

              <template v-if="settingsLoaded">
                <n-card v-for="group in settingGroups" :key="group.title" :title="group.title" size="small" segmented>
                  <n-form label-placement="left" label-width="180" :show-feedback="false">
                    <n-grid :cols="2" :x-gap="24" :y-gap="10" responsive="screen" item-responsive>
                      <n-gi v-for="field in group.fields" :key="field.key" :span="field.wide ? '2' : '2 m:1'">
                        <n-form-item :label="field.label">
                          <n-switch v-if="field.type === 'switch'" :value="Boolean(settingsForm[field.key])" @update:value="v => (settingsForm[field.key] = v)" />
                          <n-input-number v-else-if="field.type === 'number'" v-model:value="settingsForm[field.key]" :min="field.min" :max="field.max" :step="field.step || 1" style="width: 100%" />
                          <n-select v-else-if="field.type === 'select'" v-model:value="settingsForm[field.key]" :options="field.options" />
                          <n-input v-else-if="field.type === 'json'" v-model:value="settingsForm[field.key]" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" :placeholder="benefitsPlaceholder" />
                          <n-input v-else-if="field.type === 'textarea'" v-model:value="settingsForm[field.key]" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" />
                          <n-input v-else v-model:value="settingsForm[field.key]" />
                        </n-form-item>
                        <div v-if="field.hint" class="field-hint">
                          {{ field.hint }}
                        </div>
                      </n-gi>
                    </n-grid>
                  </n-form>
                </n-card>

                <n-card size="small">
                  <NSpace justify="end">
                    <n-popconfirm @positive-click="resetToDefaults">
                      <template #trigger>
                        <NButton>填入默认值</NButton>
                      </template>
                      把全部配置项填成系统默认值（仍需点保存才写入），确定？
                    </n-popconfirm>
                    <NButton type="primary" :loading="settingsSaving" @click="saveSettings">
                      保存配置
                    </NButton>
                  </NSpace>
                </n-card>
              </template>
            </NSpace>
          </n-spin>
        </n-tab-pane>

        <!-- ==================== 2. 用户与发放 ==================== -->
        <n-tab-pane name="users" tab="用户与发放">
          <NSpace vertical size="large">
            <n-card title="用户列表" size="small" segmented>
              <template #header-extra>
                <NSpace>
                  <n-input v-model:value="userKeyword" clearable placeholder="用户名 / 昵称 / ID" style="width: 200px" @keyup.enter="loadUsers" />
                  <NButton @click="loadUsers">
                    搜索
                  </NButton>
                </NSpace>
              </template>
              <n-data-table :columns="userColumns" :data="users" :loading="userLoading" :row-key="row => row.id" :pagination="{ pageSize: 10 }" size="small" bordered />
            </n-card>

            <n-card title="积分流水" size="small" segmented>
              <template #header-extra>
                <NSpace align="center">
                  <NTag size="small" :bordered="false">
                    共 {{ pointsLogPager.total }} 条
                  </NTag>
                  <n-input-number v-model:value="pointsLogUserId" clearable placeholder="用户 ID" :min="1" style="width: 130px" @update:value="resetPointsLogs" />
                  <NButton @click="loadPointsLogs">
                    刷新
                  </NButton>
                </NSpace>
              </template>
              <n-data-table remote :columns="pointsLogColumns" :data="pointsLogs" :loading="pointsLogLoading" :pagination="pointsLogPagination" size="small" bordered />
            </n-card>

            <n-card title="VIP 流水" size="small" segmented>
              <template #header-extra>
                <NSpace align="center">
                  <n-input-number v-model:value="vipLogUserId" clearable placeholder="用户 ID" :min="1" style="width: 130px" @update:value="resetVipLogs" />
                  <NButton @click="loadVipLogs">
                    刷新
                  </NButton>
                </NSpace>
              </template>
              <n-data-table :columns="vipLogColumns" :data="vipLogs" :loading="vipLogLoading" size="small" bordered />
              <NSpace justify="end" align="center" style="margin-top: 12px">
                <NButton size="small" :disabled="vipLogPage <= 1" @click="prevVipLogPage">
                  上一页
                </NButton>
                <NTag size="small" :bordered="false">
                  第 {{ vipLogPage }} 页
                </NTag>
                <NButton size="small" :disabled="!vipLogHasNext" @click="nextVipLogPage">
                  下一页
                </NButton>
              </NSpace>
            </n-card>

            <n-card title="限额日志（拦截 / 豁免）" size="small" segmented>
              <template #header-extra>
                <NSpace align="center">
                  <n-input-number v-model:value="quotaLogUserId" clearable placeholder="用户 ID" :min="1" style="width: 130px" />
                  <n-select v-model:value="quotaLogAction" clearable :options="quotaLogActionOptions" placeholder="全部动作" style="width: 150px" />
                  <NButton @click="loadQuotaLogs">
                    刷新
                  </NButton>
                </NSpace>
              </template>
              <n-data-table :columns="quotaLogColumns" :data="quotaLogs" :loading="quotaLogLoading" :pagination="quotaLogPagination" size="small" bordered />
            </n-card>
          </NSpace>
        </n-tab-pane>

        <!-- ==================== 3. 壁纸审核 ==================== -->
        <n-tab-pane name="wallpapers" tab="壁纸审核">
          <n-card title="壁纸投稿审核" size="small" segmented>
            <template #header-extra>
              <NSpace align="center">
                <n-select v-model:value="wallpaperStatus" :options="wallpaperStatusOptions" style="width: 170px" @update:value="loadWallpapers" />
                <NButton @click="loadWallpapers">
                  刷新
                </NButton>
              </NSpace>
            </template>
            <n-data-table :columns="wallpaperColumns" :data="wallpapers" :loading="wallpaperLoading" :pagination="{ pageSize: 10 }" size="small" bordered />
          </n-card>
        </n-tab-pane>

        <!-- ==================== 4. 一周岁活动 ==================== -->
        <n-tab-pane name="anniversary" tab="一周岁活动">
          <NSpace vertical size="large">
            <n-card title="活动配置" size="small" segmented>
              <template #header-extra>
                <NSpace align="center">
                  <NTag v-if="anniversaryRow" size="small" :type="anniversaryRow.is_active ? 'success' : 'default'" :bordered="false">
                    #{{ anniversaryRow.id }} · {{ anniversaryRow.is_active ? '已启用' : '未启用' }}
                  </NTag>
                  <NButton @click="loadActivities">
                    刷新
                  </NButton>
                </NSpace>
              </template>
              <n-spin :show="activityLoading">
                <n-form label-placement="left" label-width="120">
                  <n-grid :cols="2" :x-gap="24" :y-gap="8" responsive="screen" item-responsive>
                    <n-gi span="2">
                      <n-alert v-if="!anniversaryRow" type="warning" :show-icon="false" style="margin-bottom: 8px">
                        还没有「anniversary」活动记录，填写下方表单保存后会新建一条。
                      </n-alert>
                    </n-gi>
                    <n-gi span="2 m:1">
                      <n-form-item label="活动标题">
                        <n-input v-model:value="anniversaryForm.title" maxlength="60" show-count placeholder="学境一周岁" />
                      </n-form-item>
                    </n-gi>
                    <n-gi span="2 m:1">
                      <n-form-item label="活动标识">
                        <n-input :value="anniversaryForm.activity_key" disabled />
                      </n-form-item>
                    </n-gi>
                    <n-gi span="2">
                      <n-form-item label="活动描述">
                        <n-input v-model:value="anniversaryForm.description" type="textarea" :autosize="{ minRows: 2, maxRows: 5 }" maxlength="500" show-count />
                      </n-form-item>
                    </n-gi>
                    <n-gi span="2 m:1">
                      <n-form-item label="开始时间">
                        <n-date-picker :value="dateTs(anniversaryForm.starts_at)" type="datetime" clearable style="width: 100%" @update:value="v => (anniversaryForm.starts_at = formatDateTime(v))" />
                      </n-form-item>
                    </n-gi>
                    <n-gi span="2 m:1">
                      <n-form-item label="结束时间">
                        <n-date-picker :value="dateTs(anniversaryForm.ends_at)" type="datetime" clearable style="width: 100%" @update:value="v => (anniversaryForm.ends_at = formatDateTime(v))" />
                      </n-form-item>
                    </n-gi>
                    <n-gi span="2 m:1">
                      <n-form-item label="是否启用">
                        <n-switch v-model:value="anniversaryForm.is_active" />
                      </n-form-item>
                    </n-gi>
                    <n-gi span="2 m:1">
                      <n-form-item label="活动配置 JSON">
                        <n-input v-model:value="anniversaryForm.configText" type="textarea" :autosize="{ minRows: 2, maxRows: 8 }" placeholder="{}" />
                      </n-form-item>
                    </n-gi>
                  </n-grid>
                </n-form>
              </n-spin>
              <NSpace justify="end">
                <NButton type="primary" :loading="activitySaving" :disabled="activityLoading" @click="saveAnniversary">
                  保存活动
                </NButton>
              </NSpace>
            </n-card>

            <n-card title="奖励发放" size="small" segmented>
              <n-form label-placement="left" label-width="90">
                <n-grid :cols="2" :x-gap="24" :y-gap="8" responsive="screen" item-responsive>
                  <n-gi span="2 m:1">
                    <n-form-item label="活动">
                      <n-select v-model:value="rewardForm.activity_id" :options="activityOptions" placeholder="选择活动" />
                    </n-form-item>
                  </n-gi>
                  <n-gi span="2 m:1">
                    <n-form-item label="用户 ID">
                      <n-input-number v-model:value="rewardForm.user_id" :min="1" placeholder="用户 ID" style="width: 100%" />
                    </n-form-item>
                  </n-gi>
                  <n-gi span="2 m:1">
                    <n-form-item label="奖励类型">
                      <n-select v-model:value="rewardForm.reward_type" :options="rewardTypeOptions" @update:value="onRewardTypeChange" />
                    </n-form-item>
                  </n-gi>
                  <n-gi span="2 m:1">
                    <n-form-item label="数值">
                      <n-select v-if="rewardForm.reward_type === 'frame'" v-model:value="rewardForm.reward_value" :options="frameOptions" filterable placeholder="选择头像框" />
                      <n-input-number v-else v-model:value="rewardForm.reward_value" :min="1" style="width: 100%" :placeholder="rewardForm.reward_type === 'vip' ? 'VIP 天数' : '积分数量'" />
                    </n-form-item>
                  </n-gi>
                  <n-gi span="2">
                    <n-form-item label="备注">
                      <n-input v-model:value="rewardForm.note" maxlength="200" placeholder="可选，会写入奖励记录并通知用户" />
                    </n-form-item>
                  </n-gi>
                </n-grid>
              </n-form>
              <NSpace justify="end">
                <NButton type="primary" :loading="rewardForm.saving" @click="submitReward">
                  发放奖励
                </NButton>
              </NSpace>
            </n-card>

            <n-card title="最近奖励记录" size="small" segmented>
              <n-data-table :columns="rewardColumns" :data="activityRewards" :loading="activityLoading" :pagination="{ pageSize: 10 }" size="small" bordered />
            </n-card>
          </NSpace>
        </n-tab-pane>

        <!-- ==================== 5. 数据看板 ==================== -->
        <n-tab-pane name="stats" tab="数据看板">
          <n-card title="数据看板" size="small" segmented>
            <template #header-extra>
              <NSpace align="center">
                <n-radio-group v-model:value="statsDays" size="small" @update:value="loadStats">
                  <n-radio-button :value="7">
                    7 天
                  </n-radio-button>
                  <n-radio-button :value="30">
                    30 天
                  </n-radio-button>
                  <n-radio-button :value="90">
                    90 天
                  </n-radio-button>
                </n-radio-group>
                <NButton @click="loadStats">
                  刷新
                </NButton>
              </NSpace>
            </template>

            <n-spin :show="statsLoading">
              <NSpace v-if="statsData" vertical size="large">
                <n-grid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
                  <n-gi v-for="card in statCards" :key="card.label" span="2 m:1">
                    <div class="metric-card">
                      <div class="metric-value">
                        {{ card.value }}
                      </div>
                      <div class="metric-label">
                        {{ card.label }}
                      </div>
                      <div v-if="card.sub" class="metric-sub">
                        {{ card.sub }}
                      </div>
                    </div>
                  </n-gi>
                </n-grid>

                <NSpace align="center" :size="8">
                  <NTag size="small" :type="statsData.quota_enabled ? 'success' : 'default'" :bordered="false">
                    限额：{{ statsData.quota_enabled ? '开启' : '关闭' }}
                  </NTag>
                  <NTag v-for="row in auditRows" :key="`${row.type}-${row.status}`" size="small" :bordered="false">
                    {{ row.type }} · {{ row.status }} {{ row.count }}
                  </NTag>
                </NSpace>

                <n-divider title-placement="left" style="margin: 0">
                  本月汇总
                </n-divider>
                <n-grid :cols="4" :x-gap="12" :y-gap="12" responsive="screen" item-responsive>
                  <n-gi v-for="item in monthItems" :key="item.label" span="2 m:1">
                    <div class="month-stat">
                      <div class="month-value">
                        {{ item.value }}
                      </div>
                      <div class="month-label">
                        {{ item.label }}
                      </div>
                    </div>
                  </n-gi>
                </n-grid>

                <n-data-table :columns="trendColumns" :data="statsTrend" :pagination="{ pageSize: 15 }" size="small" bordered />
              </NSpace>
              <n-empty v-else-if="!statsLoading" description="暂无统计数据" />
            </n-spin>
          </n-card>
        </n-tab-pane>
      </n-tabs>
    </NSpace>

    <!-- ==================== 积分调整弹窗 ==================== -->
    <n-modal v-model:show="pointsModal.show" preset="card" title="调整积分" style="width: min(520px, 94vw)" :mask-closable="false">
      <n-alert v-if="pointsModal.user" type="default" :show-icon="false" style="margin-bottom: 12px">
        {{ pointsModal.user.nickname || pointsModal.user.username }}（#{{ pointsModal.user.id }}）当前积分 {{ pointsModal.user.points }}
      </n-alert>
      <n-form label-placement="left" label-width="90">
        <n-form-item label="变更值">
          <n-input-number v-model:value="pointsModal.delta" style="width: 100%" placeholder="正数增加，负数扣减" />
        </n-form-item>
        <n-form-item label="原因">
          <n-input v-model:value="pointsModal.reason" maxlength="100" show-count placeholder="会写入积分流水并通知用户" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="pointsModal.show = false">
            取消
          </NButton>
          <NButton type="primary" :loading="pointsModal.saving" @click="submitPoints">
            确定调整
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <!-- ==================== VIP 发放弹窗 ==================== -->
    <n-modal v-model:show="vipModal.show" preset="card" title="VIP 发放 / 收回" style="width: min(520px, 94vw)" :mask-closable="false">
      <n-alert v-if="vipModal.user" :type="vipModal.user.vip?.active ? 'success' : 'default'" :show-icon="false" style="margin-bottom: 12px">
        {{ vipModal.user.nickname || vipModal.user.username }}（#{{ vipModal.user.id }}）
        {{ vipModal.user.vip?.active ? `VIP 生效中，到期 ${vipModal.user.vip.expires_at || '-'}（剩 ${vipModal.user.vip.days_left ?? 0} 天）` : '当前不是 VIP' }}
      </n-alert>
      <n-form label-placement="left" label-width="90">
        <n-form-item label="发放天数">
          <n-input-number v-model:value="vipModal.days" :min="1" :max="3650" style="width: 100%" />
        </n-form-item>
        <n-form-item label="备注">
          <n-input v-model:value="vipModal.note" maxlength="200" placeholder="可选，写入 VIP 流水" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="space-between" style="width: 100%">
          <div>
            <n-popconfirm v-if="vipModal.user?.vip?.active" @positive-click="submitVipRevoke">
              <template #trigger>
                <NButton type="error" ghost :loading="vipModal.revoking">
                  收回 VIP
                </NButton>
              </template>
              确定收回该用户的 VIP 权益？备注会一起写入流水。
            </n-popconfirm>
          </div>
          <NSpace>
            <NButton @click="vipModal.show = false">
              取消
            </NButton>
            <NButton type="primary" :loading="vipModal.saving" @click="submitVipGrant">
              发放
            </NButton>
          </NSpace>
        </NSpace>
      </template>
    </n-modal>

    <!-- ==================== 质量问题反馈奖励 ==================== -->
    <n-modal v-model:show="qualityModal.show" preset="card" title="质量问题反馈奖励" style="width: min(520px, 94vw)" :mask-closable="false">
      <n-alert v-if="qualityModal.user" type="success" :show-icon="false" style="margin-bottom: 12px">
        {{ qualityModal.user.nickname || qualityModal.user.username }}（#{{ qualityModal.user.id }}）
        将按后台配置发放反馈奖励积分，并写入贡献流水。
      </n-alert>
      <n-form label-placement="left" label-width="90">
        <n-form-item label="反馈说明">
          <n-input v-model:value="qualityModal.note" maxlength="200" show-count placeholder="例如：指出题目答案错误并给出依据" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="qualityModal.show = false">
            取消
          </NButton>
          <NButton type="primary" :loading="qualityModal.saving" @click="submitQualityReward">
            发放奖励
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <!-- ==================== 壁纸审核弹窗 ==================== -->
    <n-modal v-model:show="reviewModal.show" preset="card" :title="reviewModal.status === 'approved' ? '通过壁纸投稿' : '驳回壁纸投稿'" style="width: min(520px, 94vw)" :mask-closable="false">
      <n-alert v-if="reviewModal.row" :type="reviewModal.status === 'approved' ? 'success' : 'error'" :show-icon="false" style="margin-bottom: 12px">
        #{{ reviewModal.row.id }} · {{ reviewModal.row.display_name || reviewModal.row.filename }} · 投稿人 {{ reviewModal.row.username || reviewModal.row.user_id }}
      </n-alert>
      <n-form label-placement="left" label-width="80">
        <n-form-item :label="reviewModal.status === 'approved' ? '备注' : '驳回原因'">
          <n-input v-model:value="reviewModal.note" type="textarea" :autosize="{ minRows: 2, maxRows: 5 }" maxlength="200" show-count :placeholder="reviewModal.status === 'approved' ? '可选，会通知投稿人' : '请填写原因，会通知投稿人'" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewModal.show = false">
            取消
          </NButton>
          <NButton :type="reviewModal.status === 'approved' ? 'success' : 'error'" :loading="reviewModal.saving" @click="submitReview">
            {{ reviewModal.status === 'approved' ? '确认通过' : '确认驳回' }}
          </NButton>
        </NSpace>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { NButton, NProgress, NSpace, NTag } from 'naive-ui'
import { computed, h, onMounted, reactive, ref, watch } from 'vue'
import { platformApi } from '@/api/platform'

// ---------------- 通用工具 ----------------
const pad = n => String(n).padStart(2, '0')

// 时间戳 → 北京时间字符串（date picker 用本地时间，展示与回填保持一致）
function formatDateTime(ts) {
  if (ts === null || ts === undefined || ts === '')
    return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime()))
    return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function dateTs(str) {
  if (!str)
    return null
  const m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/)
  if (!m)
    return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])).getTime()
}

function fmtNumber(n) {
  return Number(n || 0).toLocaleString('zh-CN')
}

// ---------------- 页签懒加载 ----------------
const activeTab = ref('config')
const tabLoaded = reactive({})

function ensureTabLoaded(name) {
  if (tabLoaded[name])
    return
  tabLoaded[name] = true
  if (name === 'config')
    loadSettings()
  else if (name === 'users')
    loadUsersTab()
  else if (name === 'wallpapers')
    loadWallpapers()
  else if (name === 'anniversary')
    loadActivities()
  else if (name === 'stats')
    loadStats()
}

onMounted(() => ensureTabLoaded(activeTab.value))
watch(activeTab, name => ensureTabLoaded(name))

// ==================== 1. 平台配置 ====================
const settingsLoading = ref(false)
const settingsSaving = ref(false)
const settingsLoaded = ref(false)
const quotaSaving = ref(false)
const quotaEnabled = ref(false)
const serverNow = ref('')
const defaultsRaw = ref({})
const settingsForm = reactive({})
const frames = ref([])

const settingGroups = [
  {
    title: '基础开关',
    fields: [
      { key: 'platform.vip_enabled', label: 'VIP 功能', type: 'switch', hint: '关闭后用户端不再展示会员入口' },
      { key: 'platform.points_enabled', label: '积分功能', type: 'switch', hint: '关闭后不再发放和展示积分' },
    ],
  },
  {
    title: '每日限额',
    fields: [
      { key: 'platform.quota_practice_daily', label: '每日刷题上限', type: 'number', min: 1, max: 100000 },
      { key: 'platform.quota_download_daily', label: '每日下载上限', type: 'number', min: 1, max: 100000 },
      { key: 'platform.quota_free_downloads', label: '免费下载次数', type: 'number', min: 0, max: 100000 },
      { key: 'platform.quota_practice_mode', label: '刷题计数时机', type: 'select', options: [{ label: '开始刷题时计数', value: 'start' }, { label: '提交答卷时计数', value: 'submit' }] },
      { key: 'platform.quota_vip_exempt', label: 'VIP 下载免限额', type: 'switch' },
      { key: 'platform.free_download_mode', label: '免费额度周期', type: 'select', options: [{ label: '每日重置', value: 'daily' }, { label: '累计计算', value: 'total' }] },
    ],
  },
  {
    title: 'VIP',
    fields: [
      { key: 'platform.vip_month_price', label: '月卡价格（元）', type: 'number', min: 0, max: 100000, step: 0.1 },
      { key: 'platform.vip_year_price', label: '年卡价格（元）', type: 'number', min: 0, max: 100000, step: 0.1 },
      { key: 'platform.vip_points_per_day', label: '每日积分配额', type: 'number', min: 0, max: 1000000, hint: '积分兑换 VIP 时每天消耗的积分' },
      { key: 'platform.vip_exchange_max_days', label: '积分兑换最长天数', type: 'number', min: 1, max: 3650 },
      { key: 'platform.vip_checkin_days', label: '签到赠送 VIP 天数', type: 'number', min: 0, max: 3650 },
      { key: 'platform.vip_checkin_streak', label: '连续签到天数', type: 'number', min: 1, max: 3650 },
      { key: 'platform.vip_effective_mode', label: 'VIP 生效方式', type: 'select', options: [{ label: '相对到期（累加）', value: 'relative' }, { label: '统一生效日', value: 'unified' }], hint: '细则是待定项，两种模型都已预留' },
      { key: 'platform.vip_unified_start', label: '统一生效日', type: 'text', hint: '北京时间 YYYY-MM-DD HH:mm，仅统一生效模式使用' },
      { key: 'platform.vip_level_thresholds', label: 'VIP 等级阈值', type: 'text', hint: '逗号分隔的剩余天数，例如 0,30,180,365' },
      { key: 'platform.vip_benefits', label: 'VIP 权益', type: 'json', wide: true, hint: 'JSON 数组，每项 { key, title, desc, enabled }' },
    ],
  },
  {
    title: '活动与壁纸',
    fields: [
      { key: 'platform.activity_enabled', label: '首页活动横幅', type: 'switch' },
      { key: 'platform.activity_title', label: '横幅标题', type: 'text', hint: '一周岁活动的详细配置在「一周岁活动」页签维护' },
      { key: 'platform.activity_start', label: '横幅开始时间', type: 'text', hint: '北京时间 YYYY-MM-DD HH:mm，留空不限' },
      { key: 'platform.activity_end', label: '横幅结束时间', type: 'text', hint: '北京时间 YYYY-MM-DD HH:mm，留空不限' },
      { key: 'platform.wallpaper_mask_opacity', label: '壁纸遮罩透明度', type: 'number', min: 0, max: 1, step: 0.01 },
      { key: 'platform.wallpaper_max_size_mb', label: '壁纸大小上限（MB）', type: 'number', min: 1, max: 20 },
    ],
  },
  {
    title: '身份与文案',
    fields: [
      { key: 'platform.identity_options', label: '身份选项', type: 'text', hint: '逗号分隔，最多 10 个，例如 学生,教师,家长' },
      { key: 'platform.disclaimer_text', label: '免责声明', type: 'textarea', wide: true },
      { key: 'platform.intro_text', label: '首页引导文案', type: 'textarea', wide: true },
    ],
  },
  {
    title: '贡献积分',
    fields: [
      { key: 'platform.contribution_question_points', label: '题目上传通过奖励', type: 'number', min: 0, max: 10000 },
      { key: 'platform.contribution_material_points', label: '资料上传通过奖励', type: 'number', min: 0, max: 10000 },
      { key: 'platform.contribution_feedback_points', label: '有效反馈奖励', type: 'number', min: 0, max: 10000 },
    ],
  },
]
const settingFields = settingGroups.flatMap(group => group.fields)
const benefitsPlaceholder = '[{"key":"theme","title":"专属主题","desc":"","enabled":true}]'

function parseSetting(field, rawValue) {
  const v = rawValue === undefined || rawValue === null ? '' : String(rawValue)
  if (field.type === 'switch')
    return v === '1'
  if (field.type === 'number') {
    const n = Number(v)
    return Number.isFinite(n) ? n : (field.min ?? 0)
  }
  return v
}

function applySettings(raw) {
  settingFields.forEach((field) => {
    settingsForm[field.key] = parseSetting(field, raw[field.key])
  })
}

async function loadSettings() {
  settingsLoading.value = true
  try {
    const res = await platformApi.adminSettingsGet()
    const data = res.data || {}
    const raw = data.settings || {}
    defaultsRaw.value = data.defaults || {}
    quotaEnabled.value = String(raw['platform.quota_enabled'] ?? '0') === '1'
    serverNow.value = data.now || ''
    frames.value = data.frames || []
    applySettings(raw)
    settingsLoaded.value = true
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { settingsLoading.value = false }
}

function resetToDefaults() {
  const raw = defaultsRaw.value || {}
  settingFields.forEach((field) => {
    if (raw[field.key] !== undefined)
      settingsForm[field.key] = parseSetting(field, raw[field.key])
  })
  $message.success('已填入默认值，点「保存配置」后生效')
}

async function saveSettings() {
  if (!settingsLoaded.value)
    return
  const payload = {}
  for (const field of settingFields) {
    const value = settingsForm[field.key]
    if (field.type === 'switch') {
      payload[field.key] = value ? '1' : '0'
      continue
    }
    if (field.type === 'number') {
      const n = Number(value)
      if (!Number.isFinite(n)) {
        $message.error(`${field.label} 必须是数字`)
        return
      }
      payload[field.key] = String(n)
      continue
    }
    if (field.type === 'json') {
      const text = String(value ?? '').trim() || '[]'
      try {
        const parsed = JSON.parse(text)
        if (!Array.isArray(parsed))
          throw new Error('not array')
      }
      catch {
        $message.error(`${field.label} 必须是合法的 JSON 数组`)
        return
      }
      payload[field.key] = text
      continue
    }
    payload[field.key] = String(value ?? '')
  }
  settingsSaving.value = true
  try {
    await platformApi.adminSettingsSave(payload)
    $message.success('配置已保存')
    await loadSettings()
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { settingsSaving.value = false }
}

async function toggleQuota(value) {
  quotaSaving.value = true
  try {
    const res = await platformApi.adminQuotaToggle(value)
    quotaEnabled.value = Boolean(res.data?.enabled)
    $message.success(res.message || (value ? '限额已开启' : '限额已关闭'))
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { quotaSaving.value = false }
}

// ==================== 2. 用户与发放 ====================
const userLoading = ref(false)
const userKeyword = ref('')
const users = ref([])

const userColumns = [
  { title: 'ID', key: 'id', width: 70 },
  {
    title: '用户',
    key: 'username',
    render: row => h('div', [
      h('div', { style: 'font-weight:600' }, row.nickname || row.username),
      h('div', { style: 'font-size:12px;opacity:.65' }, `@${row.username}`),
    ]),
  },
  { title: '积分', key: 'points', width: 90 },
  {
    title: 'VIP',
    key: 'vip',
    width: 190,
    render: (row) => {
      const vip = row.vip || {}
      if (!vip.active)
        return h(NTag, { size: 'small' }, { default: () => '非会员' })
      return h('div', [
        h(NTag, { size: 'small', type: 'success' }, { default: () => `Lv.${row.vip_level || 1} · 剩 ${vip.days_left ?? 0} 天` }),
        h('div', { style: 'font-size:12px;opacity:.65;margin-top:2px' }, vip.expires_at || ''),
      ])
    },
  },
  { title: '身份', key: 'identity_type', width: 90, render: row => row.identity_type || '-' },
  { title: '头像框', key: 'avatar_frame', width: 110, render: row => row.avatar_frame || '-' },
  { title: '角色', key: 'role', width: 90, render: row => row.role || '-' },
  {
    title: '状态',
    key: 'is_active',
    width: 80,
    render: row => h(NTag, { size: 'small', type: Number(row.is_active) ? 'success' : 'error' }, { default: () => (Number(row.is_active) ? '正常' : '停用') }),
  },
  {
    title: '操作',
    key: 'actions',
    width: 330,
    render: row => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, { size: 'small', type: 'primary', ghost: true, onClick: () => openPointsModal(row) }, { default: () => '积分' }),
        h(NButton, { size: 'small', type: 'warning', ghost: true, onClick: () => openVipModal(row) }, { default: () => 'VIP' }),
        h(NButton, { size: 'small', type: 'success', ghost: true, onClick: () => openQualityModal(row) }, { default: () => '反馈奖' }),
        h(NButton, { size: 'small', type: row.quota_exempt ? 'error' : 'info', ghost: true, onClick: () => toggleQuotaExempt(row) }, { default: () => (row.quota_exempt ? '取消免限' : '免限额') }),
      ],
    }),
  },
]

async function loadUsers() {
  userLoading.value = true
  try {
    const res = await platformApi.adminUsers({ q: userKeyword.value.trim() })
    users.value = res.data?.users || []
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { userLoading.value = false }
}

function loadUsersTab() {
  Promise.allSettled([loadUsers(), loadPointsLogs(), loadVipLogs(), loadQuotaLogs()])
}

// ---- 积分调整 ----
const pointsModal = reactive({ show: false, user: null, delta: 10, reason: '', saving: false })

function openPointsModal(row) {
  Object.assign(pointsModal, { show: true, user: row, delta: 10, reason: '' })
}

async function submitPoints() {
  if (!pointsModal.user)
    return
  const delta = Number(pointsModal.delta)
  if (!Number.isFinite(delta) || delta === 0) {
    $message.warning('积分变更不能为 0')
    return
  }
  if (!pointsModal.reason.trim()) {
    $message.warning('请填写调整原因')
    return
  }
  pointsModal.saving = true
  try {
    await platformApi.adminPointsAdjust({ user_id: pointsModal.user.id, delta, reason: pointsModal.reason.trim() })
    $message.success('积分已调整')
    pointsModal.show = false
    await Promise.all([loadUsers(), loadPointsLogs()])
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { pointsModal.saving = false }
}

// ---- VIP 发放 / 收回 ----
const vipModal = reactive({ show: false, user: null, days: 30, note: '', saving: false, revoking: false })

// ---- 质量问题反馈奖励 ----
const qualityModal = reactive({ show: false, user: null, note: '', saving: false })

function openQualityModal(row) {
  Object.assign(qualityModal, { show: true, user: row, note: '' })
}

async function submitQualityReward() {
  if (!qualityModal.user)
    return
  qualityModal.saving = true
  try {
    const res = await platformApi.adminQualityReward({ user_id: qualityModal.user.id, note: qualityModal.note.trim() })
    $message.success(res.message || '奖励已发放')
    qualityModal.show = false
    await Promise.all([loadUsers(), loadPointsLogs()])
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { qualityModal.saving = false }
}

function openVipModal(row) {
  Object.assign(vipModal, { show: true, user: row, days: 30, note: '', saving: false, revoking: false })
}

async function submitVipGrant() {
  if (!vipModal.user)
    return
  const days = Number(vipModal.days)
  if (!Number.isFinite(days) || days < 1) {
    $message.warning('发放天数至少为 1 天')
    return
  }
  vipModal.saving = true
  try {
    await platformApi.adminVipGrant({ user_id: vipModal.user.id, days, note: vipModal.note.trim() })
    $message.success(`已发放 ${days} 天 VIP`)
    vipModal.show = false
    await Promise.all([loadUsers(), loadVipLogs()])
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { vipModal.saving = false }
}

async function submitVipRevoke() {
  if (!vipModal.user)
    return
  vipModal.revoking = true
  try {
    await platformApi.adminVipRevoke({ user_id: vipModal.user.id, note: vipModal.note.trim() })
    $message.success('VIP 已收回')
    vipModal.show = false
    await Promise.all([loadUsers(), loadVipLogs()])
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { vipModal.revoking = false }
}

// ---- 积分流水 ----
const pointsLogs = ref([])
const pointsLogLoading = ref(false)
const pointsLogUserId = ref(null)
const pointsLogPager = reactive({ page: 1, pageSize: 20, total: 0 })

const pointsLogPagination = computed(() => ({
  page: pointsLogPager.page,
  pageSize: pointsLogPager.pageSize,
  itemCount: pointsLogPager.total,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: (page) => {
    pointsLogPager.page = page
    loadPointsLogs()
  },
  onUpdatePageSize: (size) => {
    pointsLogPager.pageSize = size
    pointsLogPager.page = 1
    loadPointsLogs()
  },
}))

const pointsLogColumns = [
  { title: '时间', key: 'created_at', width: 160 },
  { title: '用户', key: 'username', width: 140, render: row => (row.username ? `${row.username}（#${row.user_id}）` : `#${row.user_id}`) },
  {
    title: '变动',
    key: 'delta',
    width: 90,
    render: row => h('span', { style: `font-weight:600;color:${Number(row.delta) > 0 ? '#18a058' : '#d03050'}` }, `${Number(row.delta) > 0 ? '+' : ''}${row.delta}`),
  },
  { title: '余额', key: 'balance_after', width: 90 },
  { title: '来源', key: 'source', width: 120, render: row => row.source || '-' },
  { title: '原因', key: 'reason', ellipsis: { tooltip: true }, render: row => row.reason || '-' },
  { title: '操作人', key: 'operator_name', width: 110, render: row => row.operator_name || '-' },
]

async function loadPointsLogs() {
  pointsLogLoading.value = true
  try {
    const res = await platformApi.adminPointsLogs({
      user_id: pointsLogUserId.value || '',
      page: pointsLogPager.page,
      page_size: pointsLogPager.pageSize,
    })
    pointsLogs.value = res.data?.logs || []
    pointsLogPager.total = Number(res.data?.total || 0)
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { pointsLogLoading.value = false }
}

function resetPointsLogs(value) {
  pointsLogUserId.value = value ?? null
  pointsLogPager.page = 1
  loadPointsLogs()
}

// ---- VIP 流水 ----
const vipLogs = ref([])
const vipLogLoading = ref(false)
const vipLogUserId = ref(null)
const vipLogPage = ref(1)
const VIP_LOG_PAGE_SIZE = 20

const vipLogHasNext = computed(() => vipLogs.value.length >= VIP_LOG_PAGE_SIZE)

const vipLogColumns = [
  { title: '时间', key: 'created_at', width: 160 },
  { title: '用户', key: 'username', width: 150, render: row => (row.username ? `${row.username}（#${row.user_id}）` : `#${row.user_id}`) },
  {
    title: '天数变动',
    key: 'delta_days',
    width: 100,
    render: row => h('span', { style: `font-weight:600;color:${Number(row.delta_days) > 0 ? '#18a058' : '#d03050'}` }, `${Number(row.delta_days) > 0 ? '+' : ''}${row.delta_days}`),
  },
  { title: '来源', key: 'source', width: 100, render: row => row.source || '-' },
  { title: '操作人', key: 'operator_name', width: 110, render: row => row.operator_name || '-' },
  { title: '备注', key: 'note', ellipsis: { tooltip: true }, render: row => row.note || '-' },
]

async function loadVipLogs() {
  vipLogLoading.value = true
  try {
    const res = await platformApi.adminVipLogs({
      user_id: vipLogUserId.value || '',
      page: vipLogPage.value,
      page_size: VIP_LOG_PAGE_SIZE,
    })
    vipLogs.value = res.data?.logs || []
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { vipLogLoading.value = false }
}

function resetVipLogs(value) {
  vipLogUserId.value = value ?? null
  vipLogPage.value = 1
  loadVipLogs()
}

function prevVipLogPage() {
  if (vipLogPage.value <= 1)
    return
  vipLogPage.value -= 1
  loadVipLogs()
}

function nextVipLogPage() {
  if (!vipLogHasNext.value)
    return
  vipLogPage.value += 1
  loadVipLogs()
}

// ---- 限额豁免 / 日志 ----
const quotaLogs = ref([])
const quotaLogLoading = ref(false)
const quotaLogUserId = ref(null)
const quotaLogAction = ref(null)
const quotaLogPager = reactive({ page: 1, pageSize: 20, total: 0 })
const quotaLogActionOptions = [
  { label: '被拦截', value: 'blocked' },
  { label: '豁免开启', value: 'exempt_on' },
  { label: '豁免关闭', value: 'exempt_off' },
]
const quotaLogColumns = [
  { title: '时间', key: 'created_at', width: 165 },
  { title: '用户', key: 'username', width: 150, render: row => (row.username ? `${row.username}（#${row.user_id}）` : `#${row.user_id}`) },
  { title: '类型', key: 'kind', width: 100, render: row => ({ practice: '刷题', download: '下载', all: '全部' })[row.kind] || row.kind || '-' },
  { title: '动作', key: 'action', width: 110, render: row => ({ blocked: '被拦截', exempt_on: '豁免开启', exempt_off: '豁免关闭' })[row.action] || row.action },
  { title: '详情', key: 'detail', ellipsis: { tooltip: true } },
]
const quotaLogPagination = computed(() => ({
  page: quotaLogPager.page,
  pageSize: quotaLogPager.pageSize,
  itemCount: quotaLogPager.total,
  showSizePicker: true,
  pageSizes: [20, 50, 100],
  onChange: (page) => {
    quotaLogPager.page = page
    loadQuotaLogs()
  },
  onUpdatePageSize: (size) => {
    quotaLogPager.pageSize = size
    quotaLogPager.page = 1
    loadQuotaLogs()
  },
}))

async function loadQuotaLogs() {
  quotaLogLoading.value = true
  try {
    const res = await platformApi.adminQuotaLogs({
      user_id: quotaLogUserId.value || '',
      log_action: quotaLogAction.value || '',
      page: quotaLogPager.page,
      page_size: quotaLogPager.pageSize,
    })
    quotaLogs.value = res.data?.logs || []
    quotaLogPager.total = Number(res.data?.total || 0)
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { quotaLogLoading.value = false }
}

async function toggleQuotaExempt(row) {
  try {
    const next = Number(row.quota_exempt) ? 0 : 1
    const res = await platformApi.adminQuotaExempt({ user_id: row.id, exempt: next })
    $message.success(res.message || '已更新')
    await loadUsers()
    await loadQuotaLogs()
  }
  catch (e) { $message.error(e.message || '请求失败') }
}

// ==================== 3. 壁纸审核 ====================
const wallpaperStatus = ref('pending')
const wallpaperLoading = ref(false)
const wallpapers = ref([])
const wallpaperCounts = ref({})

const wallpaperStatusOptions = computed(() => [
  { label: `待审核${countSuffix('pending')}`, value: 'pending' },
  { label: `已通过${countSuffix('approved')}`, value: 'approved' },
  { label: `已驳回${countSuffix('rejected')}`, value: 'rejected' },
  { label: '全部', value: 'all' },
])

function countSuffix(status) {
  const c = wallpaperCounts.value?.[status]
  return c ? `（${c}）` : ''
}

function statusTag(status) {
  const map = {
    pending: { type: 'warning', text: '待审核' },
    approved: { type: 'success', text: '已通过' },
    rejected: { type: 'error', text: '已驳回' },
  }
  const s = map[status] || { type: 'default', text: status || '-' }
  return h(NTag, { size: 'small', type: s.type }, { default: () => s.text })
}

const wallpaperColumns = [
  { title: 'ID', key: 'id', width: 70 },
  { title: '投稿人', key: 'username', width: 140, render: row => (row.nickname ? `${row.nickname}（${row.username}）` : (row.username || `#${row.user_id}`)) },
  { title: '名称', key: 'display_name', width: 140, render: row => row.display_name || '-' },
  { title: '文件', key: 'filename', ellipsis: { tooltip: true }, render: row => row.filename || '-' },
  { title: '提交时间', key: 'created_at', width: 160 },
  { title: '状态', key: 'status', width: 90, render: row => statusTag(row.status) },
  { title: '备注', key: 'review_note', width: 160, ellipsis: { tooltip: true }, render: row => row.review_note || '-' },
  { title: '审核时间', key: 'reviewed_at', width: 160, render: row => row.reviewed_at || '-' },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: row => (row.status === 'pending'
      ? h(NSpace, { size: 'small' }, {
          default: () => [
            h(NButton, { size: 'small', type: 'success', onClick: () => openReview(row, 'approved') }, { default: () => '通过' }),
            h(NButton, { size: 'small', type: 'error', ghost: true, onClick: () => openReview(row, 'rejected') }, { default: () => '驳回' }),
          ],
        })
      : null),
  },
]

async function loadWallpapers(status) {
  if (typeof status === 'string')
    wallpaperStatus.value = status
  wallpaperLoading.value = true
  try {
    const res = await platformApi.adminWallpaperList({ status: wallpaperStatus.value })
    wallpapers.value = res.data?.list || []
    wallpaperCounts.value = res.data?.counts || {}
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { wallpaperLoading.value = false }
}

const reviewModal = reactive({ show: false, row: null, status: 'approved', note: '', saving: false })

function openReview(row, status) {
  Object.assign(reviewModal, {
    show: true,
    row,
    status,
    note: status === 'rejected' ? (row.review_note || '') : '',
    saving: false,
  })
}

async function submitReview() {
  if (!reviewModal.row)
    return
  if (reviewModal.status === 'rejected' && !reviewModal.note.trim()) {
    $message.warning('驳回请填写原因')
    return
  }
  reviewModal.saving = true
  try {
    await platformApi.adminWallpaperReview({
      id: reviewModal.row.id,
      status: reviewModal.status,
      note: reviewModal.note.trim(),
    })
    $message.success(reviewModal.status === 'approved' ? '壁纸已通过' : '壁纸已驳回')
    reviewModal.show = false
    await loadWallpapers()
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { reviewModal.saving = false }
}

// ==================== 4. 一周岁活动 ====================
const activityLoading = ref(false)
const activitySaving = ref(false)
const activities = ref([])
const activityRewards = ref([])

const anniversaryForm = reactive({
  id: null,
  activity_key: 'anniversary',
  title: '',
  description: '',
  starts_at: '',
  ends_at: '',
  is_active: false,
  configText: '{}',
})

const anniversaryRow = computed(() => activities.value.find(a => a.activity_key === 'anniversary') || null)
const activityOptions = computed(() => activities.value.map(a => ({ label: `${a.title || a.activity_key}${Number(a.is_active) ? '' : '（未启用）'}`, value: a.id })))

const rewardForm = reactive({
  activity_id: null,
  user_id: null,
  reward_type: 'points',
  reward_value: 10,
  note: '',
  saving: false,
})

const rewardTypeOptions = [
  { label: '积分', value: 'points' },
  { label: 'VIP 天数', value: 'vip' },
  { label: '头像框', value: 'frame' },
]

const frameOptions = computed(() => frames.value.map(f => ({
  label: `${f.name}${Number(f.is_active) ? '' : '（停用）'}${Number(f.points_price) ? ` · ${f.points_price} 积分` : ''}`,
  value: f.id,
})))

async function ensureFrames() {
  if (frames.value.length)
    return
  try {
    const res = await platformApi.adminSettingsGet()
    frames.value = res.data?.frames || []
  }
  catch (e) { $message.error(e.message || '请求失败') }
}

async function loadActivities() {
  activityLoading.value = true
  try {
    const [res] = await Promise.all([platformApi.adminActivityList(), ensureFrames()])
    activities.value = res.data?.activities || []
    activityRewards.value = res.data?.rewards || []
    const row = activities.value.find(a => a.activity_key === 'anniversary')
    if (row) {
      Object.assign(anniversaryForm, {
        id: row.id,
        activity_key: row.activity_key || 'anniversary',
        title: row.title || '',
        description: row.description || '',
        starts_at: row.starts_at || '',
        ends_at: row.ends_at || '',
        is_active: Number(row.is_active) === 1,
        configText: JSON.stringify(row.config ?? {}, null, 2),
      })
    }
    if (!rewardForm.activity_id && activities.value.length)
      rewardForm.activity_id = activities.value[0].id
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { activityLoading.value = false }
}

async function saveAnniversary() {
  if (!anniversaryForm.title.trim()) {
    $message.warning('请填写活动标题')
    return
  }
  let config
  try {
    config = JSON.parse(anniversaryForm.configText || '{}')
  }
  catch {
    $message.error('活动配置不是合法的 JSON')
    return
  }
  if (!config || typeof config !== 'object') {
    $message.error('活动配置必须是 JSON 对象')
    return
  }
  activitySaving.value = true
  try {
    await platformApi.adminActivitySave({
      id: anniversaryForm.id || 0,
      activity_key: anniversaryForm.activity_key || 'anniversary',
      title: anniversaryForm.title.trim(),
      description: anniversaryForm.description,
      starts_at: anniversaryForm.starts_at || '',
      ends_at: anniversaryForm.ends_at || '',
      is_active: anniversaryForm.is_active ? 1 : 0,
      config,
    })
    $message.success('活动已保存')
    await loadActivities()
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { activitySaving.value = false }
}

function onRewardTypeChange(type) {
  if (type === 'points')
    rewardForm.reward_value = 10
  else if (type === 'vip')
    rewardForm.reward_value = 30
  else
    rewardForm.reward_value = frameOptions.value[0]?.value ?? null
}

function rewardTypeLabel(type) {
  return { points: '积分', vip: 'VIP', frame: '头像框' }[type] || type
}

const rewardColumns = [
  { title: '时间', key: 'created_at', width: 160 },
  { title: '活动', key: 'activity_title', width: 140, render: row => row.activity_title || `#${row.activity_id}` },
  { title: '用户', key: 'username', width: 140, render: row => (row.username ? `${row.username}（#${row.user_id}）` : `#${row.user_id}`) },
  { title: '类型', key: 'reward_type', width: 90, render: row => h(NTag, { size: 'small' }, { default: () => rewardTypeLabel(row.reward_type) }) },
  { title: '数值', key: 'reward_value', width: 90 },
  { title: '备注', key: 'note', ellipsis: { tooltip: true }, render: row => row.note || '-' },
]

async function submitReward() {
  if (!rewardForm.activity_id) {
    $message.warning('请选择活动')
    return
  }
  if (!rewardForm.user_id) {
    $message.warning('请填写用户 ID')
    return
  }
  const value = Number(rewardForm.reward_value || 0)
  if (rewardForm.reward_type === 'points' && value === 0) {
    $message.warning('积分奖励不能为 0')
    return
  }
  if (rewardForm.reward_type === 'vip' && value < 1) {
    $message.warning('VIP 天数至少 1 天')
    return
  }
  if (rewardForm.reward_type === 'frame' && !value) {
    $message.warning('请选择头像框')
    return
  }
  rewardForm.saving = true
  try {
    const res = await platformApi.adminActivityReward({
      activity_id: rewardForm.activity_id,
      user_id: rewardForm.user_id,
      reward_type: rewardForm.reward_type,
      reward_value: value,
      note: rewardForm.note,
    })
    $message.success(res.data?.detail ? `奖励已发放：${res.data.detail}` : '奖励已发放')
    await loadActivities()
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { rewardForm.saving = false }
}

// ==================== 5. 数据看板 ====================
const statsDays = ref(7)
const statsLoading = ref(false)
const statsData = ref(null)

const statsTrend = computed(() => statsData.value?.trend || [])
const statsTotals = computed(() => statsData.value?.totals || {})
const statsMonth = computed(() => statsData.value?.month || {})

const auditRows = computed(() => {
  const rows = []
  const counts = statsData.value?.audit_counts || {}
  Object.entries(counts).forEach(([type, statuses]) => {
    Object.entries(statuses || {}).forEach(([status, count]) => {
      rows.push({ type, status, count })
    })
  })
  return rows
})

const statCards = computed(() => {
  const t = statsTotals.value
  return [
    { label: '注册用户', value: fmtNumber(t.users), sub: `正常 ${fmtNumber(t.active_users)} · VIP ${fmtNumber(t.vip_users)}` },
    { label: '题库题目', value: fmtNumber(t.questions) },
    { label: '学习资料', value: fmtNumber(t.materials) },
    { label: '资料下载', value: fmtNumber(t.downloads) },
    { label: '在线用户', value: fmtNumber(t.online), sub: '近 5 分钟活跃' },
    { label: '今日 UV / PV', value: `${fmtNumber(t.today_uv)} / ${fmtNumber(t.today_pv)}` },
    { label: '答题记录', value: fmtNumber(t.attempts) },
  ]
})

const monthItems = computed(() => {
  const m = statsMonth.value
  return [
    { label: '统计起始', value: m.start || '-' },
    { label: '新增用户', value: fmtNumber(m.new_users) },
    { label: '访客 UV', value: fmtNumber(m.uv) },
    { label: '浏览 PV', value: fmtNumber(m.pv) },
    { label: '发放积分', value: fmtNumber(m.points_awarded) },
    { label: 'VIP 发放', value: fmtNumber(m.vip_grants) },
    { label: '刷题次数', value: fmtNumber(m.practice) },
    { label: '资料下载', value: fmtNumber(m.downloads) },
  ]
})

function trendMax(key) {
  return Math.max(1, ...statsTrend.value.map(row => Number(row[key] || 0)))
}

function progressCell(value, max, color) {
  const v = Number(value || 0)
  const percentage = Math.min(100, Math.round((v / max) * 100))
  return h('div', { style: 'display:flex;align-items:center;gap:8px' }, [
    h('span', { style: 'width:36px;text-align:right' }, String(v)),
    h(NProgress, { type: 'line', percentage, height: 6, showIndicator: false, color }, {}),
  ])
}

const trendColumns = computed(() => [
  { title: '日期', key: 'date', width: 120 },
  { title: 'UV', key: 'uv', width: 140, render: row => progressCell(row.uv, trendMax('uv'), '#3C2ECA') },
  { title: 'PV', key: 'pv', width: 140, render: row => progressCell(row.pv, trendMax('pv'), '#27D2BF') },
  { title: '刷题', key: 'practice', width: 100 },
  { title: '下载', key: 'download', width: 100 },
  { title: '积分', key: 'points', width: 100 },
  { title: '审核', key: 'audit', width: 100 },
])

async function loadStats(days) {
  if (typeof days === 'number')
    statsDays.value = days
  statsLoading.value = true
  try {
    const res = await platformApi.adminStats({ days: statsDays.value })
    statsData.value = res.data || null
  }
  catch (e) { $message.error(e.message || '请求失败') }
  finally { statsLoading.value = false }
}
</script>

<style scoped>
.muted {
  font-size: 13px;
  color: var(--n-text-color-3);
}
.field-hint {
  margin-top: -6px;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--n-text-color-3);
}
.metric-card {
  padding: 16px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
}
.metric-value {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
}
.metric-label {
  margin-top: 2px;
  font-size: 13px;
  color: var(--n-text-color-3);
}
.metric-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--n-text-color-3);
}
.month-stat {
  padding: 12px 8px;
  text-align: center;
  background: rgba(128, 128, 128, 0.08);
  border-radius: 10px;
}
.month-value {
  font-size: 16px;
  font-weight: 700;
}
.month-label {
  margin-top: 2px;
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
