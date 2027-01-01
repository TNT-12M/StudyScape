<template>
  <div class="notify-panel">
    <div v-if="loading && !items.length" class="notify-empty">
      <n-spin size="small" />
    </div>
    <div v-else-if="!items.length" class="notify-empty">
      暂无通知
    </div>
    <template v-else>
      <div class="notify-list">
        <button
          v-for="item in items"
          :key="item.id"
          type="button"
          class="notify-item"
          :class="{ 'is-unread': !item.read_at }"
          @click="emit('markRead', item)"
        >
          <span class="notify-icon" aria-hidden="true">{{ typeMeta(item.type).icon }}</span>
          <span class="notify-body">
            <span class="notify-title-row">
              <span class="notify-title">{{ item.title }}</span>
              <span v-if="!item.read_at" class="notify-dot" aria-label="未读" />
            </span>
            <span class="notify-desc">{{ item.body }}</span>
            <span class="notify-time">{{ formatTime(item.created_at) }}</span>
          </span>
        </button>
      </div>
      <div class="notify-footer">
        <n-button
          v-if="hasMore"
          size="small"
          quaternary
          :loading="loading"
          @click="emit('loadMore')"
        >
          加载更多
        </n-button>
        <span v-else-if="items.length" class="notify-end">已显示全部</span>
        <n-button
          v-if="unreadCount > 0"
          size="small"
          quaternary
          type="primary"
          @click="emit('markAllRead')"
        >
          全部标为已读
        </n-button>
      </div>
    </template>
  </div>
</template>

<script setup>
defineProps({
  items: { type: Array, default: () => [] },
  unreadCount: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
  hasMore: { type: Boolean, default: false },
})

const emit = defineEmits(['loadMore', 'markRead', 'markAllRead'])

const typeIcons = {
  points: '🪙',
  vip: '✨',
  wallpaper: '🖼️',
  activity: '🎂',
  upload: '📤',
  community: '💬',
  feedback_reply: '💡',
  material_request: '📚',
  knowledge_explanation: '🧠',
  account_created: '👤',
  announcement: '📢',
}

function typeMeta(type) {
  return { icon: typeIcons[type] || '🔔' }
}

function formatTime(value) {
  if (!value)
    return ''
  const text = String(value)
  const date = new Date(text.includes('T') ? text : text.replace(' ', 'T'))
  if (Number.isNaN(date.getTime()))
    return text
  const diff = Date.now() - date.getTime()
  if (diff < 60000)
    return '刚刚'
  if (diff < 3600000)
    return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000)
    return `${Math.floor(diff / 3600000)} 小时前`
  if (diff < 604800000)
    return `${Math.floor(diff / 86400000)} 天前`
  return text.slice(0, 10)
}
</script>

<style scoped>
.notify-panel {
  width: min(340px, 82vw);
}
.notify-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--app-text-3);
  font-size: 13px;
}
.notify-list {
  max-height: 52vh;
  overflow-y: auto;
  overflow-x: hidden;
}
.notify-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 10px 8px;
  border: none;
  border-bottom: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: transparent;
  color: var(--n-text-color);
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.notify-item:hover {
  background: var(--app-hover);
}
.notify-item.is-unread {
  background: var(--app-fill-soft);
}
.notify-icon {
  flex: none;
  font-size: 16px;
  line-height: 1.4;
}
.notify-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.notify-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.notify-title {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notify-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(var(--primary-color, 49, 108, 114));
}
.notify-desc {
  font-size: 12px;
  color: var(--app-text-2);
  line-height: 1.45;
  word-break: break-word;
}
.notify-time {
  font-size: 11px;
  color: var(--app-text-3);
}
.notify-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
}
.notify-end {
  font-size: 11px;
  color: var(--app-text-3);
}
</style>
