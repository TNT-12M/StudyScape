<template>
  <div class="realm3d" :class="{ dim: disabled }" :data-ready="ready ? '1' : '0'" data-testid="realm-scene3d">
    <div
      ref="hostRef"
      class="realm3d-host"
      role="img"
      aria-label="3D 晶洞：环绕漂浮着 9 种元素水晶，拖动可旋转视角，点击水晶收集原子（也可用下方元素按钮）"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @pointerleave="onPointerCancel"
      @pointermove="onPointerMove"
    />
    <div v-if="loading" class="realm3d-loading" aria-live="polite">
      <span class="realm3d-spinner" /> 正在点亮晶洞…
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  elements: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
  round: { type: Number, default: 0 },
})
const emit = defineEmits(['pick', 'fallback'])

const hostRef = ref(null)
const loading = ref(true)
const ready = ref(false)

let T = null
let OrbitControls = null
let renderer = null
let scene = null
let camera = null
let controls = null
let clock = null
let rafId = 0
let disposed = false
let host = null
let resizeObserver = null
let raycaster = null
let pointerDown = null
let activePointerId = null
let multiTouch = false

const crystals = [] // { symbol, group, main, core, sprite, mat, coreMat, color, baseY, angle, seed }
const updaters = []
const fx = []
let centerGroup = null
const centerMats = []
let ringMats = []
let skyMat = null
let moleculeSeed = 0

const shared = {}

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
function stdMat(color, opts = {}) {
  return new T.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.35,
    metalness: opts.metalness ?? 0.2,
    emissive: opts.emissive ?? color,
    emissiveIntensity: opts.emissiveIntensity ?? 0.45,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    flatShading: opts.flatShading ?? true,
  })
}
function glowMat(color, opacity = 1) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: T.AdditiveBlending,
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
  skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new T.Color(0x070b24) },
      uBottom: { value: new T.Color(0x0a3a4a) },
    },
    vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y / 90.0 * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uTop, smoothstep(0.15, 0.95, h));
        float band = sin((vPos.x + vPos.z) * 0.035) * 0.5 + 0.5;
        col += vec3(0.03, 0.14, 0.16) * band * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
  scene.add(new T.Mesh(new T.SphereGeometry(90, 24, 16), skyMat))
}

