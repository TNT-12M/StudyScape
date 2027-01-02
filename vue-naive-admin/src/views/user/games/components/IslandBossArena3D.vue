<template>
  <div
    class="arena3d"
    :class="{ enraged: phase === 2 && !defeated, defeated, shielded: shieldOn }"
    :data-boss="bossId"
    :data-ready="ready ? '1' : '0'"
    :data-phase="phase"
    data-testid="boss-arena3d"
  >
    <div ref="hostRef" class="arena3d-host" role="img" :aria-label="arenaAria" />
    <div v-if="loading" class="arena3d-loading" aria-live="polite">
      <span class="arena3d-spinner" /> 正在召唤元素领主…
    </div>
    <template v-else>
      <div class="arena3d-hud" aria-hidden="true">
        <span class="arena3d-chip boss">{{ bossName || '元素领主' }}</span>
        <span v-if="phase === 2 && !defeated" class="arena3d-chip rage">🔥 狂暴</span>
        <span v-if="armorLeft > 0" class="arena3d-chip armor">🛡️ 护甲 {{ armorLeft }}/{{ armorMax }}</span>
        <span v-if="defeated" class="arena3d-chip down">💫 已讨伐</span>
        <span v-else class="arena3d-chip tip">拖动画面可旋转视角</span>
      </div>
      <div class="arena3d-flash" :class="flashClass" />
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  bossId: { type: String, default: 'acid' },
  bossName: { type: String, default: '元素领主' },
  bossColor: { type: String, default: '#22d3ee' },
  phase: { type: Number, default: 1 },
  armorLeft: { type: Number, default: 0 },
  armorMax: { type: Number, default: 0 },
  squad: { type: Array, default: () => [] },
  skillEffect: { type: String, default: '' },
  roundKey: { type: [String, Number], default: '' },
  shieldOn: { type: Boolean, default: false },
})
const emit = defineEmits(['fallback', 'ready'])

const hostRef = ref(null)
const loading = ref(true)
const ready = ref(false)
const defeated = ref(false)
const flashClass = ref('')

const arenaAria = computed(() => `元素领主 ${props.bossName || '元素领主'} 的实时 3D 战场：当前第 ${props.phase || 1} 阶段${props.armorLeft > 0 ? `，元素护甲 ${props.armorLeft}/${props.armorMax}` : ''}`)

/* ==================== Three 状态 ==================== */
let T = null
let renderer = null
let scene = null
let camera = null
let clock = null
let rafId = 0
let disposed = false
let resizeObserver = null
let host = null

let skyMat = null
let arenaRingMats = []
let bossRimLight = null
let rageLight = null
let bossRoot = null
let bossHitOffset = 5.0
let bossDisposables = []
let guardianRoot = null
let guardianOrbs = []
let shieldBubble = null
let armorGroup = null
let armorMats = []

let fx = []
let shake = 0
let flashTimer = 0
let shieldPulse = 0

// 相机：自转 + 手动拖拽 + 震动
const cameraTarget = { x: 0, y: 4.6, z: -0.8 }
let camDist = 21
let userYaw = 0
let userPitch = 0.05
let dragState = null

const shared = {}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v))
}

function safeColor(str, fallback) {
  try {
    const c = new T.Color()
    c.setStyle(str || fallback)
    return c
  }
  catch {
    return new T.Color(fallback)
  }
}

/* ==================== 基础几何/材质 ==================== */
function stdMat(color, opts = {}) {
  return new T.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.25,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? T.FrontSide,
    flatShading: opts.flatShading ?? false,
    depthWrite: opts.depthWrite ?? true,
  })
}
function glowMat(color, opacity = 1, additive = true) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    depthWrite: false,
    side: T.DoubleSide,
  })
}
function mk(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new T.Mesh(geo, material)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, rz)
  m.scale.set(sx, sy, sz)
  parent.add(m)
  return m
}

