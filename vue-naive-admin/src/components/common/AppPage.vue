<!--------------------------------
 - @Author: Ronnie Zhang
 - @LastEditor: Ronnie Zhang
 - @LastEditTime: 2023/12/04 22:51:12
 - @Email: zclzone@outlook.com
 - Copyright © 2023 Ronnie Zhang(大脸怪) | https://isme.top
 --------------------------------->

<template>
  <main class="cus-scroll app-page h-full flex-col flex-1" :class="{ 'app-page--wallpaper': hasWallpaper }">
    <main :class="{ 'flex-1': full }" class="app-page-body m-2 md:m-12">
      <slot />
    </main>
    <slot name="footer">
      <TheFooter v-if="showFooter" class="mb-4 mt-auto md:mb-12" />
    </slot>
    <n-back-top :bottom="backTopBottom" />
  </main>
</template>

<script setup>
import { useWindowSize } from '@vueuse/core'
import { computed } from 'vue'
import { usePrefsStore } from '@/store'

defineProps({
  full: {
    type: Boolean,
    default: false,
  },
  showFooter: {
    type: Boolean,
    default: false,
  },
})

const { width } = useWindowSize()
const prefs = usePrefsStore()
const hasWallpaper = computed(() => Boolean(prefs.wallpaperUrl))
const backTopBottom = computed(() => (width.value <= 768 ? 84 : 20))
</script>

<style scoped>
.app-page {
  background: transparent;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.app-page-body {
  min-width: 0;
}
@media (max-width: 767px) {
  .app-page-body {
    margin: 10px 10px 0 !important;
  }
}
@media (max-width: 1024px) and (max-height: 500px) and (orientation: landscape) {
  .app-page-body {
    margin-top: 8px !important;
  }
}
:global(html.dark) .app-page {
  background: transparent;
}
/* 有全局壁纸时，内容区改为半透明遮罩，让壁纸透出且文字仍然可读 */
.app-page--wallpaper {
  background: color-mix(in srgb, var(--n-color) 55%, transparent) !important;
  backdrop-filter: blur(1px);
}
:global(html.dark) .app-page--wallpaper {
  background: color-mix(in srgb, #121212 60%, transparent) !important;
}
</style>