function buildCavern() {
  // 晶洞底部岩盘
  const rockMat = stdMat(0x1b2144, { roughness: 0.9, metalness: 0.15, emissive: 0x05081a, emissiveIntensity: 0.4 })
  const rockDark = stdMat(0x11162e, { roughness: 0.95, metalness: 0.1, emissive: 0x02030a, emissiveIntensity: 0.3 })
  const floor = mk(scene, new T.CylinderGeometry(22, 17, 2.2, 44, 1), rockDark, 0, -1.2, 0)
  floor.userData.static = true
  // 中央石台
  mk(scene, new T.CylinderGeometry(4.6, 5.4, 0.9, 36), rockMat, 0, 0.15, 0)
  mk(scene, new T.CylinderGeometry(2.8, 3.3, 0.6, 30), stdMat(0x2a3363, { roughness: 0.7, metalness: 0.3, emissive: 0x0f1e3a }), 0, 0.85, 0)
  // 中央共鸣法阵
  ringMats = []
  const r1 = glowMat(0x67e8f9, 0.8)
  const r2 = glowMat(0xa78bfa, 0.6)
  const r3 = glowMat(0x67e8f9, 0.45)
  ringMats.push(r1, r2, r3)
  mk(scene, new T.TorusGeometry(5.2, 0.12, 6, 64), r2, 0, 0.68, 0, Math.PI / 2, 0, 0)
  mk(scene, new T.TorusGeometry(3.7, 0.1, 6, 56), r1, 0, 0.7, 0, Math.PI / 2, 0, 0)
  mk(scene, new T.TorusGeometry(1.9, 0.08, 6, 44), r3, 0, 0.72, 0, Math.PI / 2, 0, 0)
  // 法阵符文刻线
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    mk(scene, new T.BoxGeometry(0.16, 0.04, 1.3), r3, Math.cos(a) * 4.45, 0.72, Math.sin(a) * 4.45, 0, -a + Math.PI / 2, 0)
  }
  // 周围石笋与洞顶钟乳石
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.3
    const r = 14.5 + (i % 4) * 2.4
    const h = 2.2 + (i % 5) * 1.3
    mk(scene, new T.ConeGeometry(0.9 + (i % 3) * 0.35, h, 6), rockMat, Math.cos(a) * r, h / 2 - 0.4, Math.sin(a) * r, 0, i, (i % 3 - 1) * 0.08)
  }
  const stalactiteMat = stdMat(0x161c3d, { roughness: 0.9, metalness: 0.12, emissive: 0x040616, emissiveIntensity: 0.35 })
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.1
    const r = 9 + (i % 5) * 3.2
    const h = 3.6 + (i % 4) * 2.2
    mk(scene, new T.ConeGeometry(0.75 + (i % 3) * 0.3, h, 6), stalactiteMat, Math.cos(a) * r, 15.5 - h / 2 + (i % 3), Math.sin(a) * r, Math.PI, i * 0.7, 0)
  }
  // 地面碎石
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.9
    const r = 11.5 + (i % 4) * 2.2
    const s = 0.4 + (i % 3) * 0.28
    mk(scene, shared.rockGeo, rockMat, Math.cos(a) * r, 0.1, Math.sin(a) * r, i * 0.4, i * 0.7, i * 0.2, s * 1.3, s * 0.8, s)
  }
  // 环境悬浮光尘
  const count = 170
  const pos = new Float32Array(count * 3)
  const seeds = []
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const r = 2 + Math.random() * 19
    pos[i * 3] = Math.cos(a) * r
    pos[i * 3 + 1] = 0.5 + Math.random() * 12
    pos[i * 3 + 2] = Math.sin(a) * r
    seeds.push(Math.random() * 100)
  }
  const pgeo = new T.BufferGeometry()
  pgeo.setAttribute('position', new T.BufferAttribute(pos, 3))
  const pmat = new T.PointsMaterial({ color: 0x8ff5ff, size: 0.26, transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
  const dust = new T.Points(pgeo, pmat)
  scene.add(dust)
  updaters.push((t) => {
    dust.position.y = Math.sin(t * 0.4) * 0.5
    dust.rotation.y = t * 0.025
    pmat.opacity = 0.45 + Math.sin(t * 1.4) * 0.18
  })
}

function makeSymbolSprite(text, colorHex) {
  const cvs = document.createElement('canvas')
  cvs.width = 160
  cvs.height = 96
  const ctx = cvs.getContext('2d')
  ctx.clearRect(0, 0, 160, 96)
  ctx.font = 'bold 56px "Segoe UI", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = colorHex
  ctx.shadowBlur = 22
  ctx.fillStyle = '#ffffff'
  ctx.fillText(String(text || '?'), 80, 50)
  const tex = new T.CanvasTexture(cvs)
  tex.colorSpace = T.SRGBColorSpace
  const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  const sprite = new T.Sprite(mat)
  sprite.scale.set(2.9, 1.74, 1)
  return sprite
}

function buildCrystals() {
  const list = props.elements && props.elements.length
    ? props.elements
    : [
        { symbol: 'H', name: '氢', color: '#7dd3fc' },
        { symbol: 'O', name: '氧', color: '#38bdf8' },
        { symbol: 'C', name: '碳', color: '#94a3b8' },
        { symbol: 'N', name: '氮', color: '#818cf8' },
        { symbol: 'S', name: '硫', color: '#facc15' },
        { symbol: 'Cl', name: '氯', color: '#a3e635' },
        { symbol: 'Na', name: '钠', color: '#fb923c' },
        { symbol: 'Fe', name: '铁', color: '#f97316' },
        { symbol: 'Ca', name: '钙', color: '#e2e8f0' },
      ]
  const n = list.length
  const radius = 8.4
  list.forEach((el, i) => {
    const color = safeColor(el.color, '#7dd3fc')
    const colorHex = `#${color.getHexString()}`
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2
    const baseY = 1.15 + (i % 2) * 0.3
    const group = new T.Group()
    group.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius)
    group.userData.symbol = el.symbol

    // 岩石底座
    const rockMat = stdMat(0x232a4d, { roughness: 0.85, metalness: 0.18, emissive: 0x060916, emissiveIntensity: 0.4 })
    mk(group, shared.rockGeo, rockMat, 0, 0.15, 0, 0.3, angle, 0, 1.15, 0.55, 1.15)
    // 主水晶
    const mat = stdMat(color, { emissive: color, emissiveIntensity: 0.6, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.94 })
    const main = mk(group, shared.octa, mat, 0, 2.55, 0, 0, angle * 0.5, 0.06, 1.1, 2.15, 1.1)
    // 内核（更亮）
    const coreMat = stdMat(0xffffff, { emissive: color, emissiveIntensity: 2.1, roughness: 0.1 })
    const core = mk(group, shared.octa, coreMat, 0, 2.55, 0, 0, angle * 0.5, 0.06, 0.48, 1.0, 0.48)
    // 周围小晶体簇
    for (let k = 0; k < 3; k++) {
      const ka = angle + k * 2.1 + 0.6
      mk(group, shared.octa, mat, Math.cos(ka) * 0.78, 0.72 + (k % 2) * 0.25, Math.sin(ka) * 0.78, 0.25 * k, ka, 0.18, 0.42 - k * 0.05, 0.95 - k * 0.12, 0.42 - k * 0.05)
    }
    // 元素符号悬浮字
    const sprite = makeSymbolSprite(el.symbol, colorHex)
    sprite.position.set(0, 5.6, 0)
    group.add(sprite)
    // 水晶自身微光（光晕环）
    const haloMat = glowMat(color, 0.32)
    const halo = mk(group, shared.ring, haloMat, 0, 2.5, 0, Math.PI / 2, 0, 0, 1.25, 1.25, 1.25)
    halo.rotation.z = 0.2 * i

    scene.add(group)
    crystals.push({ symbol: el.symbol, group, main, core, sprite, mat, coreMat, halo, haloMat, color, colorHex, baseY, angle, seed: i * 1.37 })
  })
}

