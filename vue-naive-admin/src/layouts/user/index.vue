<template>
  <div
    class="user-shell"
    :class="{
      'is-mobile': isMobile,
      'is-tablet': isTablet,
      'is-immersive': isImmersiveMobile,
      'is-game-compact': isGameCompact,
      'is-book-view': route.path.startsWith('/app/books/'),
    }"
    :style="prefs.wallpaperUrl ? { '--ss-wallpaper': `url(${prefs.wallpaperUrl})` } : undefined"
  >
    <!-- 全屏不透明全局壁纸：固定 cover 铺满视口，内容浮于其上 -->
    <div class="ss-wallpaper-layer" aria-hidden="true" />
    <!-- 键盘用户跳过整段侧栏/顶栏，直接到主要内容（用 click.prevent 避免改动 hash 路由） -->
    <a class="skip-link" href="#user-main-content" @click.prevent="jumpToMain">跳到主要内容</a>
    <!-- ============ DESKTOP: 侧边栏 ============ -->
    <aside v-if="!isMobile" class="user-sidebar">
      <div class="user-brand">
        <strong>学境・StudyScape</strong>
        <span>学习的新境界</span>
      </div>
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
            <span class="nav-icon">{{ item.icon }}</span><span class="nav-text">{{ item.label }}</span>
            <n-badge v-if="item.pmBadge && pmUnread" :value="pmUnread" :max="99" />
          </RouterLink>
        </template>
      </nav>
    </aside>

    <!-- ============ MAIN CONTENT ============ -->
    <section class="user-main">
      <!-- 顶部 navbar（desktop + mobile 共用，但内容不同） -->
      <header v-if="!isMobile" class="user-header">
        <div class="user-page-title">
          {{ currentTitle }}
        </div>
        <div class="user-actions">
          <n-popover
            :show="desktopNotifyShow"
            trigger="click"
            placement="bottom-end"
            @update:show="onDesktopNotifyToggle"
          >
            <template #trigger>
              <n-badge :value="unreadCount" :max="99" :show="unreadCount > 0">
                <n-button quaternary size="small" :aria-label="unreadCount > 0 ? `通知，${unreadCount} 条未读` : '通知'" aria-haspopup="true" :aria-expanded="desktopNotifyShow">
                  通知
                </n-button>
              </n-badge>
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
          </n-popover>
          <ThemeModeSwitch />
          <SessionProfileLink to="/app/profile" />
          <n-button quaternary size="small" @click="logout">
            退出
          </n-button>
        </div>
      </header>

      <!-- ============ MOBILE: 顶部 navbar + 汉堡菜单 ============ -->
      <header v-else class="mobile-header">
        <button class="mobile-header-btn" aria-label="菜单" @click="mobileDrawerShow = true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
        <div class="mobile-header-title">
          {{ currentTitle }}
        </div>
        <button class="mobile-header-btn" aria-label="通知" @click="mobileShowNotifications = true">
          <n-badge :value="unreadCount" :max="99" :show="unreadCount > 0">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" />
            </svg>
          </n-badge>
        </button>
      </header>

      <main id="user-main-content" class="user-content" :class="{ 'user-content--mobile': isMobile }" tabindex="-1">
        <RouterView v-slot="{ Component }">
          <transition name="page-fade" mode="out-in">
            <component :is="Component" :key="$route.fullPath" />
          </transition>
        </RouterView>
      </main>

      <!-- ============ MOBILE: 底部 tab bar ============ -->
      <nav v-if="isMobile" class="mobile-tabbar">
        <RouterLink
          v-for="tab in mobileTabItems"
          :key="tab.to"
          :to="tab.to"
          :active-class="tab.exact ? undefined : 'is-active'"
          :exact-active-class="tab.exact ? 'is-active' : undefined"
          class="mobile-tab-item"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path v-for="d in tabIconPaths[tab.icon]" :key="d" :d="d" />
          </svg>
          <span>{{ tab.label }}</span>
        </RouterLink>
      </nav>
    </section>

    <FirstLoginGuide />
    <AiBall v-show="!hideMobileAiBall" />

    <!-- ============ MOBILE: 汉堡抽屉（完整导航 + 用户菜单） ============ -->
    <n-drawer v-if="isMobile" v-model:show="mobileDrawerShow" :width="drawerWidth" placement="left" :mask-closable="true">
      <n-drawer-content>
        <template #header>
          <div class="mobile-drawer-brand">
            <strong>学境・StudyScape</strong>
            <span>{{ session.user?.username || '未登录' }}</span>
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
              <span>{{ item.icon }}</span> {{ item.label }}
              <n-badge v-if="item.pmBadge && pmUnread" :value="pmUnread" :max="99" />
            </RouterLink>
          </template>

          <div class="drawer-section-title">
            外观
          </div>
          <div class="drawer-theme-row">
            <span class="drawer-theme-text">主题模式</span>
            <ThemeModeSwitch />
          </div>

          <button class="drawer-logout" @click="logout">
            🚪 退出登录
          </button>
        </div>
      </n-drawer-content>
    </n-drawer>

    <!-- ============ MOBILE: 通知抽屉 ============ -->
    <n-drawer
      v-if="isMobile"
      v-model:show="mobileShowNotifications"
      :width="notifyDrawerWidth"
      placement="right"
      @update:show="v => v && loadNotifications(true)"
    >
      <n-drawer-content>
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
      </n-drawer-content>
    </n-drawer>

    <!-- 回到顶部：长页面（题库、榜单、课程）快速回顶，移动端避开底部 tab bar -->
    <button
      v-show="showBackTop"
      type="button"
      class="back-top-btn"
      :class="{ 'back-top-btn--mobile': isMobile }"
      aria-label="回到顶部"
      title="回到顶部"
      @click="backToTop"
    >
      ↑
    </button>
  </div>
