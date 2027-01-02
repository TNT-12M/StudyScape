<template>
  <div class="boss-avatar" :class="[`boss-${bossId}`, `phase-${phase}`]" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <svg class="boss-svg" viewBox="12 12 176 176" xmlns="http://www.w3.org/2000/svg">
      <!-- 背景光环 -->
      <circle cx="100" cy="102" :r="phase === 2 ? 88 : 82" :fill="`url(#${gid('halo')})`" class="boss-halo" />

      <!-- 盐酸巨兽 -->
      <g v-if="bossId === 'acid'" class="boss-art">
        <path d="M152 162 C166 118 142 86 108 92 C78 98 54 122 52 152 C50 178 86 190 118 182 C138 177 152 168 152 162 Z" :fill="`url(#${gid('acidBody')})`" stroke="#0ea5b7" stroke-width="2" />
        <path d="M140 158 C120 172 92 176 72 164 C82 152 108 148 140 158 Z" fill="#bbf7d0" opacity="0.45" />
        <path d="M92 94 L100 78 L108 96 Z M112 92 L122 74 L128 94 Z M74 112 L62 98 L86 106 Z" fill="#67e8f9" stroke="#0e7490" stroke-width="1.2" />
        <!-- 头部 -->
        <path d="M118 86 C118 66 136 54 158 58 C176 61 186 78 180 94 C174 110 152 118 134 110 C124 105 118 96 118 86 Z" fill="#22d3ee" stroke="#0891b2" stroke-width="2.2" />
        <!-- 玻璃锥形瓶角 -->
        <path d="M142 58 L136 34 L156 46 L152 58 Z" fill="#a5f3fc" opacity="0.85" stroke="#0891b2" stroke-width="1.6" />
        <path d="M160 60 L172 38 L176 64 Z" fill="#67e8f9" opacity="0.8" stroke="#0891b2" stroke-width="1.6" />
        <circle cx="146" cy="41" r="3" fill="#ecfeff" />
        <circle cx="171" cy="47" r="2.4" fill="#ecfeff" />
        <!-- 眼睛 & 嘴 -->
        <ellipse cx="152" cy="78" rx="8" ry="6.5" fill="#fef08a" stroke="#0f172a" stroke-width="1.4" />
        <ellipse cx="152" cy="78" rx="2.4" ry="5.5" fill="#0f172a" />
        <path d="M154 100 C164 108 176 104 180 94" fill="none" stroke="#0e7490" stroke-width="2.6" stroke-linecap="round" />
        <path d="M156 99 L160 108 L164 100 Z M168 102 L171 111 L175 98 Z" fill="#f8fafc" stroke="#0e7490" stroke-width="1" />
        <!-- 酸液滴 & 气泡 -->
        <path d="M170 110 q4 8 0 12 q-6 -4 0 -12 Z" fill="#a3e635" class="acid-drop" />
        <path d="M182 100 q3 6 0 9 q-5 -3 0 -9 Z" fill="#a3e635" opacity="0.85" class="acid-drop drop2" />
        <circle cx="66" cy="86" r="7" fill="#67e8f9" opacity="0.4" class="bubble" />
        <circle cx="82" cy="66" r="5" fill="#67e8f9" opacity="0.38" class="bubble b2" />
        <circle cx="52" cy="108" r="4" fill="#a5f3fc" opacity="0.35" class="bubble b3" />
        <circle cx="96" cy="52" r="3.2" fill="#a5f3fc" opacity="0.4" class="bubble b2" />
      </g>

      <!-- 锈蚀魔像 -->
      <g v-else-if="bossId === 'rust'" class="boss-art">
        <!-- 肩甲 + 齿轮 -->
        <g class="gear gear-left" transform="translate(48 92)">
          <circle r="22" fill="#b45309" stroke="#7c2d12" stroke-width="2.4" />
          <circle r="14" fill="#f59e0b" opacity="0.55" />
          <circle r="5" fill="#451a03" />
          <path d="M0-22 L0-14 M0 22 L0 14 M-22 0 L-14 0 M22 0 L14 0 M-15-15 L-10-10 M15 15 L10 10 M-15 15 L-10 10 M15-15 L10-10" stroke="#7c2d12" stroke-width="4" stroke-linecap="round" />
        </g>
        <g class="gear gear-right" transform="translate(152 94)">
          <circle r="21" fill="#92400e" stroke="#7c2d12" stroke-width="2.4" />
          <circle r="12" fill="#f59e0b" opacity="0.5" />
          <circle r="4.5" fill="#451a03" />
          <path d="M0-21 L0-13 M0 21 L0 13 M-21 0 L-13 0 M21 0 L13 0 M-14-14 L-9-9 M14 14 L9 9 M-14 14 L-9 9 M14-14 L9-9" stroke="#7c2d12" stroke-width="4" stroke-linecap="round" />
        </g>
        <!-- 躯干 -->
        <path d="M58 112 L74 92 L126 92 L142 112 L136 168 L112 178 L88 178 L64 168 Z" fill="#c2410c" stroke="#7c2d12" stroke-width="2.6" stroke-linejoin="round" />
        <path d="M74 96 L126 96 L118 130 L82 130 Z" fill="#ea580c" opacity="0.55" />
        <!-- 胸核裂纹 -->
        <path d="M100 108 L92 126 L102 124 L96 146 L110 120 L101 122 Z" fill="#fde047" class="molten-core" />
        <circle cx="100" cy="124" r="15" fill="#fbbf24" opacity="0.28" class="molten-glow" />
        <!-- 头部 -->
        <path d="M78 62 L122 62 L130 82 L116 96 L84 96 L70 82 Z" fill="#9a3412" stroke="#7c2d12" stroke-width="2.4" />
        <rect x="82" y="54" width="36" height="10" rx="3" fill="#78350f" />
        <circle cx="100" cy="78" r="9" fill="#7f1d1d" stroke="#450a0a" stroke-width="2" />
        <circle cx="100" cy="78" r="4.5" fill="#f87171" class="rust-eye" />
        <!-- 巨拳 -->
        <path d="M36 128 L62 120 L72 142 L64 168 L42 172 L28 152 Z" fill="#9a3412" stroke="#7c2d12" stroke-width="2.4" />
        <path d="M164 128 L138 120 L128 142 L136 168 L158 172 L172 152 Z" fill="#9a3412" stroke="#7c2d12" stroke-width="2.4" />
        <path d="M40 140 L54 134 M44 152 L58 146 M160 140 L146 134 M156 152 L142 146" stroke="#fbbf24" stroke-width="2" opacity="0.6" stroke-linecap="round" />
        <!-- 铆钉 -->
        <circle cx="70" cy="112" r="2.5" fill="#fde68a" />
        <circle cx="130" cy="112" r="2.5" fill="#fde68a" />
        <circle cx="74" cy="164" r="2.5" fill="#fde68a" />
        <circle cx="126" cy="164" r="2.5" fill="#fde68a" />
        <path d="M100 178 L96 190 L104 190 Z" fill="#78350f" />
      </g>

      <!-- 烈焰魔龙 -->
      <g v-else-if="bossId === 'flame'" class="boss-art">
        <!-- 双翼 -->
        <path d="M90 108 C64 82 34 70 16 78 C26 90 30 98 28 112 C40 104 48 112 46 124 C58 118 64 126 62 138 C74 132 82 140 86 150 Z" fill="#dc2626" opacity="0.9" stroke="#991b1b" stroke-width="2" />
        <path d="M110 108 C136 82 166 70 184 78 C174 90 170 98 172 112 C160 104 152 112 154 124 C142 118 136 126 138 138 C126 132 118 140 114 150 Z" fill="#dc2626" opacity="0.9" stroke="#991b1b" stroke-width="2" />
        <path d="M74 114 C52 98 32 94 22 98 C34 104 36 110 34 118 C46 114 54 122 52 130 C64 126 72 132 78 138 Z" fill="#f97316" opacity="0.75" />
        <path d="M126 114 C148 98 168 94 178 98 C166 104 164 110 166 118 C154 114 146 122 148 130 C136 126 128 132 122 138 Z" fill="#f97316" opacity="0.75" />
        <!-- 火焰鬃毛（三层） -->
        <path d="M78 92 C74 62 88 46 104 38 C100 52 108 54 116 46 C118 60 128 58 138 46 C140 66 132 80 126 94 Z" fill="#dc2626" />
        <path d="M86 92 C84 68 94 56 106 50 C104 60 110 62 118 54 C120 66 126 64 132 56 C132 72 126 82 122 94 Z" fill="#f97316" />
        <path d="M92 92 C92 74 100 64 110 60 C108 68 118 66 124 64 C124 74 120 82 118 94 Z" fill="#fde047" />
        <!-- 头部 -->
        <path d="M84 94 C88 76 112 70 130 80 C144 86 152 98 146 110 C140 122 118 126 102 122 C90 118 82 108 84 94 Z" fill="#ea580c" stroke="#7f1d1d" stroke-width="2.4" />
        <!-- 龙角 -->
        <path d="M96 78 C90 62 80 52 70 50 C78 58 80 68 84 82 Z" fill="#fde68a" stroke="#92400e" stroke-width="1.4" />
        <path d="M118 74 C122 58 132 48 144 46 C136 56 132 66 128 78 Z" fill="#fde68a" stroke="#92400e" stroke-width="1.4" />
        <!-- 眼睛 -->
        <ellipse cx="118" cy="94" rx="7" ry="5" fill="#fef08a" stroke="#7f1d1d" stroke-width="1.4" />
        <ellipse cx="118" cy="94" rx="1.8" ry="4.6" fill="#7f1d1d" />
        <!-- 张开的嘴与獠牙 -->
        <path d="M104 110 L144 106 L138 120 L108 120 Z" fill="#7f1d1d" />
        <path d="M112 108 L116 118 L120 108 Z M128 106 L132 116 L136 106 Z" fill="#fef9c3" />
        <path d="M108 114 Q124 126 138 114 Q128 134 108 114 Z" fill="#f97316" opacity="0.9" class="dragon-breath" />
        <!-- 火星 -->
        <circle cx="150" cy="122" r="3" fill="#fde047" class="ember" />
        <circle cx="162" cy="108" r="2" fill="#f97316" class="ember e2" />
        <circle cx="142" cy="136" r="2.2" fill="#fde047" class="ember e3" />
      </g>

      <!-- 电离子风暴 -->
      <g v-else-if="bossId === 'thunder'" class="boss-art">
        <!-- 等离子电核 -->
        <circle cx="100" cy="100" r="38" :fill="`url(#${gid('plasma')})`" class="plasma-orb" />
        <circle cx="100" cy="100" r="20" fill="#f5f3ff" opacity="0.85" class="plasma-core" />
        <!-- 铜线圈轨道 -->
        <ellipse cx="100" cy="100" rx="66" ry="26" fill="none" stroke="#fbbf24" stroke-width="4" opacity="0.8" transform="rotate(-24 100 100)" />
        <ellipse cx="100" cy="100" rx="66" ry="26" fill="none" stroke="#f59e0b" stroke-width="3.4" opacity="0.7" transform="rotate(38 100 100)" />
        <ellipse cx="100" cy="100" rx="58" ry="22" fill="none" stroke="#c4b5fd" stroke-width="2.4" opacity="0.75" transform="rotate(90 100 100)" />
        <!-- 闪电弧（三层） -->
        <path d="M132 74 L148 58 L142 76 L164 66 L144 92 L150 78 Z" fill="#e9d5ff" class="arc" />
        <path d="M70 74 L48 54 L58 76 L36 72 L58 94 Z" fill="#c4b5fd" opacity="0.9" class="arc a2" />
        <path d="M102 138 L92 156 L104 154 L98 178 L118 150 L106 152 Z" fill="#e9d5ff" class="arc a3" />
        <path d="M68 126 L46 136 L62 140 L48 160 L76 140 L62 138 Z" fill="#a78bfa" opacity="0.85" class="arc a2" />
        <path d="M134 122 L156 128 L142 136 L160 152 L130 140 L144 134 Z" fill="#c4b5fd" opacity="0.85" class="arc" />
        <!-- 悬浮带电晶体 -->
        <path d="M38 96 L44 86 L50 96 L44 108 Z" fill="#67e8f9" class="crystal" />
        <path d="M154 96 L160 86 L166 96 L160 108 Z" fill="#f0abfc" class="crystal c2" />
        <circle cx="58" cy="120" r="2.4" fill="#fef08a" class="spark" />
        <circle cx="146" cy="66" r="2" fill="#fef08a" class="spark s2" />
      </g>

      <!-- 硅晶暴君 · 棱镜晶核 -->
      <g v-else-if="bossId === 'crystal'" class="boss-art boss-crystal">
        <!-- 折射光束 -->
        <path d="M100 96 L28 42 L44 62 Z" fill="#7dd3fc" opacity="0.28" class="prism-ray" />
        <path d="M100 96 L174 46 L156 66 Z" fill="#c4b5fd" opacity="0.26" class="prism-ray r2" />
        <path d="M100 96 L154 166 L124 152 Z" fill="#67e8f9" opacity="0.22" class="prism-ray r3" />
        <!-- 棱镜光环 -->
        <ellipse cx="100" cy="112" rx="72" ry="22" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="7 6" opacity="0.7" transform="rotate(-16 100 112)" class="prism-orbit" />
        <ellipse cx="100" cy="112" rx="62" ry="18" fill="none" stroke="#a5f3fc" stroke-width="1.5" opacity="0.55" transform="rotate(24 100 112)" />
        <!-- 悬浮碎晶 -->
        <g class="prism-shard s1">
          <path d="M36 92 L46 70 L56 92 L46 112 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.6" />
          <path d="M46 70 L46 112 L56 92 Z" fill="#bae6fd" opacity="0.6" />
        </g>
        <g class="prism-shard s2">
          <path d="M144 86 L156 62 L168 86 L156 110 Z" fill="#7dd3fc" stroke="#0369a1" stroke-width="1.6" />
          <path d="M156 62 L156 110 L168 86 Z" fill="#e0f2fe" opacity="0.6" />
        </g>
        <g class="prism-shard s3">
          <path d="M62 140 L70 124 L78 140 L70 154 Z" fill="#a5f3fc" stroke="#0369a1" stroke-width="1.3" />
        </g>
        <g class="prism-shard s4">
          <path d="M124 144 L132 128 L140 144 L132 158 Z" fill="#c4b5fd" stroke="#6d28d9" stroke-width="1.3" />
        </g>
        <!-- 玄武岩基座 -->
        <path d="M62 158 L82 146 L118 146 L138 158 L128 180 L72 180 Z" fill="#1e293b" stroke="#0f172a" stroke-width="2.2" />
        <path d="M82 146 L118 146 L112 158 L88 158 Z" fill="#334155" />
        <!-- 主晶核（六方石英柱） -->
        <path d="M100 34 L126 58 L126 130 L100 152 L74 130 L74 58 Z" fill="#0ea5e9" stroke="#0369a1" stroke-width="2.4" stroke-linejoin="round" />
        <path d="M100 34 L100 152 L74 130 L74 58 Z" fill="#38bdf8" opacity="0.72" />
        <path d="M100 34 L126 58 L100 72 L74 58 Z" fill="#e0f2fe" opacity="0.82" />
        <path d="M74 58 L100 72 L100 152 L74 130 Z" fill="#7dd3fc" opacity="0.5" />
        <path d="M126 58 L100 72 L100 152 L126 130 Z" fill="#0284c7" opacity="0.55" />
        <!-- 晶核裂纹与核心之眼 -->
        <path d="M88 86 L100 96 L112 84 M92 116 L100 106 L110 118" fill="none" stroke="#e0f2fe" stroke-width="1.8" opacity="0.8" class="prism-crack" />
        <circle cx="100" cy="100" r="12" fill="#e0f2fe" opacity="0.55" class="prism-core" />
        <path d="M100 92 L106 100 L100 108 L94 100 Z" fill="#f0f9ff" class="prism-eye" />
        <circle cx="100" cy="100" r="3" fill="#0284c7" />
        <!-- 侧翼晶尖 -->
        <path d="M74 126 L58 104 L62 148 L74 158 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.8" />
        <path d="M126 126 L142 104 L138 148 L126 158 Z" fill="#7dd3fc" stroke="#0369a1" stroke-width="1.8" />
        <text x="100" y="188" text-anchor="middle" font-size="12" font-weight="800" fill="#bae6fd" font-family="ui-monospace, Consolas, monospace">SiO₂</text>
      </g>

      <!-- 摩尔深渊巨鲲 -->
      <g v-else class="boss-art boss-mole">
        <!-- 星云底 -->
        <ellipse cx="100" cy="106" rx="80" ry="58" fill="#312e81" opacity="0.35" />
        <circle cx="40" cy="64" r="2" fill="#e0e7ff" class="star" />
        <circle cx="166" cy="72" r="1.8" fill="#e0e7ff" class="star" />
        <circle cx="54" cy="154" r="1.6" fill="#fef08a" class="star" />
        <circle cx="158" cy="144" r="2.2" fill="#fde68a" class="star" />
        <circle cx="86" cy="40" r="1.4" fill="#fff" class="star" />
        <!-- 巨鲲身体 -->
        <path d="M30 116 C40 86 78 70 112 76 C142 82 164 102 162 124 C160 146 134 160 102 158 C70 156 40 146 30 130 Z" :fill="`url(#${gid('whale')})`" stroke="#4338ca" stroke-width="2.4" />
        <!-- 尾部 -->
        <path d="M32 118 C18 108 10 104 4 104 C10 114 10 122 4 136 C16 134 26 128 36 124 Z" fill="#6366f1" stroke="#4338ca" stroke-width="2" />
        <!-- 肚皮 -->
        <path d="M48 134 C74 150 126 152 152 132 C142 148 120 156 98 156 C76 156 60 148 48 134 Z" fill="#a5b4fc" opacity="0.55" />
        <!-- 鱼鳍 -->
        <path d="M104 140 C100 154 92 164 80 168 C92 172 108 164 116 148 Z" fill="#818cf8" stroke="#4338ca" stroke-width="1.8" />
        <path d="M60 104 C48 96 42 86 42 78 C52 82 60 88 68 96 Z" fill="#818cf8" opacity="0.85" />
        <!-- 元素周期表方块 -->
        <g font-size="9" font-weight="700" font-family="system-ui, sans-serif" text-anchor="middle">
          <rect x="72" y="80" width="19" height="19" rx="3" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1" />
          <text x="81.5" y="93" fill="#fff">H</text>
          <rect x="94" y="78" width="19" height="19" rx="3" fill="#f59e0b" stroke="#fef3c7" stroke-width="1" />
          <text x="103.5" y="91" fill="#fff">C</text>
          <rect x="116" y="82" width="19" height="19" rx="3" fill="#22c55e" stroke="#dcfce7" stroke-width="1" />
          <text x="125.5" y="95" fill="#fff">N</text>
          <rect x="138" y="90" width="17" height="17" rx="3" fill="#ef4444" stroke="#fee2e2" stroke-width="1" />
          <text x="146.5" y="102" fill="#fff" font-size="8">O</text>
        </g>
        <!-- 眼睛 -->
        <circle cx="66" cy="118" r="6.5" fill="#fef9c3" />
        <circle cx="66" cy="118" r="2.8" fill="#1e1b4b" />
        <!-- 分子轨道环 -->
        <ellipse cx="100" cy="112" rx="74" ry="20" fill="none" stroke="#fde68a" stroke-width="1.8" stroke-dasharray="5 7" opacity="0.65" transform="rotate(-18 100 112)" class="orbit" />
        <!-- 阿伏伽德罗常数 -->
        <text x="100" y="184" text-anchor="middle" font-size="13" font-weight="800" fill="#fde68a" font-family="ui-monospace, Consolas, monospace">6.02×10²³</text>
      </g>
    </svg>
    <span v-if="phase === 3" class="ko-badge">💫</span>
    <span v-if="phase === 2" class="rage-badge">🔥 狂暴</span>
  </div>
