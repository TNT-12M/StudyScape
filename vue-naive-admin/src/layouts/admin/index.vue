<template>
  <div
    class="admin-shell"
    :class="{ 'has-wallpaper': prefs.wallpaperUrl }"
    :style="prefs.wallpaperUrl ? { '--ss-wallpaper': `url(${prefs.wallpaperUrl})` } : undefined"
  >
    <!-- 全屏不透明全局壁纸：与用户端同一套显示层 -->
    <div class="ss-wallpaper-layer" aria-hidden="true" />
    <!-- 移动端遮罩 -->
    <div v-if="mobileSidebarOpen" class="sidebar-mask" @click="mobileSidebarOpen = false" />

    <aside class="admin-sidebar" :class="{ 'is-open': mobileSidebarOpen }">
      <div class="admin-logo">
        <span class="logo-icon">📚</span>
        <span class="logo-text">学境・管理</span>
      </div>
      <nav class="admin-menu">
        <RouterLink to="/StudyScape" @click="closeOnMobile">
          <span class="menu-icon">📊</span><span class="menu-text">平台概览</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/users" @click="closeOnMobile">
          <span class="menu-icon">👥</span><span class="menu-text">用户授权</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/member" @click="closeOnMobile">
          <span class="menu-icon">💎</span><span class="menu-text">会员管理</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/operations" @click="closeOnMobile">
          <span class="menu-icon">🛠️</span><span class="menu-text">运营中心</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/ai" @click="closeOnMobile">
          <span class="menu-icon">🤖</span><span class="menu-text">AI 管理</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/api-keys" @click="closeOnMobile">
          <span class="menu-icon">🔑</span><span class="menu-text">API 管理</span>
        </RouterLink>
        <RouterLink v-if="session.isContentAdmin" to="/StudyScape/audit" @click="closeOnMobile">
          <span class="menu-icon">🛡️</span><span class="menu-text">审核中心</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/community" @click="closeOnMobile">
          <span class="menu-icon">💬</span><span class="menu-text">社区管理</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/practice-analysis" @click="closeOnMobile">
          <span class="menu-icon">🧮</span><span class="menu-text">刷题分析</span>
        </RouterLink>
        <RouterLink v-if="session.isContentAdmin" to="/StudyScape/questions" @click="closeOnMobile">
          <span class="menu-icon">📚</span><span class="menu-text">题库管理</span>
        </RouterLink>
        <RouterLink v-if="session.isContentAdmin" to="/StudyScape/knowledge" @click="closeOnMobile">
          <span class="menu-icon">🧠</span><span class="menu-text">知识点管理</span>
        </RouterLink>
        <RouterLink v-if="session.isContentAdmin" to="/StudyScape/courses" @click="closeOnMobile">
          <span class="menu-icon">🎓</span><span class="menu-text">课程管理</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/papers" @click="closeOnMobile">
          <span class="menu-icon">📝</span><span class="menu-text">考试管理</span>
        </RouterLink>
        <RouterLink v-if="session.isContentAdmin" to="/StudyScape/materials" @click="closeOnMobile">
          <span class="menu-icon">📁</span><span class="menu-text">资料管理</span>
        </RouterLink>
        <RouterLink v-if="session.isAdmin" to="/StudyScape/feedback" @click="closeOnMobile">
          <span class="menu-icon">💬</span><span class="menu-text">反馈处理</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/announcements" @click="closeOnMobile">
          <span class="menu-icon">📢</span><span class="menu-text">公告管理</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/writing" @click="closeOnMobile">
          <span class="menu-icon">📝</span><span class="menu-text">作文素材</span>
        </RouterLink>
        <RouterLink v-if="session.isContentAdmin" to="/StudyScape/ocr" @click="closeOnMobile">
          <span class="menu-icon">🔍</span><span class="menu-text">智能 OCR 审核</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/settings" @click="closeOnMobile">
          <span class="menu-icon">🧭</span><span class="menu-text">引导设置</span>
        </RouterLink>
        <RouterLink v-if="session.isRoot" to="/StudyScape/qr" @click="closeOnMobile">
          <span class="menu-icon">📱</span><span class="menu-text">二维码管理</span>
        </RouterLink>
      </nav>
      <RouterLink class="back-user" to="/app" @click="closeOnMobile">
        <span class="menu-icon">←</span><span class="menu-text">返回用户端</span>
      </RouterLink>
    </aside>

    <section class="admin-main">
      <header class="admin-header">
        <div class="header-left">
          <button class="mobile-menu-btn" aria-label="菜单" @click="mobileSidebarOpen = !mobileSidebarOpen">
            <span class="hamburger" />
          </button>
          <span class="page-title">管理后台</span>
        </div>
        <div class="admin-user">
          <n-popover trigger="click" placement="bottom-end" @update:show="value => value && loadNotifications()">
            <template #trigger>
              <n-badge :value="unreadCount" :max="99">
                <n-button quaternary size="small">
                  通知
                </n-button>
              </n-badge>
            </template>
            <n-space vertical style="max-width:340px">
              <n-text v-if="!notifications.length" depth="3">
                暂无通知
              </n-text>
              <template v-else>
                <!-- 公告（置顶） -->
                <div v-if="announcements.length" class="notify-section">
                  <n-text depth="3" style="font-size:12px">
                    📢 公告
                  </n-text>
                  <div class="notify-list-wrap notify-list-wrap--sm">
                    <n-list size="small">
                      <n-list-item v-for="item in announcements" :key="`ann-${item.id}`">
                        <n-thing :title="item.title" :description="item.body" />
                      </n-list-item>
                    </n-list>
                  </div>
                </div>
                <!-- 普通通知 -->
                <div v-if="personalNotifs.length" class="notify-section">
                  <n-text depth="3" style="font-size:12px">
                    🔔 通知
                  </n-text>
                  <div class="notify-list-wrap">
                    <n-list size="small">
                      <n-list-item v-for="item in personalNotifs" :key="`not-${item.id}`" class="notify-item">
                        <n-thing :title="item.title" :description="item.body" />
                        <button class="notify-del-btn" title="删除这条通知" @click.stop="clearNotification(item.id)">
                          ×
                        </button>
                      </n-list-item>
                    </n-list>
                  </div>
                </div>
              </template>
              <n-space>
                <n-button v-if="unreadCount" size="small" @click="readNotifications">
                  全部标记已读
                </n-button>
                <n-button v-if="personalNotifs.length" size="small" type="error" ghost @click="clearAllNotifications">
                  🗑️ 清空通知
                </n-button>
              </n-space>
            </n-space>
          </n-popover>
          <SessionProfileLink to="/StudyScape/profile" />
          <span class="role-tag hide-mobile">{{ session.isRoot ? 'root' : '内容管理员' }}</span>
          <n-button quaternary size="small" @click="logout">
            退出
          </n-button>
        </div>
      </header>
      <main class="admin-content">
        <RouterView />
      </main>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpNotificationApi } from '@/api/php-modules'