</template>

<script setup>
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

const { isMobile, isTablet, width: viewportWidth } = useIsMobile()
const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const prefs = usePrefsStore()
const platform = usePlatformStore()

// 抽屉宽度跟随视口：320px 小屏不再用 340px 的通知抽屉撑出屏幕
const drawerWidth = computed(() => Math.min(300, Math.max(240, viewportWidth.value - 40)))
const notifyDrawerWidth = computed(() => Math.min(360, Math.max(260, viewportWidth.value - 16)))

// 沉浸学习页（3D 立体书 / 化学小岛 / PK 擂台）在手机上有大量底部交互控件：
// 隐藏悬浮 AI 球避免遮挡抢答键、站点按钮与书页控制；同时收紧外层留白把屏幕还给内容。
const IMMERSIVE_MOBILE_PREFIXES = ['/app/books/']
const IMMERSIVE_MOBILE_PATHS = ['/app/games/chemistry-island', '/app/games/pk']
const isImmersiveMobile = computed(() =>
  isMobile.value
  && (IMMERSIVE_MOBILE_PATHS.includes(route.path)
    || IMMERSIVE_MOBILE_PREFIXES.some(p => route.path.startsWith(p))),
)
const GAME_PATHS = ['/app/games', '/app/games/chemistry-island', '/app/games/pk']
const isGameCompact = computed(() =>
  viewportWidth.value < 1024 && GAME_PATHS.includes(route.path),
)
const hideMobileAiBall = computed(() =>
  isImmersiveMobile.value || ((isMobile.value || isTablet.value) && GAME_PATHS.includes(route.path)),
)

const notifications = ref([])
const unreadCount = ref(0)
const notificationPage = ref(1)
const notificationHasMore = ref(false)
const notificationLoading = ref(false)
const mobileDrawerShow = ref(false)
const mobileShowNotifications = ref(false)
const desktopNotifyShow = ref(false)
const showBackTop = ref(false)
const pmUnread = ref(0)
let pmTimer
let pmUnreadSeq = 0

