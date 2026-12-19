<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card :bordered="false" class="hero">
        <div class="hero-inner">
          <div class="hero-badge">
            🎂
          </div>
          <div>
            <h2>{{ activity?.title || '学境一周岁' }}</h2>
            <p class="hero-desc">
              {{ activity?.description || '一周岁活动底座：奖励细则与上线时间由后台配置。' }}
            </p>
            <n-space align="center" size="small">
              <n-tag :type="enabled ? 'success' : 'default'" size="small">
                {{ enabled ? '活动进行中' : '活动未开启' }}
              </n-tag>
              <n-tag v-if="periodText" size="small">
                {{ periodText }}
              </n-tag>
            </n-space>
          </div>
        </div>
      </n-card>

      <n-alert v-if="!enabled" type="info" :show-icon="false">
        活动开关尚未打开。你仍可以在 VIP 中心查看头像框、壁纸和权益；活动上线后这里会自动展示。
      </n-alert>

      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16">
        <n-gi>
          <n-card title="活动玩法" :bordered="false">
            <n-timeline>
              <n-timeline-item
                v-for="(item, idx) in playbook" :key="idx"
                :title="item.title" :type="item.type || 'default'"
              >
                {{ item.desc }}
              </n-timeline-item>
            </n-timeline>
          </n-card>
        </n-gi>
        <n-gi>
          <n-card title="我的奖励" :bordered="false">
            <n-empty v-if="!rewards.length" description="还没有活动奖励记录" />
            <n-list v-else>
              <n-list-item v-for="r in rewards" :key="r.id">
                <n-thing :title="rewardLabel(r)" :description="`${r.note || ''} ${r.created_at || ''}`" />
              </n-list-item>
            </n-list>
          </n-card>
        </n-gi>
      </n-grid>

      <n-card v-if="configEntries.length" title="活动配置（由运营填写）" :bordered="false">
        <n-descriptions :column="isMobile ? 1 : 2" bordered size="small">
          <n-descriptions-item v-for="(v, k) in configEntries" :key="k" :label="String(k)">
            {{ typeof v === 'object' ? JSON.stringify(v) : v }}
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <n-card v-if="activityWallpapers.length" title="活动限定壁纸" :bordered="false">
        <n-grid :cols="isMobile ? 2 : 4" :x-gap="12" :y-gap="12">
          <n-gi v-for="wp in activityWallpapers" :key="wp.filename">
            <div class="wp-item" :class="{ disabled: !wp.available }">
              <img :src="wallpaperSrc(wp.filename)" alt="" loading="lazy" decoding="async">
              <div class="wp-name">
                {{ wp.display_name || wp.filename }}
              </div>
              <n-tag v-if="!wp.available" size="tiny">
                活动未开启
              </n-tag>
              <n-button v-else size="tiny" block @click="selectWallpaper(wp)">
                使用
              </n-button>
            </div>
          </n-gi>
        </n-grid>
      </n-card>

      <n-card title="快捷入口" :bordered="false">
        <n-space>
          <n-button @click="$router.push('/app/vip')">
            ✨ VIP 中心
          </n-button>
          <n-button @click="$router.push('/app/profile')">
            🖼️ 壁纸与头像框
          </n-button>
          <n-button @click="$router.push('/app/uploads')">
            📤 我的上传
          </n-button>
        </n-space>
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { platformApi } from '@/api/platform'
import { useIsMobile } from '@/composables/useIsMobile'
import { usePlatformStore, usePrefsStore } from '@/store'

const { isMobile } = useIsMobile()
const platform = usePlatformStore()
const prefs = usePrefsStore()
const activity = ref(null)
const enabled = ref(false)
const rewards = ref([])

const periodText = computed(() => {
  const a = activity.value
  if (!a?.starts_at && !a?.ends_at)
    return ''
  return `${a?.starts_at || '不限'} ~ ${a?.ends_at || '不限'}`
})
const configEntries = computed(() => {
  const c = activity.value?.config
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {}
})
const activityWallpapers = computed(() => {
  const names = activity.value?.config?.wallpapers
  if (!Array.isArray(names) || !names.length)
    return []
  const catalog = platform.wallpapers || {}
  const all = [...(catalog.built_in || []), ...(catalog.uploads || []), ...(catalog.approved_user || [])]
  const map = new Map(all.map(item => [item.filename, item]))
  return names.map(name => map.get(name) || { filename: name, display_name: name, available: false })
})

function wallpaperSrc(name) {
  return `${import.meta.env.BASE_URL}assets/wallpapers/${name}.jpg`
}

async function selectWallpaper(wp) {
  try {
    await platformApi.selectWallpaper(wp.filename)
    prefs.wallpaper = wp.filename
    $message.success('壁纸已切换')
  }
  catch (e) { $message.error(e.message || '切换失败') }
}
const playbook = computed(() => {
  const list = [
    { title: '限时壁纸包', desc: '活动期间可选用一周岁主题壁纸（后台配置开关与素材）。', type: 'info' },
    { title: '头像框佩戴', desc: '在 VIP 中心兑换并佩戴活动头像框。', type: 'success' },
    { title: '群内福利与抽奖', desc: '群核验、活跃评选与抽奖口径由运营确认后公布。', type: 'warning' },
    { title: '质量问题反馈', desc: '反馈被认定为有效质量问题可获得积分奖励（由 root 发放并留痕）。', type: 'default' },
  ]
  return list
})

function rewardLabel(r) {
  const type = r.reward_type === 'vip' ? 'VIP' : r.reward_type === 'frame' ? '头像框' : '积分'
  return `${type}奖励：${r.reward_value}`
}

onMounted(async () => {
  platform.load()
  try {
    const res = await platformApi.activityPublic()
    activity.value = res.data?.activity || null
    enabled.value = Boolean(res.data?.enabled)
    rewards.value = res.data?.my_rewards || []
  }
  catch (e) { $message.error(e.message || '活动加载失败') }
})
</script>

<style scoped>
.hero {
  background: linear-gradient(135deg, #2b3a55, #172033);
  color: #fff;
}
.hero-inner {
  display: flex;
  gap: 18px;
  align-items: center;
}
.hero-badge {
  font-size: 54px;
  line-height: 1;
}
.hero h2 {
  margin: 0 0 6px;
  font-size: 24px;
}
.hero-desc {
  margin: 0 0 10px;
  color: #c7d0de;
}
.wp-item {
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wp-item.disabled {
  opacity: 0.6;
}
.wp-item img {
  width: 100%;
  height: 110px;
  object-fit: cover;
  border-radius: 6px;
  display: block;
}
.wp-name {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