/* ==================== 场景搭建 ==================== */
function buildSky() {
  const geo = new T.SphereGeometry(120, 24, 16)
  skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new T.Color(0x05081a) },
      uBottom: { value: new T.Color(0x1b1038) },
      uAccent: { value: safeColor(props.bossColor, '#22d3ee') },
    },
    vertexShader: `varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uAccent; varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y / 120.0 * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uTop, smoothstep(0.0, 0.85, h));
        float aura = pow(1.0 - abs(vPos.x) / 120.0, 3.0) * (1.0 - h);
        col += uAccent * aura * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
  const dome = new T.Mesh(geo, skyMat)
  scene.add(dome)
}

function buildArena() {
  // 深渊石台
  const floor = mk(scene, new T.CylinderGeometry(26, 29, 1.6, 64, 1), stdMat(0x141a2e, { roughness: 0.75, metalness: 0.45 }), 0, -0.8, 0)
  floor.userData.static = true
  // 外圈石阶
  mk(scene, new T.TorusGeometry(25.4, 0.55, 8, 80), stdMat(0x252d4a, { roughness: 0.6, metalness: 0.5 }), 0, 0.05, 0, Math.PI / 2, 0, 0)
  // 发光法阵环（随领主换色）
  arenaRingMats = []
  const ringDefs = [
    [19.5, 0.16, 0.85],
    [15.2, 0.12, 0.65],
    [9.6, 0.1, 0.5],
    [3.4, 0.09, 0.55],
  ]
  for (const [r, tube, op] of ringDefs) {
    const m = glowMat(safeColor(props.bossColor, '#22d3ee'), op)
    arenaRingMats.push(m)
    mk(scene, new T.TorusGeometry(r, tube, 6, 90), m, 0, 0.06, 0, Math.PI / 2, 0, 0)
  }
  // 符文刻线
  const runeMat = glowMat(safeColor(props.bossColor, '#22d3ee'), 0.35)
  arenaRingMats.push(runeMat)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    mk(scene, new T.BoxGeometry(0.22, 0.06, 2.4), runeMat, Math.cos(a) * 17.4, 0.08, Math.sin(a) * 17.4, 0, -a + Math.PI / 2, 0)
  }
  // 六根元素石柱（围绕战场边缘）
  const pillarMat = stdMat(0x1f2742, { roughness: 0.7, metalness: 0.4 })
  const capMat = glowMat(safeColor(props.bossColor, '#22d3ee'), 0.75)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.52
    const x = Math.cos(a) * 23.2
    const z = Math.sin(a) * 23.2
    const h = 8 + (i % 2) * 2.4
    mk(scene, new T.CylinderGeometry(1.5, 2.0, h, 8), pillarMat, x, h / 2, z)
    mk(scene, new T.OctahedronGeometry(1.05, 0), capMat, x, h + 1.1, z)
  }
  // 余烬/星尘环境粒子
  const count = 150
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 4 + Math.random() * 24
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = Math.random() * 16
    pos[i * 3 + 2] = Math.sin(a) * r
  }
  const pgeo = new T.BufferGeometry()
  pgeo.setAttribute('position', new T.BufferAttribute(pos, 3))
  const pmat = new T.PointsMaterial({
    color: safeColor(props.bossColor, '#22d3ee'),
    size: 0.28,
    transparent: true,
    opacity: 0.7,
    blending: T.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  })
  const dust = new T.Points(pgeo, pmat)
  scene.add(dust)
  fx.push({
    t: 0,
    dur: 1e9,
    update(dt, t) {
      dust.rotation.y = t * 0.03
      dust.position.y = Math.sin(t * 0.5) * 0.6
      pmat.opacity = 0.5 + Math.sin(t * 1.3) * 0.18
    },
    dispose() {
      pgeo.dispose()
      pmat.dispose()
    },
  })
  // 远处悬空碎石与钟乳石剪影
  const rockMat = stdMat(0x0e1326, { roughness: 0.9, metalness: 0.1 })
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2
    const r = 34 + (i % 3) * 5
    const rock = mk(scene, new T.DodecahedronGeometry(1.6 + (i % 4) * 0.8, 0), rockMat, Math.cos(a) * r, 3 + (i % 5) * 2.6, Math.sin(a) * r, i, i * 1.3, i * 0.7)
    rock.userData.bob = i * 0.7
  }
}

/* ==================== 六位元素领主 3D 造型 ==================== */
function disposeBoss() {
  if (!bossRoot)
    return
  scene.remove(bossRoot)
  bossRoot.traverse((o) => {
    if (o.geometry && o.geometry !== shared.smallSphere)
      o.geometry.dispose()
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach(m => m?.dispose?.())
    }
  })
  for (const d of bossDisposables) {
    if (d && d.dispose)
      d.dispose()
  }
  bossDisposables = []
  bossRoot = null
}

function buildAcidBoss(baseColor) {
  const g = new T.Group()
  const skinColor = safeColor('#1c8f8a')
  const lime = safeColor('#b7ff4d')
  const skin = stdMat(skinColor, { transparent: true, opacity: 0.92, roughness: 0.25, metalness: 0.15, emissive: baseColor, emissiveIntensity: 0.35 })
  const skinLight = stdMat(0x35c9b8, { transparent: true, opacity: 0.85, roughness: 0.2, metalness: 0.1, emissive: baseColor, emissiveIntensity: 0.25 })
  const dark = stdMat(0x083a3c, { roughness: 0.5, metalness: 0.2 })
  const eyeMat = stdMat(0x0b2b0b, { emissive: lime, emissiveIntensity: 2.4, roughness: 0.2 })
  bossDisposables.push(skin, skinLight, dark, eyeMat)

  const body = mk(g, new T.SphereGeometry(4.4, 28, 20), skin, 0, 5.0, -4.6, 0, 0, 0, 1.15, 0.88, 1.0)
  mk(g, new T.SphereGeometry(3.2, 20, 14), skinLight, 0, 3.5, -3.5, 0, 0, 0, 1.05, 0.55, 0.8)
  // 侧鳍
  const finGeo = new T.ConeGeometry(1.7, 3.8, 5)
  bossDisposables.push(finGeo)
  mk(g, finGeo, skin, -4.9, 5.2, -4.8, 0, 0, 1.1)
  mk(g, finGeo, skin, 4.9, 5.2, -4.8, 0, 0, -1.1)
  // 双眼
  const eyeGeo = new T.SphereGeometry(0.62, 14, 10)
  bossDisposables.push(eyeGeo)
  const eyeL = mk(g, eyeGeo, eyeMat, -1.45, 6.1, -2.2, 0, 0.3, 0)
  const eyeR = mk(g, eyeGeo, eyeMat, 1.45, 6.1, -2.2, 0, -0.3, 0)
  // 怒眉
  const browGeo = new T.BoxGeometry(1.5, 0.28, 0.4)
  bossDisposables.push(browGeo)
  mk(g, browGeo, dark, -1.45, 6.85, -1.95, 0, 0.3, -0.45)
  mk(g, browGeo, dark, 1.45, 6.85, -1.95, 0, -0.3, 0.45)
  // 巨口与利齿
  const mouthGeo = new T.SphereGeometry(1.75, 18, 10)
  bossDisposables.push(mouthGeo)
  mk(g, mouthGeo, dark, 0, 4.1, -1.9, 0, 0, 0, 1.3, 0.42, 0.5)
  const toothGeo = new T.ConeGeometry(0.22, 0.7, 6)
  bossDisposables.push(toothGeo)
  const toothMat = stdMat(0xe8fff4, { roughness: 0.3 })
  bossDisposables.push(toothMat)
  for (let i = -2; i <= 2; i++) {
    if (i === 0)
      continue
    mk(g, toothGeo, toothMat, i * 0.55, 4.3, -1.55 - Math.abs(i) * 0.16, Math.PI, 0, 0)
  }
  // 酸蚀巨角
  const hornGeo = new T.ConeGeometry(0.5, 2.6, 7)
  bossDisposables.push(hornGeo)
  const hornMat = stdMat(0xd9ffb3, { roughness: 0.4, metalness: 0.2, emissive: lime, emissiveIntensity: 0.4 })
  bossDisposables.push(hornMat)
  mk(g, hornGeo, hornMat, -2.6, 8.4, -5.6, -0.3, 0, -0.5)
  mk(g, hornGeo, hornMat, 2.6, 8.4, -5.6, -0.3, 0, 0.5)
  mk(g, hornGeo, hornMat, -1.2, 9.0, -6.6, -0.5, 0, -0.2, 0.8, 0.8, 0.8)
  mk(g, hornGeo, hornMat, 1.2, 9.0, -6.6, -0.5, 0, 0.2, 0.8, 0.8, 0.8)
  // 六条触手（分段球体链）
  const tentacles = []
  const segGeo = new T.SphereGeometry(1, 12, 9)
  bossDisposables.push(segGeo)
  for (let ti = 0; ti < 6; ti++) {
    const ang = (ti - 2.5) * 0.55
    const tg = new T.Group()
    tg.position.set(Math.sin(ang) * 3.9, 2.6 + Math.cos(ang) * 0.5, -4.4 + Math.cos(ang) * 2.0)
    const segs = []
    for (let s = 0; s < 5; s++) {
      const r = 0.85 - s * 0.12
      const seg = mk(tg, segGeo, s % 2 === 0 ? skin : skinLight, Math.sin(ang) * (s + 1) * 1.15, -(s ** 1.35) * 0.55, (s === 0 ? 0 : 0.4 * s), 0, 0, 0, r, r, r)
      segs.push(seg)
    }
    g.add(tg)
    tentacles.push({ tg, segs, seed: ti * 1.7 })
  }
  // 气泡
  const bubbles = []
  const bubbleGeo = new T.SphereGeometry(0.22, 8, 6)
  bossDisposables.push(bubbleGeo)
  const bubbleMat = glowMat(lime, 0.75)
  bossDisposables.push(bubbleMat)
  for (let i = 0; i < 12; i++) {
    const b = mk(g, bubbleGeo, bubbleMat, (Math.random() - 0.5) * 7, 2 + Math.random() * 6, -4.4 + (Math.random() - 0.5) * 3.5)
    bubbles.push({ m: b, speed: 0.8 + Math.random() * 1.2, seed: Math.random() * 6, size: 0.5 + Math.random() * 0.9 })
  }

  g.userData.hitY = 5.0
  g.userData.update = (t, dt) => {
    body.scale.y = 0.88 + Math.sin(t * 1.7) * 0.035
    body.position.y = 5.0 + Math.sin(t * 1.7) * 0.18
    const blink = (Math.sin(t * 0.9) > 0.985) ? 0.15 : 1
    eyeL.scale.y = blink
    eyeR.scale.y = blink
    eyeMat.emissiveIntensity = 2.0 + Math.sin(t * 3.1) * 0.6
    for (const tn of tentacles) {
      tn.tg.rotation.z = Math.sin(t * 1.4 + tn.seed) * 0.16
      tn.tg.rotation.x = Math.cos(t * 1.1 + tn.seed) * 0.12
      tn.segs.forEach((s, i) => {
        s.position.y = -(i ** 1.35 * 0.55) + Math.sin(t * 2.2 + tn.seed + i * 0.7) * 0.16
      })
    }
    for (const b of bubbles) {
      b.m.position.y += dt * b.speed
      if (b.m.position.y > 9.6) {
        b.m.position.y = 2.2
        b.m.position.x = (Math.random() - 0.5) * 7
        b.m.position.z = -4.4 + (Math.random() - 0.5) * 3.5
      }
      const s = b.size * (0.8 + Math.sin(t * 3 + b.seed) * 0.2)
      b.m.scale.setScalar(s)
    }
  }
  return g
}

function buildRustBoss(_baseColor) {
  const g = new T.Group()
  const rust = stdMat(0x8a4a22, { roughness: 0.78, metalness: 0.55 })
  const rustDark = stdMat(0x5a2c12, { roughness: 0.82, metalness: 0.5 })
  const rustLight = stdMat(0xc2622a, { roughness: 0.65, metalness: 0.45 })
  const steel = stdMat(0x384152, { roughness: 0.4, metalness: 0.8 })
  const coreMat = stdMat(0x3a1602, { emissive: safeColor('#ffb020'), emissiveIntensity: 2.2, roughness: 0.3 })
  const eyeMat = stdMat(0x2a1200, { emissive: safeColor('#ffd166'), emissiveIntensity: 2.6, roughness: 0.2 })
  bossDisposables.push(rust, rustDark, rustLight, steel, coreMat, eyeMat)

  // 腿
  const legGeo = new T.BoxGeometry(1.9, 2.8, 2.3)
  bossDisposables.push(legGeo)
  mk(g, legGeo, rustDark, -2.1, 1.4, -4.5)
  mk(g, legGeo, rustDark, 2.1, 1.4, -4.5)
  mk(g, new T.BoxGeometry(2.7, 0.7, 3.0), steel, -2.1, 0.35, -4.2)
  mk(g, new T.BoxGeometry(2.7, 0.7, 3.0), steel, 2.1, 0.35, -4.2)
  // 躯干
  const torso = mk(g, new T.BoxGeometry(7.0, 5.4, 4.0), rust, 0, 5.4, -4.6)
  mk(g, new T.BoxGeometry(5.2, 3.2, 0.5), rustLight, 0, 5.2, -2.55)
  mk(g, new T.BoxGeometry(7.3, 0.6, 4.3), rustDark, 0, 8.1, -4.6)
  mk(g, new T.BoxGeometry(6.0, 0.5, 4.2), steel, 0, 3.1, -4.6)
  // 胸口熔炉核心
  const core = mk(g, new T.IcosahedronGeometry(0.95, 0), coreMat, 0, 5.6, -2.35, 0, 0, 0)
  // 头部
  const head = mk(g, new T.BoxGeometry(2.7, 2.2, 2.5), rustDark, 0, 9.4, -4.4)
  mk(g, new T.BoxGeometry(2.1, 0.5, 2.7), rustLight, 0, 10.35, -4.4)
  const eyeGeo = new T.BoxGeometry(0.55, 0.22, 0.2)
  bossDisposables.push(eyeGeo)
  const eyeL = mk(g, eyeGeo, eyeMat, -0.62, 9.55, -3.1)
  const eyeR = mk(g, eyeGeo, eyeMat, 0.62, 9.55, -3.1)
  // 肩甲与尖刺
  const shoulderGeo = new T.IcosahedronGeometry(2.15, 0)
  bossDisposables.push(shoulderGeo)
  const shL = mk(g, shoulderGeo, rust, -4.8, 7.6, -4.5)
  const shR = mk(g, shoulderGeo, rust, 4.8, 7.6, -4.5)
  const spikeGeo = new T.ConeGeometry(0.42, 1.7, 6)
  bossDisposables.push(spikeGeo)
  mk(g, spikeGeo, rustLight, -5.5, 9.4, -4.5, 0, 0, -0.5)
  mk(g, spikeGeo, rustLight, 5.5, 9.4, -4.5, 0, 0, 0.5)
  mk(g, spikeGeo, rustLight, -4.1, 9.5, -4.4, 0, 0, -0.2)
  mk(g, spikeGeo, rustLight, 4.1, 9.5, -4.4, 0, 0, 0.2)
  // 手臂与巨拳（可动画）
  const armGeo = new T.CylinderGeometry(0.85, 1.0, 3.4, 10)
  bossDisposables.push(armGeo)
  const fistGeo = new T.BoxGeometry(2.5, 2.4, 2.7)
  bossDisposables.push(fistGeo)
  const armL = mk(g, armGeo, rustDark, -5.4, 5.8, -4.1, 0, 0, 0.16)
  const armR = mk(g, armGeo, rustDark, 5.4, 5.8, -4.1, 0, 0, -0.16)
  const fistL = mk(g, fistGeo, steel, -5.75, 3.45, -3.7)
  const fistR = mk(g, fistGeo, steel, 5.75, 3.45, -3.7)
  // 铆钉与锈斑
  const rivetGeo = new T.SphereGeometry(0.16, 8, 6)
  bossDisposables.push(rivetGeo)
  for (let i = 0; i < 8; i++)
    mk(g, rivetGeo, rustDark, -3.0 + i * 0.86, 8.15, -2.42)
  const patchGeo = new T.BoxGeometry(1.2, 0.9, 0.12)
  bossDisposables.push(patchGeo)
  mk(g, patchGeo, rustLight, -2.2, 6.4, -2.28, 0, 0, 0.3)
  mk(g, patchGeo, rustLight, 2.1, 4.4, -2.28, 0, 0, -0.2)
  mk(g, patchGeo, rustLight, 1.2, 6.9, -2.28, 0, 0, 0.1, 0.7, 0.7, 1)

  g.userData.hitY = 5.5
  g.userData.update = (t) => {
    const breath = 1 + Math.sin(t * 1.2) * 0.02
    torso.scale.set(breath, breath, 1)
    core.rotation.y = t * 1.2
    core.rotation.x = t * 0.7
    coreMat.emissiveIntensity = 1.8 + Math.sin(t * 4) * 0.6
    eyeMat.emissiveIntensity = 2.2 + Math.sin(t * 2.6) * 0.5
    head.rotation.y = Math.sin(t * 0.8) * 0.08
    const fistBob = Math.sin(t * 1.6) * 0.22
    armL.position.y = 5.8 + fistBob * 0.5
    armR.position.y = 5.8 - fistBob * 0.5
    fistL.position.y = 3.45 + fistBob
    fistR.position.y = 3.45 - fistBob
    shL.position.y = 7.6 + Math.sin(t * 1.6) * 0.12
    shR.position.y = 7.6 - Math.sin(t * 1.6) * 0.12
    eyeL.scale.y = eyeR.scale.y = 1
  }
  return g
}

function buildFlameBoss(_baseColor) {
  const g = new T.Group()
  const scaleMat = stdMat(0x8f1d1d, { roughness: 0.5, metalness: 0.35, emissive: safeColor('#ff3b1f'), emissiveIntensity: 0.35 })
  const scaleDark = stdMat(0x4c0f12, { roughness: 0.6, metalness: 0.3 })
  const bellyMat = stdMat(0xff7a1a, { roughness: 0.4, metalness: 0.2, emissive: safeColor('#ff5a00'), emissiveIntensity: 0.4 })
  const wingMat = stdMat(0x7c1616, { roughness: 0.6, metalness: 0.25, transparent: true, opacity: 0.88, side: T.DoubleSide, emissive: safeColor('#ff3b1f'), emissiveIntensity: 0.18 })
  const hornMat = stdMat(0x2b1212, { roughness: 0.45, metalness: 0.4 })
  const eyeMat = stdMat(0x331100, { emissive: safeColor('#ffe066'), emissiveIntensity: 2.6, roughness: 0.2 })
  const fireMat = glowMat(0xff7a1a, 0.85)
  bossDisposables.push(scaleMat, scaleDark, bellyMat, wingMat, hornMat, eyeMat, fireMat)

  const bodyG = new T.Group()
  g.add(bodyG)
  // 躯体
  mk(bodyG, new T.SphereGeometry(3.2, 22, 16), scaleMat, 0, 6.3, -5.2, 0.25, 0, 0, 1.2, 0.85, 1.5)
  mk(bodyG, new T.SphereGeometry(2.3, 18, 12), bellyMat, 0, 5.0, -3.9, 0, 0, 0, 0.92, 0.8, 1.1)
  // 颈与头
  mk(bodyG, new T.CylinderGeometry(0.95, 1.4, 3.6, 10), scaleMat, 0, 8.3, -3.5, 0.85, 0, 0)
  mk(bodyG, new T.BoxGeometry(2.5, 1.9, 2.7), scaleMat, 0, 10.0, -2.1, 0.15, 0, 0)
  mk(bodyG, new T.BoxGeometry(1.7, 1.05, 1.7), scaleDark, 0, 9.75, -0.55, 0.1, 0, 0)
  const jaw = mk(bodyG, new T.BoxGeometry(1.55, 0.35, 1.6), bellyMat, 0, 9.05, -0.5, 0.1, 0, 0)
  // 双角与鼻角
  const hornGeo = new T.ConeGeometry(0.38, 2.1, 7)
  bossDisposables.push(hornGeo)
  mk(bodyG, hornGeo, hornMat, -0.95, 11.25, -2.7, -0.55, 0, -0.35)
  mk(bodyG, hornGeo, hornMat, 0.95, 11.25, -2.7, -0.55, 0, 0.35)
  mk(bodyG, new T.ConeGeometry(0.25, 0.9, 6), hornMat, 0, 10.35, -0.25, -0.9, 0, 0)
  // 眼睛与背棘
  const eyeGeo = new T.SphereGeometry(0.24, 10, 8)
  bossDisposables.push(eyeGeo)
  mk(bodyG, eyeGeo, eyeMat, -0.72, 10.2, -0.95)
  mk(bodyG, eyeGeo, eyeMat, 0.72, 10.2, -0.95)
  const spineGeo = new T.ConeGeometry(0.36, 1.35, 6)
  bossDisposables.push(spineGeo)
  const spineMat = stdMat(0x7c2d12, { emissive: safeColor('#ff7a1a'), emissiveIntensity: 1.1, roughness: 0.4 })
  bossDisposables.push(spineMat)
  for (let i = 0; i < 5; i++)
    mk(bodyG, spineGeo, spineMat, 0, 8.6 - i * 0.55, -5.6 - i * 1.15, -0.35, 0, 0)

  // 双翼
  const wingGeo = new T.BoxGeometry(5.6, 0.22, 3.0)
  const ribGeo = new T.BoxGeometry(0.18, 0.18, 3.3)
  bossDisposables.push(wingGeo, ribGeo)
  const wingL = new T.Group()
  wingL.position.set(-2.0, 7.6, -5.2)
  mk(wingL, wingGeo, wingMat, -2.8, 0, -1.0, 0, 0.25, 0.08)
  mk(wingL, ribGeo, hornMat, -3.4, 0.1, -1.0, 0, 0.25, 0.08)
  mk(wingL, ribGeo, hornMat, -1.2, 0.1, -1.0, 0, 0.25, 0.08)
  bodyG.add(wingL)
  const wingR = new T.Group()
  wingR.position.set(2.0, 7.6, -5.2)
  mk(wingR, wingGeo, wingMat, 2.8, 0, -1.0, 0, -0.25, -0.08)
  mk(wingR, ribGeo, hornMat, 3.4, 0.1, -1.0, 0, -0.25, -0.08)
  mk(wingR, ribGeo, hornMat, 1.2, 0.1, -1.0, 0, -0.25, -0.08)
  bodyG.add(wingR)
  // 尾
  const tail = new T.Group()
  tail.position.set(0, 5.6, -8.4)
  const tailSegs = []
  for (let i = 0; i < 5; i++)
    tailSegs.push(mk(tail, new T.SphereGeometry(1.05 - i * 0.16, 10, 8), i % 2 ? scaleDark : scaleMat, 0, -i * 0.35, -i * 1.25))
  mk(tail, new T.ConeGeometry(0.55, 2.2, 6), spineMat, 0, -1.4, -6.2, 1.1, 0, 0)
  bodyG.add(tail)
  // 龙息火星
  const embers = []
  const emberGeo = new T.SphereGeometry(0.16, 6, 5)
  bossDisposables.push(emberGeo)
  for (let i = 0; i < 12; i++) {
    const e = mk(g, emberGeo, fireMat, (Math.random() - 0.5) * 1.6, 9.4 + (Math.random() - 0.5) * 0.8, -0.2 + Math.random() * 3.6)
    embers.push({ m: e, seed: Math.random() * 6, speed: 1.2 + Math.random() * 1.6 })
  }

  g.userData.hitY = 6.2
  g.userData.update = (t, dt) => {
    bodyG.position.y = Math.sin(t * 1.3) * 0.28
    bodyG.rotation.z = Math.sin(t * 0.8) * 0.025
    wingL.rotation.z = 0.2 + Math.sin(t * 2.2) * 0.3
    wingR.rotation.z = -0.2 - Math.sin(t * 2.2) * 0.3
    tail.rotation.y = Math.sin(t * 1.1) * 0.3
    jaw.position.y = 9.05 - (Math.sin(t * 2.4) * 0.5 + 0.5) * 0.22
    for (const e of embers) {
      e.m.position.z += dt * e.speed
      e.m.position.y += dt * (0.3 + Math.sin(t * 3 + e.seed) * 0.2)
      if (e.m.position.z > 6.0) {
        e.m.position.set((Math.random() - 0.5) * 1.4, 9.5 + (Math.random() - 0.5) * 0.6, -0.4)
      }
    }
    eyeMat.emissiveIntensity = 2.2 + Math.sin(t * 5) * 0.5
  }
  return g
}

function buildThunderBoss(_baseColor) {
  const g = new T.Group()
  const shellMat = stdMat(0x2e1065, { roughness: 0.35, metalness: 0.55, emissive: safeColor('#6d28d9'), emissiveIntensity: 0.55, flatShading: true })
  const coreMat = stdMat(0x1e1b4b, { emissive: safeColor('#d8b4fe'), emissiveIntensity: 2.2, roughness: 0.2 })
  const ringMatA = stdMat(0x312e81, { emissive: safeColor('#a855f7'), emissiveIntensity: 1.6, roughness: 0.3, metalness: 0.5 })
  const ringMatB = stdMat(0x164e63, { emissive: safeColor('#22d3ee'), emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.5 })
  const cloudMat = stdMat(0x191a3a, { roughness: 0.9, metalness: 0.1, transparent: true, opacity: 0.92 })
  bossDisposables.push(shellMat, coreMat, ringMatA, ringMatB, cloudMat)

  const coreG = new T.Group()
  coreG.position.set(0, 6.4, -4.8)
  g.add(coreG)
  mk(coreG, new T.IcosahedronGeometry(2.55, 0), shellMat)
  const inner = mk(coreG, new T.OctahedronGeometry(1.35, 0), coreMat, 0, 0, 0)
  // 三层旋转电环
  const ringGeo = new T.TorusGeometry(4.2, 0.16, 6, 64)
  bossDisposables.push(ringGeo)
  const ring1 = mk(coreG, ringGeo, ringMatA, 0, 0, 0, Math.PI / 2.4, 0.3, 0)
  const ring2 = mk(coreG, ringGeo, ringMatB, 0, 0, 0, Math.PI / 1.7, -0.6, 0.4, 0.86, 0.86, 0.86)
  const ring3 = mk(coreG, ringGeo, ringMatA, 0, 0, 0, Math.PI / 3.2, 0.9, 1.1, 0.7, 0.7, 0.7)
  // 环绕离子
  const ionGeo = new T.SphereGeometry(0.36, 10, 8)
  bossDisposables.push(ionGeo)
  const ions = []
  for (let i = 0; i < 8; i++) {
    const m = mk(coreG, ionGeo, i % 2 ? ringMatB : ringMatA)
    ions.push({ m, ang: (i / 8) * Math.PI * 2, tilt: i % 3, speed: 0.9 + (i % 4) * 0.22 })
  }
  // 雷云穹顶
  mk(g, new T.SphereGeometry(4.6, 18, 12), cloudMat, 0, 10.4, -4.8, 0, 0, 0, 1.0, 0.34, 0.8)
  mk(g, new T.SphereGeometry(2.6, 14, 10), cloudMat, -3.4, 9.6, -4.4, 0, 0, 0, 1.0, 0.45, 0.9)
  mk(g, new T.SphereGeometry(2.4, 14, 10), cloudMat, 3.5, 9.5, -5.0, 0, 0, 0, 1.0, 0.42, 0.9)
  // 能量之手
  const handGeo = new T.SphereGeometry(1.05, 14, 10)
  bossDisposables.push(handGeo)
  const hands = []
  for (const side of [-1, 1]) {
    const hg = new T.Group()
    hg.position.set(side * 5.2, 5.0, -3.6)
    mk(hg, handGeo, shellMat)
    mk(hg, new T.SphereGeometry(0.5, 10, 8), coreMat)
    g.add(hg)
    hands.push({ hg, side })
  }
  // 电弧折线（每次随机重建）
  const arcMat = new T.LineBasicMaterial({ color: safeColor('#c4b5fd'), transparent: true, opacity: 0.9, blending: T.AdditiveBlending })
  bossDisposables.push(arcMat)
  const arcs = []
  for (let i = 0; i < 3; i++) {
    const geo = new T.BufferGeometry()
    const arr = new Float32Array(8 * 3)
    geo.setAttribute('position', new T.BufferAttribute(arr, 3))
    const line = new T.Line(geo, arcMat)
    g.add(line)
    arcs.push({ line, geo, arr, next: 0 })
    bossDisposables.push(geo)
  }
  const rebuildArc = (a, t) => {
    const start = new T.Vector3(0, 6.4, -4.8)
    const ang = t * 2.1 + a * 1.3
    const end = new T.Vector3(Math.cos(ang) * (5.5 + a), 6.4 + Math.sin(ang * 1.7) * 2.6, -4.8 + Math.sin(ang) * 3.2)
    for (let i = 0; i < 8; i++) {
      const k = i / 7
      const jitter = i === 0 || i === 7 ? 0 : 0.9
      a.arr[i * 3] = start.x + (end.x - start.x) * k + (Math.random() - 0.5) * jitter
      a.arr[i * 3 + 1] = start.y + (end.y - start.y) * k + (Math.random() - 0.5) * jitter
      a.arr[i * 3 + 2] = start.z + (end.z - start.z) * k + (Math.random() - 0.5) * jitter
    }
    a.geo.attributes.position.needsUpdate = true
  }

  g.userData.hitY = 6.4
  g.userData.update = (t) => {
    coreG.position.y = 6.4 + Math.sin(t * 1.5) * 0.35
    coreG.rotation.y = t * 0.5
    inner.rotation.x = t * 1.6
    inner.rotation.z = t * 1.1
    coreMat.emissiveIntensity = 1.8 + Math.sin(t * 5.2) * 0.8
    ring1.rotation.z = t * 0.9
    ring2.rotation.z = -t * 1.2
    ring3.rotation.y = t * 1.4
    ringMatA.emissiveIntensity = 1.2 + Math.sin(t * 3.3) * 0.6
    ringMatB.emissiveIntensity = 1.2 + Math.cos(t * 2.9) * 0.6
    ions.forEach((io, i) => {
      const ang = io.ang + t * io.speed
      const rad = 4.2 + (io.tilt - 1) * 0.5
      io.m.position.set(Math.cos(ang) * rad, Math.sin(ang * 1.3 + i) * (io.tilt === 1 ? 1.3 : 0.7), Math.sin(ang) * rad * 0.75)
    })
    hands.forEach(({ hg, side }) => {
      hg.position.y = 5.0 + Math.sin(t * 1.8 + side) * 0.4
      hg.position.x = side * (5.2 + Math.sin(t * 1.2) * 0.3)
      hg.rotation.y = t * (side > 0 ? 1 : -1)
    })
    for (const a of arcs) {
      if (t > a.next) {
        rebuildArc(a, t)
        a.next = t + 0.09 + Math.random() * 0.08
      }
      a.line.visible = Math.random() > 0.18
    }
    arcMat.opacity = 0.65 + Math.random() * 0.3
  }
  return g
}

function buildMoleBoss(_baseColor) {
  const g = new T.Group()
  const bodyMat = stdMat(0x4338ca, { roughness: 0.45, metalness: 0.35, emissive: safeColor('#6366f1'), emissiveIntensity: 0.32 })
  const bellyMat = stdMat(0xa5b4fc, { roughness: 0.4, metalness: 0.2, emissive: safeColor('#c7d2fe'), emissiveIntensity: 0.25 })
  const finMat = stdMat(0x312e81, { roughness: 0.5, metalness: 0.3, transparent: true, opacity: 0.92, side: T.DoubleSide })
  const starMat = glowMat(0xe0e7ff, 0.95, false)
  const starGeo = new T.SphereGeometry(0.19, 8, 6)
  const lineMat = glowMat(0xa5b4fc, 0.55)
  bossDisposables.push(bodyMat, bellyMat, finMat, starMat, starGeo, lineMat)

  const bodyG = new T.Group()
  g.add(bodyG)
  // 鲲体
  mk(bodyG, new T.SphereGeometry(4.2, 26, 18), bodyMat, 0, 6.2, -5.2, 0, 0, 0, 1.95, 0.95, 0.82)
  mk(bodyG, new T.SphereGeometry(3.5, 20, 14), bellyMat, 0, 4.9, -4.6, 0, 0, 0, 1.75, 0.62, 0.7)
  // 眼睛 + 须
  const eyeMat = stdMat(0x0b1020, { emissive: safeColor('#e0e7ff'), emissiveIntensity: 2.2, roughness: 0.2 })
  bossDisposables.push(eyeMat)
  mk(bodyG, new T.SphereGeometry(0.42, 12, 9), eyeMat, -2.1, 6.4, -1.85)
  mk(bodyG, new T.SphereGeometry(0.42, 12, 9), eyeMat, 2.1, 6.4, -1.85)
  const whiskerGeo = new T.CylinderGeometry(0.07, 0.12, 3.4, 6)
  bossDisposables.push(whiskerGeo)
  mk(bodyG, whiskerGeo, finMat, -2.9, 5.2, -1.7, 0.2, 0, 1.15)
  mk(bodyG, whiskerGeo, finMat, 2.9, 5.2, -1.7, 0.2, 0, -1.15)
  // 巨尾
  const tail = new T.Group()
  tail.position.set(0, 6.2, -9.0)
  mk(tail, new T.SphereGeometry(2.0, 14, 10), bodyMat, 0, 0, -0.6, 0, 0, 0, 0.9, 0.55, 1.4)
  const flukeGeo = new T.ConeGeometry(1.5, 4.2, 4)
  bossDisposables.push(flukeGeo)
  mk(tail, flukeGeo, finMat, -2.1, 0.1, -2.4, Math.PI / 2, 0, 0.45, 0.9, 1, 0.35)
  mk(tail, flukeGeo, finMat, 2.1, 0.1, -2.4, Math.PI / 2, 0, -0.45, 0.9, 1, 0.35)
  bodyG.add(tail)
  // 胸鳍
  const finGeo = new T.ConeGeometry(1.45, 4.8, 4)
  bossDisposables.push(finGeo)
  const finL = mk(bodyG, finGeo, finMat, -5.3, 5.2, -3.4, 0, 0, 1.25, 1, 1, 0.35)
  const finR = mk(bodyG, finGeo, finMat, 5.3, 5.2, -3.4, 0, 0, -1.25, 1, 1, 0.35)
  // 背上的星座（阿伏伽德罗常数 6.02×10²³ 的意象）
  const starPos = [
    [-2.4, 8.9, -4.4],
    [-1.1, 9.5, -5.0],
    [0.3, 9.9, -5.6],
    [1.7, 9.4, -6.2],
    [2.8, 8.8, -6.9],
    [0.9, 8.2, -3.9],
    [-0.8, 8.0, -3.4],
  ]
  const stars = starPos.map(([x, y, z]) => mk(bodyG, starGeo, starMat, x, y, z))
  for (let i = 0; i < starPos.length - 1; i++) {
    const a = new T.Vector3(...starPos[i])
    const b = new T.Vector3(...starPos[i + 1])
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const len = a.distanceTo(b)
    const seg = mk(bodyG, new T.CylinderGeometry(0.035, 0.035, len, 5), lineMat, mid.x, mid.y + 0.05, mid.z)
    seg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  }
  // 喷水星尘
  const spout = []
  const dropGeo = new T.SphereGeometry(0.16, 6, 5)
  bossDisposables.push(dropGeo)
  const dropMat = glowMat(0x93c5fd, 0.8, false)
  bossDisposables.push(dropMat)
  for (let i = 0; i < 12; i++) {
    const m = mk(g, dropGeo, dropMat, (Math.random() - 0.5) * 0.8, 9.8, -5.4 + (Math.random() - 0.5) * 0.8)
    spout.push({ m, seed: Math.random() * 6, speed: 2.0 + Math.random() * 1.6 })
  }

  g.userData.hitY = 6.0
  g.userData.update = (t, dt) => {
    bodyG.position.y = Math.sin(t * 1.0) * 0.42
    bodyG.rotation.z = Math.sin(t * 0.6) * 0.035
    tail.rotation.y = Math.sin(t * 1.3) * 0.38
    finL.rotation.x = Math.sin(t * 1.5) * 0.22
    finR.rotation.x = -Math.sin(t * 1.5) * 0.22
    stars.forEach((s, i) => {
      s.scale.setScalar(0.8 + Math.sin(t * 3 + i) * 0.35)
    })
    for (const d of spout) {
      d.m.position.y += dt * d.speed
      d.m.position.x += dt * Math.sin(t * 3 + d.seed) * 0.8
      if (d.m.position.y > 13.5) {
        d.m.position.y = 9.6
        d.m.position.x = (Math.random() - 0.5) * 0.5
        d.m.position.z = -5.4 + (Math.random() - 0.5) * 0.5
      }
    }
  }
  return g
}

/* 第六位领主：硅晶暴君（二氧化硅棱镜晶核 + 环轨碎晶 + 折射光环） */
function buildCrystalBoss(_baseColor) {
  const g = new T.Group()
  const quartz = stdMat(0x0ea5e9, { roughness: 0.16, metalness: 0.45, emissive: safeColor('#0284c7'), emissiveIntensity: 0.42, flatShading: true })
  const ice = stdMat(0xbae6fd, { roughness: 0.12, metalness: 0.25, emissive: safeColor('#7dd3fc'), emissiveIntensity: 0.5, transparent: true, opacity: 0.88, flatShading: true })
  const violet = stdMat(0xa78bfa, { roughness: 0.18, metalness: 0.35, emissive: safeColor('#7c3aed'), emissiveIntensity: 0.35, flatShading: true })
  const rock = stdMat(0x1e293b, { roughness: 0.9, metalness: 0.1, flatShading: true })
  const coreMat = stdMat(0xf0f9ff, { emissive: safeColor('#e0f2fe'), emissiveIntensity: 2.2, roughness: 0.1 })
  const prismGlow = glowMat(0x7dd3fc, 0.55)
  const plinthGeo = new T.CylinderGeometry(5.4, 6.3, 1.4, 6)
  const coreGeo = new T.CylinderGeometry(0, 2.5, 8.8, 6, 1)
  const facetGeo = new T.ConeGeometry(2.5, 2.6, 6)
  const shardGeo = new T.OctahedronGeometry(1, 0)
  const ringGeo = new T.RingGeometry(5.6, 5.9, 48)
  const sideGeo = new T.CylinderGeometry(0, 1.25, 4.6, 5, 1)
  const eyeGeo = new T.SphereGeometry(0.62, 12, 9)
  bossDisposables.push(quartz, ice, violet, rock, coreMat, prismGlow, plinthGeo, coreGeo, facetGeo, shardGeo, ringGeo, sideGeo, eyeGeo)

  // 玄武岩六棱基座
  mk(g, plinthGeo, rock, 0, 0.7, -4.8)
  // 主晶核 + 尖端 + 内核之眼
  const coreG = new T.Group()
  coreG.position.set(0, 0, -4.8)
  g.add(coreG)
  mk(coreG, coreGeo, quartz, 0, 5.8, 0)
  mk(coreG, facetGeo, ice, 0, 11.4, 0, Math.PI, 0, 0)
  mk(coreG, eyeGeo, coreMat, 0, 6.6, 2.2)
  // 两侧副晶柱
  mk(coreG, sideGeo, ice, -3.1, 3.8, 0.3, 0, 0, 0.2)
  mk(coreG, sideGeo, violet, 3.1, 3.4, 0.3, 0, 0, -0.2)
  // 折射光环
  const ringA = mk(coreG, ringGeo, prismGlow, 0, 6.4, 0, -Math.PI / 2 + 0.28, 0, 0)
  const ringB = mk(coreG, ringGeo, prismGlow, 0, 6.4, 0, -Math.PI / 2 - 0.28, 0, 0, 0.82, 0.82, 0.82)
  // 环绕碎晶（7 枚，受击时同步闪烁）
  const shards = []
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const m = mk(coreG, shardGeo, i % 3 === 0 ? violet : ice, Math.cos(a) * 6.2, 3.4 + (i % 3) * 2.1, Math.sin(a) * 4.6, 0, a, 0.3, 0.62, 1.25, 0.62)
    shards.push({ m, a, y: 3.4 + (i % 3) * 2.1, seed: i * 0.8 })
  }

  g.userData.hitY = 6.2
  g.userData.update = (t) => {
    coreG.position.y = 0.15 + Math.sin(t * 1.1) * 0.28
    coreG.rotation.y = Math.sin(t * 0.35) * 0.14
    ringA.rotation.z = t * 0.45
    ringB.rotation.z = -t * 0.32
    shards.forEach((s, i) => {
      const a = s.a + t * 0.42
      s.m.position.x = Math.cos(a) * 6.2
      s.m.position.z = Math.sin(a) * 4.6
      s.m.position.y = s.y + Math.sin(t * 1.7 + s.seed) * 0.45
      s.m.rotation.y += 0.008 + (i % 2) * 0.004
    })
  }
  return g
}

const BOSS_BUILDERS = {
  acid: buildAcidBoss,
  rust: buildRustBoss,
  flame: buildFlameBoss,
  thunder: buildThunderBoss,
  mole: buildMoleBoss,
  crystal: buildCrystalBoss,
}

function buildBoss() {
  if (!scene || !T)
    return
  disposeBoss()
  const baseColor = safeColor(props.bossColor, '#22d3ee')
  const builder = BOSS_BUILDERS[props.bossId] || buildAcidBoss
  bossRoot = builder(baseColor)
  bossRoot.position.set(0, 0, 0)
  scene.add(bossRoot)
  bossHitOffset = bossRoot.userData.hitY || 5.0
  // 更新场景配色（天穹、法阵、边缘光）
  if (skyMat)
    skyMat.uniforms.uAccent.value.copy(baseColor)
  for (const m of arenaRingMats)
    m.color.copy(baseColor)
  if (bossRimLight)
    bossRimLight.color.copy(baseColor)
  applyPhaseVisual()
}

/* ==================== 守护元素精灵（我方出战 3 卡） ==================== */
const GUARDIAN_FALLBACK = [
  { symbol: 'H', color: '#7dd3fc' },
  { symbol: 'O', color: '#38bdf8' },
  { symbol: 'C', color: '#facc15' },
]

function makeSymbolSprite(text, colorHex) {
  const cvs = document.createElement('canvas')
  cvs.width = 128
  cvs.height = 72
  const ctx = cvs.getContext('2d')
  ctx.clearRect(0, 0, 128, 72)
  ctx.font = 'bold 44px "Segoe UI", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = colorHex
  ctx.shadowBlur = 16
  ctx.fillStyle = '#ffffff'
  ctx.fillText(String(text || '?'), 64, 38)
  const tex = new T.CanvasTexture(cvs)
  tex.colorSpace = T.SRGBColorSpace
  const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  const sprite = new T.Sprite(mat)
  sprite.scale.set(2.6, 1.46, 1)
  return sprite
}

function buildGuardians() {
  if (!scene || !T)
    return
  if (guardianRoot) {
    scene.remove(guardianRoot)
    guardianRoot.traverse((o) => {
      if (o.geometry && o.geometry !== shared.smallSphere)
        o.geometry.dispose()
      if (o.material) {
        if (o.material.map)
          o.material.map.dispose()
        o.material.dispose()
      }
    })
    guardianRoot = null
  }
  if (guardianOrbs.length) {
    for (const orb of guardianOrbs) {
      if (orb.ring)
        orb.ring.geometry.dispose()
      if (orb.sprite?.material)
        orb.sprite.material.dispose()
    }
  }
  guardianOrbs = []
  guardianRoot = new T.Group()
  scene.add(guardianRoot)
  const list = (props.squad && props.squad.length ? props.squad.slice(0, 3) : GUARDIAN_FALLBACK)
  while (list.length < 3)
    list.push(GUARDIAN_FALLBACK[list.length])

  // 我方 pedestal 法阵
  const pedMat = glowMat(safeColor('#fde68a'), 0.55)
  mk(guardianRoot, new T.RingGeometry(2.6, 3.0, 40), pedMat, -7.6, 0.09, 4.6, -Math.PI / 2, 0, 0).userData.keep = true
  mk(guardianRoot, new T.RingGeometry(1.3, 1.45, 32), pedMat, -7.6, 0.09, 4.6, -Math.PI / 2, 0, 0)

  list.forEach((card, i) => {
    const color = safeColor(card?.color, ['#7dd3fc', '#38bdf8', '#facc15'][i])
    const coreMat = stdMat(0x0f172a, { emissive: color, emissiveIntensity: 1.9, roughness: 0.2, metalness: 0.3 })
    const orb = new T.Group()
    const core = new T.Mesh(new T.SphereGeometry(0.78, 18, 14), coreMat)
    orb.add(core)
    const ringMat = stdMat(0x1e293b, { emissive: color, emissiveIntensity: 1.3, roughness: 0.3, metalness: 0.6, transparent: true, opacity: 0.9 })
    const ring = new T.Mesh(new T.TorusGeometry(1.35, 0.09, 6, 36), ringMat)
    ring.rotation.x = Math.PI / 2.4
    orb.add(ring)
    const sprite = makeSymbolSprite(card?.symbol || GUARDIAN_FALLBACK[i].symbol, `#${color.getHexString()}`)
    sprite.position.y = 1.85
    orb.add(sprite)
    guardianRoot.add(orb)
    guardianOrbs.push({ orb, core, ring, sprite, color, ringMat, coreMat, seed: i * 2.1 })
  })

  // 护盾泡（是否显示由 shieldOn 控制）
  if (shieldBubble) {
    scene.remove(shieldBubble)
    shieldBubble.geometry.dispose()
    shieldBubble.material.dispose()
  }
  const bubbleGeo = new T.SphereGeometry(3.4, 24, 16)
  const bubbleMat = new T.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.14,
    roughness: 0.15,
    metalness: 0.1,
    side: T.DoubleSide,
    depthWrite: false,
  })
  shieldBubble = new T.Mesh(bubbleGeo, bubbleMat)
  shieldBubble.position.set(-7.6, 3.0, 4.6)
  shieldBubble.visible = Boolean(props.shieldOn)
  scene.add(shieldBubble)
}