/* 通知弹窗改为受控：点击通知跳转后自动收起；打开时才拉第一页 */
function onDesktopNotifyToggle(show) {
  desktopNotifyShow.value = show
  if (show)
    loadNotifications(true)
}

/* 跳过导航：把焦点交给主内容区（hash 路由下不能改 location.hash） */
function getInnerScrollers() {
  return [...document.querySelectorAll('#user-main-content, #user-main-content .app-page.cus-scroll')]
    .filter(el => el.scrollHeight > el.clientHeight + 4)
}

function jumpToMain() {
  const el = document.getElementById('user-main-content')
  if (!el)
    return
  el.focus({ preventScroll: true })
  window.scrollTo({ top: 0, behavior: 'auto' })
  getInnerScrollers().forEach(s => s.scrollTo({ top: 0, behavior: 'auto' }))
}

function backToTop() {
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const behaviorFor = distance => (reduce || distance > 1400 ? 'auto' : 'smooth')
  const winDistance = Math.abs(window.scrollY)
  if (winDistance)
    window.scrollTo({ top: 0, behavior: behaviorFor(winDistance) })
  // html/body 固定 overflow:hidden 时，真正滚动的是内层 .app-page 容器
  getInnerScrollers().forEach(s => s.scrollTo({ top: 0, behavior: behaviorFor(Math.abs(s.scrollTop)) }))
}

function onWindowScroll() {
  const innerScrolled = getInnerScrollers().some(s => s.scrollTop > 600)
  showBackTop.value = window.scrollY > 600 || innerScrolled
}

const navGroups = computed(() => visibleNavGroups(platform, session))
const tabIconPaths = {
  home: ['M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z', 'M9 22V12h6v10'],
  compass: ['M12 2a10 10 0 100 20 10 10 0 000-20z', 'M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z'],
  edit: ['M12 20h9', 'M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z'],
  paper: ['M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h8'],
  folder: ['M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z'],
  user: ['M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2', 'M12 7a4 4 0 100 8 4 4 0 000-8z'],
}

async function loadPmUnread() {
  if (!session.isAuthenticated)
    return
  const seq = ++pmUnreadSeq
  try {
    const res = await communityApi.pmUnread()
    // 旧请求晚到不覆盖新读数（切换页面/定时器并发时）
    if (seq === pmUnreadSeq)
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
        desktopNotifyShow.value = false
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
  // capture: true 同时捕获 .app-page 等内层滚动容器的非冒泡 scroll 事件
  window.addEventListener('scroll', onWindowScroll, { passive: true, capture: true })
  onWindowScroll()
})

onUnmounted(() => {
  clearInterval(pmTimer)
  window.removeEventListener('scroll', onWindowScroll, { capture: true })
})

watch(() => route.path, () => {
  // 切换页面（包括离开/进入私信页）都刷新一次未读，私信读完后角标及时归零
  loadPmUnread()
})

