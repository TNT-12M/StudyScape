<template>
  <button class="profile-link" type="button" :aria-label="`打开${displayName}的个人资料`" @click="router.push(to)">
    <span class="avatar-wrap" :style="platform.frameStyle">
      <n-avatar
        round
        :size="36"
        :src="avatarSrc"
        @error="avatarSrc = ''"
      >
        <template v-if="!avatarSrc">
          {{ initial }}
        </template>
      </n-avatar>
      <span v-if="platform.vipActive" class="vip-crown">VIP</span>
    </span>
    <span class="profile-link__name">{{ displayName }}</span>
  </button>
</template>

<script setup>
import { usePlatformStore, useSessionStore } from '@/store'

const props = defineProps({
  to: {
    type: String,
    required: true,
  },
})

const router = useRouter()
const session = useSessionStore()
const platform = usePlatformStore()
const avatarSrc = ref('')

const displayName = computed(() => session.user?.nickname?.trim() || session.user?.username || '用户')
const initial = computed(() => displayName.value.slice(0, 1).toUpperCase())

watch(() => session.user?.avatar, (value) => {
  avatarSrc.value = value || ''
}, { immediate: true })

watch(() => props.to, () => {
  avatarSrc.value = session.user?.avatar || ''
})
</script>

<style scoped>
.profile-link {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  padding: 3px 6px;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
}
.profile-link:hover {
  background: var(--n-color-hover);
}
.profile-link__name {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.avatar-wrap {
  display: inline-flex;
  border-radius: 50%;
  position: relative;
  line-height: 0;
}
.vip-crown {
  position: absolute;
  right: -6px;
  bottom: -4px;
  padding: 0 4px;
  border-radius: 6px;
  background: linear-gradient(135deg, #f5c542, #ff9f43);
  color: #3a2500;
  font-size: 9px;
  font-weight: 700;
  line-height: 14px;
  pointer-events: none;
}
</style>
