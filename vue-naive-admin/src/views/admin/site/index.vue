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
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const tabs = [
  { path: '/StudyScape/site/guide', label: '引导与文案', icon: '🧭' },
  { path: '/StudyScape/site/brand', label: '品牌与图标', icon: '🎨' },
]
onMounted(() => {
  if (route.path.replace(/\/+$/, '') === '/StudyScape/site')
    router.replace(tabs[0].path)
})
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
