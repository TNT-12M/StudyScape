<template>
  <div
    class="sc-outer"
    :class="[
      `rarity-${card.rarity}`,
      card.variant ? `variant-${card.variant}` : '',
      { 'is-flipped': revealed, 'is-selected': selected, 'has-wish': card.wish_hit, 'is-destined': card.wish_guaranteed },
    ]"
    :data-no="card.no"
    :data-rarity="card.rarity"
    :data-variant="card.variant || ''"
    :data-revealed="revealed ? '1' : '0'"
  >
    <div class="sc-flip">
      <!-- 卡背：星尘原子纹章 -->
      <button
        type="button"
        class="sc-face sc-back"
        :aria-label="`第 ${index + 1} 张卡背，点击揭晓`"
        @click="onBackClick"
      >
        <span class="back-frame">
          <svg class="back-sigil" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id="sigilGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#fef08a" />
                <stop offset="50%" stop-color="#f5c542" />
                <stop offset="100%" stop-color="#d97706" />
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="none" stroke="url(#sigilGold)" stroke-width="1.4" opacity="0.75" />
            <circle cx="60" cy="60" r="41" fill="none" stroke="#fde68a" stroke-width="0.8" stroke-dasharray="3 4" opacity="0.65" />
            <g fill="none" stroke="url(#sigilGold)" stroke-width="1.5" opacity="0.9">
              <ellipse cx="60" cy="60" rx="32" ry="12" />
              <ellipse cx="60" cy="60" rx="32" ry="12" transform="rotate(60 60 60)" />
              <ellipse cx="60" cy="60" rx="32" ry="12" transform="rotate(120 60 60)" />
            </g>
            <circle cx="60" cy="60" r="6" fill="#fde68a" />
            <circle cx="92" cy="60" r="2.6" fill="#fef08a" />
            <circle cx="44" cy="32" r="2.6" fill="#fef08a" />
            <circle cx="44" cy="88" r="2.6" fill="#fef08a" />
          </svg>
          <span class="back-rarity-star">✦</span>
        </span>
        <span class="back-tap">轻触揭晓</span>
      </button>

      <!-- 卡面：3D 视差倾斜 + 全息镭射 + 星魂/心愿徽章 -->
      <div
        class="sc-face sc-front"
        :style="{ '--el-color': card.color || '#7dd3fc' }"
        role="button"
        :tabindex="revealed ? 0 : -1"
        :aria-label="`${card.rarity} ${card.symbol} ${card.name}`"
        @click="onFrontClick"
        @keydown.enter.prevent="onFrontClick"
        @keydown.space.prevent="onFrontClick"
      >
        <div
          class="sc-tilt"
          :style="tiltStyle"
          @pointermove="onPointerMove"
          @pointerleave="onPointerLeave"
        >
          <span v-if="card.wish_hit" class="sc-wish-ribbon">{{ card.wish_guaranteed ? '✨ 命定' : '💫 心愿' }}</span>
          <span v-if="card.variant" class="sc-variant-ribbon" :class="`vr-${card.variant}`">
            {{ card.variant === 'holo' ? '✧ 星耀' : '✦ 闪光' }}
          </span>
          <div class="sc-top">
            <span class="sc-no">{{ card.no }}</span>
            <span class="sc-rarity">{{ card.rarity === 'SSR' ? '👑 SSR' : (card.rarity === 'SR' ? '◆ SR' : '● R') }}</span>
          </div>
          <div class="sc-symbol-stage">
            <span class="orbit-ring ring-a" />
            <span class="orbit-ring ring-b" />
            <span class="sc-symbol">{{ card.symbol }}</span>
          </div>
          <div class="sc-name">
            {{ card.name }}
          </div>
          <div class="sc-cat">
            {{ card.cat || '元素' }}<span v-if="card.period"> · 周期 {{ card.period }}</span>
          </div>
          <div class="sc-skill">
            {{ shortSkill }}
          </div>

          <div class="sc-awaken" :class="{ 'is-up': Number(card.awaken_up) > 0 }" :title="`星魂 ${card.awaken || 0}/3（累计获得 ${card.copies || 1} 张）`">
            <span class="stars">
              <i v-for="s in 3" :key="s" :class="{ on: s <= Number(card.awaken || 0) }">★</i>
            </span>
            <span v-if="Number(card.awaken_up) > 0" class="up-pill">+{{ card.awaken_up }}</span>
          </div>

          <div class="sc-foot">
            <span v-if="card.is_new" class="new-badge">NEW</span>
            <span v-else class="dup-badge">+{{ card.essence_gained }} ✨</span>
          </div>
          <div class="sc-foil" />
          <div class="sc-sheen" />
          <div v-if="card.variant" class="sc-variant-glow" :class="`vg-${card.variant}`" />
          <template v-if="card.variant === 'holo'">
            <span class="holo-spark hs-1">✧</span>
            <span class="holo-spark hs-2">✧</span>
            <span class="holo-spark hs-3">✦</span>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  card: { type: Object, required: true },
  revealed: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
  index: { type: Number, default: 0 },
})
const emit = defineEmits(['reveal', 'select'])