import { useIsMobile } from '@/composables/useIsMobile'
import { SessionProfileLink } from '@/layouts/components'
import { usePlatformStore, usePrefsStore, useSessionStore } from '@/store'

const router = useRouter()
const route = useRoute()
const session = useSessionStore()
const prefs = usePrefsStore()
const platform = usePlatformStore()
const { isMobile } = useIsMobile()
const notifications = ref([])
const unreadCount = ref(0)
const mobileSidebarOpen = ref(false)

// 切路由时自动关闭移动侧边栏
watch(() => route.path, () => {
  if (isMobile.value)
    mobileSidebarOpen.value = false
})

// 切到 desktop 时自动关闭抽屉
watch(isMobile, (v) => {
  if (!v)
    mobileSidebarOpen.value = false
})

// 公告（置顶）
const announcements = computed(() =>
  notifications.value.filter(n => n.type === 'announcement').slice(0, 3),
)
// 普通通知（安全预警等）
const personalNotifs = computed(() =>
  notifications.value.filter(n => n.type !== 'announcement'),
)

function closeOnMobile() {
  if (isMobile.value)
    mobileSidebarOpen.value = false
}

async function loadNotifications() {
  try {
    const result = await phpNotificationApi.list({ page: 1, page_size: 20, scope: 'admin' })
    notifications.value = result.data?.items || []
    unreadCount.value = Number(result.data?.unread_count || 0)
  }
  catch { /* 通知失败不阻断后台 */ }
}
async function readNotifications() {
  await phpNotificationApi.markRead(0, 0, 'admin')
  await loadNotifications()
}
async function clearNotification(id) {
  try {
    await phpNotificationApi.clear(id, 'admin')
    await loadNotifications()
  }
  catch { /* 静默失败 */ }
}
async function clearAllNotifications() {
  $dialog.warning({
    title: '清空通知',
    content: '确认清空所有通知吗？（公告不会被清除）',
    positiveText: '清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await phpNotificationApi.clear(0, 'admin')
        await loadNotifications()
      }
      catch { /* 静默失败 */ }
    },
  })
}

