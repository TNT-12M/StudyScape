<template>
  <div class="hybrid-video">
    <video
      v-if="kind !== 'audio'"
      ref="mediaRef"
      controls
      playsinline
      preload="metadata"
      controlslist="nodownload noplaybackrate"
      disablepictureinpicture
      :poster="poster"
      class="hybrid-video-el"
      @contextmenu.prevent
      @timeupdate="onTimeUpdate"
      @ended="$emit('ended')"
      @loadedmetadata="onLoadedMetadata"
    />
    <audio
      v-else
      ref="mediaRef"
      controls
      preload="metadata"
      controlslist="nodownload noplaybackrate"
      class="hybrid-video-el hybrid-audio-el"
      @contextmenu.prevent
      @timeupdate="onTimeUpdate"
      @ended="$emit('ended')"
      @loadedmetadata="onLoadedMetadata"
    />
    <div v-if="watermark && kind !== 'audio'" class="hybrid-watermark">
      {{ watermark }}
    </div>
    <div v-if="error" class="hybrid-video-error">
      {{ error }}
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { phpKnowledgeApi } from '@/api/php-modules'
import { useSessionStore } from '@/store/modules/session'

const props = defineProps({
  src: { type: String, default: '' },
  poster: { type: String, default: '' },
  kind: { type: String, default: 'video' },
  startAt: { type: Number, default: 0 },
})
const emit = defineEmits(['timeupdate', 'ended'])

function onLoadedMetadata(event) {
  const el = event?.target
  if (!el || !props.startAt)
    return
  const duration = Number(el.duration) || 0
  if (props.startAt > 2 && (!duration || props.startAt < duration - 5))
    el.currentTime = props.startAt
}

function onTimeUpdate(event) {
  const el = event?.target
  if (!el)
    return
  emit('timeupdate', Math.floor(Number(el.currentTime) || 0), Math.floor(Number(el.duration) || 0))
}

const session = useSessionStore()
const mediaRef = ref(null)
const error = ref('')
const resolvedSrc = ref('')
let hls = null

const watermark = computed(() => {
  const user = session.user || {}
  return user.nickname || user.username || ''
})

function isInternalTokenUrl(value) {
  return /^\/api\.php\?action=knowledge_media&token=[a-f0-9]{32}(?:&|$)/.test(String(value || '').trim())
}

function hasTicket(value) {
  return /[?&]sig=[a-f0-9]{64}(?:&|$)/.test(String(value || '').trim())
}

function isHlsSource(value) {
  const url = String(value || '')
  return /\.m3u8(?:[?#]|$)/i.test(url)
    || /[?&](?:format|type)=hls(?:&|$)/i.test(url)
    || /[?&]playlist=1(?:&|$)/i.test(url)
}

function destroyHls() {
  if (hls) {
    hls.destroy()
    hls = null
  }
}

async function resolveSrc() {
  const raw = String(props.src || '').trim()
  if (!raw)
    return ''
  if (!isInternalTokenUrl(raw) || hasTicket(raw))
    return raw
  const match = raw.match(/[?&]token=([a-f0-9]{32})/)
  if (!match)
    return raw
  try {
    const result = await phpKnowledgeApi.mediaTicket(match[1])
    return result.data?.url || raw
  }
  catch (err) {
    error.value = err.message || '媒体播放凭证获取失败'
    return ''
  }
}

async function setup() {
  error.value = ''
  destroyHls()
  await nextTick()
  const media = mediaRef.value
  if (!media || !props.src)
    return

  const signed = await resolveSrc()
  if (!signed)
    return
  resolvedSrc.value = signed

  if (!isHlsSource(signed)) {
    media.src = signed
    return
  }

  const nativeHls = media.canPlayType('application/vnd.apple.mpegurl')
  if (nativeHls) {
    media.src = signed
    return
  }

  try {
    const { default: Hls } = await import('hls.js')
    if (!Hls.isSupported()) {
      error.value = '当前浏览器不支持 HLS 播放'
      return
    }
    hls = new Hls({
      enableWorker: true,
      lowLatencyMode: true,
      xhrSetup(xhr) {
        xhr.withCredentials = true
      },
    })
    hls.loadSource(signed)
    hls.attachMedia(media)
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data?.fatal)
        return
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR)
        error.value = 'HLS 分片加载失败，请检查 m3u8 / TS 地址、跨域配置或播放凭证是否过期'
      else if (data.type === Hls.ErrorTypes.MEDIA_ERROR)
        error.value = 'HLS 媒体解码失败'
      else
        error.value = 'HLS 播放失败'
    })
  }
  catch {
    error.value = 'HLS 播放器加载失败'
  }
}

onMounted(setup)
watch(() => [props.src, props.kind], setup)
onBeforeUnmount(destroyHls)
</script>

<style scoped>
.hybrid-video {
  position: relative;
  width: 100%;
}
.hybrid-video-el {
  display: block;
  width: 100%;
  max-height: 520px;
  background: #000;
  border-radius: 8px;
}
.hybrid-audio-el {
  max-height: none;
  background: transparent;
}
.hybrid-watermark {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 2;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.35);
  color: rgba(255, 255, 255, 0.55);
  font-size: 12px;
  pointer-events: none;
  user-select: none;
}
.hybrid-video-error {
  margin-top: 6px;
  color: var(--n-error-color);
  font-size: 12px;
}
</style>
