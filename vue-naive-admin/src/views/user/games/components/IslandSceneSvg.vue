<template>
  <div class="island-stage" :class="{ night }">
    <svg
      class="island-svg"
      viewBox="0 0 800 560"
      role="group"
      aria-label="化学小岛海岛地图：点击站点查看关卡与建设，点击漂流瓶领取每日星尘"
    >
      <defs>
        <linearGradient id="isg-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#35b6d6" />
          <stop offset="45%" stop-color="#1481a6" />
          <stop offset="100%" stop-color="#0a3d5c" />
        </linearGradient>
        <radialGradient id="isg-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff6b8" />
          <stop offset="60%" stop-color="#ffd75e" />
          <stop offset="100%" stop-color="#ffb52e" />
        </radialGradient>
        <radialGradient id="isg-grass" cx="42%" cy="35%" r="75%">
          <stop offset="0%" stop-color="#9be38b" />
          <stop offset="45%" stop-color="#59bd6e" />
          <stop offset="100%" stop-color="#2f8d52" />
        </radialGradient>
        <linearGradient id="isg-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fbeab4" />
          <stop offset="100%" stop-color="#dfb469" />
        </linearGradient>
        <linearGradient id="isg-cliff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a67a52" />
          <stop offset="55%" stop-color="#7d5638" />
          <stop offset="100%" stop-color="#5a3d29" />
        </linearGradient>
        <linearGradient id="isg-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0a1a4a" />
          <stop offset="100%" stop-color="#1e2a6b" />
        </linearGradient>
        <radialGradient id="isg-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe58a" stop-opacity="0.95" />
          <stop offset="100%" stop-color="#ffe58a" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- 海面 -->
      <rect width="800" height="560" fill="url(#isg-sea)" />
      <g aria-hidden="true">
        <circle cx="676" cy="82" r="72" fill="url(#isg-glow)" opacity="0.55" />
        <circle cx="676" cy="82" r="34" fill="url(#isg-sun)" />
        <g class="cloud c1" opacity="0.85">
          <ellipse cx="130" cy="78" rx="46" ry="16" fill="#ffffff" />
          <ellipse cx="160" cy="66" rx="30" ry="18" fill="#ffffff" />
          <ellipse cx="96" cy="70" rx="24" ry="13" fill="#ffffff" />
        </g>
        <g class="cloud c2" opacity="0.7">
          <ellipse cx="450" cy="58" rx="40" ry="14" fill="#ffffff" />
          <ellipse cx="478" cy="46" rx="26" ry="15" fill="#ffffff" />
        </g>
        <!-- 远处波纹 -->
        <g class="wave-track w1">
          <path d="M-160 120 Q-120 108 -80 120 T0 120 T80 120 T160 120 T240 120 T320 120 T400 120 T480 120 T560 120 T640 120 T720 120 T800 120 T880 120 T960 120 V140 H-160 Z" fill="#ffffff" opacity="0.10" />
        </g>
        <g class="wave-track w2">
          <path d="M-160 500 Q-120 488 -80 500 T0 500 T80 500 T160 500 T240 500 T320 500 T400 500 T480 500 T560 500 T640 500 T720 500 T800 500 T880 500 T960 500 V560 H-160 Z" fill="#ffffff" opacity="0.12" />
        </g>
        <g class="wave-track w3">
          <path d="M-160 530 Q-120 520 -80 530 T0 530 T80 530 T160 530 T240 530 T320 530 T400 530 T480 530 T560 530 T640 530 T720 530 T800 530 T880 530 T960 530 V560 H-160 Z" fill="#ffffff" opacity="0.08" />
        </g>
        <!-- 海面闪光 -->
        <circle cx="96" cy="170" r="2.4" fill="#fff" opacity="0.6" />
        <circle cx="714" cy="210" r="2" fill="#fff" opacity="0.55" />
        <circle cx="660" cy="430" r="2.6" fill="#fff" opacity="0.45" />
        <circle cx="120" cy="470" r="2" fill="#fff" opacity="0.5" />
        <circle cx="60" cy="300" r="1.8" fill="#fff" opacity="0.5" />
        <circle cx="750" cy="330" r="2.2" fill="#fff" opacity="0.45" />
      </g>

      <!-- 岛屿基座（等距分层：深色崖壁 → 沙滩 → 草地） -->
      <g aria-hidden="true" class="island-body">
        <ellipse cx="402" cy="368" rx="300" ry="148" fill="#062b40" opacity="0.35" />
        <ellipse cx="402" cy="336" rx="288" ry="142" fill="url(#isg-cliff)" />
        <ellipse cx="402" cy="330" rx="288" ry="142" fill="url(#isg-cliff)" opacity="0.65" />
        <ellipse cx="402" cy="300" rx="292" ry="144" fill="url(#isg-sand)" />
        <ellipse cx="402" cy="290" rx="266" ry="124" fill="url(#isg-grass)" />
        <ellipse cx="340" cy="236" rx="150" ry="54" fill="#ffffff" opacity="0.10" />
        <!-- 草地细节：小草丛、花 -->
        <g fill="#2a7f48" opacity="0.65">
          <path d="M180 250 q6 -14 12 0 q6 -12 12 0 z" />
          <path d="M600 340 q6 -14 12 0 q6 -12 12 0 z" />
          <path d="M300 392 q6 -14 12 0 q6 -12 12 0 z" />
          <path d="M470 226 q6 -14 12 0 q6 -12 12 0 z" />
        </g>
        <g>
          <circle cx="205" cy="232" r="3" fill="#ff9fb2" />
          <circle cx="215" cy="226" r="2.4" fill="#ffe58a" />
          <circle cx="600" cy="226" r="2.8" fill="#ff9fb2" />
          <circle cx="320" cy="372" r="2.6" fill="#ffffff" />
          <circle cx="480" cy="398" r="2.4" fill="#ffe58a" />
          <circle cx="560" cy="318" r="2.6" fill="#ff9fb2" />
          <circle cx="170" cy="318" r="2.2" fill="#ffffff" />
        </g>
        <!-- 岸边礁石 -->
        <g fill="#6f7f88">
          <ellipse cx="120" cy="366" rx="15" ry="9" />
          <ellipse cx="684" cy="330" rx="16" ry="10" />
          <ellipse cx="640" cy="402" rx="12" ry="8" />
          <ellipse cx="150" cy="300" rx="10" ry="7" />
        </g>
      </g>

      <!-- 站点之间的石板小路 -->
      <g aria-hidden="true" class="routes">
        <path d="M215 310 Q 260 262 330 205" fill="none" stroke="#fbeab4" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10" opacity="0.75" />
        <path d="M330 205 Q 380 240 405 262" fill="none" stroke="#fbeab4" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10" opacity="0.75" />
        <path d="M405 262 Q 470 250 520 195" fill="none" stroke="#fbeab4" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10" opacity="0.75" />
        <path d="M405 262 Q 480 262 600 285" fill="none" stroke="#fbeab4" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10" opacity="0.75" />
        <path d="M405 262 Q 420 330 395 384" fill="none" stroke="#fbeab4" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10" opacity="0.75" />
        <path d="M405 262 Q 450 330 505 360" fill="none" stroke="#fbeab4" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10" opacity="0.75" />
      </g>

      <!-- 中央研究基地 -->
      <g
        class="base-node"
        role="button"
        tabindex="0"
        aria-label="研究基地，点击查看岛屿建设"
        @click="emit('base')"
        @keydown="onKey($event, { emitBase: true })"
      >
        <ellipse cx="405" cy="272" rx="44" ry="14" fill="#06314a" opacity="0.35" />
        <ellipse cx="405" cy="268" rx="42" ry="12" fill="#e9ddc2" />
        <ellipse cx="405" cy="265" rx="34" ry="9" fill="#c9b48f" opacity="0.7" />
        <!-- 主穹顶 -->
        <path d="M382 264 A23 23 0 0 1 428 264 Z" fill="#eef5ff" />
        <path d="M386 262 A19 19 0 0 1 424 262 Z" fill="#c9ddf5" opacity="0.65" />
        <rect x="397" y="252" width="16" height="14" rx="5" fill="#2b3a55" />
        <circle cx="405" cy="248" r="2.4" fill="#7ff0ff" />
        <!-- 观测塔 -->
        <rect x="429" y="228" width="7" height="38" rx="2" fill="#9fb3c8" />
        <circle cx="432.5" cy="226" r="5" fill="#ff6b6b" class="blink" />
        <!-- 基地等级外观 -->
        <rect v-if="baseLevel >= 2" x="368" y="256" width="14" height="9" rx="2" fill="#3c9cff" opacity="0.9" />
        <path v-if="baseLevel >= 3" d="M432 220 L450 226 L432 233 Z" fill="#f5c542" />
        <path v-if="baseLevel >= 4" d="M380 264 A25 25 0 0 1 430 264" fill="none" stroke="#7ff0ff" stroke-width="1.6" opacity="0.7" />
        <ellipse v-if="baseLevel >= 5" cx="405" cy="266" rx="48" ry="17" fill="none" stroke="#f5c542" stroke-width="2.4" opacity="0.9" />
        <text x="405" y="293" text-anchor="middle" class="site-name base-name">
          研究基地 Lv.{{ baseLevel }}
        </text>
      </g>

      <!-- 六个站点 -->
      <g
        v-for="node in nodes"
        :key="node.key"
        :class="siteClass(node)"
        :transform="`translate(${sitePos(node.key).x} ${sitePos(node.key).y})`"
        role="button"
        tabindex="0"
        :aria-label="ariaLabel(node)"
        @click="emit('select', node)"
        @keydown="onKey($event, node)"
      >
        <!-- 命中区 -->
        <rect x="-46" y="-76" width="92" height="136" fill="transparent" />
        <!-- 选中光环 / 底座 -->
        <ellipse class="site-halo" cx="0" cy="16" rx="44" ry="15" />
        <ellipse cx="0" cy="17" rx="30" ry="9" fill="#043047" opacity="0.35" />
        <ellipse cx="0" cy="15" rx="30" ry="9" :fill="node.color || '#27d2bf'" opacity="0.28" />
        <!-- 建筑艺术 -->
        <g class="site-art">
          <!-- 元素森林 -->
          <template v-if="node.key === 'element_forest'">
            <rect x="-19" y="-14" width="6" height="30" rx="2" fill="#7a5230" />
            <circle cx="-16" cy="-28" r="16" fill="#2e9e58" />
            <circle cx="-25" cy="-21" r="11" fill="#37ad63" />
            <circle cx="-7" cy="-22" r="11" fill="#43bb70" />
            <circle cx="-19" cy="-34" r="5" fill="#9bf0a7" opacity="0.7" />
            <rect x="6" y="-8" width="5" height="23" rx="2" fill="#7a5230" />
            <circle cx="8.5" cy="-19" r="13" fill="#2b9653" />
            <circle cx="1" cy="-14" r="8" fill="#38b168" />
            <rect x="-3" y="3" width="4" height="13" rx="1.5" fill="#d9c7a3" />
            <circle cx="-1" cy="2" r="6" fill="#e74c3c" />
            <circle cx="-3" cy="1" r="1.2" fill="#fff" />
            <circle cx="1" cy="3" r="1" fill="#fff" />
          </template>

          <!-- 周期表灯塔 -->
          <template v-else-if="node.key === 'periodic_lighthouse'">
            <polygon class="beam" points="8,-50 58,-70 58,-32" fill="#ffe58a" opacity="0.32" />
            <polygon class="beam" points="-8,-50 -46,-66 -46,-34" fill="#ffe58a" opacity="0.24" />
            <polygon points="-15,15 -10,-38 10,-38 15,15" fill="#f4f8ff" />
            <polygon points="-14.4,10 14.4,10 15,15 -15,15" fill="#e74c3c" />
            <polygon points="-12.6,-14 12.6,-14 11.6,-23 -11.6,-23" fill="#e74c3c" />
            <polygon points="-10.4,-32 10.4,-32 9.6,-38 -9.6,-38" fill="#e74c3c" />
            <rect x="-14" y="-46" width="28" height="8" rx="2" fill="#2b3a55" />
            <rect x="-8" y="-60" width="16" height="15" rx="2" fill="#ffe58a" />
            <polygon points="-12,-60 0,-72 12,-60" fill="#e74c3c" />
            <circle cx="0" cy="-53" r="4" fill="#fff6b8" class="beam" />
            <rect x="-3" y="2" width="6" height="9" rx="2" fill="#2b3a55" />
            <path v-if="levelOf(node.key) >= 3" d="M0 -72 L0 -82 L12 -78 L0 -75 Z" fill="#f5c542" />
          </template>

          <!-- 反应峡谷 -->
          <template v-else-if="node.key === 'reaction_canyon'">
            <polygon points="-34,16 -26,-24 -12,-34 -2,-6 -6,16" fill="#c0663a" />
            <polygon points="-34,16 -26,-24 -20,-16 -18,16" fill="#a8522c" opacity="0.75" />
            <polygon points="34,16 24,-18 10,-30 2,-4 8,16" fill="#a8522c" />
            <polygon points="34,16 24,-18 18,-10 20,16" fill="#8f4223" opacity="0.8" />
            <polygon points="0,-34 13,-6 0,13 -13,-6" fill="#7ff0ff" opacity="0.92" />
            <polygon points="0,-34 5,-12 0,13 -5,-12" fill="#c8fbff" opacity="0.75" />
            <circle cx="-3" cy="2" r="2" fill="#ffffff" opacity="0.7" />
            <ellipse cx="0" cy="15" rx="26" ry="6" fill="#f5c542" opacity="0.22" />
          </template>

          <!-- 实验码头 -->
          <template v-else-if="node.key === 'lab_dock'">
            <rect x="-40" y="8" width="80" height="10" rx="2" fill="#8a5a35" />
            <path d="M-30 9 V17 M-16 9 V17 M-2 9 V17 M12 9 V17 M26 9 V17" stroke="#6d4426" stroke-width="2" />
            <rect x="-34" y="18" width="5" height="12" fill="#6d4426" />
            <rect x="28" y="18" width="5" height="12" fill="#6d4426" />
            <rect x="-14" y="-20" width="34" height="28" rx="3" fill="#f3ead8" />
            <polygon points="-20,-20 3,-38 26,-20" fill="#d8583c" />
            <rect x="-4" y="-8" width="10" height="16" rx="2" fill="#2b3a55" />
            <circle cx="10" cy="-8" r="4" fill="#7ff0ff" />
            <path d="M24 -30 h6 v5 l5 11 a3 3 0 0 1 -3 4 h-10 a3 3 0 0 1 -3 -4 l5 -11 z" fill="#7ff0ff" opacity="0.9" />
            <path v-if="levelOf(node.key) >= 2" d="M3 -38 V-50" stroke="#2b3a55" stroke-width="2" />
            <path v-if="levelOf(node.key) >= 2" d="M3 -50 L15 -46 L3 -43 Z" fill="#27d2bf" />
          </template>

          <!-- 摩尔海滩 -->
          <template v-else-if="node.key === 'mole_beach'">
            <path d="M-10 14 Q-6 -8 3 -32" fill="none" stroke="#9a6b3f" stroke-width="6" stroke-linecap="round" />
            <g transform="translate(3 -32)">
              <path d="M0 0 Q18 -18 38 -6 Q18 -4 0 0 Z" fill="#2fa85b" />
              <path d="M0 0 Q-18 -20 -38 -10 Q-18 -6 0 0 Z" fill="#2c9e55" />
              <path d="M0 0 Q14 -26 30 -26 Q16 -14 0 0 Z" fill="#3cb86a" />
              <path d="M0 0 Q-14 -28 -32 -28 Q-16 -12 0 0 Z" fill="#35ad62" />
            </g>
            <circle cx="-2" cy="-27" r="3" fill="#8a5a35" />
            <circle cx="13" cy="9" r="7" fill="#ffffff" />
            <path d="M13 2 A7 7 0 0 1 20 9 L13 9 Z" fill="#e74c3c" />
            <path d="M13 9 L6 9 A7 7 0 0 1 9 3 Z" fill="#3c9cff" />
            <path d="M-22 12 q8 -10 14 0 z" fill="#ffd7a8" />
            <path d="M-22 12 q7 -4 14 0" fill="none" stroke="#d99a62" stroke-width="1.4" />
          </template>

          <!-- 原子山峰 -->
          <template v-else-if="node.key === 'atom_peak'">
            <polygon points="-44,16 -12,-46 0,-64 12,-44 44,16" fill="#7a5c78" />
            <polygon points="-44,16 -12,-46 -2,-20 6,16" fill="#6a4d6b" opacity="0.7" />
            <polygon points="-17,-36 0,-64 17,-36 8,-29 0,-37 -8,-29" fill="#f4f8ff" opacity="0.95" />
            <g transform="translate(0 -28)">
              <ellipse rx="16" ry="6" fill="none" stroke="#7ff0ff" stroke-width="1.6" opacity="0.9" />
              <ellipse rx="16" ry="6" fill="none" stroke="#7ff0ff" stroke-width="1.6" opacity="0.9" transform="rotate(60)" />
              <ellipse rx="16" ry="6" fill="none" stroke="#7ff0ff" stroke-width="1.6" opacity="0.9" transform="rotate(120)" />
              <circle r="3.6" fill="#ffd35c" />
            </g>
          </template>

          <!-- 兜底（未知站点） -->
          <template v-else>
            <polygon points="0,-40 26,14 -26,14" fill="#9fb3c8" />
            <circle cx="0" cy="-8" r="8" fill="#fff" opacity="0.7" />
          </template>

          <!-- Lv2/Lv3 升级外观：金色光点 + 旗帜 -->
          <g v-if="levelOf(node.key) >= 2" class="lv-extra">
            <circle cx="26" cy="-40" r="2.2" fill="#ffe58a" />
            <circle cx="-28" cy="-30" r="1.8" fill="#ffe58a" />
          </g>
          <ellipse v-if="levelOf(node.key) >= 3" cx="0" cy="14" rx="38" ry="12" fill="none" stroke="#f5c542" stroke-width="2" opacity="0.85" />
        </g>

        <!-- 未解锁遮罩 / 未建成提示 -->
        <g v-if="!node.unlocked" class="lock-mark" aria-hidden="true">
          <circle cx="0" cy="-24" r="17" fill="#0a2c40" opacity="0.72" />
          <rect x="-7" y="-27" width="14" height="11" rx="2" fill="#ffe58a" />
          <path d="M-4 -27 v-4 a4 4 0 0 1 8 0 v4" fill="none" stroke="#ffe58a" stroke-width="2.4" />
        </g>
        <g v-else-if="levelOf(node.key) === 0" class="unbuilt-mark" aria-hidden="true">
          <text x="26" y="-46" text-anchor="middle" class="badge-text">待建</text>
        </g>

        <!-- 星级（每站 3 关，每通 1 关 1 星） -->
        <text x="0" y="-56" text-anchor="middle" class="site-stars">
          {{ '★'.repeat(node.stars || 0) }}{{ '☆'.repeat(3 - (node.stars || 0)) }}
        </text>
        <!-- 建筑等级标记 -->
        <g v-if="levelOf(node.key) > 0" class="lv-badge" :aria-hidden="true">
          <rect x="24" y="-70" width="27" height="15" rx="7" fill="#0a2c40" opacity="0.8" />
          <text x="37.5" y="-59" text-anchor="middle" class="lv-text">Lv.{{ levelOf(node.key) }}</text>
        </g>
        <text x="0" y="44" text-anchor="middle" class="site-name">
          {{ node.name }}
        </text>
      </g>

      <!-- 每日漂流瓶（每日可领一次星尘） -->
      <g
        v-if="giftAvailable"
        class="bottle"
        transform="translate(118 448)"
        role="button"
        tabindex="0"
        aria-label="每日漂流瓶：点击领取 6 到 12 星尘"
        @click="emit('gift')"
        @keydown="onKey($event, { emitGift: true })"
      >
        <circle cx="0" cy="0" r="26" fill="url(#isg-glow)" opacity="0.7" />
        <ellipse cx="0" cy="14" rx="22" ry="7" fill="#06314a" opacity="0.4" />
        <path d="M-8 -8 h16 v6 l4 10 a5 5 0 0 1 -5 6 h-14 a5 5 0 0 1 -5 -6 l4 -10 z" fill="#ffe58a" opacity="0.9" />
        <path d="M-6 -4 h12 v4 l3 8 a3 3 0 0 1 -3 4 h-12 a3 3 0 0 1 -3 -4 l3 -8 z" fill="#ffffff" opacity="0.55" />
        <rect x="-5" y="-14" width="10" height="6" rx="2" fill="#c0703a" />
        <rect x="-4" y="-9" width="8" height="3" fill="#a25a2a" opacity="0.8" />
        <text x="0" y="36" text-anchor="middle" class="site-name bottle-name">
          每日漂流瓶
        </text>
      </g>

      <!-- 飞鸟 -->
      <!-- 今日元素领主漩涡（可点击讨伐） -->
      <g
        v-if="bossAvailable"
        class="boss-portal"
        transform="translate(668 452)"
        role="button"
        tabindex="0"
        :aria-label="`今日元素领主 ${bossName || '元素领主'}，点击讨伐`"
        @click="emit('boss')"
        @keydown="onKey($event, { emitBoss: true })"
      >
        <ellipse cx="0" cy="0" rx="58" ry="24" fill="#05203a" opacity="0.55" />
        <ellipse cx="0" cy="0" rx="46" ry="18" fill="none" :stroke="bossColor" stroke-width="5" stroke-dasharray="16 12" opacity="0.85" class="boss-ring" />
        <ellipse cx="0" cy="0" rx="28" ry="11" fill="none" :stroke="bossColor" stroke-width="3.5" stroke-dasharray="9 8" opacity="0.9" class="boss-ring r2" />
        <ellipse cx="0" cy="0" rx="13" ry="6" fill="#0b1d36" opacity="0.9" />
        <circle cx="0" cy="-14" r="26" :fill="bossColor" opacity="0.18" />
        <polygon points="0,-34 13,-14 0,4 -13,-14" :fill="bossColor" opacity="0.95" class="boss-crystal" />
        <polygon points="0,-34 13,-14 0,-10" fill="#ffffff" opacity="0.42" />
        <text x="0" y="32" text-anchor="middle" class="site-name boss-portal-label">
          🐉 {{ bossName || '元素领主' }} · 讨伐
        </text>
      </g>
      <g aria-hidden="true" class="bird">
        <path d="M0 0 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.8" />
      </g>
      <g aria-hidden="true" class="bird b2">
        <path d="M0 0 q5 -5 10 0 q5 -5 10 0" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.65" />
      </g>

      <!-- 夜晚面纱 -->
      <rect class="night-veil" width="800" height="560" fill="url(#isg-night)" />
    </svg>
  </div>
