<template>
  <div class="admin-center">
    <div class="center-nav" role="tablist">
      <RouterLink
        v-for="item in tabs" :key="item.path"
        :to="item.path"
        class="center-tab"
        :class="{ active: route.path === item.path }"
      >
        <span class="tab-icon">{{ item.icon }}</span>{{ item.label }}
      </RouterLink>
    </div>
    <div class="center-body">
      <RouterView />
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSessionStore } from '@/store'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

// 同一个入口下按权限显示子页签，避免后台菜单继续膨胀
const tabs = computed(() => {
  const list = []
  if (session.isRoot)
    list.push({ path: '/StudyScape/center/operations', label: '运营配置', icon: '🛠️' })
  if (session.isContentAdmin)
    list.push({ path: '/StudyScape/center/audit', label: '内容审核', icon: '🛡️' })
  if (session.isContentAdmin)
    list.push({ path: '/StudyScape/center/community', label: '社区管理', icon: '💬' })
  if (session.isRoot)
    list.push({ path: '/StudyScape/center/practice-analysis', label: '刷题分析', icon: '🧮' })
  return list
})

// 直接访问 /StudyScape/center 时落到第一个有权限的子页签
function ensureTab() {
  if (route.path.replace(/\/+$/, '') === '/StudyScape/center' && tabs.value.length)
    router.replace(tabs.value[0].path)
}
onMounted(ensureTab)
watch(tabs, ensureTab)
</script>

<style scoped>
.admin-center {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}
.center-nav {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.center-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid transparent;
  color: var(--app-text-2);
  text-decoration: none;
  font-size: 13px;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
}
.center-tab:hover {
  background: var(--app-hover);
}
.center-tab.active {
  background: var(--n-color);
  border-color: var(--n-border-color);
  color: rgb(var(--primary-color, 49, 108, 114));
  font-weight: 700;
}
.tab-icon {
  font-size: 15px;
}
.center-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.center-body > :deep(*) {
  flex: 1;
  min-height: 0;
}
</style>