/* ==================== 领主护甲 / 狂暴光环 ==================== */
function buildArmorAndLights() {
  bossRimLight = new T.PointLight(safeColor(props.bossColor, '#22d3ee'), 42, 46, 1.6)
  bossRimLight.position.set(0, 7, -7)
  scene.add(bossRimLight)
  rageLight = new T.PointLight(safeColor('#ff5722'), 0, 40, 1.8)
  rageLight.position.set(0, 5, -2.5)
  scene.add(rageLight)

  armorGroup = new T.Group()
  armorMats = []
  const ringGeo = new T.TorusGeometry(4.6, 0.16, 6, 64)
  const gold = safeColor('#facc15')
  for (let i = 0; i < 3; i++) {
    const m = stdMat(0x3b2f05, { emissive: gold, emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.6, transparent: true, opacity: 0.85 })
    armorMats.push(m)
    const r = mk(armorGroup, ringGeo, m, 0, 0, 0, Math.PI / 2 + (i - 1) * 0.5, i * 0.8, i * 0.6)
    r.userData.phase = i * 1.4
  }
  armorGroup.position.set(0, 6.2, -4.4)
  scene.add(armorGroup)
}

function applyPhaseVisual() {
  const enraged = props.phase === 2 && !defeated.value
  if (rageLight)
    rageLight.intensity = enraged ? 36 : 0
  if (bossRimLight)
    bossRimLight.intensity = enraged ? 58 : 40
}