const tiltX = ref(0)
const tiltY = ref(0)
const mx = ref(50)
const my = ref(50)

const shortSkill = computed(() => {
  const raw = String(props.card.skill || '')
  return raw.replace('次数', '').replace('加成', '').trim() || props.card.stat_label || ''
})

const tiltStyle = computed(() => ({
  'transform': `perspective(800px) rotateX(${tiltX.value}deg) rotateY(${tiltY.value}deg)`,
  '--mx': `${mx.value}%`,
  '--my': `${my.value}%`,
}))

function onBackClick() {
  if (!props.revealed)
    emit('reveal', props.index)
}

function onFrontClick() {
  if (props.revealed)
    emit('select', props.card)
}

function onPointerMove(e) {
  if (e.pointerType === 'touch')
    return
  const el = e.currentTarget
  if (!el)
    return
  const rect = el.getBoundingClientRect()
  if (!rect.width || !rect.height)
    return
  const px = (e.clientX - rect.left) / rect.width
  const py = (e.clientY - rect.top) / rect.height
  mx.value = Math.round(px * 100)
  my.value = Math.round(py * 100)
  tiltY.value = Number(((px - 0.5) * 18).toFixed(2))
  tiltX.value = Number(((0.5 - py) * 18).toFixed(2))
}

function onPointerLeave() {
  tiltX.value = 0
  tiltY.value = 0
  mx.value = 50
  my.value = 50
}
</script>

