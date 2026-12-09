<template>
  <n-dropdown trigger="click" :options="options" placement="bottom-end" @select="onSelect">
    <n-button quaternary size="small" class="theme-mode-btn" :title="`当前：${currentLabel}`">
      <svg v-if="mode === 'dark'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" /></svg>
      <svg v-else-if="mode === 'light'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
      <svg v-else viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
      <span class="theme-mode-label">{{ currentLabel }}</span>
    </n-button>
  </n-dropdown>
</template>

<script setup>
import { computed } from 'vue'
import { useColorMode } from '@vueuse/core'

// 与 useDark() 共享同一个 localStorage 键，切换后全局主题立即生效
const mode = useColorMode()

const labels = { auto: '跟随系统', light: '浅色', dark: '深色' }
const currentLabel = computed(() => labels[mode.value] || '跟随系统')
const options = [
  { label: '跟随系统', key: 'auto' },
  { label: '浅色模式', key: 'light' },
  { label: '深色模式', key: 'dark' },
]

function onSelect(key) {
  mode.value = key
}
</script>

<style scoped>
.theme-mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.theme-mode-label {
  font-size: 12px;
}
@media (max-width: 800px) {
  .theme-mode-label {
    display: none;
  }
}
</style>