onMounted(() => {
  loadNotifications()
  prefs.load()
  platform.load()
})

async function logout() {
  await session.logout()
  router.replace('/welcome')
}
</script>

<style scoped>
.admin-shell {
  height: 100%;
  min-height: 100vh;
  display: flex;
  overflow: hidden;
  background: transparent;
  position: relative;
  isolation: isolate;
}
.ss-wallpaper-layer {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-image: var(--ss-wallpaper, none);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.admin-sidebar {
  width: 220px;
  flex: 0 0 220px;
  height: 100vh;
  padding: 20px 12px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  background: var(--glass-bg-soft);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  backdrop-filter: blur(28px) saturate(180%);
  border-right: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow);
  color: var(--n-text-color);
  transition: transform 0.25s ease;
  z-index: 100;
}
.admin-logo {
  padding: 6px 12px 22px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 17px;
  font-weight: 700;
  white-space: nowrap;
}
.logo-icon {
  font-size: 22px;
}
.logo-text {
  letter-spacing: -0.02em;
  background: linear-gradient(
    135deg,
    var(--n-text-color),
    color-mix(in srgb, var(--n-primary-color) 65%, var(--n-text-color))
  );
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.admin-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.admin-menu a,
.back-user {
  display: flex;
  position: relative;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  color: var(--n-text-color-2);
  text-decoration: none;
  border-radius: 12px;
  font-size: 14px;
  transition:
    background-color 0.15s,
    color 0.15s;
}
.admin-menu a:hover,
.admin-menu a.router-link-active,
.back-user:hover {
  color: var(--n-text-color);
  background: var(--glass-hover);
  box-shadow:
    var(--glass-highlight),
    0 4px 14px rgba(31, 38, 135, 0.06);
}
.admin-menu a.router-link-active::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 50%;
  width: 3px;
  height: 16px;
  border-radius: 999px;
  transform: translateY(-50%);
  background: var(--n-primary-color);
}
.admin-menu a.router-link-active {
  background: linear-gradient(90deg, color-mix(in srgb, var(--n-primary-color) 14%, transparent), var(--glass-hover));
}
.menu-icon {
  font-size: 16px;
  width: 20px;
  text-align: center;
  flex-shrink: 0;
}
.menu-text {
  flex: 1;
  min-width: 0;
}
.back-user {
  margin-top: auto;
  font-size: 13px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 14px;
  margin-top: 14px;
}
.admin-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  background: var(--n-color-embedded);
}
.admin-shell.has-wallpaper .admin-main {
  background: color-mix(in srgb, var(--n-color-embedded) 18%, transparent);
  backdrop-filter: blur(2px);
}
.admin-header {
  height: 60px;
  flex: 0 0 60px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--glass-border);
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  font-weight: 600;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.page-title {
  font-size: 15px;
}
.admin-user {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 400;
  color: var(--n-text-color-2);
}
.role-tag {
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--n-color-info);
  color: var(--n-text-color);
  font-size: 12px;
}
.admin-content {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  width: 100%;
  padding: 24px 28px;
  box-sizing: border-box;
}
.admin-content :deep(.app-page) {
  min-height: 100%;
  background: transparent;
}
.admin-content :deep(.app-page > main) {
  width: min(100%, 1400px);
  margin: 0 auto;
}
.admin-content :deep(.n-card) {
  background: color-mix(in srgb, var(--n-color) 92%, transparent);
  box-shadow: 0 8px 26px rgba(15, 23, 42, 0.06);
  backdrop-filter: blur(10px);
}
.admin-shell.has-wallpaper .admin-content :deep(.app-page),
.admin-shell.has-wallpaper .admin-content :deep(.app-page--wallpaper) {
  background: transparent !important;
  backdrop-filter: none;
}
.admin-shell.has-wallpaper .admin-content :deep(.n-card) {
  background: color-mix(in srgb, var(--n-color) 54%, transparent) !important;
  border-color: color-mix(in srgb, var(--n-border-color) 55%, transparent);
}
.admin-content :deep(.n-data-table),
.admin-content :deep(.n-list) {
  background: transparent;
}
.admin-shell.has-wallpaper .admin-content :deep(.n-data-table),
.admin-shell.has-wallpaper .admin-content :deep(.n-data-table-wrapper),
.admin-shell.has-wallpaper .admin-content :deep(.n-data-table-base-table),
.admin-shell.has-wallpaper .admin-content :deep(.n-data-table-table),
.admin-shell.has-wallpaper .admin-content :deep(.n-data-table-th),
.admin-shell.has-wallpaper .admin-content :deep(.n-data-table-td),
.admin-shell.has-wallpaper .admin-content :deep(.n-list) {
  --n-merged-th-color: color-mix(in srgb, var(--n-color) 58%, transparent) !important;
  --n-merged-td-color: color-mix(in srgb, var(--n-color) 42%, transparent) !important;
  --n-merged-border-color: color-mix(in srgb, var(--n-border-color) 58%, transparent) !important;
  background-color: transparent !important;
}