<style scoped>
.sc-outer {
  position: relative;
  width: 100%;
  height: 198px;
  perspective: 1000px;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.sc-flip {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.56s cubic-bezier(0.22, 0.85, 0.25, 1);
}
.sc-outer.is-flipped .sc-flip {
  transform: rotateY(180deg);
}
.sc-face {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
}

/* 卡背 */
.sc-back {
  cursor: pointer;
  border: 1.5px solid rgba(245, 197, 66, 0.55);
  background:
    radial-gradient(circle at 50% 38%, rgba(245, 197, 66, 0.28), transparent 58%),
    linear-gradient(160deg, #1b2350 0%, #0f1636 48%, #1d1a45 100%);
  box-shadow:
    0 10px 24px rgba(7, 11, 30, 0.32),
    0 0 16px rgba(245, 197, 66, 0.18),
    inset 0 0 18px rgba(245, 197, 66, 0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: #fde68a;
  padding: 10px;
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease;
}
.sc-back:hover {
  transform: translateY(-4px) scale(1.025);
  box-shadow:
    0 16px 28px rgba(7, 11, 30, 0.38),
    0 0 24px rgba(245, 197, 66, 0.42),
    inset 0 0 24px rgba(245, 197, 66, 0.2);
}
.back-frame {
  position: relative;
  width: 100%;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}
.back-sigil {
  width: 86%;
  max-width: 104px;
  height: auto;
  filter: drop-shadow(0 0 8px rgba(245, 197, 66, 0.45));
  animation: sigilBreath 3.2s ease-in-out infinite;
}
.back-rarity-star {
  position: absolute;
  bottom: 4px;
  font-size: 12px;
  color: #fde68a;
  opacity: 0.85;
}
.back-tap {
  font-size: 10.5px;
  letter-spacing: 1px;
  color: rgba(254, 243, 199, 0.85);
}

/* 卡面与流光边框 */
.sc-front {
  transform: rotateY(180deg);
  padding: 1.5px;
  background: rgba(128, 128, 128, 0.45);
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.2);
  cursor: pointer;
}
.sc-outer.rarity-R .sc-front {
  background: linear-gradient(160deg, #60a5fa, #2563eb 55%, #93c5fd);
  box-shadow:
    0 8px 20px rgba(37, 99, 235, 0.25),
    0 0 10px rgba(59, 130, 246, 0.2);
}
.sc-outer.rarity-SR .sc-front {
  background: linear-gradient(135deg, #e879f9, #9333ea 45%, #c084fc 70%, #f0abfc);
  box-shadow:
    0 10px 24px rgba(147, 51, 234, 0.32),
    0 0 16px rgba(168, 85, 247, 0.3);
}
.sc-outer.rarity-SSR .sc-front {
  background: conic-gradient(from 0deg, #fff7cc, #f59e0b, #fde047, #fb923c, #fef08a, #d97706, #fff7cc);
  background-size: 200% 200%;
  box-shadow:
    0 12px 28px rgba(245, 158, 11, 0.4),
    0 0 24px rgba(245, 197, 66, 0.45);
  animation: goldFlow 4s linear infinite;
}
.sc-outer.is-selected .sc-front {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
}

.sc-tilt {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 12.5px;
  padding: 7px 7px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  overflow: hidden;
  transform: perspective(800px) rotateX(0deg) rotateY(0deg);
  transition: transform 0.14s ease-out;
  background:
    radial-gradient(circle at 50% 26%, color-mix(in srgb, var(--el-color, #7dd3fc) 22%, transparent), transparent 62%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(244, 247, 251, 0.97));
  color: #1e293b;
}

.rarity-SSR .sc-tilt {
  background:
    radial-gradient(circle at 50% 24%, rgba(245, 197, 66, 0.32), transparent 64%),
    linear-gradient(180deg, #fffbeb, #fff7d6 70%, #fef3c7);
  color: #3b2604;
}
.rarity-SR .sc-tilt {
  background:
    radial-gradient(circle at 50% 24%, rgba(168, 85, 247, 0.22), transparent 64%),
    linear-gradient(180deg, #faf5ff, #f3e8ff 75%, #ede9fe);
  color: #3b0764;
}
.rarity-R .sc-tilt {
  background:
    radial-gradient(circle at 50% 24%, rgba(56, 189, 248, 0.2), transparent 64%),
    linear-gradient(180deg, #f8fbff, #eff6ff 80%, #e0f2fe);
  color: #172554;
}

.sc-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
  line-height: 1.2;
  opacity: 0.9;
  position: relative;
  z-index: 2;
}
.sc-rarity {
  font-weight: 800;
}
.rarity-SSR .sc-rarity {
  color: #b45309;
}
.rarity-SR .sc-rarity {
  color: #9333ea;
}
.rarity-R .sc-rarity {
  color: #2563eb;
}

.sc-symbol-stage {
  position: relative;
  height: 56px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sc-symbol {
  position: relative;
  z-index: 2;
  font-size: 34px;
  font-weight: 900;
  line-height: 1;
  color: var(--el-color, #0ea5e9);
  text-shadow:
    0 1px 0 rgba(255, 255, 255, 0.7),
    0 0 14px color-mix(in srgb, var(--el-color, #7dd3fc) 45%, transparent);
  filter: saturate(1.35) brightness(0.88);
}
.rarity-SSR .sc-symbol {
  filter: saturate(1.2) brightness(0.78);
}
.orbit-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--el-color, #7dd3fc) 40%, transparent);
  opacity: 0.7;
}
.ring-a {
  width: 52px;
  height: 30px;
  transform: rotate(-24deg);
}
.ring-b {
  width: 52px;
  height: 30px;
  transform: rotate(36deg);
}

.sc-name {
  font-size: 13px;
  font-weight: 800;
  line-height: 1.2;
  z-index: 2;
}
.sc-cat {
  font-size: 9.5px;
  opacity: 0.72;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  z-index: 2;
}
.sc-skill {
  margin-top: 3px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  padding: 2px 4px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.06);
  width: 100%;
  min-height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}

.sc-awaken {
  margin-top: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 15px;
  z-index: 2;
}
.stars {
  display: inline-flex;
  gap: 1px;
}
.stars i {
  font-style: normal;
  font-size: 10px;
  color: rgba(100, 116, 139, 0.3);
}
.stars i.on {
  color: #f59e0b;
  text-shadow: 0 0 5px rgba(245, 158, 11, 0.5);
}
.up-pill {
  font-size: 9px;
  font-weight: 900;
  color: #fff;
  background: linear-gradient(90deg, #f59e0b, #ef4444);
  border-radius: 999px;
  padding: 0 5px;
  line-height: 14px;
  animation: upPulse 1.2s ease-in-out infinite alternate;
}
.sc-awaken.is-up .stars i.on {
  animation: starPop 0.5s ease both;
}

.sc-foot {
  margin-top: auto;
  min-height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}
.new-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 6px;
  background: linear-gradient(90deg, #ef4444, #f97316);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
  box-shadow: 0 2px 6px rgba(239, 68, 68, 0.35);
}
.dup-badge {
  font-size: 11px;
  font-weight: 800;
  color: #7c3aed;
}

.sc-wish-ribbon {
  position: absolute;
  top: 22px;
  left: 0;
  z-index: 5;
  font-size: 9px;
  font-weight: 900;
  padding: 1px 6px 1px 5px;
  border-radius: 0 999px 999px 0;
  background: linear-gradient(90deg, #ec4899, #f59e0b);
  color: #fff;
  box-shadow: 0 2px 8px rgba(236, 72, 153, 0.4);
}

/* 卡面种类：闪光 / 星耀 / 命定 */
.sc-variant-ribbon {
  position: absolute;
  top: 22px;
  right: 0;
  z-index: 5;
  font-size: 9px;
  font-weight: 900;
  padding: 1px 5px 1px 6px;
  border-radius: 999px 0 0 999px;
  color: #fff;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.28);
}
.sc-variant-ribbon.vr-foil {
  background: linear-gradient(90deg, #0ea5e9, #22d3ee);
}
.sc-variant-ribbon.vr-holo {
  background: linear-gradient(90deg, #f472b6, #a855f7, #38bdf8);
}
.sc-variant-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 3;
  mix-blend-mode: screen;
}
.vg-foil {
  background: linear-gradient(115deg, transparent 35%, rgba(56, 189, 248, 0.35) 48%, transparent 62%);
  background-size: 220% 100%;
  opacity: 0.75;
  animation: foilSweep 3.6s linear infinite;
}
.vg-holo {
  background: conic-gradient(
    from 0deg,
    rgba(244, 114, 182, 0.4),
    rgba(250, 204, 21, 0.4),
    rgba(74, 222, 128, 0.4),
    rgba(56, 189, 248, 0.4),
    rgba(168, 85, 247, 0.4),
    rgba(244, 114, 182, 0.4)
  );
  opacity: 0.55;
  animation: holoSpin 6s linear infinite;
}
.variant-holo .sc-front {
  background: conic-gradient(from 0deg, #f472b6, #facc15, #4ade80, #38bdf8, #a855f7, #f472b6);
  background-size: 200% 200%;
  box-shadow:
    0 12px 30px rgba(168, 85, 247, 0.4),
    0 0 26px rgba(56, 189, 248, 0.42);
  animation: goldFlow 5s linear infinite;
}
.variant-foil .sc-front {
  background: linear-gradient(135deg, #22d3ee, #0284c7 45%, #67e8f9 70%, #a5f3fc);
  box-shadow:
    0 10px 26px rgba(14, 165, 233, 0.35),
    0 0 18px rgba(34, 211, 238, 0.35);
}
.variant-holo .sc-tilt {
  background:
    radial-gradient(circle at 50% 24%, rgba(244, 114, 182, 0.28), transparent 62%),
    radial-gradient(circle at 78% 80%, rgba(56, 189, 248, 0.28), transparent 58%),
    linear-gradient(180deg, #fffbff, #fdf2ff 60%, #eef6ff);
  color: #3b0764;
}
.is-destined .sc-front {
  outline: 2px dashed rgba(236, 72, 153, 0.7);
  outline-offset: 3px;
}
.holo-spark {
  position: absolute;
  z-index: 6;
  font-size: 11px;
  color: #fff;
  text-shadow: 0 0 8px #f0abfc;
  pointer-events: none;
  animation: sparkTwinkle 2.4s ease-in-out infinite;
}
.hs-1 {
  top: 8px;
  right: 10px;
}
.hs-2 {
  bottom: 26px;
  left: 8px;
  animation-delay: 0.8s;
}
.hs-3 {
  top: 42%;
  right: 6px;
  font-size: 9px;
  animation-delay: 1.4s;
}

/* 全息镭射与扫光 */
.sc-foil {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 3;
  background: linear-gradient(
    118deg,
    transparent 18%,
    rgba(255, 0, 128, 0.08) 30%,
    rgba(0, 229, 255, 0.12) 40%,
    rgba(255, 235, 59, 0.14) 50%,
    rgba(99, 102, 241, 0.1) 60%,
    transparent 76%
  );
  background-position: var(--mx, 50%) var(--my, 50%);
  background-size: 220% 220%;
  opacity: 0.55;
}
.rarity-SSR .sc-foil {
  opacity: 0.95;
}
.sc-sheen {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  background: radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(255, 255, 255, 0.42), transparent 55%);
  mix-blend-mode: soft-light;
  opacity: 0.55;
  transition: background-position 0.12s linear;
}
.sc-tilt:hover .sc-sheen {
  opacity: 0.85;
}

@keyframes goldFlow {
  0% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0% 50%;
  }
}
@keyframes holoSpin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes foilSweep {
  0% {
    background-position: -120% 0;
  }
  100% {
    background-position: 220% 0;
  }
}
@keyframes sparkTwinkle {
  0%,
  100% {
    opacity: 0.2;
    transform: scale(0.7);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}
@keyframes sigilBreath {
  0%,
  100% {
    transform: scale(0.96) rotate(0deg);
    opacity: 0.9;
  }
  50% {
    transform: scale(1.04) rotate(8deg);
    opacity: 1;
  }
}
@keyframes upPulse {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.12);
  }
}
@keyframes starPop {
  0% {
    transform: scale(0.4);
  }
  70% {
    transform: scale(1.35);
  }
  100% {
    transform: scale(1);
  }
}

@media (max-width: 640px) {
  .sc-outer {
    height: 172px;
  }
  .sc-tilt {
    padding: 5px 5px 4px;
  }
  .sc-symbol-stage {
    height: 44px;
  }
  .sc-symbol {
    font-size: 27px;
  }
  .sc-name {
    font-size: 12px;
  }
  .sc-cat {
    font-size: 9px;
  }
  .sc-skill {
    font-size: 9px;
    min-height: 20px;
    padding: 1px 2px;
  }
  .back-tap {
    font-size: 9.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sc-flip,
  .sc-tilt,
  .sc-back {
    transition-duration: 0.01ms !important;
  }
  .back-sigil,
  .sc-outer.rarity-SSR .sc-front,
  .variant-holo .sc-front,
  .vg-foil,
  .vg-holo,
  .holo-spark,
  .up-pill {
    animation: none !important;
  }
}
</style>
