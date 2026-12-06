<template>
  <div v-if="materials.length" class="material-list">
    <n-card v-for="material in materials" :key="material.id" size="small" class="material-item">
      <div class="material-head">
        <div class="material-title">
          <span class="material-icon">{{ knowledgeMaterialIcon(material.material_type) }}</span>
          <span>{{ material.title || knowledgeMaterialTypeLabel(material.material_type) }}</span>
        </div>
        <n-tag size="small" :bordered="false">
          {{ knowledgeMaterialTypeLabel(material.material_type) }}
        </n-tag>
      </div>
      <div v-if="material.content" class="material-content" v-html="renderRichText(material.content)" />
      <div v-if="material.media_url" class="material-media">
        <HybridVideoPlayer
          v-if="(material.material_type === 'video' || material.material_type === 'animation' || material.material_type === 'audio') && isPlayableMediaUrl(material.media_url)"
          :src="material.media_url"
          :kind="material.material_type === 'audio' ? 'audio' : 'video'"
          class="material-video"
        />
        <n-button v-else tag="a" :href="material.media_url" target="_blank" rel="noopener noreferrer" size="small" secondary type="primary">
          打开{{ knowledgeMaterialTypeLabel(material.material_type) }}链接
        </n-button>
      </div>
    </n-card>
  </div>
  <n-empty v-else description="暂无学习资料" />
</template>

<script setup>
import { knowledgeMaterialIcon, knowledgeMaterialTypeLabel } from '@/utils/knowledge'
import { renderRichText } from '@/views/user/components/question-utils'
import HybridVideoPlayer from './HybridVideoPlayer.vue'

defineProps({
  materials: { type: Array, default: () => [] },
})

function isInternalMediaUrl(value) {
  return /^\/api\.php\?action=knowledge_media&token=[a-f0-9]{32}(?:&format=hls)?$/.test(String(value || '').trim())
}

function isPlayableMediaUrl(value) {
  const url = String(value || '').trim()
  return isInternalMediaUrl(url)
    || /\.m3u8(?:[?#]|$)/i.test(url)
    || /[?&](?:format|type)=hls(?:&|$)/i.test(url)
    || /\.(?:mp4|webm|ogv|mov|m4v|mp3|m4a|aac|wav|ogg|flac|opus)(?:[?#]|$)/i.test(url)
}
</script>

<style scoped>
.material-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.material-item {
  background: var(--n-color-embedded);
}
.material-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.material-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.material-icon {
  font-size: 16px;
}
.material-content {
  margin-top: 10px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.material-content :deep(img) {
  max-width: 100%;
  max-height: 360px;
  object-fit: contain;
}
.material-content :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
}
.material-media {
  margin-top: 10px;
}
.material-video {
  width: 100%;
  max-width: 680px;
  max-height: 420px;
  border-radius: 6px;
  background: #000;
}
</style>