function buildCenter() {
  centerGroup = new T.Group()
  centerGroup.position.set(0, 2.2, 0)
  scene.add(centerGroup)
  // 中心悬浮晶核
  const coreMat = stdMat(0xffffff, { emissive: 0x67e8f9, emissiveIntensity: 1.6, roughness: 0.15 })
  centerMats.push(coreMat)
  mk(centerGroup, new T.IcosahedronGeometry(0.55, 0), coreMat)
  // 轨道环
  const ringMat = glowMat(0xa5f3fc, 0.55)
  centerMats.push(ringMat)
  mk(centerGroup, new T.TorusGeometry(1.35, 0.05, 6, 44), ringMat, 0, 0, 0, Math.PI / 2.6, 0, 0.3)
  mk(centerGroup, new T.TorusGeometry(1.8, 0.04, 6, 44), ringMat, 0, 0, 0, Math.PI / 1.6, 0.5, 0)
}

function clearMolecule() {
  if (!centerGroup)
    return
  for (const c of [...centerGroup.children]) {
    if (c.userData.molecule) {
      c.traverse((o) => {
        if (o.geometry && o.geometry !== shared.smallSphere && o.geometry !== shared.beamCyl)
          o.geometry.dispose()
        if (o.material)
          o.material.dispose()
      })
      centerGroup.remove(c)
    }
  }
}

/** 在晶洞中央把合成成功的分子按原子数搭出来（发光原子球 + 键连线） */
function celebrate(atomsBySymbol) {
  if (!T || !centerGroup || !atomsBySymbol)
    return
  clearMolecule()
  moleculeSeed++
  const entries = Object.entries(atomsBySymbol).filter(([, v]) => v > 0)
  const atomDefs = []
  for (const [sym, cnt] of entries) {
    const c = crystals.find(k => k.symbol === sym)
    for (let i = 0; i < cnt; i++)
      atomDefs.push({ sym, color: c ? c.color : safeColor('#e2e8f0', '#e2e8f0') })
  }
  const total = atomDefs.length
  // 用中心 + 球壳排列原子（费马螺旋分布避免重叠）
  const g = new T.Group()
  g.userData.molecule = true
  const pts = []
  atomDefs.forEach((a, i) => {
    const k = i + 0.5
    const phi = Math.acos(1 - 2 * k / Math.max(1, total))
    const theta = Math.PI * (1 + Math.sqrt(5)) * i + moleculeSeed
    const r = total > 1 ? 1.25 : 0
    const p = new T.Vector3(Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r, Math.sin(phi) * Math.sin(theta) * r)
    pts.push(p)
    const m = stdMat(a.color, { emissive: a.color, emissiveIntensity: 1.3, roughness: 0.25, metalness: 0.2 })
    const atomMat = glowMat(a.color, 1)
    centerMats.push(m, atomMat)
    const sphere = mk(g, shared.smallSphere, atomMat, p.x, p.y, p.z, 0, 0, 0, 0.36, 0.36, 0.36)
    sphere.userData.atom = i
  })
  // 原子间的键（链式连成分子感）
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const dir = b.clone().sub(a)
    const len = dir.length()
    const mat = glowMat(0xcffafe, 0.55)
    centerMats.push(mat)
    const seg = mk(g, shared.beamCyl, mat, mid.x, mid.y, mid.z)
    seg.scale.set(0.05, len, 0.05)
    seg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())
  }
  g.scale.setScalar(0.1)
  centerGroup.add(g)

  // 合成光爆
  const center = new T.Vector3(0, 2.2, 0)
  spawnRing(center, 0x67e8f9, 6.5, 0.8)
  spawnBurst(center, 0xcffafe, 26, 6, 0.22, 1.0)
  fx.push({
    t: 0,
    dur: 0.55,
    update() {
      const k = Math.min(1, this.t / 0.55)
      const e = 1 - (1 - k) ** 3
      g.scale.setScalar(0.1 + e * 0.95)
      g.rotation.y = e * 1.6
    },
    dispose() {},
  })
}

