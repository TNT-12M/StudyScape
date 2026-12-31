<template>
  <div
    class="user-shell"
    :class="{ 'is-mobile': isMobile, 'is-tablet': isTablet, 'has-wallpaper': prefs.wallpaperUrl }"
    :style="prefs.wallpaperUrl ? { '--ss-wallpaper': `url(${prefs.wallpaperUrl})` } : undefined"
  >
    <!-- 全屏不透明全局壁纸：固定 cover 铺满视口，内容浮于其上 -->
    <div class="ss-wallpaper-layer" aria-hidden="true" />
    <!-- ============ DESKTOP: 侧边栏 ============ -->
    <aside v-if="!isMobile" class="user-sidebar">
      <RouterLink to="/app" class="user-brand" aria-label="学境首页">
        <span class="brand-mark" aria-hidden="true"><i class="i-fe-book-open" /></span>
        <span class="brand-copy"><strong>学境</strong><small>StudyScape</small></span>
      </RouterLink>
      <nav class="user-menu" aria-label="用户导航">
        <template v-for="group in navGroups" :key="group.title">
          <div class="nav-section">
            {{ group.title }}
          </div>
          <RouterLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            :active-class="item.exact ? undefined : 'is-active'"
            :exact-active-class="item.exact ? 'is-active' : undefined"
          >
            <i class="nav-icon" :class="item.icon" aria-hidden="true" /><span class="nav-text">{{ item.label }}</span>
            <NBadge v-if="item.pmBadge && pmUnread" :value="pmUnread" :max="99" />
          </RouterLink>
        </template>
      </nav>
    </aside>

    <!-- ============ MAIN CONTENT ============ -->
    <section class="user-main">
      <!-- 顶部 navbar（desktop + mobile 共用，但内容不同） -->
      <header v-if="!isMobile" class="user-header">
        <div class="user-page-title">
          <span class="header-context">学境</span><i class="i-fe-chevron-right" aria-hidden="true" />
          <span>{{ currentTitle }}</span>
        </div>
        <div class="user-actions">
          <NPopover trigger="click" placement="bottom-end" @update:show="v => v && loadNotifications(true)">
            <template #trigger>
              <NBadge :value="unreadCount" :max="99" :show="unreadCount > 0">
                <NButton quaternary size="small" aria-label="通知">
                  <template #icon>
                    <i class="i-fe-bell" aria-hidden="true" />
                  </template>
                  通知
                </NButton>
              </NBadge>
            </template>
            <NotificationPanel
              :items="notifications"
              :unread-count="unreadCount"
              :loading="notificationLoading"
              :has-more="notificationHasMore"
              @load-more="loadNotifications(false)"
              @mark-read="readNotifications"
              @mark-all-read="readNotifications()"
            />
          </NPopover>
          <ThemeModeSwitch />
          <SessionProfileLink to="/app/profile" />
          <NButton quaternary size="small" @click="logout">
            退出
          </NButton>
        </div>
      </header>

      <!-- ============ MOBILE: 顶部 navbar + 汉堡菜单 ============ -->
      <header v-else class="mobile-header">
        <button type="button" class="mobile-header-btn" aria-label="菜单" :aria-expanded="mobileDrawerShow" @click="mobileDrawerShow = true">
          <i class="i-fe-menu" aria-hidden="true" />
        </button>
        <div class="mobile-header-title">
          {{ currentTitle }}
        </div>
        <button type="button" class="mobile-header-btn" aria-label="通知" :aria-expanded="mobileShowNotifications" @click="openMobileNotifications">
          <NBadge :value="unreadCount" :max="99" :show="unreadCount > 0">
            <i class="i-fe-bell" aria-hidden="true" />
          </NBadge>
        </button>
      </header>

      <main class="user-content" :class="{ 'user-content--mobile': isMobile }">
        <RouterView v-slot="{ Component }">
          <transition name="page-fade" mode="out-in">
            <component :is="Component" :key="$route.fullPath" />
          </transition>
        </RouterView>
      </main>

      <!-- ============ MOBILE: 底部 tab bar ============ -->
      <nav v-if="isMobile" class="mobile-tabbar" aria-label="快捷导航">
        <RouterLink
          v-for="tab in mobileTabItems"
          :key="tab.to"
          :to="tab.to"
          :class="{ 'is-active': tab.match && tab.match.some(path => route.path === path || route.path.startsWith(`${path}/`)) }"
          :active-class="tab.exact ? undefined : 'is-active'"
          :exact-active-class="tab.exact ? 'is-active' : undefined"
          class="mobile-tab-item"
        >
          <span class="tab-icon" aria-hidden="true"><i :class="tab.icon" /></span>
          <span>{{ tab.tab }}</span>
        </RouterLink>
      </nav>
    </section>

    <FirstLoginGuide />
    <AiBall />

    <!-- ============ MOBILE: 汉堡抽屉（完整导航 + 用户菜单） ============ -->
    <NDrawer v-if="isMobile" v-model:show="mobileDrawerShow" :width="280" placement="left" :mask-closable="true">
      <NDrawerContent>
        <template #header>
          <div class="mobile-drawer-brand">
            <span class="brand-mark" aria-hidden="true"><i class="i-fe-book-open" /></span>
            <span class="brand-copy"><strong>学境</strong><small>{{ session.user?.username || '未登录' }}</small></span>
          </div>
        </template>
        <div class="mobile-drawer-menu">
          <template v-for="group in navGroups" :key="group.title">
            <div class="drawer-section-title">
              {{ group.title }}
            </div>
            <RouterLink
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              :active-class="item.exact ? undefined : 'is-active'"
              :exact-active-class="item.exact ? 'is-active' : undefined"
              @click="mobileDrawerShow = false"
            >
              <i class="nav-icon" :class="item.icon" aria-hidden="true" /><span class="nav-text">{{ item.label }}</span>
              <NBadge v-if="item.pmBadge && pmUnread" :value="pmUnread" :max="99" />
            </RouterLink>
          </template>

          <div class="drawer-section-title">
            外观
          </div>
          <div class="drawer-theme-row">
            <span class="drawer-theme-text">主题模式</span>
            <ThemeModeSwitch />
          </div>

          <button type="button" class="drawer-logout" @click="logout">
            <i class="i-fe-log-out" aria-hidden="true" /> 退出登录
          </button>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- ============ MOBILE: 通知抽屉 ============ -->
    <NDrawer
      v-if="isMobile"
      v-model:show="mobileShowNotifications"
      width="min(340px, 100vw)"
      placement="right"
    >
      <NDrawerContent>
        <template #header>
          <div class="mobile-notify-header">
            <span>通知</span>
          </div>
        </template>
        <NotificationPanel
          :items="notifications"
          :unread-count="unreadCount"
          :loading="notificationLoading"
          :has-more="notificationHasMore"
          @load-more="loadNotifications(false)"
          @mark-read="readNotifications"
          @mark-all-read="readNotifications()"
        />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<script setup>