watch(() => route.fullPath, () => {
  // 路由跳转后收起桌面通知弹窗，避免遮挡新页面
  desktopNotifyShow.value = false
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
/* 跳过导航链接：默认不可见，Tab 聚焦时显示在左上角 */
.skip-link {
  position: fixed;
  left: 12px;
  top: -64px;
  z-index: 999;
  padding: 10px 16px;
  border-radius: 10px;
  background: #123b3a;
  color: #fff;
  font-size: 14px;
  text-decoration: none;
  transition: top 0.15s;
}
.skip-link:focus {
  top: 12px;
  outline: 2px solid #fff;
  outline-offset: 2px;
}
.user-content:focus {
  outline: none;
}
.back-top-btn {
  position: fixed;
  right: 22px;
  bottom: 28px;
  z-index: 90;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--n-border-color);
  background: color-mix(in srgb, var(--n-color) 88%, transparent);
  color: rgb(var(--primary-color, 49, 108, 114));
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
  backdrop-filter: blur(10px);
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}
.back-top-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.2);
}
.back-top-btn:focus-visible {
  outline: 2px solid rgb(var(--primary-color, 49, 108, 114));
  outline-offset: 2px;
}
.back-top-btn--mobile {
  right: 14px;
  bottom: calc(74px + env(safe-area-inset-bottom, 0px));
  width: 42px;
  height: 42px;
}
@media (prefers-reduced-motion: reduce) {
  .skip-link,
  .back-top-btn {
    transition: none;
  }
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
  width: 232px;
  flex: 0 0 232px;
  min-height: 100vh;
  padding: 26px 14px;
  background: rgba(23, 32, 51, 0.82);
  backdrop-filter: blur(8px);
  color: #fff;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.user-brand {
  padding: 0 14px 30px;
}
.user-brand strong {
  display: block;
  font-size: 19px;
  white-space: nowrap;
}
.user-brand span {
  display: block;
  margin-top: 7px;
  color: #9eabc1;
  font-size: 12px;
}
.user-menu {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.nav-section {
  padding: 14px 14px 2px;
  font-size: 11px;
  letter-spacing: 1.5px;
  color: #7f8ba3;
  text-transform: uppercase;
  user-select: none;
}
.nav-section:first-child {
  padding-top: 2px;
}
.user-menu a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  color: #b9c3d6;
  text-decoration: none;
  border-radius: 6px;
  font-size: 14px;
  transition:
    background-color 0.15s,
    color 0.15s;
}
.nav-icon {
  font-size: 16px;
  width: 20px;
  text-align: center;
  flex-shrink: 0;
}
.nav-text {
  flex: 1;
}
.user-menu a:hover,
.user-menu a.is-active {
  color: #fff;
  background: #2a3957;
}

.user-main {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.user-header {
  height: 64px;
  padding: 0 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--n-border-color);
  background: color-mix(in srgb, var(--n-color) 78%, transparent);
  backdrop-filter: blur(10px);
  position: sticky;
  top: 0;
  z-index: 10;
}
.user-page-title {
  color: var(--n-text-color);
  font-size: 16px;
  font-weight: 600;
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
.is-mobile .user-content {
  padding: 0;
  max-width: 100%;
  overflow-x: hidden;
}
.user-content--mobile {
  padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px)) !important;
  padding-left: env(safe-area-inset-left, 0px);
  padding-right: env(safe-area-inset-right, 0px);
  box-sizing: border-box;
} /* 给底部 tab bar 留空间 */

.mobile-header {
  height: 52px;
  padding: env(safe-area-inset-top, 0) max(8px, env(safe-area-inset-right, 0)) 0 max(8px, env(safe-area-inset-left, 0));
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--n-border-color);
  background: color-mix(in srgb, var(--n-color) 78%, transparent);
  backdrop-filter: blur(10px);
  position: sticky;
  top: 0;
  z-index: 10;
}
.mobile-header-btn {
  width: 40px;
  height: 40px;
  border: none;
  background: transparent;
  color: var(--n-text-color);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s;
}
.mobile-header-btn:hover {
  background: var(--app-hover);
}
.mobile-header-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--n-text-color);
  flex: 1;
  text-align: center;
}