/* ==================== 粒子/光效 ==================== */
function spawnBurst(pos, color, count = 14, speed = 7, size = 0.24, life = 0.6) {
  if (!T)
    return
  const mat = glowMat(color, 1)
  const meshes = []
  const g = new T.Group()
  g.position.copy(pos)
  for (let i = 0; i < count; i++) {
    const m = new T.Mesh(shared.smallSphere, mat)
    const dir = new T.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize()
    const sp = speed * (0.4 + Math.random() * 0.8)
    m.position.set(0, 0, 0)
    m.scale.setScalar(size * (0.6 + Math.random() * 0.9))
    g.add(m)
    meshes.push({ m, vx: dir.x * sp, vy: dir.y * sp + 1.6, vz: dir.z * sp })
  }
  scene.add(g)
  fx.push({
    t: 0,
    dur: life,
    update(dt) {
      for (const p of meshes) {
        p.m.position.x += p.vx * dt
        p.m.position.y += p.vy * dt
        p.m.position.z += p.vz * dt
        p.vy -= 9 * dt
      }
      mat.opacity = Math.max(0, 1 - this.t / life)
    },
    dispose() {
      scene.remove(g)
      mat.dispose()
    },
  })
}

function spawnRing(pos, color, maxR = 6, dur = 0.55, vertical = false) {
  if (!T)
    return
  const mat = glowMat(color, 0.9)
  mat.side = T.DoubleSide
  const mesh = new T.Mesh(shared.ring, mat)
  mesh.position.copy(pos)
  if (!vertical)
    mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(0.2, 0.2, 0.2)
  scene.add(mesh)
  fx.push({
    t: 0,
    dur,
    update() {
      const k = Math.min(1, this.t / dur)
      const s = 0.4 + (maxR - 0.4) * (1 - (1 - k) ** 2)
      mesh.scale.set(s, s, s)
      mat.opacity = 0.9 * (1 - k)
    },
    dispose() {
      scene.remove(mesh)
      mat.dispose()
    },
  })
}

