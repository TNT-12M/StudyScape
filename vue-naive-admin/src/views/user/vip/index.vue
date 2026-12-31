<template>
  <AppPage>
    <n-space vertical size="large">
      <!-- 顶部：VIP 状态 + 积分 -->
      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16">
        <n-gi>
          <n-card :bordered="false" class="vip-card">
            <template #header>
              <n-space align="center">
                <span class="vip-title">✨ VIP 中心</span>
                <NTag v-if="status?.vip?.active" type="warning" size="small">
                  VIP {{ status.vip_level || 1 }} 级
                </NTag>
                <NTag v-else size="small">
                  普通用户
                </NTag>
              </n-space>
            </template>
            <n-descriptions :column="1" label-placement="left" size="small">
              <n-descriptions-item label="状态">
                <NTag v-if="status?.vip?.active" type="success" size="small">
                  生效中
                </NTag>
                <NTag v-else size="small">
                  未开通
                </NTag>
              </n-descriptions-item>
              <n-descriptions-item label="到期时间">
                {{ status?.vip?.expires_at || '—' }}
              </n-descriptions-item>
              <n-descriptions-item label="剩余天数">
                {{ status?.vip?.days_left ?? 0 }} 天
              </n-descriptions-item>
              <n-descriptions-item label="来源">
                {{ vipSourceLabel }}
              </n-descriptions-item>
            </n-descriptions>
            <n-alert type="info" :show-icon="false" style="margin-top:12px">
              年前不接在线支付：VIP 只能由管理员发放，或使用积分兑换。价格与兑换比例均为后台配置项。
            </n-alert>
            <n-alert v-if="platform.config?.vip?.effective_mode === 'unified'" type="warning" :show-icon="false" style="margin-top:10px">
              VIP 权益按统一生效日计算（{{ platform.config?.vip?.unified_start || '未设置' }}）。
            </n-alert>
            <n-space align="center" style="margin-top:14px">
              <n-input-number v-model:value="redeemDays" :min="1" :max="maxRedeemDays" style="width:150px" />
              <span class="muted">天</span>
              <n-button type="primary" :loading="redeeming" :disabled="!canRedeem" @click="redeem">
                积分兑换（{{ redeemCost }} 积分）
              </n-button>
            </n-space>
            <div class="muted" style="margin-top:6px">
              当前积分 {{ platform.points }}，兑换比例 {{ redeemPerDay }} 积分/天，最多 {{ maxRedeemDays }} 天。
            </div>
            <n-collapse style="margin-top:12px">
              <n-collapse-item title="已有会员激活码？" name="activate">
                <n-alert v-if="session.user?.is_member" type="success" :show-icon="false">
                  你已经是会员用户，有效期至 {{ session.user?.member_until || '' }}，无需重复激活。
                </n-alert>
                <template v-else>
                  <n-input
                    v-model:value="activationCode"
                    type="textarea"
                    placeholder="粘贴激活码（如 ABCD-EFGH-2345-6789-JKLM，字母不区分大小写）"
                    :autosize="{ minRows: 3, maxRows: 6 }"
                  />
                  <n-space justify="end" style="margin-top:8px">
                    <n-button type="primary" size="small" :loading="activating" @click="activateMember">
                      提交并发送确认邮件
                    </n-button>
                  </n-space>
                  <n-alert v-if="activationEmail" type="success" :show-icon="false" style="margin-top:10px">
                    确认邮件已发送至 <b>{{ activationEmail }}</b>，请登录邮箱查收并点击邮件内链接完成激活。
                  </n-alert>
                </template>
              </n-collapse-item>
            </n-collapse>
          </n-card>
        </n-gi>

        <n-gi>
          <n-card title="今日额度" :bordered="false">
            <n-alert v-if="!quota?.enabled" type="success" :show-icon="false" style="margin-bottom:12px">
              限额总开关当前关闭：所有用户不受每日次数限制。
            </n-alert>
            <n-alert v-else-if="quota?.practice?.exempt" type="success" :show-icon="false" style="margin-bottom:12px">
              你是管理员或 VIP：当前不受每日限额限制。
            </n-alert>
            <n-space vertical size="medium">
              <div>
                <div class="quota-row">
                  <span>刷题</span>
                  <span>{{ quota?.practice?.used ?? 0 }} / {{ quota?.practice?.limit ?? 0 }}</span>
                </div>
                <n-progress
                  type="line" :percentage="quotaPercent('practice')"
                  :status="quotaPercent('practice') >= 100 ? 'error' : 'success'"
                  :show-indicator="false"
                />
              </div>
              <div>
                <div class="quota-row">
                  <span>资料下载</span>
                  <span>{{ quota?.download?.used ?? 0 }} / {{ quota?.download?.limit ?? 0 }}</span>
                </div>
                <n-progress
                  type="line" :percentage="quotaPercent('download')"
                  :status="quotaPercent('download') >= 100 ? 'error' : 'success'"
                  :show-indicator="false"
                />
              </div>
              <div class="muted">
                普通用户可免费下载 {{ platform.config?.quota?.free_downloads ?? 1 }} 份 VIP 资料查看；
                每日额度按北京时间零点重置。
              </div>
            </n-space>
          </n-card>
        </n-gi>
      </n-grid>

      <!-- 权益清单 -->
      <n-card title="VIP 权益" :bordered="false">
        <n-grid :cols="isMobile ? 1 : 3" :x-gap="12" :y-gap="12">
          <n-gi v-for="b in benefits" :key="b.key || b.title">
            <div class="benefit" :class="{ disabled: !b.enabled }">
              <div class="benefit-title">
                {{ b.title }}
                <NTag v-if="!b.enabled" size="tiny">
                  规划中
                </NTag>
              </div>
              <div class="benefit-desc">
                {{ b.desc }}
              </div>
            </div>
          </n-gi>
        </n-grid>
      </n-card>

      <!-- 头像框 -->
      <n-card title="头像框与皮肤" :bordered="false">
        <n-grid :cols="isMobile ? 2 : 4" :x-gap="12" :y-gap="12">
          <n-gi v-for="frame in frames" :key="frame.id">
            <div class="frame-item" :class="{ worn: Number(frame.is_worn) === 1 }">
              <div class="frame-avatar" :style="frame.css_style">
                {{ initial }}
              </div>
              <div class="frame-name">
                {{ frame.name }}
              </div>
              <div class="frame-meta">
                <NTag v-if="frame.min_vip_level > 0" size="tiny" type="warning">
                  VIP{{ frame.min_vip_level }}
                </NTag>
                <NTag v-if="Number(frame.owned_id) > 0" size="tiny" type="success">
                  已拥有
                </NTag>
                <NTag v-else-if="frame.points_price > 0" size="tiny">
                  {{ frame.points_price }} 积分
                </NTag>
              </div>
              <n-button
                size="tiny" block style="margin-top:6px"
                :disabled="Number(frame.is_worn) === 1"
                @click="handleFrame(frame)"
              >
                {{ Number(frame.is_worn) === 1 ? '佩戴中' : (Number(frame.owned_id) > 0 ? '佩戴' : '兑换') }}
              </n-button>
            </div>
          </n-gi>
        </n-grid>
      </n-card>

      <!-- 排行榜 -->
      <n-card :bordered="false">
        <template #header>
          <n-space align="center">
            <span>排行榜</span>
            <n-radio-group v-model:value="boardType" size="small" @update:value="loadBoard">
              <n-radio-button value="points">
                积分榜
              </n-radio-button>
              <n-radio-button value="contribution">
                贡献榜
              </n-radio-button>
            </n-radio-group>
          </n-space>
        </template>
        <n-empty v-if="!board.length" description="暂无排行数据" />
        <div v-else class="board">
          <div v-for="row in board" :key="row.id" class="board-row" :class="{ me: row.id === session.user?.id }">
            <span class="board-rank" :class="`rank-${row.rank}`">{{ row.rank }}</span>
            <span class="board-name">
              {{ row.nickname || row.username }}
              <NTag v-if="row.is_vip" size="tiny" type="warning">
                VIP
              </NTag>
            </span>
            <span class="board-score">{{ row.score }}</span>
          </div>
        </div>
        <div class="muted" style="margin-top:8px">
          贡献值来自题目/资料上传审核通过与有效反馈奖励。
        </div>
      </n-card>

      <!-- 积分明细 -->
      <n-card title="积分明细" :bordered="false">
        <n-data-table
          size="small" :columns="logColumns" :data="logs" :loading="logsLoading"
          :pagination="{ pageSize: 20 }" :row-key="row => row.id"
          :scroll-x="560"
        />
      </n-card>

      <!-- 签到 -->
      <n-card title="每日签到" :bordered="false">
        <CheckinCard style="max-width: 560px" />
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { NTag } from 'naive-ui'
import { computed, h, onMounted, ref } from 'vue'
import { phpMemberApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import CheckinCard from '@/components/common/CheckinCard.vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { usePlatformStore, useSessionStore } from '@/store'

const platform = usePlatformStore()
const session = useSessionStore()
const { isMobile } = useIsMobile()

const status = ref(null)
const quota = ref(null)
const logs = ref([])
const logsLoading = ref(false)
const boardType = ref('points')
const board = ref([])
const redeemDays = ref(1)
const redeeming = ref(false)
const activationCode = ref('')
const activating = ref(false)
const activationEmail = ref('')

async function activateMember() {
  const code = activationCode.value.trim()
  if (!code)
    return $message.warning('请输入激活码')
  activating.value = true
  try {
    const res = await phpMemberApi.request({ code })
    activationEmail.value = res.data?.email || ''
    $message.success(res.message || '确认邮件已发送')
  }
  catch (e) { $message.error(e.message || '提交失败') }
  finally { activating.value = false }
}

const frames = computed(() => status.value?.frames || [])
const maxRedeemDays = computed(() => Number(status.value?.redeem?.max_days || 30))
const redeemPerDay = computed(() => Number(status.value?.redeem?.points_per_day || 100))
const redeemCost = computed(() => Math.max(0, Number(redeemDays.value || 0)) * redeemPerDay.value)
const canRedeem = computed(() => platform.config?.vip_enabled !== false
  && redeemCost.value > 0 && platform.points >= redeemCost.value)
const initial = computed(() => (session.user?.nickname || session.user?.username || 'U').slice(0, 1).toUpperCase())
const vipSourceLabel = computed(() => {
  const map = { manual: '管理员发放', points: '积分兑换', checkin: '签到奖励', activity: '活动奖励', revoked: '已收回' }
  return map[status.value?.vip?.source] || status.value?.vip?.source || '—'
})

const defaultBenefits = [
  { key: 'materials', title: 'VIP 专区资料', desc: '资料中心 VIP 分类内容优先下载', enabled: true },
  { key: 'questions', title: '内部题库', desc: '题库筛选、教材单元与考频标注', enabled: true },
  { key: 'speed', title: '下载与响应优先', desc: '专属水印文件优先复用缓存', enabled: true },
  { key: 'badge', title: '专属标识与皮肤', desc: 'VIP 标识、头像框与主题皮肤', enabled: true },
  { key: 'custom', title: '专属定制', desc: '按需定制学习资料与练习计划', enabled: false },
  { key: 'courses', title: '课程与练习', desc: '课程系统上线后 VIP 免费学习', enabled: false },
  { key: 'gamification', title: '游戏化学习', enabled: false, desc: '闯关、徽章与积分玩法（规划中）' },
  { key: 'dividend', title: '分红权益', enabled: false, desc: '随分成方案一并确定' },
  { key: 'unlimited', title: '无限次练习', enabled: true, desc: '刷题与下载不占普通用户额度' },
]
const benefits = computed(() => {
  const configured = status.value?.benefits
  if (Array.isArray(configured) && configured.length)
    return configured
  return defaultBenefits
})

const logColumns = [
  { title: '时间', key: 'created_at', width: 165 },
  {
    title: '变动',
    key: 'delta',
    width: 90,
    render: row => h(NTag, { type: row.delta > 0 ? 'success' : 'error', size: 'small' }, { default: () => `${row.delta > 0 ? '+' : ''}${row.delta}` }),
  },
  { title: '余额', key: 'balance_after', width: 90 },
  { title: '原因', key: 'reason', ellipsis: { tooltip: true } },
  { title: '来源', key: 'source', width: 120 },
]

function quotaPercent(kind) {
  const item = quota.value?.[kind]
  if (!item || !item.limit)
    return 0
  return Math.min(100, Math.round((Number(item.used) / Number(item.limit)) * 100))
}

async function loadAll() {
  await platform.refresh()
  const [vip, q, lg, bd] = await Promise.all([
    platformApi.vipStatus(),
    platformApi.quotaStatus(),
    platformApi.pointsLogs({ page: 1, page_size: 100 }),
    platformApi.leaderboard({ type: boardType.value, limit: 20 }),
  ])
  status.value = vip.data
  quota.value = q.data
  logs.value = lg.data?.logs || []
  board.value = bd.data?.list || []
}

async function loadBoard() {
  try {
    const res = await platformApi.leaderboard({ type: boardType.value, limit: 20 })
    board.value = res.data?.list || []
  }
  catch (e) { $message.error(e.message || '排行榜加载失败') }
}

async function redeem() {
  redeeming.value = true
  try {
    const res = await platformApi.vipRedeem(Number(redeemDays.value))
    $message.success(res.message || '兑换成功')
    await loadAll()
  }
  catch (e) { $message.error(e.message || '兑换失败') }
  finally { redeeming.value = false }
}

async function handleFrame(frame) {
  try {
    if (Number(frame.owned_id) > 0) {
      await platformApi.wearAvatarFrame(frame.frame_key)
      $message.success('头像框已佩戴')
    }
    else {
      await platformApi.buyAvatarFrame(frame.frame_key)
      $message.success('兑换成功')
    }
    await loadAll()
  }
  catch (e) { $message.error(e.message || '操作失败') }
}

onMounted(() => {
  loadAll().catch(e => $message.error(e.message || '加载失败'))
})
</script>

<style scoped>
.vip-card :deep(.n-card-header) {
  align-items: center;
}
.vip-title {
  font-size: 17px;
  font-weight: 700;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.quota-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  margin-bottom: 4px;
}
.benefit {
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  padding: 12px 14px;
  height: 100%;
}
.benefit.disabled {
  opacity: 0.55;
}
.benefit-title {
  font-weight: 600;
  display: flex;
  gap: 6px;
  align-items: center;
}
.benefit-desc {
  margin-top: 6px;
  font-size: 12px;
  color: var(--app-text-3);
}
.frame-item {
  text-align: center;
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  padding: 12px 8px;
}
.frame-item.worn {
  border-color: rgb(var(--primary-color, 49, 108, 114));
  box-shadow: 0 0 0 1px rgb(var(--primary-color, 49, 108, 114)) inset;
}
.frame-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  margin: 0 auto 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--n-color-embedded);
  font-weight: 700;
  font-size: 20px;
}
.frame-name {
  font-size: 13px;
  font-weight: 600;
}
.frame-meta {
  min-height: 22px;
  margin-top: 4px;
  display: flex;
  gap: 4px;
  justify-content: center;
  flex-wrap: wrap;
}
.board {
  display: flex;
  flex-direction: column;
}
.board-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-bottom: 1px dashed var(--n-border-color);
}
.board-row.me {
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 8%, transparent);
  border-radius: 6px;
}
.board-rank {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  background: var(--n-color-embedded);
  font-size: 12px;
}
.board-rank.rank-1 {
  background: #f5c542;
  color: #3a2a00;
}
.board-rank.rank-2 {
  background: #cfd8e3;
  color: #2a3442;
}
.board-rank.rank-3 {
  background: #d99a6c;
  color: #3a1f0a;
}
.board-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-score {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