/* 底部 tab bar */
.mobile-tabbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: calc(58px + env(safe-area-inset-bottom, 0px));
  display: flex;
  background: color-mix(in srgb, var(--n-color) 82%, transparent);
  backdrop-filter: blur(10px);
  border-top: 1px solid var(--n-border-color);
  box-shadow: 0 -2px 12px rgba(0, 0, 0, 0.06);
  z-index: 100;
  padding: 0 env(safe-area-inset-right, 0) env(safe-area-inset-bottom, 0) env(safe-area-inset-left, 0);
  box-sizing: border-box;
}
.mobile-tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--app-text-3);
  text-decoration: none;
  font-size: 12px;
  padding: 6px 0;
  min-width: 0;
  white-space: nowrap;
  transition: color 0.15s;
}
.mobile-tab-item:hover {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.mobile-tab-item.is-active {
  color: rgb(var(--primary-color, 49, 108, 114));
}

/* 汉堡抽屉 */
.mobile-drawer-brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 4px;
}
.mobile-drawer-brand strong {
  font-size: 16px;
}
.mobile-drawer-brand span {
  font-size: 12px;
  color: var(--app-text-3);
}
.mobile-drawer-menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 4px;
}
.drawer-section-title {
  font-size: 11px;
  color: var(--app-text-3);
  padding: 12px 14px 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.mobile-drawer-menu a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  color: var(--n-text-color);
  text-decoration: none;
  border-radius: 8px;
  font-size: 14px;
  transition: background 0.15s;
  min-height: 44px;
  box-sizing: border-box;
}
.mobile-drawer-menu a:hover {
  background: var(--app-hover);
}
.mobile-drawer-menu a.is-active {
  background: var(--app-hover);
  color: rgb(var(--primary-color, 49, 108, 114));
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
  min-height: 44px;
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

/* 桌面端窄屏兼容（800-1024px 平板） */
@media (min-width: 800px) and (max-width: 1024px) {
  .user-sidebar {
    width: 180px;
    flex-basis: 180px;
    padding: 18px 10px;
  }
  .user-brand {
    padding: 0 8px 18px;
  }
  .user-brand strong {
    font-size: 16px;
  }
  .user-menu a {
    padding: 10px 10px;
    font-size: 13px;
  }
  .user-content {
    padding: 20px 20px 36px;
  }
}

/* 手机横屏（高度很矮）：压缩上下固定栏，底部导航只留图标，给内容让出高度 */
@media (max-width: 1024px) and (max-height: 500px) and (orientation: landscape) {
  .mobile-header {
    height: 44px;
    padding-top: env(safe-area-inset-top, 0);
  }
  .mobile-header-btn {
    width: 44px;
    height: 44px;
  }
  .mobile-tabbar {
    height: calc(44px + env(safe-area-inset-bottom, 0px));
  }
  .mobile-tab-item {
    flex-direction: row;
    gap: 6px;
    padding: 4px 0;
    font-size: 0;
  }
  .mobile-tab-item svg {
    width: 20px;
    height: 20px;
  }
  .mobile-tab-item span {
    font-size: 12px;
  }
  .user-content--mobile {
    padding-bottom: calc(50px + env(safe-area-inset-bottom, 0px)) !important;
  }
  .user-content--mobile :deep(.app-page-body) {
    margin: 8px 12px !important;
  }
  .user-shell.is-immersive .user-content--mobile {
    padding-bottom: calc(44px + env(safe-area-inset-bottom, 0px)) !important;
  }
  .user-shell.is-immersive .user-content--mobile :deep(.app-page-body) {
    margin: 4px !important;
  }
}

/* 沉浸学习页手机端：把外层留白缩到最小，底部紧贴 tab bar 上沿 */
@media (max-width: 1024px) {
  .user-shell.is-immersive .user-content--mobile {
    padding-bottom: calc(58px + env(safe-area-inset-bottom, 0px)) !important;
  }
  .user-shell.is-immersive .user-content--mobile :deep(.app-page-body) {
    margin: 6px !important;
  }
  .user-shell.is-book-view.is-immersive .user-content--mobile :deep(.app-page-body) {
    margin: 0 !important;
  }
}
@media (max-width: 1024px) and (max-height: 500px) and (orientation: landscape) {
  .user-shell.is-immersive .user-content--mobile {
    padding-bottom: calc(44px + env(safe-area-inset-bottom, 0px)) !important;
  }
}
/* 平板竖屏 / 窄窗口游戏页（有左侧栏时内容列变窄）：收紧外层留白，让游戏主区吃满可用宽度 */
@media (max-width: 1023px) {
  .user-shell.is-game-compact:not(.is-mobile) .user-content {
    padding: 10px 10px 24px !important;
  }
  .user-shell.is-game-compact:not(.is-mobile) .user-content :deep(.app-page-body) {
    margin: 0 !important;
  }
}
</style>