function spawnProjectile(from, to, color, dur, onDone, size = 0.55) {
  if (!T)
    return
  const mat = glowMat(color, 1)
  const mesh = new T.Mesh(shared.smallSphere, mat)
  mesh.position.copy(from)
  mesh.scale.setScalar(size)
  scene.add(mesh)
  // 拖尾环
  const trailMat = glowMat(color, 0.4)
  const trail = new T.Mesh(shared.ring, trailMat)
  trail.position.copy(from)
  scene.add(trail)
  fx.push({
    t: 0,
    dur,
    update() {
      const k = Math.min(1, this.t / dur)
      mesh.position.lerpVectors(from, to, k)
      mesh.position.y += Math.sin(k * Math.PI) * 1.4
      trail.position.copy(mesh.position)
      trail.lookAt(camera.position)
      trail.scale.setScalar(size * (1.6 + Math.sin(k * Math.PI) * 1.4))
      trailMat.opacity = 0.4 * (1 - k * 0.6)
      if (k >= 1 && onDone) {
        const cb = onDone
        onDone = null
        cb()
      }
    },
    onEnd() {
      if (onDone) {
        const cb = onDone
        onDone = null
        cb()
      }
    },
    dispose() {
      scene.remove(mesh)
      scene.remove(trail)
      mat.dispose()
      trailMat.dispose()
    },
  })
}