/* ==================== 交互 ==================== */
function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0)
    return
  if (activePointerId == null) {
    activePointerId = e.pointerId
    multiTouch = false
    pointerDown = { x: e.clientX, y: e.clientY, t: performance.now() }
  }
  else if (e.pointerId !== activePointerId) {
    multiTouch = true
    pointerDown = null
  }
}
function onPointerCancel(e) {
  if (e && e.pointerId !== activePointerId)
    return
  pointerDown = null
  activePointerId = null
  multiTouch = false
}
function onPointerMove(e) {
  if (!renderer || pointerDown || multiTouch)
    return
  const hit = pickAt(e.clientX, e.clientY)
  renderer.domElement.style.cursor = hit && !props.disabled ? 'pointer' : 'grab'
}
function pickAt(clientX, clientY) {
  if (!raycaster || !camera || !renderer || !crystals.length)
    return null
  const rect = renderer.domElement.getBoundingClientRect()
  const p = new T.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.setFromCamera(p, camera)
  const hits = raycaster.intersectObjects(crystals.map(c => c.group), true)
  for (const h of hits) {
    let o = h.object
    while (o) {
      if (o.userData && o.userData.symbol)
        return o.userData.symbol
      o = o.parent
    }
  }
  return null
}
function onPointerUp(e) {
  if (e.pointerId !== activePointerId)
    return
  const down = pointerDown
  const hadMulti = multiTouch
  pointerDown = null
  activePointerId = null
  multiTouch = false
  if (!down || hadMulti)
    return
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
  const dt = performance.now() - down.t
  if (moved < 7 && dt < 600 && !props.disabled) {
    const sym = pickAt(e.clientX, e.clientY)
    if (sym)
      emit('pick', sym)
  }
}

/* ==================== 视觉反馈 ==================== */
function spawnRing(pos, color, maxR = 5, dur = 0.6) {
  if (!T)
    return
  const mat = glowMat(color, 0.9)
  const mesh = new T.Mesh(shared.ring, mat)
  mesh.position.copy(pos)
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.setScalar(0.3)
  scene.add(mesh)
  fx.push({
    t: 0,
    dur,
    update() {
      const k = Math.min(1, this.t / dur)
      const s = 0.3 + (maxR - 0.3) * (1 - (1 - k) ** 2)
      mesh.scale.set(s, s, s)
      mat.opacity = 0.9 * (1 - k)
    },
    dispose() {
      scene.remove(mesh)
      mat.dispose()
    },
  })
}

function spawnBurst(pos, color, count = 18, speed = 5, size = 0.2, life = 0.8) {
  if (!T)
    return
  const mat = glowMat(color, 1)
  const g = new T.Group()
  g.position.copy(pos)
  const parts = []
  for (let i = 0; i < count; i++) {
    const m = new T.Mesh(shared.smallSphere, mat)
    const dir = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
    const sp = speed * (0.4 + Math.random() * 0.8)
    m.scale.setScalar(size * (0.6 + Math.random() * 0.8))
    g.add(m)
    parts.push({ m, vx: dir.x * sp, vy: dir.y * sp + 1.2, vz: dir.z * sp })
  }
  scene.add(g)
  fx.push({
    t: 0,
    dur: life,
    update(dt) {
      for (const p of parts) {
        p.m.position.x += p.vx * dt
        p.m.position.y += p.vy * dt
        p.m.position.z += p.vz * dt
        p.vy -= 5 * dt
      }
      mat.opacity = Math.max(0, 1 - this.t / life)
    },
    dispose() {
      scene.remove(g)
      mat.dispose()
    },
  })
}