import { NBadge, NButton, NDrawer, NDrawerContent, NPopover } from 'naive-ui'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { communityApi } from '@/api/community'
import { phpNotificationApi } from '@/api/php-modules'
import AiBall from '@/components/ai-ball/AiBall.vue'
import ThemeModeSwitch from '@/components/common/ThemeModeSwitch.vue'
import { useIsMobile } from '@/composables/useIsMobile'
import { SessionProfileLink } from '@/layouts/components'
import { usePlatformStore, usePrefsStore, useSessionStore } from '@/store'
import FirstLoginGuide from '@/views/user/components/FirstLoginGuide.vue'
import NotificationPanel from './components/NotificationPanel.vue'
import { mobileTabItems, resolveUserRouteTitle, visibleNavGroups } from './nav'
import '@/styles/student.css'

const { isMobile, isTablet } = useIsMobile()
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const prefs = usePrefsStore()
const platform = usePlatformStore()

const notifications = ref([])
const unreadCount = ref(0)
const notificationPage = ref(1)
const notificationHasMore = ref(false)
const notificationLoading = ref(false)
const mobileDrawerShow = ref(false)
const mobileShowNotifications = ref(false)
const pmUnread = ref(0)
let pmTimer

const navGroups = computed(() => visibleNavGroups(platform, session))
function openMobileNotifications() {
  mobileShowNotifications.value = true
  loadNotifications(true)
}

async function loadPmUnread() {
  if (!session.isAuthenticated)
    return
  try {
    const res = await communityApi.pmUnread()
    pmUnread.value = Number(res.data?.unread || 0)
  }
  catch { /* 未登录或网络失败时忽略 */ }
}