function spawnBeam(from, to, color, dur = 0.35, radius = 0.55) {
  if (!T)
    return
  const mat = glowMat(color, 0.95)
  const mesh = new T.Mesh(shared.beamCyl, mat)
  const mid = from.clone().add(to).multiplyScalar(0.5)
  const dir = to.clone().sub(from)
  const len = dir.length()
  mesh.position.copy(mid)
  mesh.scale.set(radius, len, radius)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  scene.add(mesh)
  fx.push({
    t: 0,
    dur,
    update() {
      mat.opacity = Math.max(0, 0.95 * (1 - this.t / dur))
    },
    dispose() {
      scene.remove(mesh)
      mat.dispose()
    },
  })
}

function flashScreen(kind) {
  flashClass.value = ''
  // 触发 CSS 动画重播
  requestAnimationFrame(() => {
    flashClass.value = kind
    clearTimeout(flashTimer)
    flashTimer = setTimeout(() => {
      flashClass.value = ''
    }, 520)
  })
}

function spawnLightning(from, to, color, dur = 0.45, width = 0.5) {
  if (!T)
    return
  const pts = []
  const n = 7
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    const p = new T.Vector3().lerpVectors(from, to, k)
    if (i > 0 && i < n - 1) {
      p.x += (Math.random() - 0.5) * 3.2
      p.y += (Math.random() - 0.5) * 2.2
      p.z += (Math.random() - 0.5) * 3.2
    }
    pts.push(p)
  }
  const mat = glowMat(color, 1)
  const segs = []
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const seg = new T.Mesh(shared.beamCyl, mat)
    const dir = b.clone().sub(a)
    seg.position.copy(a.clone().add(b).multiplyScalar(0.5))
    seg.scale.set(width * (0.6 + Math.random() * 0.6), dir.length(), width * (0.6 + Math.random() * 0.6))
    seg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
    scene.add(seg)
    segs.push(seg)
  }
  fx.push({
    t: 0,
    dur,
    update() {
      mat.opacity = Math.max(0, (1 - this.t / dur) * (0.65 + Math.random() * 0.35))
    },
    dispose() {
      for (const s of segs) scene.remove(s)
      mat.dispose()
    },
  })
}

/* ==================== 对外演出方法 ==================== */
function bossCenter(vec) {
  if (!bossRoot)
    return vec.set(0, bossHitOffset, -4.6)
  return vec.set(bossRoot.position.x, bossHitOffset, -5.0)
}

function hitBossVisual(color, intensity = 1) {
  if (!bossRoot)
    return
  const c = bossCenter(new T.Vector3())
  spawnBurst(c, color, Math.round(16 * intensity), 8 * intensity, 0.26 * intensity, 0.62)
  spawnRing(c, color, 6.5 * intensity, 0.5, true)
  spawnRing(new T.Vector3(0, 0.12, -4.6), color, 9 * intensity, 0.6)
  shake = Math.max(shake, 0.35 * intensity)
  // 领主受击抖动
  const hitT = { t: 0 }
  fx.push({
    t: 0,
    dur: 0.28,
    update(dt) {
      if (bossRoot) {
        bossRoot.position.x = Math.sin(this.t * 55) * 0.35 * (1 - this.t / 0.28) * intensity
        bossRoot.position.z = -Math.abs(Math.sin(this.t * 40)) * 0.6 * intensity * (1 - this.t / 0.28)
      }
      hitT.t += dt
    },
    onEnd() {
      if (bossRoot) {
        bossRoot.position.x = 0
        bossRoot.position.z = 0
      }
    },
    dispose() {
      if (bossRoot) {
        bossRoot.position.x = 0
        bossRoot.position.z = 0
      }
    },
  })
}

function guardianColor(index) {
  const orb = guardianOrbs[index % Math.max(1, guardianOrbs.length)]
  return orb ? orb.color : safeColor('#fde68a')
}

function playHit(info = {}) {
  if (!T || !bossRoot)
    return
  if (info.defeated) {
    playDefeat()
    return
  }
  if (info.correct) {
    const idx = Math.max(0, (Number(info.combo) || 1) - 1)
    const src = guardianOrbs.length ? guardianOrbs[idx % guardianOrbs.length].orb.getWorldPosition(new T.Vector3()) : new T.Vector3(-7.6, 3.2, 4.6)
    const color = info.elementColor ? safeColor(info.elementColor, '#fde68a') : guardianColor(idx)
    const dest = bossCenter(new T.Vector3())
    const dmg = Number(info.damage) || 0
    const strength = clamp(1 + dmg / 500, 1, 1.8)
    spawnProjectile(src, dest, color, 0.26, () => {
      hitBossVisual(color, strength)
      if (info.armorBroken) {
        spawnRing(dest, safeColor('#fde047'), 10, 0.7, true)
        spawnBurst(dest, safeColor('#fde047'), 22, 12, 0.3, 0.8)
        shake = Math.max(shake, 0.8)
      }
      if (info.armorGained > 0) {
        flashScreen('amber')
        spawnRing(new T.Vector3(0, 0.15, -4.6), safeColor('#fde047'), 16, 0.8)
      }
    })
    // 若有护甲伤害，另显示金色火花（护甲吸收时，生命伤害可能为 0）
    if (Number(info.armorDamage) > 0 && !info.armorBroken) {
      setTimeout(() => {
        if (!disposed && bossRoot)
          spawnBurst(bossCenter(new T.Vector3()), safeColor('#fbbf24'), 10, 6, 0.2, 0.5)
      }, 280)
    }
  }
  else {
    // 答错：领主威压反击
    if (info.armorGained > 0) {
      flashScreen('amber')
      spawnRing(new T.Vector3(0, 0.15, -4.6), safeColor('#fde047'), 16, 0.8)
    }
    if (!info.shieldUsed) {
      bossAttackLunge()
      spawnRing(new T.Vector3(-7.6, 2.4, 4.6), safeColor('#ef4444'), 5, 0.45, true)
      flashScreen('red')
      shake = Math.max(shake, 0.6)
      for (const o of guardianOrbs) o.core.scale.setScalar(0.8)
      setTimeout(() => {
        for (const o of guardianOrbs) o.core.scale.setScalar(1)
      }, 260)
    }
    else {
      if (shieldBubble) {
        spawnRing(new T.Vector3(-7.6, 3.2, 4.6), safeColor('#67e8f9'), 6, 0.6, true)
        flashScreen('cyan')
      }
    }
  }
  applyPhaseVisual()
}