/** 粒子脉冲反馈：ok=true 收集成功 / ok=false 元素过量 */
function pulse(symbol, ok = true) {
  const c = crystals.find(k => k.symbol === symbol)
  if (!c || !T)
    return
  const pos = c.group.position.clone()
  pos.y = 2.6
  if (ok) {
    spawnRing(pos, c.color.getHex(), 3.6, 0.5)
    spawnBurst(pos, c.color.getHex(), 10, 3.2, 0.16, 0.55)
    fx.push({
      t: 0,
      dur: 0.5,
      update() {
        const k = Math.min(1, this.t / 0.5)
        const s = 1 + Math.sin(k * Math.PI) * 0.28
        c.group.scale.setScalar(s)
      },
      onEnd() { c.group.scale.setScalar(1) },
      dispose() { c.group.scale.setScalar(1) },
    })
  }
  else {
    // 元素过量：红色警示 + 抖动
    spawnRing(pos, 0xef4444, 2.8, 0.45)
    const baseX = c.group.position.x
    fx.push({
      t: 0,
      dur: 0.4,
      update() {
        const k = Math.min(1, this.t / 0.4)
        c.group.position.x = baseX + Math.sin(this.t * 60) * 0.22 * (1 - k)
      },
      onEnd() { c.group.position.x = baseX },
      dispose() { c.group.position.x = baseX },
    })
  }
}

function applyViewport() {
  if (!host || !renderer || !camera)
    return
  const w = host.clientWidth || 600
  const h = host.clientHeight || 330
  renderer.setSize(w, h)
  camera.aspect = w / Math.max(1, h)
  // 窄屏保证水平视野足够（看到整圈水晶）
  const baseV = 42 * Math.PI / 180
  const minH = 64 * Math.PI / 180
  const hFov = 2 * Math.atan(Math.tan(baseV / 2) * camera.aspect)
  camera.fov = hFov >= minH ? 42 : Math.min(64, 2 * Math.atan(Math.tan(minH / 2) / camera.aspect) * 180 / Math.PI)
  camera.updateProjectionMatrix()
}