const NOTIFICATION_PAGE_SIZE = 10
const notificationRoutes = {
  points: '/app/vip',
  vip: '/app/vip',
  wallpaper: '/app/profile',
  upload: '/app/uploads',
  community: '/app/community',
  feedback_reply: '/app/feedback',
  knowledge_explanation: '/app/knowledge',
}

async function loadNotifications(reset = true) {
  if (notificationLoading.value)
    return
  notificationLoading.value = true
  try {
    const page = reset ? 1 : notificationPage.value + 1
    const result = await phpNotificationApi.list({ page, page_size: NOTIFICATION_PAGE_SIZE })
    const items = result.data?.items || []
    notifications.value = reset ? items : [...notifications.value, ...items]
    unreadCount.value = Number(result.data?.unread_count || 0)
    notificationPage.value = page
    notificationHasMore.value = items.length >= NOTIFICATION_PAGE_SIZE
  }
  catch { /* 通知失败不阻断 */ }
  finally {
    notificationLoading.value = false
  }
}

function notificationRoute(item) {
  if (item.type === 'activity')
    return platform.activityEnabled ? '/app/activity' : ''
  return notificationRoutes[item.type] || ''
}

async function readNotifications(item) {
  try {
    await phpNotificationApi.markRead(item?.id, item?.related_id)
    if (item) {
      const target = notifications.value.find(n => n.id === item.id)
      if (target)
        target.read_at = new Date().toISOString()
      if (!item.read_at)
        unreadCount.value = Math.max(0, unreadCount.value - 1)
      const path = notificationRoute(item)
      if (path) {
        mobileShowNotifications.value = false
        router.push(path)
      }
    }
    else {
      await loadNotifications(true)
    }
  }
  catch {
    window.$message?.error('标记通知已读失败，请稍后重试')
  }
}

// 桌面顶栏与移动端顶栏共用同一份标题映射
const currentTitle = computed(() => resolveUserRouteTitle(route.path, route.name))

onMounted(() => {
  loadNotifications(true)
  prefs.load()
  platform.load()
  loadPmUnread()
  pmTimer = window.setInterval(loadPmUnread, 60000)
})

onUnmounted(() => clearInterval(pmTimer))

watch(() => route.path, (path) => {
  if (!path.startsWith('/app/community/messages'))
    loadPmUnread()
})

async function logout() {
  mobileDrawerShow.value = false
  await session.logout()
  router.replace('/welcome')
}
</script>

<style scoped>
/* ==================== DESKTOP 基础布局 ==================== */
.user-shell {
  height: 100%;
  min-height: 100%;
  display: flex;
  position: relative;
  isolation: isolate;
  background: transparent;
}
/* 全局壁纸层：固定、cover 铺满视口，不拦截点击 */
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
.user-sidebar {
  width: 216px;
  flex: 0 0 216px;
  min-height: 0;
  padding: 20px 13px;
  background: var(--ss-chrome);
  border-right: 1px solid var(--ss-line);
  color: var(--ss-ink);
  display: flex;
  flex-direction: column;
}
.user-brand,
.mobile-drawer-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--ss-ink);
  text-decoration: none;
}
.user-brand {
  padding: 4px 9px 20px;
  flex: 0 0 auto;
}
.brand-mark {
  display: grid;
  place-items: center;
  flex: 0 0 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--ss-brand);
  color: var(--ss-on-brand);
  font-size: 19px;
}
.brand-copy {
  display: grid;
  gap: 2px;
  line-height: 1.2;
}
.brand-copy strong {
  font-size: 17px;
  letter-spacing: 0.06em;
}
.brand-copy small {
  color: var(--ss-muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}
.user-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  padding: 3px;
}
.nav-section,
.drawer-section-title {
  padding: 14px 10px 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--ss-muted);
}
.nav-section:first-child {
  padding-top: 2px;
}
.user-menu a,
.mobile-drawer-menu a {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  color: var(--ss-muted);
  text-decoration: none;
  border-radius: 9px;
  font-size: 13px;
  min-height: 36px;
  transition:
    background-color 0.15s,
    color 0.15s;
}
.nav-icon {
  font-size: 16px;
  flex-shrink: 0;
}
.nav-text {
  flex: 1;
}
.user-menu a:hover,
.mobile-drawer-menu a:hover {
  color: var(--ss-ink);
  background: var(--ss-subtle);
}
.user-menu a.is-active,
.mobile-drawer-menu a.is-active {
  color: var(--ss-accent);
  background: var(--ss-accent-soft);
  font-weight: 700;
}
.user-menu a.is-active::before,
.mobile-drawer-menu a.is-active::before {
  content: '';
  position: absolute;
  inset: 9px auto 9px 0;
  width: 3px;
  border-radius: 3px;
  background: currentColor;
}