</template>

<script setup>
const props = defineProps({
  nodes: { type: Array, default: () => [] },
  buildings: { type: Object, default: () => ({}) },
  baseLevel: { type: Number, default: 1 },
  selectedKey: { type: String, default: '' },
  giftAvailable: { type: Boolean, default: false },
  night: { type: Boolean, default: false },
  bossAvailable: { type: Boolean, default: false },
  bossColor: { type: String, default: '#22d3ee' },
  bossName: { type: String, default: '' },
})
const emit = defineEmits(['select', 'gift', 'base', 'boss'])

// 六站坐标落在草地椭圆内（viewBox 800×560）
const SITES = {
  element_forest: { x: 215, y: 310 },
  periodic_lighthouse: { x: 330, y: 205 },
  reaction_canyon: { x: 395, y: 384 },
  lab_dock: { x: 600, y: 285 },
  mole_beach: { x: 505, y: 360 },
  atom_peak: { x: 520, y: 195 },
}

function sitePos(key) {
  return SITES[key] || { x: 400, y: 320 }
}
function levelOf(key) {
  const b = props.buildings && props.buildings[key]
  return Number(b?.level || 0)
}
function siteClass(node) {
  const lv = levelOf(node.key)
  return [
    'site',
    `lv-${lv}`,
    {
      selected: props.selectedKey === node.key,
      locked: !node.unlocked,
      unbuilt: node.unlocked && lv === 0,
    },
  ]
}
function ariaLabel(node) {
  const lv = levelOf(node.key)
  const state = !node.unlocked
    ? '未解锁'
    : (lv > 0 ? `已建成 Lv.${lv}` : '已解锁，尚未建成')
  return `${node.name}，${state}，已通关 ${node.stars || 0} 关`
}
function onKey(event, node) {
  if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar')
    return
  event.preventDefault()
  if (node && node.key)
    emit('select', node)
  else if (node && node.emitBase)
    emit('base')
  else if (node && node.emitGift)
    emit('gift')
  else if (node && node.emitBoss)
    emit('boss')
}
</script>