/* ==================== 生命周期 ==================== */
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
    const oc = await import('three/examples/jsm/controls/OrbitControls.js')
    if (disposed)
      return
    T = mod
    OrbitControls = oc.OrbitControls
    shared.octa = new T.OctahedronGeometry(1, 0)
    shared.rockGeo = new T.DodecahedronGeometry(1, 0)
    shared.ring = new T.RingGeometry(1, 1.16, 44)
    shared.smallSphere = new T.SphereGeometry(1, 10, 8)
    shared.beamCyl = new T.CylinderGeometry(1, 1, 1, 8, 1, true)

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, host.clientWidth < 520 ? 1.35 : 1.65))
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.domElement.setAttribute('data-engine', 'three-webgl')
    renderer.domElement.setAttribute('data-realm3d', '1')
    host.appendChild(renderer.domElement)

    scene = new T.Scene()
    scene.fog = new T.FogExp2(0x07182e, 0.022)
    camera = new T.PerspectiveCamera(42, 1, 0.1, 300)
    camera.position.set(0, 12.6, 19.5)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 2.4, 0)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.enableZoom = false
    controls.minPolarAngle = 0.55
    controls.maxPolarAngle = 1.45
    controls.minAzimuthAngle = -Infinity
    controls.maxAzimuthAngle = Infinity
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.55
    controls.update()

    scene.add(new T.HemisphereLight(0xa5e8ff, 0x1a1233, 1.2))
    const key = new T.DirectionalLight(0xdbeafe, 2.1)
    key.position.set(8, 18, 12)
    scene.add(key)
    const fill = new T.DirectionalLight(0x818cf8, 0.9)
    fill.position.set(-12, 8, -6)
    scene.add(fill)
    const centerLight = new T.PointLight(0x67e8f9, 26, 26, 1.8)
    centerLight.position.set(0, 4.2, 0)
    scene.add(centerLight)
    let centerLightBase = 26

    buildSky()
    buildCavern()
    buildCrystals()
    buildCenter()

    raycaster = new T.Raycaster()
    applyViewport()
    resizeObserver = new ResizeObserver(applyViewport)
    resizeObserver.observe(host)

    clock = new T.Timer()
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

      // 水晶漂浮与旋转
      for (const c of crystals) {
        c.group.position.y = c.baseY + Math.sin(t * 1.1 + c.seed) * 0.26
        c.main.rotation.y = t * 0.5 + c.seed
        c.core.rotation.y = -t * 0.9 + c.seed
        c.mat.emissiveIntensity = 0.5 + Math.sin(t * 1.8 + c.seed) * 0.16
        c.coreMat.emissiveIntensity = 1.8 + Math.sin(t * 2.6 + c.seed) * 0.5
        c.sprite.position.y = 5.55 + Math.sin(t * 1.6 + c.seed) * 0.14
        c.halo.rotation.z = t * 0.8 + c.seed
        c.haloMat.opacity = 0.24 + Math.sin(t * 2.2 + c.seed) * 0.1
      }
      // 中央晶核与法阵
      if (centerGroup) {
        centerGroup.rotation.y = t * 0.4
        centerGroup.position.y = 2.2 + Math.sin(t * 1.3) * 0.16
      }
      ringMats.forEach((m, i) => {
        m.opacity = (i === 0 ? 0.5 : 0.7) + Math.sin(t * 1.8 + i) * 0.18
      })
      centerLight.intensity = centerLightBase + Math.sin(t * 2.4) * 5
      if (centerLightBase < 26)
        centerLightBase = Math.min(26, centerLightBase + dt * 30)

      for (const u of updaters) u(t, dt)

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

      controls.autoRotate = !pointerDown && !props.disabled
      controls.update()
      renderer.render(scene, camera)
    }
    animate()
    loading.value = false
    ready.value = true
  }
  catch (err) {
    console.warn('3D realm fallback:', err)
    emit('fallback')
  }
}

function resetView() {
  if (!camera || !controls)
    return
  camera.position.set(0, 12.6, 19.5)
  controls.target.set(0, 2.4, 0)
  controls.update()
}

defineExpose({ pulse, celebrate, clearMolecule, resetView })

onMounted(init)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(rafId)
  if (resizeObserver)
    resizeObserver.disconnect()
  if (controls)
    controls.dispose()
  for (const e of fx) {
    if (e.dispose)
      e.dispose()
  }
  fx.length = 0
  if (scene) {
    scene.traverse((o) => {
      if (o.geometry && !Object.values(shared).includes(o.geometry))
        o.geometry.dispose()
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach((m) => {
          if (m?.map)
            m.map.dispose()
          m?.dispose?.()
        })
      }
    })
  }
  if (renderer) {
    renderer.dispose()
    renderer.domElement.remove()
  }
  Object.keys(shared).forEach(k => delete shared[k])
})
</script>

<style scoped>
.realm3d {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 300px;
  background: radial-gradient(ellipse at 50% 35%, #10315a 0%, #050b1e 75%);
  overflow: hidden;
  border-radius: 12px;
}
.realm3d.dim::after {
  content: '';
  position: absolute;
  inset: 0;
  background: rgba(4, 10, 26, 0.38);
  pointer-events: none;
}
.realm3d-host {
  position: absolute;
  inset: 0;
  cursor: grab;
  touch-action: pan-y;
}
.realm3d-host:active {
  cursor: grabbing;
}
.realm3d-host :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  /* 覆盖 OrbitControls 的 inline touch-action:none：页面可纵向滚动，横向拖动仍旋转晶洞 */
  touch-action: pan-y !important;
}
.realm3d-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #cffafe;
  font-size: 13px;
  background: rgba(4, 12, 28, 0.7);
  z-index: 2;
}
.realm3d-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(207, 250, 254, 0.3);
  border-top-color: #67e8f9;
  border-radius: 50%;
  animation: realm3d-spin 0.9s linear infinite;
}
@keyframes realm3d-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (max-width: 640px) {
  .realm3d {
    min-height: 240px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .realm3d-spinner {
    animation: none;
  }
}
</style>
