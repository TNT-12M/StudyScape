<template>
  <div class="confirm-page">
    <n-card class="confirm-card" :bordered="false">
      <!-- 加载中 -->
      <div v-if="loading" class="state">
        <n-spin size="large" />
        <p class="muted">
          正在验证链接…
        </p>
      </div>

      <!-- 错误 -->
      <div v-else-if="error" class="state">
        <div class="emoji">
          ⚠️
        </div>
        <h2>链接无效</h2>
        <p class="muted">
          {{ error }}
        </p>
        <n-button type="primary" @click="goLogin">
          返回登录
        </n-button>
      </div>

      <!-- 待确认 -->
      <div v-else-if="!confirmed" class="state">
        <div class="emoji">
          💎
        </div>
        <h2>会员激活确认</h2>
        <p class="muted">
          即将为以下账号激活会员，请确认是你本人：
        </p>
        <div class="info-box">
          <div><span class="k">昵称</span><span class="v">{{ preview.nickname || '-' }}</span></div>
          <div><span class="k">邮箱</span><span class="v">{{ preview.email || '-' }}</span></div>
          <div><span class="k">会员时长</span><span class="v">{{ preview.duration_days }} 天</span></div>
        </div>
        <n-button type="primary" size="large" :loading="confirming" style="margin-top: 18px;" @click="doConfirm">
          确认激活
        </n-button>
        <p class="muted" style="margin-top: 12px;">
          此链接仅可使用一次，确认后立即生效。
        </p>
      </div>

      <!-- 已成功 -->
      <div v-else class="state">
        <div class="emoji">
          🎉
        </div>
        <h2>恭喜你成为会员！</h2>
        <p class="muted">
          会员有效期至 <b>{{ successUntil }}</b>
        </p>
        <n-space justify="center" style="margin-top: 16px;">
          <n-button type="primary" @click="goHome">
            进入学习中心
          </n-button>
          <n-button @click="goLogin">
            返回登录
          </n-button>
        </n-space>
      </div>
    </n-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpMemberApi } from '@/api/php-modules'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const error = ref('')
const confirming = ref(false)
const confirmed = ref(false)
const successUntil = ref('')
const preview = ref({ nickname: '', email: '', duration_days: 0 })

onMounted(async () => {
  const token = (route.query.token || '').toString().trim()
  if (!token) {
    loading.value = false
    error.value = '缺少确认令牌，请从邮件链接重新进入。'
    return
  }
  try {
    const res = await phpMemberApi.preview(token)
    preview.value = res.data || {}
    loading.value = false
  }
  catch (e) {
    loading.value = false
    error.value = e.message || '确认链接无效或已过期'
  }
})

async function doConfirm() {
  const token = (route.query.token || '').toString().trim()
  confirming.value = true
  try {
    const res = await phpMemberApi.confirm(token)
    successUntil.value = res.data?.member_until || ''
    confirmed.value = true
    $message.success('会员激活成功')
  }
  catch (e) {
    confirming.value = false
    error.value = e.message || '激活失败，请重试'
  }
}

function goLogin() {
  router.push('/login')
}
function goHome() {
  router.push('/app')
}
</script>

<style scoped>
.confirm-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: linear-gradient(135deg, #f0f5ff, #f7fbff);
}
:global(html.dark) .confirm-page {
  background: linear-gradient(135deg, #101828, #0b1220);
}
.confirm-card {
  width: 100%;
  max-width: 440px;
  border-radius: 14px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
}
.state {
  text-align: center;
  padding: 12px 4px;
}
.state h2 {
  margin: 12px 0 8px;
  font-size: 22px;
}
.emoji {
  font-size: 44px;
}
.muted {
  color: var(--app-text-3);
  font-size: 13px;
}
.info-box {
  margin: 14px auto 0;
  max-width: 300px;
  text-align: left;
  background: rgb(var(--primary-color, 49, 108, 114));
  border-radius: 10px;
  padding: 12px 16px;
}
.info-box > div {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 13px;
}
.info-box .k {
  color: var(--app-text-3);
}
.info-box .v {
  font-weight: 600;
}
</style>