<style scoped>
.island-stage {
  position: relative;
  width: 100%;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #0d5b7e;
}
.island-svg {
  display: block;
  width: 100%;
  height: auto;
  min-height: 300px;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.site,
.base-node,
.bottle,
.boss-portal {
  cursor: pointer;
  outline: none;
}
.boss-portal {
  transform-box: fill-box;
}
.boss-portal .boss-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: bossRingSpin 7s linear infinite;
}
.boss-portal .boss-ring.r2 {
  animation-duration: 4.5s;
  animation-direction: reverse;
}
.boss-portal .boss-crystal {
  animation: bossCrystalFloat 2.6s ease-in-out infinite alternate;
}
.boss-portal:focus-visible .boss-portal-label,
.boss-portal:hover .boss-portal-label {
  text-decoration: underline;
}
@keyframes bossRingSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
@keyframes bossCrystalFloat {
  from {
    transform: translateY(2px);
  }
  to {
    transform: translateY(-4px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .boss-portal .boss-ring,
  .boss-portal .boss-crystal {
    animation: none;
  }
}
.site:focus-visible .site-name,
.base-node:focus-visible .base-name,
.bottle:focus-visible .bottle-name,
.site:hover .site-name {
  text-decoration: underline;
}
.site-halo {
  fill: rgba(255, 255, 255, 0);
  transition: fill 0.2s ease;
}
.site.selected .site-halo {
  fill: rgba(255, 240, 150, 0.28);
  stroke: rgba(255, 240, 150, 0.85);
  stroke-width: 2;
}
.site-art {
  transform-box: fill-box;
  transform-origin: center bottom;
  transition:
    transform 0.18s ease,
    opacity 0.2s ease,
    filter 0.2s ease;
}
.site:hover .site-art,
.site:focus-visible .site-art {
  transform: translateY(-3px) scale(1.04);
}
.site.locked .site-art {
  opacity: 0.42;
  filter: grayscale(0.75);
}
.site.locked .site-name,
.site.locked .site-stars {
  opacity: 0.72;
}
.site.unbuilt .site-art {
  opacity: 0.5;
}
.site-name {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.5px;
  fill: #ffffff;
  paint-order: stroke;
  stroke: rgba(7, 43, 62, 0.85);
  stroke-width: 4px;
  stroke-linejoin: round;
  pointer-events: none;
}
.base-name {
  fill: #ffe58a;
  font-size: 13.5px;
}
.bottle-name {
  font-size: 13px;
  fill: #ffe58a;
}
.site-stars {
  font-size: 13px;
  fill: #ffe58a;
  paint-order: stroke;
  stroke: rgba(7, 43, 62, 0.85);
  stroke-width: 3px;
  pointer-events: none;
  letter-spacing: 1px;
}
.lv-text {
  font-size: 9.5px;
  font-weight: 800;
  fill: #ffe58a;
  pointer-events: none;
}
.badge-text {
  font-size: 10px;
  font-weight: 800;
  fill: #ffe58a;
  paint-order: stroke;
  stroke: rgba(7, 43, 62, 0.85);
  stroke-width: 3px;
  pointer-events: none;
}
.night-veil {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.6s ease;
}
.island-stage.night .night-veil {
  opacity: 0.42;
}
/* 动画 */
.cloud {
  animation: isg-cloud-float 18s ease-in-out infinite alternate;
}
.cloud.c2 {
  animation-duration: 24s;
  animation-delay: -6s;
}
.wave-track {
  animation: isg-wave-drift linear infinite;
}
.wave-track.w1 {
  animation-duration: 20s;
}
.wave-track.w2 {
  animation-duration: 26s;
  animation-direction: reverse;
}
.wave-track.w3 {
  animation-duration: 32s;
  animation-direction: reverse;
}
.beam {
  animation: isg-beam-blink 2.8s ease-in-out infinite;
}
.blink {
  animation: isg-blink 1.6s ease-in-out infinite;
}
.bottle {
  animation: isg-bob 2.6s ease-in-out infinite;
}
.bird {
  animation: isg-bird-fly 26s linear infinite;
}
.bird.b2 {
  animation-duration: 34s;
  animation-delay: -9s;
}
@keyframes isg-cloud-float {
  from {
    transform: translateX(-10px);
  }
  to {
    transform: translateX(16px);
  }
}
@keyframes isg-wave-drift {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-160px);
  }
}
@keyframes isg-beam-blink {
  0%,
  100% {
    opacity: 0.22;
  }
  50% {
    opacity: 0.55;
  }
}
@keyframes isg-blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
@keyframes isg-bob {
  0%,
  100% {
    transform: translate(118px, 448px) translateY(0);
  }
  50% {
    transform: translate(118px, 448px) translateY(-6px);
  }
}
@keyframes isg-bird-fly {
  0% {
    transform: translate(-40px, 150px);
  }
  50% {
    transform: translate(420px, 110px);
  }
  100% {
    transform: translate(860px, 140px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .cloud,
  .wave-track,
  .beam,
  .blink,
  .bottle,
  .bird {
    animation: none;
  }
  .site-art {
    transition: none;
  }
}
</style>
