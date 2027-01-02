<template>
  <div v-if="list.length" class="ai-cards">
    <!-- 跳转卡 -->
    <div v-for="c in cardsOfType('navigate')" :key="c.title" class="ai-card">
      <div class="ai-card-title">
        {{ c.title || '前往页面' }}
      </div>
      <p v-if="c.hint" class="ai-card-hint">
        {{ c.hint }}
      </p>
      <NButton size="small" type="primary" @click="$emit('run', { name: c.action || 'navigate', args: c.args || { path: c.path, query: c.query } })">
        去这里
      </NButton>
    </div>

    <!-- 资料卡 -->
    <div v-for="c in cardsOfType('material')" :key="c.title" class="ai-card">
      <div class="ai-card-title">
        {{ c.title || '相关资料' }}
      </div>
      <ul class="ai-items">
        <li v-for="(it, i) in toArr(c.items)" :key="it.id || i">
          <span class="ai-item-name">{{ it.title || it.name || `资料 ${i + 1}` }}</span>
          <NButton size="tiny" tertiary @click="view(it)">
            查看
          </NButton>
          <NButton v-if="it.url || it.download_url" size="tiny" tertiary @click="$emit('link', it.download_url || it.url)">
            下载
          </NButton>
        </li>
      </ul>
    </div>

    <!-- 任务卡（只读直达） -->
    <div v-for="c in cardsOfType('task')" :key="c.title" class="ai-card">
      <div class="ai-card-title">
        {{ c.title || '建议你做' }}
      </div>
      <ul class="ai-items">
        <li v-for="(it, i) in toArr(c.items)" :key="i">
          <span class="ai-item-name">{{ it.label || it.text || it.title }}</span>
          <NButton size="tiny" type="primary" ghost @click="$emit('run', { name: it.action || 'navigate', args: it.args || { path: it.path } })">
            去完成
          </NButton>
        </li>
      </ul>
    </div>

    <!-- 确认卡：写操作，默认不执行 -->
    <div v-for="c in cardsOfType('confirm')" :key="c.title" class="ai-card ai-card-warn">
      <div class="ai-card-title">
        {{ c.title || '需要你确认' }}
        <NTag size="tiny" :bordered="false" type="warning">
          写操作
        </NTag>
      </div>
      <p class="ai-card-hint">
        {{ c.desc || '该操作会改变学习状态，确认后才会执行。' }}
      </p>
      <NButton v-if="!done(c)" size="small" type="warning" @click="confirm(c)">
        确认执行
      </NButton>
      <NTag v-else size="small" :bordered="false" type="success">
        已确认
      </NTag>
    </div>
  </div>
</template>

<script setup>
import { NButton, NTag } from 'naive-ui'
import { computed, ref } from 'vue'

const props = defineProps({
  cards: { type: Array, default: () => [] },
})
const emit = defineEmits(['run', 'link'])

const confirmed = ref(new Set())
const toArr = v => (Array.isArray(v) ? v : (v ? [v] : []))
const list = computed(() => toArr(props.cards))
const keyOf = c => String(c?.kind || c?.type || '')

function cardsOfType(kind) {
  return list.value.filter(c => keyOf(c) === kind)
}
function done(c) {
  return confirmed.value.has(keyOf(c) + (c?.title || ''))
}
function confirm(c) {
  confirmed.value.add(keyOf(c) + (c?.title || ''))
  confirmed.value = new Set(confirmed.value)
}
function view(it) {
  const url = it?.url || it?.view_url || ''
  if (/^https?:\/\//i.test(url))
    window.open(url, '_blank', 'noopener,noreferrer')
  else if (it?.title)
    emit('run', { name: 'search_materials', args: { keyword: it.title } })
}
defineExpose({ confirmed, cardsOfType })
</script>

<style scoped>
.ai-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.ai-card {
  border: 1px solid rgba(128, 128, 128, 0.28);
  border-radius: 10px;
  padding: 10px 12px;
}
.ai-card-warn {
  border-color: rgba(250, 173, 20, 0.5);
}
.ai-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 4px;
}
.ai-card-hint {
  margin: 0 0 8px;
  font-size: 12px;
  opacity: 0.72;
  line-height: 1.5;
}
.ai-items {
  list-style: none;
  margin: 0;
  padding: 0;
}
.ai-items li {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  font-size: 13px;
}
.ai-item-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
