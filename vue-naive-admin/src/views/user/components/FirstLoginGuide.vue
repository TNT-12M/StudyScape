<template>
  <NModal
    v-model:show="show"
    preset="card"
    title="欢迎来到学境"
    class="guide-modal"
    :style="{ width: 'min(520px, 92vw)' }"
    :mask-closable="false"
    :closable="false"
  >
    <div v-if="videoUrl" class="video-slot">
      <template v-if="isVideoFile">
        <video :src="videoUrl" controls preload="metadata" />
      </template>
      <template v-else>
        <a :href="videoUrl" target="_blank" rel="noopener noreferrer">▶ 打开引导视频</a>
      </template>
    </div>

    <div class="guide-body">
      <div class="step-dots">
        <span
          v-for="(_, i) in steps"
          :key="i"
          class="dot"
          :class="{ active: i === index }"
        />
      </div>
      <div class="step-card">
        <span class="step-no">第 {{ index + 1 }} 步 / 共 {{ steps.length }} 步</span>
        <h3>{{ currentStep.title }}</h3>
        <p>{{ currentStep.content }}</p>
      </div>
    </div>

    <template #footer>
      <div class="guide-actions">
        <NButton quaternary @click="finish">
          跳过引导
        </NButton>
        <NSpace>
          <NButton :disabled="index === 0" @click="index -= 1">
            上一步
          </NButton>
          <NButton type="primary" @click="next">
            {{ isLast ? "开始使用" : "下一步" }}
          </NButton>
        </NSpace>
      </div>
    </template>
  </NModal>
</template>

<script setup>
import { NButton, NModal, NSpace } from 'naive-ui'
import { computed, onBeforeUnmount, ref } from 'vue'
import { phpSettingsApi } from '@/api/php-modules'
import { usePlatformStore } from '@/store'

const show = ref(false)
const steps = ref([])
const index = ref(0)
const videoUrl = ref('')
const platform = usePlatformStore()
const INTRO_SEEN_KEY = 'ss_intro_seen_v1'

const currentStep = computed(
  () => steps.value[index.value] || { title: '', content: '' },
)
const isLast = computed(() => index.value >= steps.value.length - 1)
const isVideoFile = computed(() =>
  /\.(?:mp4|webm|ogg)(?:\?|$)/i.test(videoUrl.value),
)

async function loadState() {
  try {
    // 免责声明还没同意时先让用户处理声明，避免两个弹窗叠在一起
    await platform.ensureConsent()
    if (platform.consentPending)
      return
    const result = await phpSettingsApi.guideState()
    const data = result.data || {}
    if (data.seen)
      return
    const configured = Array.isArray(data.steps)
      ? data.steps.filter(s => s && (s.title || s.content))
      : []
    steps.value = configured.length ? configured : defaultIntroSteps()
    videoUrl.value = String(data.video_url || '')
    index.value = 0
    // 后台开启引导时按 guide 状态展示；未开启时每个浏览器只弹一次新用户介绍
    const locallySeen = (() => {
      try {
        return localStorage.getItem(INTRO_SEEN_KEY) === '1'
      }
      catch {
        return false
      }
    })()
    if (steps.value.length && (data.enabled || !locallySeen))
      show.value = true
  }
  catch {
    /* 引导失败不阻断用户端 */
  }
}

function defaultIntroSteps() {
  return [
    {
      title: '欢迎来到学境',
      content:
        platform.introText
        || '题库刷题、知识点学习、在线考试与资料中心都已开放。',
    },
    {
      title: '学科与内容',
      content:
        '覆盖语文、数学、英语、物理、化学、生物、政治、历史、地理等学科，按初中/高中分学段。题库支持难度、标签与教材单元筛选。',
    },
    {
      title: '学习路径',
      content:
        '刷题 → 看解析 → 加入错题本；知识点学习支持资料、题目与真人讲解；资料中心可下载讲义与试卷。',
    },
    {
      title: '积分与 VIP',
      content:
        '签到、上传、有效反馈都能获得积分；积分可在 VIP 中心兑换权益。普通用户每天也有免费额度，VIP 可享更多次数与专区资料。',
    },
    {
      title: '遇到问题',
      content:
        '右下角的「开发者反馈」可以直接联系管理员；个人资料页可以查看免责声明、身份标识与壁纸设置。',
    },
  ]
}

function next() {
  if (isLast.value)
    return finish()
  index.value += 1
}

async function finish() {
  show.value = false
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1')
  }
  catch {
    /* 忽略隐私模式 */
  }
  try {
    await phpSettingsApi.guideDone()
  }
  catch {
    /* 记录失败不阻断 */
  }
}

// 新手引导 / 引导视频配置晚于首屏加载，避免进入学境时争抢首屏接口
let guideTimer = 0
onMounted(() => {
  guideTimer = window.setTimeout(loadState, 1100)
})
onBeforeUnmount(() => {
  if (guideTimer)
    clearTimeout(guideTimer)
})
</script>

<style scoped>
.video-slot {
  margin-bottom: 16px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--n-color-embedded);
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
}
.video-slot video {
  width: 100%;
  max-height: 320px;
  display: block;
}
.video-slot a {
  color: #316c72;
  font-size: 14px;
  text-decoration: none;
  padding: 12px 18px;
}
.guide-body {
  padding: 4px 2px;
}
.step-dots {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--n-border-color);
  transition: background-color 0.2s;
}
.dot.active {
  background: #316c72;
}
.step-card {
  background: var(--n-color-embedded);
  border-radius: 12px;
  padding: 18px 20px;
  min-height: 120px;
}
.step-no {
  font-size: 11px;
  color: var(--app-text-3);
}
.step-card h3 {
  margin: 8px 0 10px;
  font-size: 17px;
}
.step-card p {
  margin: 0;
  color: var(--app-text-2);
  line-height: 1.8;
  font-size: 13.5px;
}
.guide-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