/* 移动端菜单按钮 */
.mobile-menu-btn {
  display: none;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  cursor: pointer;
  padding: 8px;
  border-radius: 6px;
}
.mobile-menu-btn:hover {
  background: var(--n-color-hover);
}
.hamburger {
  display: block;
  width: 100%;
  height: 2px;
  background: var(--n-text-color-2);
  position: relative;
  border-radius: 2px;
}
.hamburger::before,
.hamburger::after {
  content: '';
  position: absolute;
  left: 0;
  width: 100%;
  height: 2px;
  background: var(--n-text-color-2);
  border-radius: 2px;
}
.hamburger::before {
  top: -6px;
}
.hamburger::after {
  top: 6px;
}

.sidebar-mask {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 99;
}

/* 平板适配 */
@media (max-width: 1024px) {
  .admin-sidebar {
    width: 200px;
    flex-basis: 200px;
  }
  .admin-content {
    padding: 20px;
  }
  .admin-header {
    padding: 0 20px;
  }
}

/* 移动端适配 */
@media (max-width: 768px) {
  .mobile-menu-btn {
    display: block;
  }
  .hide-mobile {
    display: none !important;
  }

  .admin-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    height: 100vh;
    width: 240px;
    transform: translateX(-100%);
    box-shadow: 2px 0 12px rgba(0, 0, 0, 0.15);
  }
  .admin-sidebar.is-open {
    transform: translateX(0);
  }
  .sidebar-mask {
    display: block;
  }

  .admin-header {
    padding: 0 14px;
    height: 52px;
  }
  .admin-content {
    padding: 12px 10px;
  }
  .page-title {
    font-size: 14px;
  }
  .admin-user {
    gap: 6px;
  }
}
/* 通知列表滚动 */
.notify-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.notify-list-wrap {
  max-height: 50vh;
  overflow-y: auto;
  overflow-x: hidden;
}
.notify-list-wrap--sm {
  max-height: 20vh;
}
.notify-list-wrap :deep(.n-list-item) {
  padding: 10px 4px;
}
.notify-list-wrap :deep(.n-thing-main) {
  max-width: 300px;
}
.notify-list-wrap :deep(.n-thing-content) {
  white-space: normal;
  word-break: break-all;
  font-size: 12px;
}
.notify-item {
  position: relative;
  padding-right: 24px !important;
}
.notify-del-btn {
  position: absolute;
  top: 8px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: var(--n-text-color-3);
  cursor: pointer;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1;
  display: none;
  align-items: center;
  justify-content: center;
  transition:
    background 0.15s,
    color 0.15s;
}
.notify-item:hover .notify-del-btn {
  display: flex;
}
.notify-del-btn:hover {
  color: #fff !important;
  background: var(--n-error-color);
}
</style>