function bossAttackLunge() {
  if (!bossRoot)
    return
  fx.push({
    t: 0,
    dur: 0.5,
    update() {
      if (!bossRoot)
        return
      const k = Math.min(1, this.t / 0.5)
      const lunge = Math.sin(k * Math.PI)
      bossRoot.position.z = lunge * 3.4
      bossRoot.position.y = lunge * 0.4
      bossRoot.rotation.x = -lunge * 0.12
    },
    onEnd() {
      if (bossRoot) {
        bossRoot.position.z = 0
        bossRoot.position.y = 0
        bossRoot.rotation.x = 0
      }
    },
    dispose() {
      if (bossRoot) {
        bossRoot.position.z = 0
        bossRoot.position.y = 0
        bossRoot.rotation.x = 0
      }
    },
  })
}

function playDefeat() {
  if (!T || !bossRoot || defeated.value)
    return
  defeated.value = true
  const c = bossCenter(new T.Vector3())
  const col = safeColor(props.bossColor, '#22d3ee')
  spawnRing(c, col, 16, 0.9, true)
  spawnRing(new T.Vector3(0, 0.12, -4.6), safeColor('#fde047'), 20, 1.0)
  spawnBurst(c, col, 46, 13, 0.34, 1.2)
  spawnBurst(c, safeColor('#fde047'), 26, 10, 0.28, 1.1)
  flashScreen('white')
  shake = 1.2
  bossAttackLungeFalling()
  applyPhaseVisual()
}

function bossAttackLungeFalling() {
  const startY = bossRoot.position.y
  fx.push({
    t: 0,
    dur: 0.9,
    update() {
      if (!bossRoot)
        return
      const k = Math.min(1, this.t / 0.9)
      bossRoot.rotation.z = k * 0.35
      bossRoot.position.y = startY - k * 1.6
      bossRoot.scale.setScalar(1 - k * 0.12)
    },
    onEnd() {
      if (bossRoot) {
        bossRoot.rotation.z = 0.35
        bossRoot.position.y = startY - 1.6
        bossRoot.scale.setScalar(0.88)
      }
    },
    dispose() {},
  })
}

function playSkill(key) {
  if (!T || !bossRoot)
    return
  if (key === 'burst') {
    const src = new T.Vector3(-7.6, 3.8, 4.4)
    const dest = bossCenter(new T.Vector3())
    const col = safeColor('#fde047')
    spawnBeam(src, dest, col, 0.5, 0.8)
    spawnProjectile(src, dest, col, 0.32, () => {
      hitBossVisual(col, 2.1)
      spawnRing(dest, safeColor('#ffffff'), 12, 0.7, true)
      flashScreen('amber')
    }, 1.1)
    flashScreen('amber')
  }
  else if (key === 'heal' || key === 'catalyst') {
    const center = new T.Vector3(-7.6, 2.4, 4.6)
    const col = key === 'heal' ? safeColor('#4ade80') : safeColor('#67e8f9')
    spawnRing(center, col, 7, 0.7)
    spawnRing(center, col, 5, 0.6, true)
    spawnBurst(center, col, 20, 5, 0.22, 1.1)
    flashScreen(key === 'heal' ? 'green' : 'cyan')
    for (const o of guardianOrbs)
      o.core.scale.setScalar(1.25)
    setTimeout(() => {
      for (const o of guardianOrbs) o.core.scale.setScalar(1)
    }, 420)
  }
}

/* 领主回合技能（回合开始时的预警演出） */
function castBossSkill(effect) {
  if (!T || !bossRoot || !effect)
    return
  const bossPos = new T.Vector3(0, bossHitOffset, -4.6)
  if (effect === 'thunder_jam') {
    for (let i = 0; i < 5; i++) {
      const x = (Math.random() - 0.5) * 22
      const z = -8 + Math.random() * 14
      spawnLightning(new T.Vector3(x, 22, z), new T.Vector3(x * 0.6, 0.2, z + 2), safeColor('#c4b5fd'), 0.5, 0.42)
    }
    spawnRing(bossPos, safeColor('#a855f7'), 14, 0.8)
    flashScreen('violet')
    shake = Math.max(shake, 0.55)
  }
  else if (effect === 'flame_breath') {
    const mouth = new T.Vector3(0, 9.4, -0.2)
    const dest = new T.Vector3(-6.5, 1.4, 5.0)
    for (let i = 0; i < 3; i++)
      spawnProjectile(mouth, dest, safeColor('#ff6a00'), 0.42 + i * 0.08, () => spawnRing(dest, safeColor('#ff7a1a'), 6, 0.5), 1.1 + i * 0.3)
    spawnBeam(mouth, dest, safeColor('#fb923c'), 0.45, 1.0)
    spawnBurst(dest, safeColor('#ff7a1a'), 24, 6, 0.3, 0.8)
    flashScreen('red')
    shake = Math.max(shake, 0.5)
  }
  else if (effect === 'acid_burn') {
    const drops = []
    for (let i = 0; i < 22; i++) {
      const mat = glowMat(safeColor('#a3e635'), 0.9)
      const m = new T.Mesh(shared.smallSphere, mat)
      m.position.set((Math.random() - 0.5) * 20, 14 + Math.random() * 8, -6 + Math.random() * 14)
      m.scale.set(0.22, 0.55, 0.22)
      scene.add(m)
      drops.push({ m, mat, vy: 9 + Math.random() * 7 })
    }
    fx.push({
      t: 0,
      dur: 1.0,
      update(dt) {
        for (const d of drops) {
          d.m.position.y -= d.vy * dt
          if (d.m.position.y < 0.15) {
            d.m.position.y = 0.15
            d.mat.opacity = Math.max(0, d.mat.opacity - dt * 2.4)
          }
        }
      },
      dispose() {
        for (const d of drops) {
          scene.remove(d.m)
          d.mat.dispose()
        }
      },
    })
    spawnRing(bossPos, safeColor('#a3e635'), 12, 0.8)
    flashScreen('green')
  }
  else if (effect === 'rust_plate' || effect === 'prism_refract') {
    const isPrism = effect === 'prism_refract'
    const color = safeColor(isPrism ? '#38bdf8' : '#fb923c')
    const alt = safeColor(isPrism ? '#c4b5fd' : '#f97316')
    for (let i = 0; i < 4; i++)
      spawnRing(bossPos, i % 2 === 0 ? color : alt, 8 + i * 2, 0.7 + i * 0.1, i % 2 === 0)
    spawnBurst(bossPos, color, isPrism ? 26 : 18, 5, 0.24, 0.9)
    if (isPrism) {
      const mouth = new T.Vector3(0, 6.6, -2.6)
      const dest = new T.Vector3(-6.5, 1.4, 5.0)
      spawnBeam(mouth, dest, safeColor('#7dd3fc'), 0.4, 0.9)
      spawnRing(bossPos, safeColor('#e0f2fe'), 17, 0.9)
    }
    flashScreen(isPrism ? 'cyan' : 'amber')
  }
  else if (effect === 'mole_tide') {
    const from = new T.Vector3(0, 1.2, -6.0)
    for (let i = 0; i < 5; i++) {
      const t0 = i * 0.1
      setTimeout(() => {
        if (!disposed)
          spawnRing(new T.Vector3(0, 0.12, 0 + i * 1.2), safeColor('#60a5fa'), 15, 0.75)
      }, t0 * 1000)
    }
    spawnProjectile(new T.Vector3(0, 8.8, -4.8), new T.Vector3(-6.0, 3.0, 4.0), safeColor('#60a5fa'), 0.5, () => spawnBurst(from, safeColor('#60a5fa'), 22, 7, 0.26, 0.8), 0.9)
    flashScreen('cyan')
    shake = Math.max(shake, 0.4)
  }
}

/* ==================== 生命周期 ==================== */
function onPointerDown(e) {
  dragState = { x: e.clientX, y: e.clientY, yaw: userYaw, pitch: userPitch }
}
function onPointerMove(e) {
  if (!dragState)
    return
  const dx = e.clientX - dragState.x
  const dy = e.clientY - dragState.y
  if (Math.abs(dx) + Math.abs(dy) > 5)
    userYaw = clamp(dragState.yaw + dx * 0.005, -0.95, 0.95)
  userPitch = clamp(dragState.pitch + dy * 0.003, -0.12, 0.55)
}
function onPointerUp() {
  dragState = null
}
function onDblClick() {
  userYaw = 0
  userPitch = 0.05
}

function applyViewport() {
  if (!host || !renderer || !camera)
    return
  const w = host.clientWidth || 600
  const h = host.clientHeight || 260
  renderer.setSize(w, h)
  camera.aspect = w / Math.max(1, h)
  camera.updateProjectionMatrix()
  const aspect = w / Math.max(1, h)
  // 宽屏标准距离；窄屏/竖屏拉远避免领主被裁切
  camDist = aspect < 1.25 ? 30 : aspect < 1.9 ? 24 : 21
}