.user-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.user-header {
  flex: 0 0 60px;
  padding: 0 clamp(16px, 3vw, 34px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--ss-line);
  background: var(--ss-chrome);
  z-index: 10;
}
.user-page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ss-ink);
  font-size: 14px;
  font-weight: 700;
}
.header-context,
.user-page-title i {
  color: var(--ss-muted);
}
.user-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--app-text-2);
  font-size: 13px;
}

.user-content {
  max-width: 1280px;
  width: 100%;
  margin: 0 auto;
  padding: 28px 32px 48px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

/* ==================== MOBILE 布局 ==================== */
.user-content--mobile {
  padding: 0 0 calc(64px + env(safe-area-inset-bottom, 0px));
  max-width: 100%;
}

.mobile-header {
  flex: 0 0 54px;
  padding: 0 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--ss-line);
  background: var(--ss-chrome);
  z-index: 10;
}
.mobile-header-btn {
  width: 44px;
  height: 44px;
  border: none;
  background: transparent;
  color: var(--ss-ink);
  border-radius: 10px;
  display: grid;
  place-items: center;
  cursor: pointer;
  font-size: 20px;
}
.mobile-header-btn:hover {
  background: var(--ss-subtle);
}
.mobile-header-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--ss-ink);
  flex: 1;
  text-align: center;
}

/* 底部导航的安全区额外计入高度，不挤压触控区 */
.mobile-tabbar {
  position: fixed;
  inset: auto 0 0;
  display: flex;
  min-height: calc(60px + env(safe-area-inset-bottom, 0px));
  padding: 3px 4px env(safe-area-inset-bottom, 0px);
  background: var(--ss-chrome);
  border-top: 1px solid var(--ss-line);
  z-index: 100;
}
.mobile-tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--ss-muted);
  text-decoration: none;
  font-size: 11px;
  min-width: 0;
  white-space: nowrap;
}
.tab-icon {
  display: grid;
  place-items: center;
  width: min(42px, 100%);
  height: 27px;
  border-radius: 9px;
  font-size: 18px;
}
.mobile-tab-item:hover,
.mobile-tab-item.is-active {
  color: var(--ss-accent);
}
.mobile-tab-item.is-active {
  font-weight: 700;
}
.mobile-tab-item.is-active .tab-icon {
  background: var(--ss-accent-soft);
}

/* 汉堡抽屉 */
.mobile-drawer-brand {
  padding: 4px 0;
}
.mobile-drawer-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mobile-drawer-menu a {
  min-height: 44px;
  font-size: 14px;
}
.mobile-drawer-menu .drawer-section-title:first-child {
  padding-top: 0;
}
.user-menu a :deep(.n-badge),
.mobile-drawer-menu a :deep(.n-badge) {
  margin-left: auto;
}
.drawer-theme-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
}
.drawer-theme-text {
  font-size: 14px;
  color: var(--n-text-color);
}
.drawer-logout {
  margin-top: 16px;
  width: 100%;
  padding: 11px 14px;
  border: none;
  background: transparent;
  color: #d03050;
  font-size: 14px;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
}
.drawer-logout:hover {
  background: rgba(208, 48, 80, 0.08);
}

/* 通知抽屉 */
.mobile-notify-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}
/* 页面切换动画 */
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.15s ease;
}
.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
}

.user-menu a:focus-visible,
.user-brand:focus-visible,
.mobile-drawer-menu a:focus-visible,
.mobile-header-btn:focus-visible,
.mobile-tab-item:focus-visible {
  outline: 2px solid var(--ss-accent);
  outline-offset: -2px;
}
.is-tablet:not(.is-mobile) .user-sidebar {
  width: 174px;
  flex-basis: 174px;
  padding-inline: 9px;
}
.is-tablet:not(.is-mobile) .user-content {
  padding: 18px 16px 30px;
}
</style>