</template>

<script setup>
defineProps({
  bossId: { type: String, default: 'acid' },
  color: { type: String, default: '#22d3ee' },
  phase: { type: Number, default: 1 },
  size: { type: Number, default: 150 },
})

const uid = Math.random().toString(36).slice(2, 9)
function gid(name) {
  return `${name}-${uid}`
}
</script>

<style scoped>
.boss-avatar {
  position: relative;
  flex: none;
  filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.25));
}
.boss-svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
}
.boss-art {
  transform-origin: 100px 110px;
  animation: bossFloat 3.6s ease-in-out infinite;
}
.phase-2 .boss-art {
  animation-duration: 1.9s;
}
.phase-2 .boss-svg {
  filter: drop-shadow(0 0 10px rgba(239, 68, 68, 0.55));
}
.phase-2 .boss-halo {
  fill: rgba(239, 68, 68, 0.32) !important;
  animation: ragePulse 1.1s ease-in-out infinite alternate;
}
.phase-3 .boss-svg {
  filter: saturate(0.3) brightness(0.9);
  opacity: 0.78;
}
.phase-3 .boss-art {
  animation: none;
  transform: rotate(-6deg) translateY(4px);
}
.ko-badge {
  position: absolute;
  top: 6%;
  right: 8%;
  font-size: 22px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
}
.rage-badge {
  position: absolute;
  left: 50%;
  bottom: 2%;
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.92);
  color: #fff;
  white-space: nowrap;
}
.phase-2 .boss-halo,
.phase-1 .boss-halo {
  transition: fill 0.4s ease;
}
/* 细部动效 */
.bubble {
  animation: bubbleUp 2.8s ease-in-out infinite;
  transform-origin: center;
}
.b100 {
  animation-delay: 0.4s;
}
.b2 {
  animation-delay: 0.9s;
}
.b3 {
  animation-delay: 1.5s;
}
.acid-drop {
  animation: dropFall 1.9s ease-in infinite;
}
.drop2 {
  animation-delay: 0.7s;
}
.gear-left {
  transform-box: fill-box;
  transform-origin: center;
  animation: spinSlow 7s linear infinite;
}
.gear-right {
  transform-box: fill-box;
  transform-origin: center;
  animation: spinRev 5.5s linear infinite;
}
.molten-core {
  animation: corePulse 1.2s ease-in-out infinite alternate;
}
.molten-glow {
  animation: corePulse 1.6s ease-in-out infinite alternate;
}
.rust-eye {
  animation: eyeBlink 2.4s ease-in-out infinite;
}
.dragon-breath {
  transform-origin: 108px 114px;
  animation: breath 1.3s ease-in-out infinite alternate;
}
.ember {
  animation: emberRise 2.2s ease-out infinite;
}
.e2 {
  animation-delay: 0.5s;
}
.e3 {
  animation-delay: 1.1s;
}
.plasma-orb {
  animation: orbPulse 1.4s ease-in-out infinite alternate;
  transform-origin: 100px 100px;
}
.plasma-core {
  animation: orbPulse 0.8s ease-in-out infinite alternate;
  transform-origin: 100px 100px;
}
.prism-core {
  animation: orbPulse 1.5s ease-in-out infinite alternate;
  transform-origin: 100px 100px;
}
.prism-eye {
  animation: prismGleam 1.2s ease-in-out infinite alternate;
  transform-origin: 100px 100px;
}
.prism-crack {
  animation: arcFlicker 1.6s ease-in-out infinite;
}
.prism-ray {
  animation: prismShine 2.4s ease-in-out infinite alternate;
  transform-origin: 100px 96px;
}
.r2 {
  animation-delay: 0.6s;
}
.r3 {
  animation-delay: 1.2s;
}
.prism-shard {
  transform-box: fill-box;
  transform-origin: center;
  animation: crystalFloat 2.8s ease-in-out infinite alternate;
}
.prism-shard.s2 {
  animation-delay: 0.7s;
}
.prism-shard.s3 {
  animation-delay: 1.3s;
}
.prism-shard.s4 {
  animation-delay: 0.35s;
}
.prism-orbit {
  transform-origin: 100px 112px;
  animation: spinSlow 14s linear infinite;
}
.arc {
  animation: arcFlicker 0.9s steps(2, end) infinite;
}
.a2 {
  animation-delay: 0.25s;
}
.a3 {
  animation-delay: 0.5s;
}
.crystal {
  animation: crystalFloat 2.6s ease-in-out infinite alternate;
}
.c2 {
  animation-delay: 0.8s;
}
.spark {
  animation: eyeBlink 1.6s ease-in-out infinite;
}
.s2 {
  animation-delay: 0.6s;
}
.star {
  animation: eyeBlink 2.2s ease-in-out infinite;
}
.orbit {
  transform-box: fill-box;
  transform-origin: center;
  animation: orbitSway 5s ease-in-out infinite alternate;
}
@keyframes bossFloat {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}
@keyframes ragePulse {
  from {
    opacity: 0.7;
    transform: scale(0.98);
    transform-origin: center;
  }
  to {
    opacity: 1;
    transform: scale(1.04);
    transform-origin: center;
  }
}
@keyframes bubbleUp {
  0% {
    transform: translateY(4px);
    opacity: 0;
  }
  30% {
    opacity: 0.55;
  }
  100% {
    transform: translateY(-18px);
    opacity: 0;
  }
}
@keyframes dropFall {
  0% {
    transform: translateY(-2px);
    opacity: 1;
  }
  100% {
    transform: translateY(14px);
    opacity: 0;
  }
}
@keyframes spinSlow {
  to {
    transform: rotate(360deg);
  }
}
@keyframes spinRev {
  to {
    transform: rotate(-360deg);
  }
}
@keyframes corePulse {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 1;
  }
}
@keyframes eyeBlink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
@keyframes breath {
  from {
    transform: scaleY(0.8);
    opacity: 0.65;
  }
  to {
    transform: scaleY(1.25);
    opacity: 1;
  }
}
@keyframes emberRise {
  0% {
    transform: translateY(4px);
    opacity: 0;
  }
  30% {
    opacity: 1;
  }
  100% {
    transform: translateY(-16px);
    opacity: 0;
  }
}
@keyframes orbPulse {
  from {
    transform: scale(0.94);
  }
  to {
    transform: scale(1.06);
  }
}
@keyframes arcFlicker {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
@keyframes crystalFloat {
  from {
    transform: translateY(2px) rotate(-4deg);
    transform-origin: center;
  }
  to {
    transform: translateY(-5px) rotate(5deg);
    transform-origin: center;
  }
}
@keyframes orbitSway {
  from {
    transform: rotate(-22deg);
  }
  to {
    transform: rotate(-4deg);
  }
}
@keyframes prismGleam {
  from {
    transform: scale(0.9) rotate(-12deg);
    opacity: 0.8;
  }
  to {
    transform: scale(1.18) rotate(12deg);
    opacity: 1;
  }
}
@keyframes prismShine {
  from {
    opacity: 0.14;
    transform: scale(0.96);
  }
  to {
    opacity: 0.42;
    transform: scale(1.04);
  }
}
@media (prefers-reduced-motion: reduce) {
  .boss-art,
  .boss-halo,
  .bubble,
  .acid-drop,
  .gear-left,
  .gear-right,
  .molten-core,
  .molten-glow,
  .rust-eye,
  .dragon-breath,
  .ember,
  .prism-core,
  .prism-eye,
  .prism-crack,
  .prism-ray,
  .prism-shard,
  .prism-orbit,
  .plasma-orb,
  .plasma-core,
  .arc,
  .crystal,
  .spark,
  .star,
  .orbit {
    animation: none !important;
  }
}
</style>