async function init() {
  host = hostRef.value
  if (!host)
    return
  let gl = null
  try {
    const probe = document.createElement('canvas')
    gl = probe.getContext('webgl2') || probe.getContext('webgl')
  }
  catch { gl = null }
  if (!gl) {
    emit('fallback')
    return
  }
  try {
    const mod = await import('three')
    if (disposed)
      return
    T = mod
    shared.smallSphere = new T.SphereGeometry(1, 10, 8)
    shared.ring = new T.RingGeometry(1, 1.16, 44)
    shared.beamCyl = new T.CylinderGeometry(1, 1, 1, 10, 1, true)

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, host.clientWidth < 520 ? 1.3 : 1.6))
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    renderer.domElement.setAttribute('data-engine', 'three-webgl')
    renderer.domElement.setAttribute('data-arena3d', '1')
    host.appendChild(renderer.domElement)

    scene = new T.Scene()
    scene.fog = new T.FogExp2(0x0a0c22, 0.012)
    camera = new T.PerspectiveCamera(40, 1, 0.1, 400)

    const hemi = new T.HemisphereLight(0x9db4ff, 0x1a1030, 1.35)
    scene.add(hemi)
    const key = new T.DirectionalLight(0xfff0d8, 2.3)
    key.position.set(12, 18, 14)
    scene.add(key)
    const fill = new T.DirectionalLight(0x7dd3fc, 0.9)
    fill.position.set(-14, 8, 8)
    scene.add(fill)

    buildSky()
    buildArena()
    buildArmorAndLights()
    buildBoss()
    buildGuardians()

    clock = new T.Timer()
    const camPos = new T.Vector3()
    const lookAt = new T.Vector3()
    let t = 0

    const animate = () => {
      if (disposed)
        return
      rafId = requestAnimationFrame(animate)
      clock.update()
      const dt = Math.min(0.05, clock.getDelta())
      if (document.hidden)
        return
      t += dt

      // 相机：基础三脚架视角 + 手动拖拽 + 轻微呼吸摆动
      const yaw = userYaw + Math.sin(t * 0.35) * 0.045
      const pitch = userPitch + Math.sin(t * 0.5) * 0.02
      const horiz = Math.cos(pitch) * camDist
      camPos.set(
        Math.sin(yaw) * horiz,
        cameraTarget.y + Math.sin(pitch) * camDist,
        cameraTarget.z + Math.cos(yaw) * horiz,
      )
      if (shake > 0.002) {
        camPos.x += (Math.random() - 0.5) * shake
        camPos.y += (Math.random() - 0.5) * shake
        camPos.z += (Math.random() - 0.5) * shake * 0.6
        shake *= Math.exp(-dt * 7)
      }
      camera.position.copy(camPos)
      lookAt.set(cameraTarget.x, cameraTarget.y, cameraTarget.z)
      camera.lookAt(lookAt)

      if (bossRoot && bossRoot.userData.update)
        bossRoot.userData.update(t, dt)

      // 护甲光环
      if (armorGroup) {
        const showArmor = (props.armorLeft > 0 || (props.phase === 2 && !defeated.value))
        armorGroup.visible = showArmor
        if (showArmor) {
          armorGroup.rotation.y = t * 0.6
          const pulse = 1 + Math.sin(t * 3.2) * 0.03
          armorGroup.scale.setScalar(pulse)
          armorGroup.position.y = 6.2 + Math.sin(t * 1.4) * 0.25
          for (const m of armorMats) m.emissiveIntensity = 1.2 + Math.sin(t * 3.5) * 0.5
        }
      }

      // 我方元素精灵环绕
      if (guardianOrbs.length) {
        guardianOrbs.forEach((o, i) => {
          const ang = t * 0.85 + o.seed
          const r = 1.9 + (i % 2) * 0.45
          o.orb.position.set(-7.6 + Math.cos(ang) * r, 2.9 + Math.sin(t * 1.8 + o.seed) * 0.45 + (i === 2 ? 0.5 : 0), 4.6 + Math.sin(ang) * r * 0.75)
          o.ring.rotation.z = t * (1.1 + i * 0.2)
          o.sprite.position.y = 1.85 + Math.sin(t * 2.4 + i) * 0.12
          o.sprite.material.opacity = 0.95
          o.coreMat.emissiveIntensity = 1.6 + Math.sin(t * 3 + i * 1.3) * 0.45
        })
      }

      if (shieldBubble) {
        shieldBubble.visible = Boolean(props.shieldOn) || shieldPulse > 0
        if (shieldBubble.visible) {
          const s = 1 + Math.sin(t * 3.5) * 0.025
          shieldBubble.scale.setScalar(s)
          shieldBubble.material.opacity = (props.shieldOn ? 0.13 : 0) + Math.min(1, shieldPulse) * 0.22 + Math.sin(t * 4) * 0.02
          shieldBubble.rotation.y = t * 0.3
          shieldPulse = Math.max(0, shieldPulse - dt * 0.6)
        }
      }

      // 依赖实时 props 的狂暴光效 / 环境环
      const enraged = props.phase === 2 && !defeated.value
      if (rageLight)
        rageLight.intensity = enraged ? 30 + Math.sin(t * 6) * 10 : Math.max(0, rageLight.intensity - dt * 60)

      // 机制特效
      for (let i = fx.length - 1; i >= 0; i--) {
        const e = fx[i]
        e.t += dt
        if (e.t >= e.dur) {
          if (e.onEnd)
            e.onEnd()
          if (e.dispose)
            e.dispose()
          fx.splice(i, 1)
        }
        else {
          e.update(dt, t)
        }
      }

      renderer.render(scene, camera)
    }

    applyViewport()
    resizeObserver = new ResizeObserver(applyViewport)
    resizeObserver.observe(host)
    host.addEventListener('pointerdown', onPointerDown)
    host.addEventListener('pointermove', onPointerMove)
    host.addEventListener('pointerup', onPointerUp)
    host.addEventListener('pointercancel', onPointerUp)
    host.addEventListener('pointerleave', onPointerUp)
    host.addEventListener('dblclick', onDblClick)

    animate()
    loading.value = false
    ready.value = true
    emit('ready')
  }
  catch (err) {
    console.warn('3D boss arena fallback:', err)
    emit('fallback')
  }
}

onMounted(init)

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(flashTimer)
  cancelAnimationFrame(rafId)
  if (resizeObserver)
    resizeObserver.disconnect()
  if (host) {
    host.removeEventListener('pointerdown', onPointerDown)
    host.removeEventListener('pointermove', onPointerMove)
    host.removeEventListener('pointerup', onPointerUp)
    host.removeEventListener('pointercancel', onPointerUp)
    host.removeEventListener('pointerleave', onPointerUp)
    host.removeEventListener('dblclick', onDblClick)
  }
  for (const e of fx) {
    if (e.dispose)
      e.dispose()
  }
  fx = []
  if (scene) {
    scene.traverse((o) => {
      if (o.geometry && !Object.values(shared).includes(o.geometry))
        o.geometry.dispose()
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach(m => m?.dispose?.())
      }
    })
  }
  if (renderer) {
    renderer.dispose()
    renderer.domElement.remove()
  }
  Object.keys(shared).forEach(k => delete shared[k])
})

watch(() => props.bossId, () => {
  if (scene && T && ready.value) {
    defeated.value = false
    buildBoss()
  }
})

watch(() => props.phase, () => {
  applyPhaseVisual()
})

watch(() => props.shieldOn, (v) => {
  if (v)
    shieldPulse = 1.2
  if (shieldBubble)
    shieldBubble.visible = Boolean(v)
})

watch(() => props.squad, () => {
  if (scene && T && ready.value)
    buildGuardians()
}, { deep: true })

watch(() => [props.roundKey, props.skillEffect].join('|'), () => {
  if (!props.skillEffect || defeated.value || !ready.value)
    return
  // 回合切换，领主技能预警
  castBossSkill(props.skillEffect)
})

defineExpose({ playHit, playSkill, playDefeat, castBossSkill })
</script>

<style scoped>
.arena3d {
  position: relative;
  width: 100%;
  height: 268px;
  border-radius: 14px;
  overflow: hidden;
  background: radial-gradient(ellipse at 50% 25%, #1c1446 0%, #070a1d 70%);
  border: 1px solid rgba(160, 180, 255, 0.22);
  box-shadow:
    inset 0 0 38px rgba(0, 0, 0, 0.55),
    0 8px 22px rgba(2, 6, 23, 0.35);
  touch-action: pan-y;
}
.arena3d.enraged {
  border-color: rgba(255, 110, 60, 0.65);
  box-shadow:
    inset 0 0 48px rgba(255, 70, 20, 0.3),
    0 8px 22px rgba(127, 29, 29, 0.4);
}
.arena3d.defeated {
  border-color: rgba(253, 224, 71, 0.45);
}
.arena3d-host {
  position: absolute;
  inset: 0;
  cursor: grab;
}
.arena3d-host:active {
  cursor: grabbing;
}
.arena3d-host :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}
.arena3d-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #cbd5ff;
  font-size: 13px;
  background: rgba(8, 12, 34, 0.75);
}
.arena3d-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(203, 213, 255, 0.3);
  border-top-color: #fde68a;
  border-radius: 50%;
  animation: arena3d-spin 0.9s linear infinite;
}
.arena3d-hud {
  position: absolute;
  left: 10px;
  right: 10px;
  top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  pointer-events: none;
  z-index: 2;
}
.arena3d-chip {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  line-height: 1.6;
  background: rgba(10, 16, 40, 0.72);
  color: #e0e7ff;
  border: 1px solid rgba(148, 163, 255, 0.28);
  backdrop-filter: blur(4px);
}
.arena3d-chip.boss {
  font-weight: 800;
  background: rgba(49, 46, 129, 0.8);
  border-color: rgba(165, 180, 252, 0.5);
}
.arena3d-chip.rage {
  background: rgba(153, 27, 27, 0.85);
  border-color: rgba(252, 165, 165, 0.6);
  color: #fee2e2;
  font-weight: 800;
}
.arena3d-chip.armor {
  background: rgba(120, 53, 15, 0.85);
  border-color: rgba(253, 224, 71, 0.6);
  color: #fef3c7;
  font-weight: 700;
}
.arena3d-chip.down {
  background: rgba(22, 101, 52, 0.85);
  border-color: rgba(134, 239, 172, 0.6);
  color: #dcfce7;
  font-weight: 800;
}
.arena3d-chip.tip {
  margin-left: auto;
  opacity: 0.72;
  font-size: 10.5px;
}
.arena3d-flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  z-index: 3;
  background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.75), transparent 65%);
}
.arena3d-flash.red {
  animation: arena3d-flash 0.5s ease-out;
  background: radial-gradient(circle at 35% 70%, rgba(239, 68, 68, 0.75), transparent 68%);
}
.arena3d-flash.cyan {
  animation: arena3d-flash 0.5s ease-out;
  background: radial-gradient(circle at 50% 55%, rgba(34, 211, 238, 0.7), transparent 70%);
}
.arena3d-flash.amber {
  animation: arena3d-flash 0.5s ease-out;
  background: radial-gradient(circle at 50% 45%, rgba(251, 191, 36, 0.75), transparent 68%);
}
.arena3d-flash.green {
  animation: arena3d-flash 0.5s ease-out;
  background: radial-gradient(circle at 50% 55%, rgba(74, 222, 128, 0.65), transparent 70%);
}
.arena3d-flash.violet {
  animation: arena3d-flash 0.5s ease-out;
  background: radial-gradient(circle at 50% 35%, rgba(168, 85, 247, 0.8), transparent 70%);
}
.arena3d-flash.white {
  animation: arena3d-flash 0.55s ease-out;
  background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.95), transparent 75%);
}
@keyframes arena3d-flash {
  0% {
    opacity: 0.95;
  }
  100% {
    opacity: 0;
  }
}
@keyframes arena3d-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (max-width: 640px) {
  .arena3d {
    height: 210px;
  }
  .arena3d-chip.tip {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arena3d-spinner {
    animation: none;
  }
  .arena3d-flash {
    animation-duration: 0.01s;
  }
}
</style>
