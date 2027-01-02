<template>
  <div class="scene3d-wrap" :class="{ night, 'is-loading': loading }" :data-ready="ready ? '1' : '0'">
    <div
      ref="hostRef"
      class="scene3d-host"
      role="img"
      aria-label="化学小岛三维海岛模型：拖动画面可旋转视角，滚轮缩放；也可点击下方站点按钮切换站点"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @pointerleave="onPointerCancel"
      @pointermove="onPointerMove"
    />

    <!-- 3D 投影标签（随相机实时投影，文字保持清晰） -->
    <div class="scene3d-labels" aria-hidden="true">
      <div
        v-for="(item, idx) in labelItems"
        :key="item.id"
        :ref="el => setLabelRef(el, idx)"
        class="s3d-label"
        :class="{ selected: item.key === selectedKey, site: item.kind === 'site', dim: item.kind === 'site' && !item.node.unlocked, base: item.kind === 'base', gift: item.kind === 'gift', boss: item.kind === 'boss' }"
      >
        <template v-if="item.kind === 'site'">
          <span class="sl-name">{{ item.node.unlocked ? '' : '🔒 ' }}{{ item.node.name }}</span>
          <span class="sl-stars">{{ '★'.repeat(item.node.stars || 0) }}</span>
          <span v-if="buildingLevel(item.node.key) > 0" class="sl-lv">Lv.{{ buildingLevel(item.node.key) }}</span>
          <span v-else-if="item.node.unlocked" class="sl-lv sl-todo">待建</span>
        </template>
        <template v-else-if="item.kind === 'base'">
          <span class="sl-name">🏛️ 研究基地 Lv.{{ baseLevel }}</span>
        </template>
        <template v-else-if="item.kind === 'boss'">
          <span class="sl-name">🐉 {{ bossName || '元素领主' }} · 讨伐</span>
        </template>
        <template v-else>
          <span class="sl-name">🍾 漂流瓶 · 可领取</span>
        </template>
      </div>
    </div>

    <!-- 视角工具条 -->
    <div class="scene3d-toolbar" role="group" aria-label="3D 视角控制">
      <button type="button" class="t-btn" :class="{ on: viewPreset === 'overview' }" @click="setViewPreset('overview')">
        全景
      </button>
      <button type="button" class="t-btn" :class="{ on: viewPreset === 'top' }" @click="setViewPreset('top')">
        俯瞰
      </button>
      <button type="button" class="t-btn" :class="{ on: viewPreset === 'close' }" @click="setViewPreset('close')">
        近景
      </button>
      <button type="button" class="t-btn" :class="{ on: autoRotate }" :aria-pressed="autoRotate" @click="autoRotate = !autoRotate">
        环绕巡航
      </button>
    </div>

    <!-- 键盘可达的站点选择条（WebGL 本身不支持键盘，这里补齐语义与可达性） -->
    <div class="scene3d-quickbar" role="group" aria-label="选择海岛站点">
      <button
        v-for="node in nodes"
        :key="node.key"
        type="button"
        class="q-btn"
        :class="{ active: selectedKey === node.key, locked: !node.unlocked }"
        :aria-pressed="selectedKey === node.key"
        :aria-label="quickAria(node)"
        @click="emit('select', node)"
      >
        <span class="q-icon">{{ node.unlocked ? node.icon : '🔒' }}</span>
        <span class="q-name">{{ node.name }}</span>
      </button>
      <button type="button" class="q-btn q-base" aria-label="研究基地：查看岛屿建设" @click="emit('base')">
        <span class="q-icon">🏛️</span>
        <span class="q-name">研究基地</span>
      </button>
      <button v-if="giftAvailable" type="button" class="q-btn q-gift" aria-label="拾取每日漂流瓶领取星尘" @click="emit('gift')">
        <span class="q-icon">🍾</span>
        <span class="q-name">领漂流瓶</span>
      </button>
      <button v-if="bossAvailable" type="button" class="q-btn q-boss" :aria-label="`讨伐今日元素领主${bossName ? `：${bossName}` : ''}`" @click="emit('boss')">
        <span class="q-icon">🐉</span>
        <span class="q-name">领主</span>
      </button>
    </div>

    <div v-if="loading" class="scene3d-loading" aria-live="polite">
      <span class="spinner" /> 正在生成 3D 海岛地形与建筑…
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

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
  squad: { type: Array, default: () => [] },
})
const emit = defineEmits(['select', 'gift', 'base', 'boss', 'cards', 'fallback'])

const hostRef = ref(null)
const loading = ref(true)
const ready = ref(false)
const autoRotate = ref(false)
const viewPreset = ref('overview')

const labelItems = computed(() => {
  const out = props.nodes.map(n => ({ id: `site-${n.key}`, key: n.key, kind: 'site', node: n }))
  out.push({ id: 'base', key: '__base__', kind: 'base' })
  if (props.giftAvailable)
    out.push({ id: 'gift', key: '__gift__', kind: 'gift' })
  if (props.bossAvailable)
    out.push({ id: 'boss', key: '__boss__', kind: 'boss' })
  return out
})
const labelRefs = []
function setLabelRef(el, idx) {
  labelRefs[idx] = el
}
function buildingLevel(key) {
  return Number(props.buildings?.[key]?.level || 0)
}
function quickAria(node) {
  const lv = buildingLevel(node.key)
  return `${node.name}，${node.unlocked ? (lv > 0 ? `已建成 Lv.${lv}` : '已解锁未建成') : '未解锁'}，通关 ${node.stars || 0} 关`
}

/* ==================== 地形与坐标 ==================== */
const SITE_LAYOUT = {
  element_forest: { x: -26, z: 9, flatR: 10.5, raise: 0 },
  periodic_lighthouse: { x: -15, z: -16, flatR: 8, raise: 1.2 },
  reaction_canyon: { x: 3, z: 21, flatR: 9.5, raise: -0.8 },
  lab_dock: { x: 34, z: -3, flatR: 9, raise: 0.8 },
  mole_beach: { x: 23, z: 27, flatR: 10, raise: -1.6 },
  atom_peak: { x: 21, z: -24, flatR: 5.6, raise: 1.2 },
  base: { x: 0, z: -1, flatR: 9.5, raise: 0.4 },
}

function hash2(ix, iz) {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123
  return s - Math.floor(s)
}
function smooth(t) {
  return t * t * (3 - 2 * t)
}
function valueNoise(x, z) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = smooth(x - ix)
  const fz = smooth(z - iz)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}
function fbm(x, z, oct = 4) {
  let sum = 0
  let amp = 0.5
  let f = 1
  for (let i = 0; i < oct; i++) {
    sum += amp * valueNoise(x * f, z * f)
    f *= 2.03
    amp *= 0.5
  }
  return sum
}
function coastNorm(x, z) {
  const nx = x / 54
  const nz = z / 43
  const r = Math.sqrt(nx * nx + nz * nz)
  const a = Math.atan2(nz, nx)
  const wob = Math.sin(a * 3) * 0.06 + Math.sin(a * 5 + 1.3) * 0.04 + Math.sin(a * 8 + 2.1) * 0.028
  return r + wob
}
function rawHeight(x, z) {
  const nr = coastNorm(x, z)
  const land = Math.max(0, 1 - nr * nr)
  // 陆地向海面柔和下倾到水下 -5，形成真实的湿沙/浅滩过渡
  let h = -4.8 + 10.2 * land ** 0.72
  h += (fbm(x * 0.055 + 13.1, z * 0.055 - 7.3) - 0.5) * 5.2 * Math.min(1, land * 2.5)
  // 原子山峰主山体（自然锥形山脊 + 两侧副峰）
  const dPeak = Math.hypot(x - 21, z + 24)
  h += 15.0 * Math.exp(-dPeak / 10.5) * (0.9 + fbm(x * 0.15, z * 0.15, 3) * 0.3)
  const dPeak2 = Math.hypot(x - 31, z + 30)
  h += 9.5 * Math.exp(-dPeak2 / 8.5)
  const dPeak3 = Math.hypot(x - 12, z + 31)
  h += 8.0 * Math.exp(-dPeak3 / 8.0)
  // 灯塔海岬隆起
  const dLh = Math.hypot(x + 15, z + 16)
  h += 3.6 * Math.exp(-(dLh * dLh) / 150)
  return h
}
let siteBaseY = null
function heightAt(x, z) {
  let h = rawHeight(x, z)
  if (!siteBaseY) {
    siteBaseY = {}
    for (const [k, s] of Object.entries(SITE_LAYOUT)) {
      siteBaseY[k] = Math.max(0.9, rawHeight(s.x, s.z)) + s.raise
    }
  }
  for (const [k, s] of Object.entries(SITE_LAYOUT)) {
    const d = Math.hypot(x - s.x, z - s.z)
    const inner = s.flatR * 0.72
    const outer = s.flatR * 2.1
    if (d < outer) {
      const t = 1 - smooth(Math.max(0, Math.min(1, (d - inner) / (outer - inner))))
      h = h * (1 - t) + siteBaseY[k] * t
    }
  }
  return h
}

/* ==================== 场景状态 ==================== */
let T = null
let renderer = null
let scene = null
let camera = null
let controls = null
let clock = null
let rafId = 0
let disposed = false
let resizeObserver = null

let sunLight = null
let hemiLight = null
let skyMat = null
let starsMat = null
let waterMat = null
let baseBeaconMat = null
let windowMat = null
let lanternMat = null
let campfireLight = null
let forestLight = null
let canyonLight = null

const raycaster = { current: null }
const dynamicUpdaters = [] // fn(t, dt, nightFactor)
const clickable = [] // 带 userData.siteKey / action 的根组
const labelAnchors = {} // key -> Vector3
let selectionRing = null
let selectionBeam = null

let nightFactor = 0
let camTween = null

let pointerDown = null
let activePointerId = null
let multiTouch = false

function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0)
    return
  if (activePointerId == null) {
    activePointerId = e.pointerId
    multiTouch = false
    pointerDown = { x: e.clientX, y: e.clientY, t: performance.now() }
    camTween = null
  }
  else if (e.pointerId !== activePointerId) {
    // 第二根手指落下：这是双指缩放，取消单指点击判定，避免捏合后误触站点/领主/漂流瓶
    multiTouch = true
    pointerDown = null
  }
}
function pickAt(clientX, clientY) {
  if (!raycaster.current || !camera || !renderer)
    return null
  const rect = renderer.domElement.getBoundingClientRect()
  const p = new T.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
  raycaster.current.setFromCamera(p, camera)
  const hits = raycaster.current.intersectObjects(clickable, true)
  for (const h of hits) {
    let o = h.object
    while (o) {
      if (o.userData && o.userData.siteKey)
        return { kind: 'site', key: o.userData.siteKey }
      if (o.userData && o.userData.action)
        return { kind: 'action', key: o.userData.action }
      o = o.parent
    }
  }
  return null
}
function onPointerCancel(e) {
  if (e && e.pointerId !== activePointerId)
    return
  pointerDown = null
  activePointerId = null
  multiTouch = false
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
  if (moved < 6 && dt < 500) {
    const hit = pickAt(e.clientX, e.clientY)
    if (!hit)
      return
    if (hit.kind === 'site') {
      const node = props.nodes.find(n => n.key === hit.key)
      if (node)
        emit('select', node)
    }
    else if (hit.key === 'gift') {
      emit('gift')
    }
    else if (hit.key === 'base') {
      emit('base')
    }
    else if (hit.key === 'boss') {
      emit('boss')
    }
    else if (hit.key === 'cards') {
      emit('cards')
    }
  }
}
function onPointerMove(e) {
  if (!renderer || pointerDown)
    return
  const hit = pickAt(e.clientX, e.clientY)
  renderer.domElement.style.cursor = hit ? 'pointer' : 'grab'
}

// 窄屏时保持水平视野足够宽（≥62°），避免岛屿左右被裁掉
function applyResponsiveFov(cam, w, h) {
  const aspect = w / Math.max(1, h)
  const baseV = 42 * Math.PI / 180
  const minH = 62 * Math.PI / 180
  const hFov = 2 * Math.atan(Math.tan(baseV / 2) * aspect)
  cam.fov = hFov >= minH ? 42 : Math.min(62, 2 * Math.atan(Math.tan(minH / 2) / aspect) * 180 / Math.PI)
  cam.updateProjectionMatrix()
}

/* ==================== 视角预设 ==================== */
const VIEW_PRESETS = {
  overview: { pos: [0, 62, 82], target: [0, 5, 3] },
  top: { pos: [0, 118, 14], target: [0, 2, 2] },
  close: { pos: [-26, 28, 46], target: [-2, 6, 4] },
}
function setViewPreset(name) {
  viewPreset.value = name
  if (!camera || !controls || !T)
    return
  const p = VIEW_PRESETS[name] || VIEW_PRESETS.overview
  flyTo(new T.Vector3(...p.pos), new T.Vector3(...p.target))
}
function flyTo(pos, target, dur = 1.1) {
  camTween = {
    fromP: camera.position.clone(),
    toP: pos.clone(),
    fromT: controls.target.clone(),
    toT: target.clone(),
    t: 0,
    dur,
  }
}

watch(autoRotate, (v) => {
  if (controls)
    controls.autoRotate = v
})

/* 选中环移动 & 模型随建设状态局部重建（简化：仅在建筑等级变化时重建站点） */
watch(() => props.selectedKey, (key) => {
  updateSelectionRing(key)
})
watch(() => props.giftAvailable, () => {
  buildGiftBottle()
  updateSelectionRing(props.selectedKey)
})
watch(() => [props.bossAvailable, props.bossColor, props.bossName].join('|'), () => {
  buildBossPortal()
})
watch(() => (props.squad || []).map(c => `${c?.symbol || ''}:${c?.color || ''}`).join('|'), () => {
  buildSquadSpirits()
  updateSelectionRing(props.selectedKey)
})
watch(
  () => JSON.stringify([props.buildings, props.baseLevel, props.nodes.map(n => `${n.key}:${n.unlocked}:${n.stars}`).join(',')]),
  () => {
    rebuildIslandContent()
  },
)
watch(() => props.night, () => {
  // 光照在渲染循环里平滑过渡
})

function updateSelectionRing(key) {
  if (!selectionRing || !T)
    return
  const pos = labelAnchors[key]
  if (!pos) {
    selectionRing.visible = false
    if (selectionBeam)
      selectionBeam.visible = false
    return
  }
  selectionRing.position.set(pos.x, pos.userDataGroundY ?? pos.y - 1.2, pos.z)
  if (selectionBeam) {
    selectionBeam.position.copy(selectionRing.position)
    selectionBeam.visible = true
  }
  selectionRing.visible = true
}

/* ==================== 静态几何合并（按材质分桶） ==================== */
function normalizeGeo(g, keepUv, keepColor) {
  const out = g.index ? g.toNonIndexed() : g.clone()
  for (const name of Object.keys(out.attributes)) {
    if (name !== 'position' && name !== 'normal' && !(keepUv && name === 'uv') && !(keepColor && name === 'color'))
      out.deleteAttribute(name)
  }
  if (!out.attributes.normal)
    out.computeVertexNormals()
  return out
}

function mergeStatic(root, mergeGeometries) {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert()
  const buckets = new Map()
  const remove = []
  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || !obj.geometry || !obj.geometry.isBufferGeometry)
      return
    let p = obj
    let skip = false
    while (p) {
      if (p.userData && p.userData.dynamic) {
        skip = true
        break
      }
      if (p === root)
        break
      p = p.parent
    }
    if (skip || Array.isArray(obj.material) || obj.material.transparent)
      return
    const mat = obj.material
    const keepUv = !!mat.map
    const keepColor = !!mat.vertexColors && !!obj.geometry.attributes.color
    const key = `${mat.uuid}|${keepUv ? 1 : 0}|${keepColor ? 1 : 0}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`
    const m4 = inv.clone().multiply(obj.matrixWorld)
    const g = normalizeGeo(obj.geometry, keepUv, keepColor)
    g.applyMatrix4(m4)
    if (!buckets.has(key))
      buckets.set(key, { mat, cast: obj.castShadow, recv: obj.receiveShadow, geos: [] })
    buckets.get(key).geos.push(g)
    remove.push(obj)
  })
  for (const o of remove) {
    o.parent && o.parent.remove(o)
    o.geometry.dispose()
  }
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false)
    b.geos.forEach(g => g.dispose())
    if (!merged)
      continue
    merged.computeBoundingSphere()
    const mesh = new T.Mesh(merged, b.mat)
    mesh.castShadow = b.cast
    mesh.receiveShadow = b.recv
    root.add(mesh)
  }
}

/* ==================== 材质与造型工具 ==================== */
let mats = null
let mergeGeometriesFn = null
let envUpdaterCount = 0
const giftUpdaters = []

function mat(color, o = {}) {
  const key = JSON.stringify([color, o])
  if (!mats.has(key)) {
    const params = {
      color,
      roughness: o.roughness ?? 0.85,
      metalness: o.metalness ?? 0.0,
      flatShading: !!o.flat,
    }
    if (o.emissive) {
      params.emissive = o.emissive
      params.emissiveIntensity = o.emissiveIntensity ?? 1
    }
    if (o.map)
      params.map = o.map
    mats.set(key, new T.MeshStandardMaterial(params))
  }
  return mats.get(key)
}

function box(w, h, d) {
  return new T.BoxGeometry(w, h, d)
}
function cyl(rt, rb, h, seg = 16) {
  return new T.CylinderGeometry(rt, rb, h, seg)
}
function cone(r, h, seg = 12) {
  return new T.ConeGeometry(r, h, seg)
}
function sph(r, ws = 12, hs = 10) {
  return new T.SphereGeometry(r, ws, hs)
}
function ico(r, detail = 0) {
  return new T.IcosahedronGeometry(r, detail)
}
function torus(r, tube, seg = 8, rad = 32) {
  return new T.TorusGeometry(r, tube, seg, rad)
}

function put(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new T.Mesh(geo, material)
  m.position.set(x, y, z)
  m.rotation.set(rx, ry, rz)
  m.scale.set(sx, sy, sz)
  m.castShadow = true
  m.receiveShadow = true
  parent.add(m)
  return m
}

// 双坡屋顶（山形棱柱）
function gableGeo(w, h, d) {
  const hw = w / 2
  const hd = d / 2
  const shape = new T.Shape()
  shape.moveTo(-hw, 0)
  shape.lineTo(hw, 0)
  shape.lineTo(0, h)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false })
  geo.translate(0, 0, -hd)
  return geo
}

// 不规则岩石：按位置哈希扰动顶点（保证相邻面不裂开）
function rockGeo(radius, detail, seed, scaleY = 1) {
  const geo = new T.IcosahedronGeometry(radius, detail)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 19.19) * 43758.5453
    const f = 0.8 + (h - Math.floor(h)) * 0.4
    pos.setXYZ(i, x * f, y * f * scaleY, z * f)
  }
  geo.computeVertexNormals()
  return geo
}

// 程序画布纹理：岩石/草地细颗粒、红白条纹、棕榈木纹
function makeSpeckleTexture(size, base, specks, repeat) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)
  for (const [color, count, rMin, rMax] of specks) {
    ctx.fillStyle = color
    for (let i = 0; i < count; i++) {
      const x = hash2(i * 3.1 + rMin, size * 0.7) * size
      const y = hash2(i * 7.7 + rMax, size * 1.3) * size
      const r = rMin + hash2(i * 1.7, i * 2.3) * (rMax - rMin)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeStripeTexture(c1, c2, stripes, vertical = false, w = 128, h = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2
    if (vertical)
      ctx.fillRect((i * w) / stripes, 0, w / stripes + 1, h)
    else
      ctx.fillRect(0, (i * h) / stripes, w, h / stripes + 1)
  }
  // 细微风化噪点
  ctx.fillStyle = 'rgba(0,0,0,0.04)'
  for (let i = 0; i < 400; i++) {
    ctx.fillRect(hash2(i, 3) * w, hash2(i, 9) * h, 2, 2)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

/* ==================== 建筑与道具 ==================== */

function buildPine(parent, x, y, z, scale, tone = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.scale.setScalar(scale)
  const greens = [0x2d7a45, 0x358a4f, 0x256b3d, 0x3c9455]
  const leaf = mat(greens[tone % greens.length], { roughness: 0.92, flat: true })
  put(g, cyl(0.18, 0.3, 1.6, 7), mat(0x6b4a2e), 0, 0.8, 0)
  put(g, cone(1.9, 3.0, 9), leaf, 0, 2.4, 0)
  put(g, cone(1.55, 2.6, 9), leaf, 0, 3.8, 0)
  put(g, cone(1.15, 2.3, 9), leaf, 0, 5.1, 0)
  parent.add(g)
}

function buildBroadleaf(parent, x, y, z, scale, tone = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.scale.setScalar(scale)
  const greens = [0x4a9e50, 0x5cb35c, 0x3f8f49]
  const leaf = mat(greens[tone % greens.length], { roughness: 0.9, flat: true })
  put(g, cyl(0.16, 0.3, 2.2, 7), mat(0x755030), 0, 1.1, 0)
  put(g, ico(1.7, 1), leaf, 0, 3.0, 0, 0, 0, 0, 1, 0.95, 1)
  put(g, ico(1.2, 1), leaf, 1.1, 2.5, 0.4)
  put(g, ico(1.15, 1), leaf, -1.0, 2.7, -0.4)
  put(g, ico(1.0, 1), leaf, 0.2, 3.9, 0.5)
  parent.add(g)
}

function buildPalm(parent, x, y, z, scale, rotSeed = 1) {
  // 椰子树：弯曲分节树干 + 8 片弧形羽叶（羽叶组设为 dynamic 以做风吹摆动）
  const g = new T.Group()
  g.position.set(x, y, z)
  g.scale.setScalar(scale)
  g.rotation.y = rotSeed
  const trunkMat = mat(0x8d6845, { roughness: 0.95, flat: true })
  const h = 8.5
  const segs = 9
  for (let i = 0; i < segs; i++) {
    const t = i / segs
    const t2 = (i + 1) / segs
    const p0 = new T.Vector3(t ** 1.8 * 2.2, t * h, 0)
    const p1 = new T.Vector3(t2 ** 1.8 * 2.2, t2 * h, 0)
    const mid = p0.clone().add(p1).multiplyScalar(0.5)
    const len = p0.distanceTo(p1)
    const r0 = 0.42 * (1 - t * 0.45)
    const seg = new T.Mesh(cyl(r0 * 0.86, r0, len + 0.08, 8), trunkMat)
    seg.position.copy(mid)
    seg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p1.clone().sub(p0).normalize())
    seg.castShadow = true
    seg.receiveShadow = true
    g.add(seg)
  }
  const topX = 2.2
  // 椰子
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    put(g, sph(0.32, 8, 6), mat(0x5e3c20), topX + Math.cos(a) * 0.45, h - 0.3, Math.sin(a) * 0.45)
  }
  const fronds = new T.Group()
  fronds.position.set(topX, h, 0)
  fronds.userData.dynamic = true
  // 羽叶用自定义弯曲条带网格，更真实
  const frondMat = mat(0x3b9b4f, { roughness: 0.8, flat: false })
  const frondMat2 = mat(0x52b55d, { roughness: 0.8 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const geo = new T.BufferGeometry()
    const L = 4.6
    const W = 1.15
    const steps = 10
    const verts = []
    const idx = []
    for (let s = 0; s <= steps; s++) {
      const u = s / steps
      const reach = u * L
      const drop = -(u ** 1.7) * 2.3 + Math.sin(u * Math.PI) * 0.7
      const w = W * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.06)) * (1 - u * 0.3)
      verts.push(reach, drop, -w, reach, drop, w)
      if (s < steps) {
        const b = s * 2
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const leaf = new T.Mesh(geo, i % 2 ? frondMat : frondMat2)
    leaf.material.side = T.DoubleSide
    leaf.rotation.y = a
    leaf.rotation.z = 0.28
    leaf.castShadow = true
    fronds.add(leaf)
  }
  g.add(fronds)
  const phase = rotSeed * 1.7
  dynamicUpdaters.push((t) => {
    fronds.rotation.z = Math.sin(t * 1.3 + phase) * 0.045
    fronds.rotation.x = Math.cos(t * 1.1 + phase) * 0.035
  })
  parent.add(g)
}

// 小木屋/实验小屋
function buildHut(parent, x, y, z, w, d, h, wallColor, roofColor, rotY = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = rotY
  put(g, box(w, h, d), mat(wallColor, { roughness: 0.9 }), 0, h / 2, 0)
  const roof = gableGeo(w + 1.1, h * 0.62, d + 1.2)
  const roofTexKey = `roof-${roofColor}`
  let roofMat = mat(roofColor, { roughness: 0.85 })
  if (!mats.has(roofTexKey)) {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const c2 = canvas.getContext('2d')
    c2.fillStyle = '#ffffff'
    c2.fillRect(0, 0, 64, 64)
    c2.fillStyle = 'rgba(0,0,0,0.18)'
    for (let yy = 0; yy < 64; yy += 8) {
      c2.fillRect(0, yy, 64, 2)
      for (let xx = (yy / 8) % 2 ? 0 : 4; xx < 64; xx += 8)
        c2.fillRect(xx, yy, 1.5, 8)
    }
    const rtex = new T.CanvasTexture(canvas)
    rtex.wrapS = rtex.wrapT = T.RepeatWrapping
    rtex.repeat.set(3, 3)
    rtex.colorSpace = T.SRGBColorSpace
    roofMat = new T.MeshStandardMaterial({ color: roofColor, map: rtex, roughness: 0.88 })
    mats.set(roofTexKey, roofMat)
  }
  put(g, roof, roofMat, 0, h, 0)
  // 屋脊装饰条
  put(g, box(0.35, 0.35, d + 1.35), mat(roofColor), 0, h + h * 0.62 - 0.1, 0)
  // 门
  put(g, box(1.15, 2.0, 0.18), mat(0x5b3b22), 0, 1.0, d / 2 + 0.08)
  // 窗（夜景自发光材质）
  if (!windowMat) {
    windowMat = new T.MeshStandardMaterial({ color: 0x6fb5d9, roughness: 0.2, metalness: 0.35, emissive: 0xffd27a, emissiveIntensity: 0.05 })
  }
  for (const wx of [-w * 0.3, w * 0.3]) {
    put(g, box(1.2, 1.1, 0.12), mat(0xf6f3ea), wx, h * 0.62, d / 2 + 0.04)
    put(g, box(0.95, 0.88, 0.2), windowMat, wx, h * 0.62, d / 2 + 0.08)
  }
  // 侧面烟囱
  put(g, box(0.85, 2.4, 0.85), mat(0x8c8378), w * 0.28, h + h * 0.45, -d * 0.2)
  parent.add(g)
  return { group: g, chimneyTop: new T.Vector3(x + Math.cos(rotY) * w * 0.28, y + h + h * 0.45 + 1.3, z - Math.sin(rotY) * w * 0.28 - Math.cos(rotY) * d * 0.2) }
}

// 冒烟烟囱的烟团
function addSmoke(parent, origin, count = 5, rise = 7, scale = 1) {
  const puffs = []
  for (let i = 0; i < count; i++) {
    const m = new T.Mesh(sph(0.75 * scale, 10, 8), new T.MeshBasicMaterial({ color: 0xf3f5f7, transparent: true, opacity: 0.35, depthWrite: false }))
    m.userData.dynamic = true
    parent.add(m)
    puffs.push(m)
  }
  dynamicUpdaters.push((t) => {
    puffs.forEach((m, i) => {
      const phase = (t * 0.24 + i / count) % 1
      m.position.set(origin.x + Math.sin(phase * 5 + i) * 0.6 + phase * 2.2, origin.y + phase * rise, origin.z + Math.cos(phase * 4 + i) * 0.5)
      const s = 0.6 + phase * 1.6
      m.scale.setScalar(s)
      m.material.opacity = 0.34 * (1 - phase) * (1 - nightFactor * 0.3)
    })
  })
}

function makeTextPlate(text, bg = '#f4ead2', fg = '#3a2b1a') {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 256, 96)
  ctx.strokeStyle = fg
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 244, 84)
  ctx.fillStyle = fg
  ctx.font = 'bold 44px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 52)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const m = new T.MeshStandardMaterial({ map: tex, roughness: 0.8 })
  return m
}

/* ---------- 六站具体建模 ---------- */

function buildElementForest(site) {
  const g = new T.Group()
  // 林场石碑拱门
  put(g, box(0.8, 4.2, 0.8), mat(0x8f8a80), -3.2, 2.1, 4.5)
  put(g, box(0.8, 4.2, 0.8), mat(0x8f8a80), 3.2, 2.1, 4.5)
  put(g, box(8.0, 0.9, 1.2), mat(0x7d776d), 0, 4.5, 4.5)
  put(g, box(5.2, 1.3, 0.3), makeTextPlate('元素森林', '#efe5c8', '#2f6b3b'), 0, 4.5, 5.15)

  // 中心元素水晶坛
  put(g, cyl(2.2, 2.6, 0.8, 8), mat(0x9a948a), 0, 0.4, 0)
  const crystalMat = mat(0x35e0c0, { roughness: 0.2, metalness: 0.1, emissive: 0x1ec8a8, emissiveIntensity: 0.55 })
  const crystal = put(g, new T.OctahedronGeometry(1.35, 0), crystalMat, 0, 2.6, 0, 0, 0.3, 0, 1, 1.5, 1)
  crystal.userData.dynamic = true
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    put(g, new T.OctahedronGeometry(0.5, 0), crystalMat, Math.cos(a) * 1.5, 1.6, Math.sin(a) * 1.5, 0.2, a, 0, 1, 1.8, 1)
  }
  forestLight = new T.PointLight(0x35e0c0, 10, 22, 2)
  forestLight.position.set(0, 3.5, 0)
  g.add(forestLight)
  dynamicUpdaters.push((t) => {
    crystal.rotation.y = t * 0.6
    crystal.position.y = 2.6 + Math.sin(t * 2) * 0.25
  })

  // 周围树林（松+阔叶混交）
  const trees = [
    [-5.5, -2.5, 1.25, 0],
    [-7.5, 1.5, 1.05, 1],
    [-4.5, -5.5, 1.15, 2],
    [5.5, -3.5, 1.2, 3],
    [7.2, 0.5, 0.95, 1],
    [5.8, 3.8, 1.0, 0],
    [-6.5, -6.5, 0.9, 2],
    [2.5, -6.8, 1.1, 3],
    [-2.5, -8, 1.0, 1],
    [8.5, -6, 0.85, 2],
  ]
  trees.forEach(([x, z, s, tone], i) => {
    const lx = x
    const lz = z
    if (i % 2 === 0)
      buildPine(g, lx, -0.2, lz, s, tone)
    else
      buildBroadleaf(g, lx, -0.2, lz, s, tone)
  })
  // 灌木与蘑菇
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const r = 5.2 + (i % 3)
    put(g, ico(0.75, 1), mat(0x4c9a52, { flat: true }), Math.cos(a) * r, 0.35, Math.sin(a) * r, 0, a, 0, 1.2, 0.75, 1)
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95
    const mx = Math.cos(a) * 3.9
    const mz = Math.sin(a) * 3.9
    put(g, cyl(0.12, 0.16, 0.5, 6), mat(0xf1ead8), mx, 0.25, mz)
    put(g, sph(0.34, 10, 6), mat(0xd94136), mx, 0.52, mz, 0, 0, 0, 1, 0.55, 1)
  }
  site.add(g)
}

function buildPeriodicLighthouse(site) {
  const g = new T.Group()
  // 八角石基座 + 台阶
  put(g, cyl(4.6, 5.1, 1.4, 8), mat(0x8f8a82), 0, 0.7, 0)
  put(g, cyl(5.4, 5.8, 0.5, 8), mat(0xa39d92), 0, 0.25, 0)
  // 红白条纹塔身（程序贴图）
  const stripeTex = makeStripeTexture('#e64034', '#f7f5ef', 8, false, 128, 512)
  stripeTex.repeat.set(1, 1)
  const towerMat = new T.MeshStandardMaterial({ map: stripeTex, roughness: 0.72 })
  put(g, cyl(2.05, 2.95, 16, 32), towerMat, 0, 1.4 + 8, 0)
  // 门框与窗
  put(g, box(1.4, 2.5, 0.5), mat(0x3b2a1d), 0, 2.6, 2.72)
  for (const y of [7, 11, 14.5]) {
    put(g, box(0.75, 1.05, 0.25), mat(0x2f3b4c), 0, y, 2.42 - y * 0.055)
  }
  // 瞭望平台与栏杆
  put(g, cyl(2.95, 2.6, 0.5, 24), mat(0xd8d3c8), 0, 17.6, 0)
  put(g, torus(2.85, 0.09, 6, 32), mat(0x39424f, { metalness: 0.6, roughness: 0.4 }), 0, 18.7, 0, Math.PI / 2, 0, 0)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    put(g, cyl(0.05, 0.05, 1.0, 6), mat(0x39424f, { metalness: 0.6 }), Math.cos(a) * 2.85, 18.2, Math.sin(a) * 2.85)
  }
  // 灯室（玻璃罩 + 自发光灯芯）
  if (!lanternMat) {
    lanternMat = new T.MeshStandardMaterial({ color: 0xffe9a6, emissive: 0xffcf5c, emissiveIntensity: 1.4, roughness: 0.2 })
  }
  put(g, cyl(1.65, 1.65, 2.5, 16), new T.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.2 }), 0, 19.1, 0)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    put(g, cyl(0.07, 0.07, 2.6, 6), mat(0x39424f), Math.cos(a) * 1.68, 19.1, Math.sin(a) * 1.68)
  }
  const lampCore = new T.Mesh(sph(0.75, 12, 10), lanternMat)
  lampCore.position.set(0, 19.1, 0)
  g.add(lampCore)
  // 穹顶与避雷针
  put(g, cone(2.25, 2.1, 20), mat(0x2b3a4a, { roughness: 0.6, metalness: 0.3 }), 0, 21.2, 0)
  put(g, cyl(0.05, 0.05, 1.8, 6), mat(0xd8b45a, { metalness: 0.7 }), 0, 23.0, 0)
  put(g, sph(0.18, 8, 8), mat(0xd8b45a, { metalness: 0.7 }), 0, 22.35, 0)

  // 旋转光束（两条半透明体积光锥 + 光源组旋转）
  const beamGroup = new T.Group()
  beamGroup.position.set(0, 19.1, 0)
  beamGroup.userData.dynamic = true
  const beamGeo = new T.CylinderGeometry(0.35, 5.2, 38, 24, 1, true)
  beamGeo.translate(0, -19, 0)
  beamGeo.rotateZ(Math.PI / 2)
  const fadeCanvas = document.createElement('canvas')
  fadeCanvas.width = 4
  fadeCanvas.height = 128
  const fctx = fadeCanvas.getContext('2d')
  const grad = fctx.createLinearGradient(0, 128, 0, 0)
  grad.addColorStop(0, 'rgba(255, 242, 190, 0.0)')
  grad.addColorStop(0.25, 'rgba(255, 242, 190, 0.22)')
  grad.addColorStop(1, 'rgba(255, 242, 190, 0.85)')
  fctx.fillStyle = grad
  fctx.fillRect(0, 0, 4, 128)
  const fadeTex = new T.CanvasTexture(fadeCanvas)
  const beamMat = new T.MeshBasicMaterial({ color: 0xfff0b8, alphaMap: fadeTex, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })
  const b1 = new T.Mesh(beamGeo, beamMat)
  const b2 = new T.Mesh(beamGeo, beamMat)
  b2.rotation.y = Math.PI
  beamGroup.add(b1, b2)
  g.add(beamGroup)
  dynamicUpdaters.push((t) => {
    beamGroup.rotation.y = t * 0.55
    beamMat.opacity = 0.11 + nightFactor * 0.2
  })

  // 守塔小屋
  buildHut(g, 6.6, 0, 3.2, 4.8, 4.2, 3.2, 0xf0ebe0, 0xb8463a, -0.45)
  // 周期表元素石牌
  const symbols = ['H', 'O', 'C', 'Na', 'Cl', 'Fe']
  symbols.forEach((s, i) => {
    const a = Math.PI * 0.75 + i * 0.38
    put(g, box(1.5, 1.5, 0.35), makeTextPlate(s, '#f8f5ec', '#1f4f8a'), Math.cos(a) * 6.2, 0.9, Math.sin(a) * 6.2, 0, -a + Math.PI / 2, 0)
  })
  site.add(g)
}

function buildReactionCanyon(site) {
  const g = new T.Group()
  // 两侧岩壁（沿 z 向两列错落岩体夹出峡谷，中间留出谷底）
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -7.5 + i * 2.15
      const x = side * (4.6 + (i % 3) * 0.45)
      const rock = rockGeo(2.3 + (i % 2) * 0.45, 1, i * 3 + (side > 0 ? 50 : 0), 1.5)
      put(g, rock, mat(side > 0 ? 0xa86340 : 0x995837, { roughness: 0.96, flat: true }), x, 1.3 + (i % 2) * 0.5, z, 0, i * 0.7, side * -0.12)
      // 外沿再加一层更大的山岩做背景层
      if (i % 2 === 0)
        put(g, rockGeo(3.0, 1, i * 5 + 90, 1.65), mat(0x8f4f31, { roughness: 0.96, flat: true }), side * 7.2, 1.1, z + 0.9, 0, i, 0)
    }
  }
  // 峡谷池水（发光液体池）
  put(g, cyl(3.4, 3.8, 0.6, 24), mat(0x5d5248), 0, 0.2, 0)
  const poolMat = new T.MeshStandardMaterial({ color: 0x2ee6b8, emissive: 0x1fd2a5, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.2 })
  put(g, cyl(3.1, 3.1, 0.15, 24), poolMat, 0, 0.52, 0)
  // 池上玻璃反应塔与气泡
  put(g, cyl(0.85, 0.95, 3.2, 14), new T.MeshStandardMaterial({ color: 0xd9fbff, transparent: true, opacity: 0.42, roughness: 0.1 }), 0, 2.1, 0)
  put(g, cyl(0.78, 0.78, 1.8, 14), poolMat, 0, 1.45, 0)
  put(g, cone(1.05, 1.2, 16), mat(0x8899a6, { metalness: 0.6, roughness: 0.35 }), 0, 4.3, 0)
  const bubbles = []
  for (let i = 0; i < 10; i++) {
    const m = new T.Mesh(sph(0.16 + (i % 3) * 0.07, 8, 6), mat(0xbafff0, { emissive: 0x5af0c8, emissiveIntensity: 0.7 }))
    m.userData.dynamic = true
    g.add(m)
    bubbles.push(m)
  }
  canyonLight = new T.PointLight(0x2ee6b8, 12, 24, 2)
  canyonLight.position.set(0, 3.2, 0)
  g.add(canyonLight)
  dynamicUpdaters.push((t) => {
    bubbles.forEach((m, i) => {
      const ph = (t * 0.45 + i / 10) % 1
      const a = i * 2.4
      m.position.set(Math.cos(a) * (2.2 * (1 - ph * 0.4)), 0.6 + ph * 3.2, Math.sin(a) * (2.2 * (1 - ph * 0.4)))
      m.scale.setScalar(0.7 + (1 - ph) * 0.7)
    })
    poolMat.emissiveIntensity = 0.7 + Math.sin(t * 2.4) * 0.2
  })

  // 跨谷木拱桥（沿 x 从左岸跨到右岸，桥下可见发光反应池）
  const plankMat = mat(0x8f623b, { roughness: 0.95 })
  const postMat = mat(0x5e3f26)
  const bridgeZ = -2.2
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.95
    const arch = Math.cos((i / 8) * (Math.PI / 2)) * 1.8
    put(g, box(0.85, 0.16, 2.8), plankMat, x, 1.5 + arch, bridgeZ, 0, 0, -(i / 8) * 0.18)
    if (i % 2 === 0) {
      for (const dz of [-1.3, 1.3]) {
        put(g, cyl(0.1, 0.12, 1.3, 6), postMat, x, 2.1 + arch, bridgeZ + dz)
      }
    }
  }
  // 扶手横梁
  for (const dz of [-1.3, 1.3]) {
    for (let k = -2; k < 2; k++) {
      const x0 = k * 3.5
      const x1 = (k + 1) * 3.5
      const y0 = 2.75 + Math.cos((x0 / 7.6) * (Math.PI / 2)) * 1.8
      const y1 = 2.75 + Math.cos((x1 / 7.6) * (Math.PI / 2)) * 1.8
      const len = Math.hypot(x1 - x0, y1 - y0)
      const rail = new T.Mesh(box(len, 0.1, 0.1), postMat)
      rail.position.set((x0 + x1) / 2, (y0 + y1) / 2, bridgeZ + dz)
      rail.rotation.z = Math.atan2(y1 - y0, x1 - x0)
      rail.castShadow = true
      g.add(rail)
    }
  }
  // 能量水晶簇
  const cryMat = mat(0x58f0ff, { emissive: 0x25c8ff, emissiveIntensity: 0.85, roughness: 0.2, flat: true })
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9
    const x = -7.2 + Math.cos(a) * 1.3
    const z = 5.5 + Math.sin(a) * 1.4
    put(g, new T.OctahedronGeometry(0.7, 0), cryMat, x, 1.2 + (i % 2) * 0.4, z, 0.3, a, 0.2, 0.7, 2.4, 0.7)
  }
  addSmoke(g, new T.Vector3(-4.8, 3.2, -3.5), 4, 6, 0.9)
  site.add(g)
}

function buildLabDock(site) {
  const g = new T.Group()
  const wood = mat(0x8d623d, { roughness: 0.92 })
  const woodDark = mat(0x63432a, { roughness: 0.95 })
  // 伸向海里的栈桥（桥面向海下降接近水面）
  const len = 22
  for (let i = 0; i < 34; i++) {
    const t = i / 33
    const x = -4 + t * len
    const y = Math.max(0.75, 1.8 - t * 1.2)
    const plank = put(g, box(0.72, 0.18, 4.6), i % 3 === 0 ? woodDark : wood, x, y, 2, 0, (hash2(i, 7) - 0.5) * 0.05, 0)
    plank.receiveShadow = true
  }
  for (let i = 0; i < 12; i++) {
    const t = i / 11
    const x = -4 + t * len
    const deckY = Math.max(0.75, 1.8 - t * 1.2)
    const pileH = deckY + 5.0
    for (const dz of [-2.0, 2.0]) {
      put(g, cyl(0.22, 0.26, pileH, 8), woodDark, x, deckY - 2.0, 2 + dz)
      // 系缆桩与绳栏
      put(g, cyl(0.12, 0.12, 1.1, 6), wood, x, deckY + 0.6, 2 + dz)
    }
  }
  // 岸边实验室主体
  const lab = buildHut(g, -3, 0, -4.5, 7.5, 5.5, 4.4, 0xeee6d6, 0xc34a36, 0.15)
  addSmoke(g, lab.chimneyTop, 4, 6, 0.85)
  // 试剂大烧瓶装饰（玻璃外罩 + 彩色液体）
  const colors = [0x3cc8ff, 0xff6f91, 0x53e08b]
  colors.forEach((c, i) => {
    const x = -7.5 + i * 2.1
    const z = 1.8
    put(g, cyl(0.55, 0.85, 1.4, 14), new T.MeshStandardMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.45, roughness: 0.1 }), x, 0.7, z)
    put(g, cyl(0.52, 0.8, 0.8, 14), mat(c, { emissive: c, emissiveIntensity: 0.25, roughness: 0.2 }), x, 0.42, z)
    put(g, cyl(0.22, 0.22, 1.2, 12), mat(0xe8fbff, { roughness: 0.15 }), x, 1.8, z)
  })
  // 木箱与桶
  put(g, box(1.4, 1.4, 1.4), mat(0xa57c4e), 2.2, 0.7, 0.2, 0, 0.3, 0)
  put(g, box(1.2, 1.2, 1.2), mat(0xb78c5c), 3.5, 0.6, 0.6, 0, -0.2, 0)
  for (const [bx, bz] of [[2.4, -1.6], [3.6, -1.4]]) {
    put(g, cyl(0.65, 0.65, 1.6, 14), mat(0x3f6ea5, { roughness: 0.55 }), bx, 0.8, bz)
    put(g, torus(0.66, 0.05, 6, 16), mat(0xcfd6de, { metalness: 0.6 }), bx, 1.2, bz, Math.PI / 2, 0, 0)
  }

  // 栈桥末端提灯柱（柱脚落在桥面上）
  const endDeckY = Math.max(0.75, 1.8 - ((17.5 + 4) / len) * 1.2)
  for (const dz of [-2.1, 2.1]) {
    put(g, cyl(0.08, 0.1, 2.4, 8), mat(0x3a424d), 17.5, endDeckY + 1.2, 2 + dz)
    put(g, sph(0.3, 10, 8), lanternMat || mat(0xffe08a, { emissive: 0xffd27a, emissiveIntensity: 1 }), 17.5, endDeckY + 2.5, 2 + dz)
  }
  // 系泊帆船（停靠在栈桥南侧外侧浅水上，随浪起伏；局部 y 换算到海平面）
  const seaLocalY = -site.position.y
  const boat = buildSailboat()
  boat.position.set(14.5, seaLocalY - 0.45, 6.8)
  boat.rotation.y = 0.12
  boat.userData.dynamic = true
  g.add(boat)
  dynamicUpdaters.push((t) => {
    boat.position.y = seaLocalY - 0.45 + Math.sin(t * 1.4) * 0.22
    boat.rotation.z = Math.sin(t * 1.2) * 0.045
    boat.rotation.x = Math.cos(t * 0.9) * 0.03
  })
  site.add(g)
}

// 鼓风曲面帆（沿脚宽 w、高 h，吃风弧度 belly），比平面三角形更像真实风帆
function curvedSailGeo(w, h, belly) {
  const nu = 10
  const nv = 10
  const pos = []
  const idx = []
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv
    const rowW = w * (1 - v * 0.94)
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu
      const x = u * rowW
      const y = v * h
      const z = belly * Math.sin(Math.PI * u) * (1 - v * 0.55)
      pos.push(x, y, z)
    }
  }
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * (nu + 1) + iu
      const b = a + 1
      const c = a + (nu + 1)
      const d = c + 1
      idx.push(a, b, c, b, d, c)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function buildSailboat() {
  const g = new T.Group()
  const hullMat = mat(0xf5f2ea, { roughness: 0.5 })
  // 流线船体：沿船长方向拉伸的椭球 + 木质甲板 + 深色舷缘
  put(g, sph(1.0, 20, 12), hullMat, 0, 0.35, 0, 0, 0, 0, 1.55, 0.75, 5.0)
  put(g, box(2.6, 0.22, 8.2), mat(0xb98a54, { roughness: 0.8 }), 0, 0.72, 0)
  put(g, box(2.4, 0.95, 2.6), mat(0xe6dfd0, { roughness: 0.7 }), 0, 1.25, -1.2)
  put(g, box(2.6, 0.12, 2.9), mat(0x8a5a36), 0, 1.78, -1.2)
  // 桅杆（z = 0.6）与横支索
  put(g, cyl(0.08, 0.12, 11, 8), mat(0x8a6238), 0, 6.2, 0.6)
  put(g, box(3.6, 0.09, 0.09), mat(0x8a6238), 0, 7.2, 0.6)

  // 主帆：位于桅杆后侧（向 -z 展开），吃风向 +x 鼓出
  const mainMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: T.DoubleSide })
  const mainSail = new T.Mesh(curvedSailGeo(3.9, 8.2, 0.85), mainMat)
  // curvedSailGeo 默认沿 +x 展开；旋到 -z 方向（rotation.y = +π/2 使 +x → -z）
  mainSail.rotation.y = Math.PI / 2 + 0.18
  mainSail.position.set(0, 1.95, 0.6)
  mainSail.castShadow = true
  g.add(mainSail)

  // 前帆（jib）：位于桅杆前侧（向 +z 展开，rotation.y = -π/2 使 +x → +z），与主帆分居桅杆两侧
  const jibMat = new T.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.82, side: T.DoubleSide })
  const jib = new T.Mesh(curvedSailGeo(3.5, 7.4, -0.6), jibMat)
  jib.rotation.y = -Math.PI / 2 + 0.15
  jib.position.set(0, 1.9, 0.6)
  jib.castShadow = true
  g.add(jib)

  // 桅顶小旗
  put(g, box(0.06, 0.45, 0.85), mat(0xe64034), 0, 11.6, 0.25)
  return g
}

function buildMoleBeach(site) {
  const g = new T.Group()
  // 椰树群
  buildPalm(g, -4.5, -0.2, -2.5, 1.15, 0.6)
  buildPalm(g, -2.5, -0.2, -5.5, 0.95, 2.4)
  buildPalm(g, 3.8, -0.2, -4.2, 1.2, 4.1)
  buildPalm(g, 6.2, -0.2, -1.5, 0.88, 1.2)
  buildPalm(g, -7.2, -0.3, 2.5, 0.9, 5.0)

  // 条纹遮阳伞 + 沙滩椅
  const umbTex = makeStripeTexture('#ff5b4d', '#ffffff', 12, true, 256, 64)
  const umbMat = new T.MeshStandardMaterial({ map: umbTex, roughness: 0.75, side: T.DoubleSide })
  const umbPos = [[-1.5, 2.5], [4.5, 2.0]]
  umbPos.forEach(([x, z], i) => {
    put(g, cyl(0.09, 0.09, 4.2, 8), mat(0xe8e2d5), x, 2.1, z)
    put(g, cone(3.0, 1.35, 20), umbMat, x, 4.3, z)
    // 沙滩椅（躺面+靠背+支腿）
    const chairMat = mat(i === 0 ? 0x3ca6ff : 0xffc542, { roughness: 0.8 })
    put(g, box(1.5, 0.14, 3.2), chairMat, x + 1.6, 0.45, z + 1.2, 0, 0.5, 0)
    put(g, box(1.5, 1.5, 0.14), chairMat, x + 1.6 - Math.sin(0.5) * 1.2, 1.05, z + 1.2 - Math.cos(0.5) * 1.2, -0.5, 0.5, 0)
  })
  // 冲浪板
  put(g, sph(1, 12, 8), mat(0xffe14d), -5.5, 1.2, 4.5, 0.25, 0.4, 0.2, 0.45, 2.4, 0.12)
  put(g, box(0.12, 4.2, 0.06), mat(0x28b8b0), -5.35, 1.2, 4.68, 0.25, 0.4, 0.2)
  // 沙滩酒吧小吧台 + 招牌
  buildHut(g, -0.5, -0.2, -6.8, 6.2, 4.0, 3.2, 0xd6a76c, 0x4fb286, 0)
  put(g, box(4.6, 1.4, 0.2), makeTextPlate('MOLE BAR', '#fff6de', '#1e6f60'), -0.5, 4.4, -4.4)

  // 篝火（原木 + 跳动的火焰锥 + 火光点光源）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    put(g, cyl(0.18, 0.2, 2.0, 6), mat(0x5a3b22), Math.cos(a) * 0.4, 0.25, Math.sin(a) * 0.4, Math.cos(a) * 0.9, a, Math.sin(a) * 0.9)
  }
  const flameMat = new T.MeshBasicMaterial({ color: 0xff9d2e })
  const flame = new T.Mesh(cone(0.85, 2.1, 10), flameMat)
  flame.position.set(5.5, 1.3, 6.5)
  flame.userData.dynamic = true
  g.add(flame)
  campfireLight = new T.PointLight(0xff8a2a, 6, 20, 2)
  campfireLight.position.set(5.5, 2.2, 6.5)
  g.add(campfireLight)
  dynamicUpdaters.push((t) => {
    const f = 1 + Math.sin(t * 13) * 0.15 + Math.cos(t * 21) * 0.1
    flame.scale.set(1, f, 1)
    flame.rotation.y = t * 3
    campfireLight.intensity = (5 + Math.sin(t * 15) * 1.6) * (0.45 + nightFactor * 1.6)
  })

  // 贝壳与海星点缀
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8
    put(g, sph(0.28, 8, 6), mat(0xffe6d4), Math.cos(a) * 6.5 + 2, 0.05, Math.sin(a) * 4 + 6, 0, a, 0, 1.2, 0.45, 1)
  }
  site.add(g)
}

function buildAtomPeak(site) {
  const g = new T.Group()
  // 观景平台（八角石台） + 雪顶山体岩石簇（围绕观景台外侧）
  put(g, cyl(5.6, 6.4, 1.4, 8), mat(0x8d8b8c), 0, 0.7, 0)
  put(g, cyl(5.1, 5.1, 0.3, 8), mat(0xd6d4d2), 0, 1.5, 0)
  // 雪山顶岩石群
  const rockMat = mat(0x5f6570, { roughness: 0.95, flat: true })
  const snowMat = mat(0xf7fbff, { roughness: 0.6 })
  const peaks = [[-9.2, -7.5, 4.8, 12, 1.25], [9.0, -6.8, 4.5, 11, 1.3], [-10, 5.2, 3.4, 7.6, 1.2], [10.2, 5.4, 3.2, 7.2, 1.25], [0, -10.5, 5.0, 11.5, 1.3]]
  peaks.forEach(([x, z, r, h, sy], i) => {
    const baseY = heightAt(21 + x, -24 + z) - (heightAt(21, -24) - 0.15)
    const rg = rockGeo(r, 1, i + 31, sy)
    const rotY = i * 0.85
    put(g, rg, rockMat, x, baseY + h * 0.18, z, 0.05, rotY, 0.08, 1, h / (r * 2 * sy) * 1.6, 1)
    // 峰顶雪冠贴合岩峰顶部
    put(g, cone(r * 0.52, h * 0.4, 7), snowMat, x + (i % 2 ? 0.2 : -0.2), baseY + h * 0.52, z, 0, rotY, 0)
  })

  // 原子雕塑：原子核 + 3 条 60° 倾角轨道环 + 沿轨道运动的电子
  const atom = new T.Group()
  atom.position.set(0, 8.2, 0)
  atom.userData.dynamic = true
  put(atom, sph(1.3, 20, 16), mat(0xffb63d, { emissive: 0xff8c1a, emissiveIntensity: 0.75, roughness: 0.3 }), 0, 0, 0)
  const electrons = []
  const orbitDefs = [[0, 0], [Math.PI / 3, Math.PI / 3], [-Math.PI / 3, Math.PI * 0.35]]
  orbitDefs.forEach(([rx, rz], i) => {
    const ringHolder = new T.Group()
    ringHolder.rotation.set(rx, i * 0.8, rz)
    put(ringHolder, torus(5.6, 0.09, 8, 64), mat(0x58e0ff, { emissive: 0x2cc9ff, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.3 }), 0, 0, 0, Math.PI / 2, 0, 0)
    // 在 ringHolder 的 XY 平面放运动电子（torus 已躺平到 XZ 面，改用未旋转参考）
    ringHolder.children[0].rotation.set(Math.PI / 2, 0, 0)
    const e = new T.Mesh(sph(0.42, 12, 10), mat(0x9cf2ff, { emissive: 0x5ce6ff, emissiveIntensity: 1.1 }))
    e.position.set(5.6, 0, 0)
    // 让电子在环所在平面内转：放入平面子组
    const plane = new T.Group()
    plane.rotation.x = Math.PI / 2
    const electronPivot = new T.Group()
    electronPivot.add(e)
    plane.add(electronPivot)
    ringHolder.add(plane)
    atom.add(ringHolder)
    electrons.push({ pivot: electronPivot, speed: 1.2 + i * 0.35, offset: i * 2.1 })
  })
  // 雕塑支柱
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399
    const r = 6.2 + (i % 4) * 1.6
    const bx = Math.cos(a) * r
    const bz = Math.sin(a) * r
    // 落在山体斜坡上的岩石（相对站点原点高度略低）
    const localY = heightAt(21 + bx, -24 + bz) - (heightAt(21, -24) - 0.15)
    put(g, rockGeo(0.9 + (i % 3) * 0.45, 0, i + 77, 0.85), rockMat, bx, localY - 0.2, bz, i * 0.5, a, i * 0.3)
  }
  put(g, cyl(0.35, 0.5, 6.6, 10), mat(0x4d5966, { metalness: 0.6, roughness: 0.35 }), 0, 4.8, 0)
  g.add(atom)
  dynamicUpdaters.push((t) => {
    electrons.forEach((e) => {
      e.pivot.rotation.y = t * e.speed + e.offset
    })
    atom.rotation.y = t * 0.12
  })
  // 天文望远镜
  const tele = new T.Group()
  tele.position.set(3.2, 1.65, 2.4)
  tele.rotation.y = -0.6
  put(tele, cyl(0.45, 0.6, 1.6, 10), mat(0x6b7685), 0, 0.8, 0)
  put(tele, cyl(0.38, 0.42, 3.2, 12), mat(0xf2f2f2, { metalness: 0.3, roughness: 0.4 }), 0, 2.3, 0.5, Math.PI * 0.28, 0, 0)
  g.add(tele)
  site.add(g)
}

function buildResearchBase(site, level) {
  const g = new T.Group()
  // 中央广场石台 + 台阶
  put(g, cyl(8.2, 8.8, 0.9, 32), mat(0xb9b2a6), 0, 0.45, 0)
  put(g, cyl(7.6, 7.6, 0.25, 32), mat(0xe8e2d6), 0, 1.0, 0)
  // 主楼圆柱体
  const white = mat(0xf3f5f8, { roughness: 0.6 })
  const accent = mat(0x2f8f83, { roughness: 0.55 })
  put(g, cyl(4.2, 4.5, 4.2, 32), white, 0, 3.1, 0)
  put(g, torus(4.25, 0.22, 8, 40), accent, 0, 5.1, 0, Math.PI / 2, 0, 0)
  // 穹顶
  const domeGeo = new T.SphereGeometry(4.2, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  put(g, domeGeo, white, 0, 5.2, 0)
  // 门廊
  put(g, box(4.4, 0.5, 2.6), white, 0, 3.6, 5.1)
  for (const cx of [-1.8, 1.8]) {
    put(g, cyl(0.28, 0.3, 2.6, 10), white, cx, 2.2, 6.1)
  }
  if (!windowMat) {
    windowMat = new T.MeshStandardMaterial({ color: 0x6fb5d9, roughness: 0.2, metalness: 0.35, emissive: 0xffd27a, emissiveIntensity: 0.05 })
  }
  put(g, box(2.2, 2.4, 0.2), windowMat, 0, 2.2, 4.42)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4
    put(g, box(1.0, 1.1, 0.2), windowMat, Math.sin(a) * 4.32, 3.6, Math.cos(a) * 4.32, 0, a, 0)
  }
  // 屋顶气象雷达（旋转雷达罩 + 天线杆）
  const radar = new T.Group()
  radar.position.set(0, 9.5, 0)
  radar.userData.dynamic = true
  put(radar, cyl(0.6, 0.8, 0.6, 10), accent, 0, 0.3, 0)
  const dishGeo = new T.SphereGeometry(1.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)
  put(radar, dishGeo, white, 0, 1.3, 0, Math.PI * 0.85, 0, 0)
  g.add(radar)
  if (!baseBeaconMat) {
    baseBeaconMat = new T.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0xff2a2a, emissiveIntensity: 1.5 })
  }
  put(g, cyl(0.08, 0.1, 2.8, 6), mat(0x6c7685), -2.8, 8.6, -2.2)
  const beacon = new T.Mesh(sph(0.24, 10, 8), baseBeaconMat)
  beacon.position.set(-2.8, 10.1, -2.2)
  g.add(beacon)
  dynamicUpdaters.push((t) => {
    radar.rotation.y = t * 0.9
    baseBeaconMat.emissiveIntensity = 0.6 + (Math.sin(t * 4) * 0.5 + 0.5) * 2.0
  })

  // 等级外观：Lv2 太阳能板阵列，Lv3 旗帜，Lv4 副观测穹顶，Lv5 金色星环
  if (level >= 2) {
    const panelMat = mat(0x1c3f78, { metalness: 0.65, roughness: 0.25 })
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        put(g, box(2.2, 0.12, 3.2), panelMat, side * 6.6, 1.5, -3 + i * 3.6, 0, 0, side * -0.35)
      }
    }
  }
  if (level >= 3) {
    put(g, cyl(0.07, 0.09, 6.5, 6), mat(0xd0d6de, { metalness: 0.6 }), 4.5, 3.4, 5.5)
    const flag = put(g, box(0.08, 1.2, 2.2), mat(0x27d2bf, { roughness: 0.7 }), 4.56, 5.9, 6.6)
    flag.userData.dynamic = true
    dynamicUpdaters.push((t) => {
      flag.rotation.y = Math.sin(t * 3) * 0.16
    })
  }
  if (level >= 4) {
    put(g, cyl(2.2, 2.4, 2.4, 24), white, -6.0, 2.2, -5.5)
    put(g, domeGeo.clone().scale(0.53, 0.53, 0.53), white, -6.0, 3.4, -5.5)
    put(g, cyl(0.32, 0.36, 2.6, 10), mat(0xdfe6ef, { metalness: 0.4 }), -6.0, 5.1, -4.8, 0.6, 0, 0)
  }
  if (level >= 5) {
    const ring = new T.Mesh(torus(5.4, 0.18, 10, 64), new T.MeshBasicMaterial({ color: 0xffd85e }))
    ring.rotation.x = Math.PI / 2
    ring.position.set(0, 6.4, 0)
    ring.userData.dynamic = true
    g.add(ring)
    dynamicUpdaters.push((t) => {
      ring.rotation.z = t * 0.5
    })
  }
  // 广场四周路灯（夜景亮灯）
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25
    const lx = Math.cos(a) * 7.8
    const lz = Math.sin(a) * 7.8
    put(g, cyl(0.08, 0.1, 2.8, 6), mat(0x3b4652), lx, 2.2, lz)
    put(g, sph(0.3, 10, 8), lanternMat || mat(0xffe08a, { emissive: 0xffd27a, emissiveIntensity: 1 }), lx, 3.7, lz)
  }
  site.add(g)
}

/* ==================== 场景构建 ==================== */
let contentRoot = null
let staticEnvRoot = null
let giftGroup = null
let bossGroup = null
const bossUpdaters = []
let squadGroup = null
const squadUpdaters = []

function buildEnvironment() {
  staticEnvRoot = new T.Group()
  scene.add(staticEnvRoot)

  // 地形网格（220×220 段）
  const size = 230
  const seg = 340
  const terrainGeo = new T.PlaneGeometry(size, size, seg, seg)
  terrainGeo.rotateX(-Math.PI / 2)
  const pos = terrainGeo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const cWetSand = new T.Color(0xb99c66)
  const cSand = new T.Color(0xecd59c)
  const cGrassA = new T.Color(0x5aa356)
  const cGrassB = new T.Color(0x7ec168)
  const cForest = new T.Color(0x468c4b)
  const cRock = new T.Color(0x7c776f)
  const cDarkRock = new T.Color(0x5d5953)
  const cSnow = new T.Color(0xf3f9ff)
  const cSeabed = new T.Color(0x3b7f86)
  const tmp = new T.Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = heightAt(x, z)
    pos.setY(i, y)
  }
  terrainGeo.computeVertexNormals()
  const norm = terrainGeo.attributes.normal
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const ny = norm.getY(i)
    const n = fbm(x * 0.09 + 3.2, z * 0.09 - 1.1, 3)
    if (y < -0.8) {
      tmp.copy(cSand).lerp(cSeabed, Math.min(1, (-y - 0.8) / 6))
    }
    else if (y < 0.55) {
      tmp.copy(cWetSand).lerp(cSand, (y + 0.8) / 1.35)
    }
    else if (y < 1.8) {
      tmp.copy(cSand).lerp(cGrassB, (y - 0.55) / 1.25)
    }
    else {
      tmp.copy(cGrassA).lerp(cGrassB, n).lerp(cForest, Math.max(0, n - 0.6) * 1.2)
    }
    // 坡度决定裸露岩石（峭壁感）
    const slope = 1 - ny
    if (slope > 0.24 && y > 0.6) {
      tmp.lerp(cRock, Math.min(1, (slope - 0.24) * 3.2))
      if (y > 12)
        tmp.lerp(cDarkRock, 0.35)
    }
    // 高山岩石与雪线
    if (y > 14 && ny < 0.72) {
      tmp.lerp(cRock, Math.min(1, (y - 14) / 4) * 0.85)
      tmp.lerp(cDarkRock, Math.min(1, (y - 14) / 8) * 0.45)
    }
    if (y > 18.5 + n * 2.5 && ny > 0.62) {
      tmp.lerp(cSnow, Math.min(1, (y - 18.5) / 2.5) * 0.9)
    }
    // 草地上的土壤色斑与草叶斑驳，增强地面真实质感
    if (y > 2.2 && slope < 0.22 && y < 14) {
      const soil = fbm(x * 0.22 + 41, z * 0.22 - 17, 3)
      if (soil > 0.62)
        tmp.lerp(cDarkRock, (soil - 0.62) * 0.9)
    }
    colors[i * 3] = tmp.r
    colors[i * 3 + 1] = tmp.g
    colors[i * 3 + 2] = tmp.b
  }
  terrainGeo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const speckle = makeSpeckleTexture(256, '#ffffff', [['rgba(0,0,0,0.16)', 3200, 0.4, 1.2], ['rgba(255,255,255,0.3)', 1600, 0.3, 0.9]], 34)
  const terrainMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, map: speckle })
  const terrain = new T.Mesh(terrainGeo, terrainMat)
  terrain.receiveShadow = true
  terrain.castShadow = false
  staticEnvRoot.add(terrain)
  // 深海裙边（覆盖 230 以外的远景海床，纯深色不抢戏，海水本身不透明所以只是兜底）
  const skirtGeo = new T.PlaneGeometry(2400, 2400, 4, 4)
  skirtGeo.rotateX(-Math.PI / 2)
  const skirt = new T.Mesh(skirtGeo, mat(0x124b63, { roughness: 1 }))
  skirt.position.y = -8
  staticEnvRoot.add(skirt)

  // 海水（自定义 GLSL：波浪顶点起伏 + 法线高光 + 菲涅尔天空反射 + 岸线泡沫）
  waterMat = new T.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uNight: { value: 0 },
      uSunDir: { value: new T.Vector3(0.55, 0.72, 0.42).normalize() },
      uDeep: { value: new T.Color(0x116e96) },
      uShallow: { value: new T.Color(0x46dcca) },
      uSky: { value: new T.Color(0xa8e6ff) },
    },
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      float wave(vec2 p, float t) {
        float h = 0.0;
        h += sin(p.x * 0.11 + t * 1.15) * 0.34;
        h += sin(p.y * 0.13 - t * 0.95) * 0.28;
        h += sin((p.x + p.y) * 0.08 + t * 0.72) * 0.36;
        h += sin((p.x - p.y * 1.4) * 0.19 - t * 1.6) * 0.12;
        return h;
      }
      void main() {
        vec3 p = position;
        float h = wave(p.xz, uTime);
        float hx = wave(p.xz + vec2(0.7, 0.0), uTime) - h;
        float hz = wave(p.xz + vec2(0.0, 0.7), uTime) - h;
        p.y += h * 0.65;
        vNormalW = normalize(vec3(-hx * 0.9, 0.65, -hz * 0.9));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uSunDir;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSky;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float nx = vWorld.x / 54.0;
        float nz = vWorld.z / 43.0;
        float r = sqrt(nx * nx + nz * nz);
        float a = atan(nz, nx);
        r += sin(a * 3.0) * 0.06 + sin(a * 5.0 + 1.3) * 0.04 + sin(a * 8.0 + 2.1) * 0.028;
        float sd = r - 0.66;
        vec3 midCol = mix(uShallow, uDeep, 0.55);
        vec3 col = sd < 0.12 ? mix(uShallow, midCol, clamp(sd / 0.12, 0.0, 1.0)) : mix(midCol, uDeep, clamp((sd - 0.12) * 1.5, 0.0, 1.0));
        // 水面细碎波纹高光纹理
        float ripple = sin(vWorld.x * 1.3 + uTime * 1.7) * sin(vWorld.z * 1.5 - uTime * 1.4);
        col += vec3(0.03, 0.05, 0.05) * ripple;
        col = mix(col, uSky, fres * 0.42);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 90.0);
        col += vec3(1.0, 0.95, 0.8) * spec * (1.2 - uNight * 0.9);
        // 贴岸泡沫带
        float band = exp(-pow(sd * 26.0, 2.0));
        float ph = sin(sd * 130.0 - uTime * 2.3) * 0.5 + 0.5;
        float foam = band * smoothstep(0.3, 0.85, ph);
        float band2 = exp(-pow((sd - 0.035) * 42.0, 2.0));
        foam += band2 * (0.5 + 0.5 * sin(uTime * 1.6 + a * 16.0)) * 0.45;
        col = mix(col, vec3(0.96, 1.0, 1.0), clamp(foam * 1.25, 0.0, 0.95) * (1.0 - uNight * 0.35));
        col = mix(col, col * vec3(0.24, 0.32, 0.55), uNight * 0.75);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const waterGeo = new T.PlaneGeometry(1400, 1400, 200, 200)
  waterGeo.rotateX(-Math.PI / 2)
  const water = new T.Mesh(waterGeo, waterMat)
  water.position.y = 0.0
  water.renderOrder = 3
  scene.add(water)

  // 天穹渐变
  skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new T.Color(0x2f86d8) },
      uBottom: { value: new T.Color(0xd8f2ff) },
    },
    vertexShader: /* glsl */`
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTop;
      uniform vec3 uBottom;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        float t = pow(max(h, 0.0), 0.55);
        gl_FragColor = vec4(mix(uBottom, uTop, t), 1.0);
      }
    `,
  })
  scene.add(new T.Mesh(new T.SphereGeometry(950, 32, 20), skyMat))

  // 星空
  const starPos = []
  for (let i = 0; i < 1000; i++) {
    const theta = hash2(i, 11) * Math.PI * 2
    const phi = Math.acos(0.08 + hash2(i, 23) * 0.92)
    const r = 860
    starPos.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta))
  }
  const starGeo = new T.BufferGeometry()
  starGeo.setAttribute('position', new T.Float32BufferAttribute(starPos, 3))
  starsMat = new T.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0 })
  scene.add(new T.Points(starGeo, starsMat))

  // 太阳圆盘（天空中的发光体）
  const sunDisc = new T.Mesh(sph(26, 20, 16), new T.MeshBasicMaterial({ color: 0xfff3c4 }))
  sunDisc.position.set(330, 430, 250)
  scene.add(sunDisc)

  // 云朵（多球体组合，缓慢漂移）
  const cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 })
  const clouds = []
  for (let i = 0; i < 9; i++) {
    const cg = new T.Group()
    cg.userData.dynamic = true
    const blobs = 4 + (i % 3)
    for (let b = 0; b < blobs; b++) {
      const m = new T.Mesh(sph(6 + (b % 2) * 2.5, 12, 10), cloudMat)
      m.position.set((b - blobs / 2) * 5.5, (b % 2) * 2.2, Math.sin(b * 2) * 3)
      m.scale.y = 0.65
      cg.add(m)
    }
    const angle = (i / 9) * Math.PI * 2
    const r = 95 + (i % 3) * 45
    cg.position.set(Math.cos(angle) * r, 58 + (i % 4) * 8, Math.sin(angle) * r)
    scene.add(cg)
    clouds.push({ group: cg, angle, r, y: cg.position.y, speed: 0.012 + (i % 3) * 0.005 })
  }
  dynamicUpdaters.push((t) => {
    clouds.forEach((c) => {
      const a = c.angle + t * c.speed * 0.35
      c.group.position.set(Math.cos(a) * c.r, c.y, Math.sin(a) * c.r)
    })
    cloudMat.color.setHex(nightFactor > 0.5 ? 0x7b8bb8 : 0xffffff)
  })

  // 海鸟（扑翼盘旋）
  const birds = []
  const wingGeo = box(1.8, 0.08, 0.55)
  for (let i = 0; i < 7; i++) {
    const bg = new T.Group()
    bg.userData.dynamic = true
    put(bg, new T.CapsuleGeometry(0.18, 0.7, 4, 8), mat(0xffffff), 0, 0, 0, Math.PI / 2, 0, 0)
    const wl = put(bg, wingGeo, mat(0xf5f7fa), -0.9, 0.05, 0)
    const wr = put(bg, wingGeo, mat(0xf5f7fa), 0.9, 0.05, 0)
    scene.add(bg)
    birds.push({ group: bg, wl, wr, angle: i * 0.9, r: 38 + i * 6, y: 30 + (i % 3) * 6, speed: 0.22 + (i % 3) * 0.04 })
  }
  dynamicUpdaters.push((t) => {
    birds.forEach((b) => {
      const a = b.angle + t * b.speed
      b.group.position.set(Math.cos(a) * b.r, b.y + Math.sin(t * 1.2 + b.angle) * 1.5, Math.sin(a) * b.r)
      b.group.rotation.y = -a
      const flap = Math.sin(t * 9 + b.angle) * 0.55
      b.wl.rotation.z = flap
      b.wr.rotation.z = -flap
    })
  })

  // 环岛航行的帆船 + 浮标
  const sail1 = buildSailboat()
  sail1.scale.setScalar(1.3)
  sail1.userData.dynamic = true
  scene.add(sail1)
  const buoy = new T.Group()
  buoy.userData.dynamic = true
  put(buoy, cyl(0.8, 1.1, 1.2, 10), mat(0xe64535), 0, 0.3, 0)
  put(buoy, cyl(0.15, 0.3, 1.8, 8), mat(0xffd44d), 0, 1.6, 0)
  buoy.position.set(58, 0, 28)
  scene.add(buoy)
  dynamicUpdaters.push((t) => {
    const a = t * 0.045 + 1.2
    sail1.position.set(Math.cos(a) * 88, Math.sin(t * 1.3) * 0.3, Math.sin(a) * 76)
    sail1.rotation.y = -a
    sail1.rotation.z = Math.sin(t * 1.5) * 0.05
    buoy.position.y = Math.sin(t * 1.6) * 0.25
    buoy.rotation.z = Math.sin(t * 1.2) * 0.1
  })

  // 远景小岛礁（增加海域层次）
  for (const [x, z, s] of [[-118, -85, 9], [128, -70, 11], [-135, 78, 8], [115, 105, 10]]) {
    const g = new T.Group()
    put(g, rockGeo(s, 1, x, 0.45), mat(0x7f8a80, { flat: true }), 0, 1.0, 0)
    buildPalm(g, 0, s * 0.25, 0, 1.0, x)
    g.position.set(x, 0, z)
    staticEnvRoot.add(g)
  }

  // 岸边礁石与环岛植被散布（InstancedMesh 提高性能）
  const rockInst = new T.InstancedMesh(ico(1, 1), mat(0x8a8d88, { roughness: 0.95, flat: true }), 90)
  const dummy = new T.Object3D()
  let ri = 0
  for (let i = 0; i < 220 && ri < 90; i++) {
    const a = (i / 220) * Math.PI * 2 + hash2(i, 5) * 0.03
    const rr = 41 + hash2(i, 9) * 9
    const x = Math.cos(a) * rr * 1.18
    const z = Math.sin(a) * rr * 0.96
    const y = heightAt(x, z)
    if (y < -2.5 || y > 2.5)
      continue
    dummy.position.set(x, y * 0.6, z)
    dummy.rotation.set(i * 0.7, i * 1.3, 0)
    const s = 1.0 + hash2(i, 15) * 2.2
    dummy.scale.set(s, s * 0.75, s)
    dummy.updateMatrix()
    rockInst.setMatrixAt(ri++, dummy.matrix)
  }
  rockInst.count = ri
  rockInst.castShadow = true
  rockInst.receiveShadow = true
  staticEnvRoot.add(rockInst)

  // 草簇与野花（InstancedMesh：数百个实例只占极少 draw call，近景也不显塑料感）
  const tuftGeo = new T.ConeGeometry(0.22, 0.85, 4)
  tuftGeo.translate(0, 0.4, 0)
  const tuftMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true })
  const MAX_TUFTS = 2200
  const tufts = new T.InstancedMesh(tuftGeo, tuftMat, MAX_TUFTS)
  const tc = new T.Color()
  let ti = 0
  for (let i = 0; i < MAX_TUFTS * 3 && ti < MAX_TUFTS; i++) {
    const x = (hash2(i * 3.3, 71) - 0.5) * 96
    const z = (hash2(i * 5.7, 83) - 0.5) * 76
    const y = heightAt(x, z)
    if (y < 2.3 || y > 13.5)
      continue
    const nearSite = Object.values(SITE_LAYOUT).some(s => Math.hypot(x - s.x, z - s.z) < s.flatR * 0.78)
    if (nearSite)
      continue
    const s = 0.7 + hash2(i, 91) * 0.9
    dummy.position.set(x, y - 0.05, z)
    dummy.rotation.set((hash2(i, 13) - 0.5) * 0.4, hash2(i, 17) * 6.28, (hash2(i, 19) - 0.5) * 0.4)
    dummy.scale.set(s, s * (0.8 + hash2(i, 23) * 0.6), s)
    dummy.updateMatrix()
    tufts.setMatrixAt(ti, dummy.matrix)
    tc.setHSL(0.29 + hash2(i, 29) * 0.05, 0.45 + hash2(i, 37) * 0.2, 0.28 + hash2(i, 41) * 0.14)
    tufts.setColorAt(ti, tc)
    ti++
  }
  tufts.count = ti
  tufts.instanceMatrix.needsUpdate = true
  if (tufts.instanceColor)
    tufts.instanceColor.needsUpdate = true
  tufts.receiveShadow = true
  staticEnvRoot.add(tufts)

  const flowerGeo = new T.IcosahedronGeometry(0.14, 0)
  const MAX_FLOWERS = 220
  const flowers = new T.InstancedMesh(flowerGeo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), MAX_FLOWERS)
  const fc = new T.Color()
  const palette = [0xffe066, 0xff8fa3, 0xffffff, 0xffb366, 0xb3d9ff]
  let fi = 0
  for (let i = 0; i < MAX_FLOWERS * 4 && fi < MAX_FLOWERS; i++) {
    const x = (hash2(i * 2.1, 101) - 0.5) * 80
    const z = (hash2(i * 4.7, 113) - 0.5) * 62
    const y = heightAt(x, z)
    if (y < 2.5 || y > 11)
      continue
    if (Object.values(SITE_LAYOUT).some(s => Math.hypot(x - s.x, z - s.z) < s.flatR * 0.8))
      continue
    dummy.position.set(x, y + 0.35, z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    flowers.setMatrixAt(fi, dummy.matrix)
    fc.setHex(palette[fi % palette.length])
    flowers.setColorAt(fi, fc)
    fi++
  }
  flowers.count = fi
  flowers.instanceMatrix.needsUpdate = true
  if (flowers.instanceColor)
    flowers.instanceColor.needsUpdate = true
  staticEnvRoot.add(flowers)

  // 草地植被（松、灌木）随机散布，避开站点平台
  for (let i = 0; i < 150; i++) {
    const x = (hash2(i, 31) - 0.5) * 86
    const z = (hash2(i, 47) - 0.5) * 68
    const y = heightAt(x, z)
    if (y < 2.4 || y > 13)
      continue
    const nearSite = Object.values(SITE_LAYOUT).some(s => Math.hypot(x - s.x, z - s.z) < s.flatR + 2.5)
    if (nearSite)
      continue
    if (i % 3 === 0)
      buildPine(staticEnvRoot, x, y - 0.2, z, 0.75 + hash2(i, 51) * 0.55, i)
    else
      buildBroadleaf(staticEnvRoot, x, y - 0.2, z, 0.6 + hash2(i, 63) * 0.5, i)
  }

  // 连接基地与六站的石板路（贴地条带 + 踏步石板）
  const pathPts = (from, to, bend = 0.18) => {
    const mx = (from.x + to.x) / 2
    const mz = (from.z + to.z) / 2
    const dx = to.z - from.z
    const dz = -(to.x - from.x)
    const len = Math.hypot(dx, dz) || 1
    return [
      new T.Vector3(from.x, 0, from.z),
      new T.Vector3(mx + (dx / len) * bend * len, 0, mz + (dz / len) * bend * len),
      new T.Vector3(to.x, 0, to.z),
    ]
  }
  const baseS = SITE_LAYOUT.base
  const stoneMat = mat(0xcfc8ba, { roughness: 0.95, flat: true })
  const ribbonMat = mat(0xc7b58e, { roughness: 1 })
  for (const key of ['element_forest', 'periodic_lighthouse', 'reaction_canyon', 'lab_dock', 'mole_beach', 'atom_peak']) {
    const s = SITE_LAYOUT[key]
    const pts = pathPts(baseS, s, 0.14)
    const curve = new T.CatmullRomCurve3(pts)
    const samples = 26
    for (let i = 0; i < samples; i++) {
      const p = curve.getPoint(i / (samples - 1))
      const y = heightAt(p.x, p.z)
      put(staticEnvRoot, box(1.5, 0.18, 1.2), stoneMat, p.x + (hash2(i, key.length) - 0.5) * 0.6, y + 0.06, p.z + (hash2(i, key.length + 5) - 0.5) * 0.6, 0, i * 0.7, 0, 1, 1, 1)
    }
    // 底层土路
    const ribbonSegs = 30
    const verts = []
    const indices = []
    for (let i = 0; i <= ribbonSegs; i++) {
      const t = i / ribbonSegs
      const p = curve.getPoint(t)
      const tan = curve.getTangent(t)
      const nx = -tan.z
      const nz = tan.x
      const half = 1.25
      const y1 = heightAt(p.x + nx * half, p.z + nz * half) + 0.04
      const y2 = heightAt(p.x - nx * half, p.z - nz * half) + 0.04
      verts.push(p.x + nx * half, y1, p.z + nz * half, p.x - nx * half, y2, p.z - nz * half)
      if (i < ribbonSegs) {
        const b = i * 2
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3)
      }
    }
    const rg = new T.BufferGeometry()
    rg.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    rg.setIndex(indices)
    rg.computeVertexNormals()
    const rMesh = new T.Mesh(rg, ribbonMat)
    rMesh.receiveShadow = true
    staticEnvRoot.add(rMesh)
  }

  mergeStatic(staticEnvRoot, mergeGeometriesFn)
  envUpdaterCount = dynamicUpdaters.length
}

function buildGiftBottle() {
  giftUpdaters.length = 0
  // three 为动态 import：数据先于 3D 引擎就绪时跳过，init3D -> rebuildIslandContent 会按最新 props 重建
  if (!scene || !T)
    return
  if (giftGroup) {
    scene.remove(giftGroup)
    giftGroup.traverse((o) => {
      if (o.isMesh && o.geometry)
        o.geometry.dispose()
    })
    giftGroup = null
  }
  const anchorKey = '__gift__'
  delete labelAnchors[anchorKey]
  if (!props.giftAvailable)
    return
  const gx = -28
  const gz = 36
  giftGroup = new T.Group()
  giftGroup.position.set(gx, 0.2, gz)
  giftGroup.userData.dynamic = true
  giftGroup.userData.action = 'gift'
  // 软木塞 + 玻璃漂流瓶 + 纸条 + 金色光环
  const glass = new T.Mesh(sph(1.5, 16, 12), new T.MeshStandardMaterial({ color: 0x9ef3e8, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.1 }))
  glass.scale.set(1, 1.45, 1)
  glass.position.y = 1.4
  glass.castShadow = true
  giftGroup.add(glass)
  put(giftGroup, cyl(0.55, 0.7, 1.2, 10), mat(0x9be8dc), 0, 3.2, 0)
  put(giftGroup, cyl(0.52, 0.52, 0.7, 10), mat(0xb57c46), 0, 3.95, 0)
  put(giftGroup, cyl(0.38, 0.38, 1.5, 10), mat(0xfff3cf), 0, 1.4, 0, 0, 0, Math.PI / 2.4)
  const halo = new T.Mesh(torus(3.2, 0.1, 8, 40), new T.MeshBasicMaterial({ color: 0xffe58a }))
  halo.rotation.x = Math.PI / 2
  halo.position.y = 0.2
  giftGroup.add(halo)
  // 光柱提示
  const beam = new T.Mesh(new T.CylinderGeometry(1.8, 2.6, 14, 20, 1, true), new T.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0.14, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))
  beam.position.y = 6
  giftGroup.add(beam)
  scene.add(giftGroup)
  clickable.push(giftGroup)
  labelAnchors[anchorKey] = new T.Vector3(gx, 5.2, gz)
  labelAnchors[anchorKey].userDataGroundY = 0.4
  giftUpdaters.push((t) => {
    if (!giftGroup)
      return
    giftGroup.position.y = Math.sin(t * 1.6) * 0.35
    giftGroup.rotation.z = Math.sin(t * 1.1) * 0.15
    halo.rotation.z = t * 0.6
  })
}

/* 今日元素领主：海面深渊漩涡 + 悬浮领主水晶（可点击讨伐；击败后自动隐藏） */
function buildBossPortal() {
  bossUpdaters.length = 0
  // 子组件（元素领主面板）可能早于 three 动态加载完成就上报状态：此时 scene/T 尚未就绪，等 init3D 内 rebuild 时再建
  if (!scene || !T)
    return
  if (bossGroup) {
    scene.remove(bossGroup)
    bossGroup.traverse((o) => {
      if (o.isMesh) {
        if (o.geometry)
          o.geometry.dispose()
        if (o.material && o.material.dispose)
          o.material.dispose()
      }
    })
    bossGroup = null
  }
  const anchorKey = '__boss__'
  delete labelAnchors[anchorKey]
  if (!props.bossAvailable)
    return
  let colorHex = 0x22d3ee
  try {
    const c = new T.Color()
    c.setStyle(props.bossColor || '#22d3ee')
    colorHex = c.getHex()
  }
  catch {
    colorHex = 0x22d3ee
  }
  const bx = 43
  const bz = 33
  bossGroup = new T.Group()
  bossGroup.position.set(bx, 0.25, bz)
  bossGroup.userData.dynamic = true
  bossGroup.userData.action = 'boss'
  // 深渊底盘
  put(bossGroup, cyl(7.4, 6.6, 0.6, 32), new T.MeshStandardMaterial({ color: 0x0b1d36, roughness: 0.5, metalness: 0.25 }), 0, 0.15, 0)
  // 旋转漩涡光环
  const ringMat = new T.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 })
  const ring1 = new T.Mesh(torus(6.3, 0.24, 8, 48), ringMat)
  ring1.rotation.x = Math.PI / 2
  ring1.position.y = 0.55
  bossGroup.add(ring1)
  const ring2 = new T.Mesh(torus(4.2, 0.18, 8, 40), new T.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.55 }))
  ring2.rotation.x = Math.PI / 2
  ring2.position.y = 0.82
  bossGroup.add(ring2)
  // 悬浮领主水晶
  const crystal = new T.Mesh(new T.OctahedronGeometry(2.1, 0), new T.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.3 }))
  crystal.position.y = 5.2
  crystal.scale.set(1, 1.5, 1)
  crystal.castShadow = true
  bossGroup.add(crystal)
  // 三颗环绕元素卫星
  const satellites = []
  for (let i = 0; i < 3; i++) {
    const s = new T.Mesh(sph(0.42, 10, 8), new T.MeshBasicMaterial({ color: colorHex }))
    bossGroup.add(s)
    satellites.push(s)
  }
  // 光柱提示
  const beam = new T.Mesh(new T.CylinderGeometry(1.4, 2.8, 14, 20, 1, true), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))
  beam.position.y = 7
  bossGroup.add(beam)
  scene.add(bossGroup)
  clickable.push(bossGroup)
  labelAnchors[anchorKey] = new T.Vector3(bx, 10.4, bz)
  labelAnchors[anchorKey].userDataGroundY = 0.3
  bossUpdaters.push((t) => {
    if (!bossGroup)
      return
    crystal.rotation.y = t * 1.1
    crystal.position.y = 5.2 + Math.sin(t * 1.8) * 0.45
    ring1.rotation.z = t * 0.5
    ring2.rotation.z = -t * 0.8
    satellites.forEach((s, i) => {
      const a = t * 1.4 + (i * Math.PI * 2) / 3
      s.position.set(Math.cos(a) * 4.6, 3.2 + Math.sin(t * 2 + i) * 0.5, Math.sin(a) * 2.2)
    })
    ringMat.emissiveIntensity = 0.65 + Math.sin(t * 3) * 0.3
  })
}

/* 第 11 轮：我方出战元素精灵——3 张出战卡化成发光水晶精灵环绕研究基地上空飞行（点击可跳转到元素图鉴） */
function makeSpiritSymbolSprite(text, colorCss) {
  const cvs = document.createElement('canvas')
  cvs.width = 192
  cvs.height = 112
  const ctx = cvs.getContext('2d')
  ctx.clearRect(0, 0, 192, 112)
  ctx.font = 'bold 64px "Segoe UI", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = colorCss
  ctx.shadowBlur = 26
  ctx.fillStyle = '#ffffff'
  ctx.fillText(String(text || '?'), 96, 58)
  const tex = new T.CanvasTexture(cvs)
  tex.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  sprite.scale.set(4.6, 2.68, 1)
  return sprite
}
function buildSquadSpirits() {
  squadUpdaters.length = 0
  if (!scene || !T)
    return
  if (squadGroup) {
    scene.remove(squadGroup)
    squadGroup.traverse((o) => {
      if (o.geometry)
        o.geometry.dispose()
      if (o.material) {
        if (o.material.map)
          o.material.map.dispose()
        o.material.dispose()
      }
    })
    squadGroup = null
  }
  const list = (props.squad || []).filter(Boolean).slice(0, 3)
  if (!list.length)
    return
  const baseY = heightAt(0, -1) - 0.15
  squadGroup = new T.Group()
  squadGroup.userData.dynamic = true
  squadGroup.userData.action = 'cards'
  const spirits = []
  list.forEach((card, i) => {
    let colorHex = 0x7dd3fc
    let colorCss = '#7dd3fc'
    try {
      const c = new T.Color()
      c.setStyle(card.color || '#7dd3fc')
      colorHex = c.getHex()
      colorCss = `#${c.getHexString()}`
    }
    catch { /* 无效颜色用默认 */ }
    const orb = new T.Group()
    const crystalMat = new T.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.95,
      roughness: 0.16,
      metalness: 0.3,
      transparent: true,
      opacity: 0.94,
    })
    const crystal = new T.Mesh(new T.OctahedronGeometry(1.45, 0), crystalMat)
    crystal.scale.set(1, 1.75, 1)
    orb.add(crystal)
    const core = new T.Mesh(new T.SphereGeometry(0.52, 14, 10), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }))
    orb.add(core)
    const haloMat = new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })
    const halo = new T.Mesh(new T.TorusGeometry(2.35, 0.1, 6, 44), haloMat)
    halo.rotation.x = Math.PI / 2.3
    orb.add(halo)
    const halo2 = new T.Mesh(new T.TorusGeometry(1.85, 0.06, 6, 40), haloMat)
    halo2.rotation.x = Math.PI / 1.7
    halo2.rotation.y = 0.5
    orb.add(halo2)
    // 光柱尾迹
    const beam = new T.Mesh(new T.CylinderGeometry(1.5, 0.25, 9, 18, 1, true), new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))
    beam.position.y = -5.2
    orb.add(beam)
    const sprite = makeSpiritSymbolSprite(card.symbol, colorCss)
    sprite.position.y = 3.5
    orb.add(sprite)
    squadGroup.add(orb)
    spirits.push({ orb, crystal, halo, halo2, crystalMat, haloMat, seed: i * 2.1 + 0.4, phase: (i / Math.max(1, list.length)) * Math.PI * 2 })
  })
  scene.add(squadGroup)
  const idx = clickable.indexOf(squadGroup)
  if (idx < 0)
    clickable.push(squadGroup)
  squadUpdaters.push((t) => {
    if (!squadGroup)
      return
    spirits.forEach((sp, i) => {
      const ang = t * 0.22 + sp.phase
      const r = 13.5 + i * 1.6
      sp.orb.position.set(Math.cos(ang) * r, baseY + 17.5 + Math.sin(t * 0.9 + sp.seed) * 1.1 + i * 2.6, -1 + Math.sin(ang) * r)
      sp.crystal.rotation.y = t * 0.9 + sp.seed
      sp.crystal.position.y = Math.sin(t * 1.6 + sp.seed) * 0.3
      sp.halo.rotation.z = t * 1.1 + sp.seed
      sp.halo.rotation.y = Math.sin(t * 0.6 + sp.seed) * 0.3
      sp.halo2.rotation.z = -t * 1.4 + sp.seed
      sp.crystalMat.emissiveIntensity = 0.8 + Math.sin(t * 2.2 + sp.seed) * 0.3
    })
  })
}

function rebuildIslandContent() {
  if (!scene || !T || !contentRoot)
    return
  // 清掉旧站点组（仅 contentRoot 内的几何；共享材质缓存保留）
  for (const c of [...contentRoot.children]) {
    c.traverse((o) => {
      if (o.isMesh && o.geometry)
        o.geometry.dispose()
    })
    contentRoot.remove(c)
  }
  clickable.length = 0
  // 移除旧的 dynamicUpdaters（内容级更新器重建）——保留环境级更新器在前
  dynamicUpdaters.length = envUpdaterCount

  const buildingsMap = props.buildings || {}
  for (const node of props.nodes) {
    const layout = SITE_LAYOUT[node.key]
    if (!layout)
      continue
    const site = new T.Group()
    site.position.set(layout.x, heightAt(layout.x, layout.z) - 0.15, layout.z)
    site.userData.siteKey = node.key

    // 未解锁：整体降低饱和度 + 半透明灰罩（用材质替换难以简单实现 → 用小石碑与锁形雕塑提示，且降低亮度）
    const lv = Number(buildingsMap[node.key]?.level || 0)
    if (node.key === 'element_forest')
      buildElementForest(site)
    else if (node.key === 'periodic_lighthouse')
      buildPeriodicLighthouse(site)
    else if (node.key === 'reaction_canyon')
      buildReactionCanyon(site)
    else if (node.key === 'lab_dock')
      buildLabDock(site)
    else if (node.key === 'mole_beach')
      buildMoleBeach(site)
    else if (node.key === 'atom_peak')
      buildAtomPeak(site)

    if (!node.unlocked || lv === 0) {
      // 未建成/未解锁：给站点加一块半透水晶「基建蓝图」底座并加灰雾球提示
      const haze = new T.Mesh(sph(lv === 0 ? 5.2 : 6.0, 16, 12), new T.MeshBasicMaterial({ color: node.unlocked ? 0xdfeaf2 : 0x2b3947, transparent: true, opacity: node.unlocked ? 0.16 : 0.28, depthWrite: false }))
      haze.position.set(0, 2.5, 0)
      site.add(haze)
    }
    mergeStatic(site, mergeGeometriesFn)
    contentRoot.add(site)
    clickable.push(site)

    const labelY = { element_forest: 12.5, periodic_lighthouse: 26.5, reaction_canyon: 11.5, lab_dock: 12.5, mole_beach: 13.5, atom_peak: 17.0 }[node.key] || 12
    labelAnchors[node.key] = new T.Vector3(layout.x, site.position.y + labelY, layout.z)
    labelAnchors[node.key].userDataGroundY = site.position.y
  }

  // 中央研究基地
  const bs = SITE_LAYOUT.base
  const baseSite = new T.Group()
  baseSite.position.set(bs.x, heightAt(bs.x, bs.z) - 0.15, bs.z)
  baseSite.userData.action = 'base'
  buildResearchBase(baseSite, Number(props.baseLevel || 1))
  mergeStatic(baseSite, mergeGeometriesFn)
  contentRoot.add(baseSite)
  clickable.push(baseSite)
  labelAnchors.__base__ = new T.Vector3(bs.x, baseSite.position.y + 13.5, bs.z)
  labelAnchors.__base__.userDataGroundY = baseSite.position.y

  // 清理不在当前 labelItems 里的标签引用位置
  delete labelAnchors.__gift__
  delete labelAnchors.__boss__
  const others = clickable.filter(o => o !== giftGroup && o !== bossGroup && o !== squadGroup)
  clickable.length = 0
  clickable.push(...others)
  buildGiftBottle()
  buildBossPortal()
  buildSquadSpirits()

  updateSelectionRing(props.selectedKey)
}

/* ==================== 主流程 ==================== */
async function init3D() {
  const host = hostRef.value
  if (!host)
    return
  // 先探测 WebGL 是否可用，不支持直接回退 SVG
  let gl = null
  try {
    const testCanvas = document.createElement('canvas')
    gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl')
  }
  catch { gl = null }
  if (!gl) {
    emit('fallback')
    return
  }

  try {
    const mod = await import('three')
    const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
    const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js')
    if (disposed)
      return
    T = mod
    mergeGeometriesFn = mergeGeometries
    mats = new Map()

    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false })
    const narrowScreen = () => (window.innerWidth || 1200) <= 767
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrowScreen() ? 1.5 : 1.8))
    renderer.setSize(host.clientWidth || 800, host.clientHeight || 520)
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.18
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.domElement.setAttribute('data-engine', 'three-webgl')
    host.appendChild(renderer.domElement)

    scene = new T.Scene()
    scene.fog = new T.FogExp2(0xcfeaf8, 0.0016)
    raycaster.current = new T.Raycaster()
    const w0 = host.clientWidth || 800
    const h0 = host.clientHeight || 520
    camera = new T.PerspectiveCamera(42, w0 / h0, 0.5, 2200)
    applyResponsiveFov(camera, w0, h0)
    camera.position.set(0, 62, 82)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 5, 3)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 26
    controls.maxDistance = 230
    controls.maxPolarAngle = Math.PI * 0.44
    controls.minPolarAngle = 0.18
    controls.enablePan = false
    controls.autoRotateSpeed = 0.65
    controls.update()

    // 光照
    hemiLight = new T.HemisphereLight(0xbbecff, 0x7c9460, 1.6)
    scene.add(hemiLight)
    sunLight = new T.DirectionalLight(0xfff3d6, 2.6)
    sunLight.position.set(70, 105, 58)
    sunLight.castShadow = true
    sunLight.shadow.mapSize.set(narrowScreen() ? 1024 : 2048, narrowScreen() ? 1024 : 2048)
    sunLight.shadow.camera.left = -78
    sunLight.shadow.camera.right = 78
    sunLight.shadow.camera.top = 78
    sunLight.shadow.camera.bottom = -78
    sunLight.shadow.camera.near = 10
    sunLight.shadow.camera.far = 280
    sunLight.shadow.bias = -0.0004
    sunLight.shadow.normalBias = 0.04
    scene.add(sunLight)

    buildEnvironment()
    contentRoot = new T.Group()
    scene.add(contentRoot)
    rebuildIslandContent()

    // 选中光环与光柱
    const ringGeo = new T.RingGeometry(7.5, 9.0, 48)
    ringGeo.rotateX(-Math.PI / 2)
    selectionRing = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false }))
    selectionRing.visible = false
    scene.add(selectionRing)
    selectionBeam = new T.Mesh(new T.CylinderGeometry(6.5, 8, 30, 32, 1, true), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))
    selectionBeam.visible = false
    scene.add(selectionBeam)
    updateSelectionRing(props.selectedKey)

    clock = new T.Timer()
    let t = 0
    const projVec = new T.Vector3()
    const topDay = new T.Color(0x2f86d8)
    const botDay = new T.Color(0xd8f2ff)
    const topNight = new T.Color(0x081530)
    const botNight = new T.Color(0x1d3560)
    const fogDay = new T.Color(0xcfeaf8)
    const fogNight = new T.Color(0x14233f)

    const animate = () => {
      if (disposed)
        return
      rafId = requestAnimationFrame(animate)
      clock.update()
      const dt = Math.min(0.05, clock.getDelta())
      if (document.hidden)
        return

      // 昼夜平滑过渡
      const targetNight = props.night ? 1 : 0
      nightFactor += (targetNight - nightFactor) * Math.min(1, dt * 2.2)
      if (Math.abs(targetNight - nightFactor) < 0.002)
        nightFactor = targetNight

      t += dt
      // 天空/雾/灯光
      skyMat.uniforms.uTop.value.copy(topDay).lerp(topNight, nightFactor)
      skyMat.uniforms.uBottom.value.copy(botDay).lerp(botNight, nightFactor)
      scene.fog.color.copy(fogDay).lerp(fogNight, nightFactor)
      starsMat.opacity = nightFactor * 0.95
      sunLight.intensity = 2.6 * (1 - nightFactor) + 0.5 * nightFactor
      sunLight.color.setHex(nightFactor > 0.5 ? 0x9db8ff : 0xfff3d6)
      hemiLight.intensity = 1.6 * (1 - nightFactor) + 0.5 * nightFactor
      hemiLight.color.setHex(nightFactor > 0.5 ? 0x4c6aa8 : 0xbbecff)
      if (waterMat) {
        waterMat.uniforms.uTime.value = t
        waterMat.uniforms.uNight.value = nightFactor
      }
      if (lanternMat)
        lanternMat.emissiveIntensity = 1.2 + nightFactor * 2.6
      if (windowMat)
        windowMat.emissiveIntensity = 0.05 + nightFactor * 1.6
      if (forestLight)
        forestLight.intensity = 8 + nightFactor * 10
      if (canyonLight)
        canyonLight.intensity = 10 + nightFactor * 12

      for (const fn of dynamicUpdaters) fn(t, dt, nightFactor)
      for (const fn of giftUpdaters) fn(t, dt, nightFactor)
      for (const fn of bossUpdaters) fn(t, dt, nightFactor)
      for (const fn of squadUpdaters) fn(t, dt, nightFactor)

      // 选中环脉动
      if (selectionRing && selectionRing.visible) {
        const s = 1 + Math.sin(t * 3) * 0.08
        selectionRing.scale.set(s, 1, s)
        selectionRing.material.opacity = 0.65 + Math.sin(t * 3) * 0.2
      }

      // 相机动画
      if (camTween) {
        camTween.t += dt / camTween.dur
        const k = Math.min(1, camTween.t)
        const e = 1 - (1 - k) ** 3
        camera.position.lerpVectors(camTween.fromP, camTween.toP, e)
        controls.target.lerpVectors(camTween.fromT, camTween.toT, e)
        if (k >= 1)
          camTween = null
      }
      controls.autoRotate = autoRotate.value
      controls.update()

      renderer.render(scene, camera)

      // 标签投影到屏幕
      const w = host.clientWidth
      const h = host.clientHeight
      const items = labelItems.value
      const boxes = []
      // 竖屏窄画布或手机横屏矮画布都进入紧凑标注模式：只保留当前选中站点 + 基地/漂流瓶/领主，
      // 其余站点由横滑站点条直达，避免缩矮后的横屏场景里气泡互相压叠或盖住底部站点条。
      const compact = w < 520 || h < 300
      items.forEach((item, idx) => {
        const el = labelRefs[idx]
        if (!el)
          return
        // 窄屏只保留当前选中站点 + 基地/漂流瓶/领主标签：其余站点由下方横滑站点条选择，避免 9 个气泡挤在一起遮挡海岛
        if (compact && item.kind === 'site' && item.key !== props.selectedKey) {
          el.style.display = 'none'
          return
        }
        const key = item.kind === 'site' ? item.node.key : item.kind === 'base' ? '__base__' : item.kind === 'boss' ? '__boss__' : '__gift__'
        const anchor = labelAnchors[key]
        if (!anchor) {
          el.style.display = 'none'
          return
        }
        projVec.copy(anchor).project(camera)
        if (projVec.z > 1) {
          el.style.display = 'none'
          return
        }
        const rawX = (projVec.x * 0.5 + 0.5) * w
        const rawY = (-projVec.y * 0.5 + 0.5) * h
        if (rawX < -40 || rawX > w + 40 || rawY < -120 || rawY > h + 120) {
          el.style.display = 'none'
          return
        }
        const halfW = compact ? 56 : 72
        const sx = Math.max(halfW, Math.min(w - halfW, rawX))
        const sy = Math.max(compact ? 60 : 58, Math.min(h - 16, rawY))
        boxes.push({ el, x: sx, y: sy, vis: true })
      })
      boxes.sort((a, b) => a.y - b.y)
      const minGapY = compact ? 27 : 34
      const minGapX = compact ? 104 : 118
      for (let i = 1; i < boxes.length; i++) {
        for (let j = 0; j < i; j++) {
          const a = boxes[j]
          const b = boxes[i]
          if (Math.abs(a.x - b.x) < minGapX && Math.abs(a.y - b.y) < minGapY)
            b.y = a.y + minGapY
        }
      }
      for (const b of boxes) {
        b.el.style.display = ''
        b.el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) translate(-50%, -100%)`
      }
    }
    animate()

    ready.value = true
    loading.value = false

    resizeObserver = new ResizeObserver(() => {
      if (!renderer || !camera || !host)
        return
      const w = host.clientWidth || 800
      const h = host.clientHeight || 520
      camera.aspect = w / h
      applyResponsiveFov(camera, w, h)
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrowScreen() ? 1.5 : 1.8))
    })
    resizeObserver.observe(host)
  }
  catch (err) {
    // WebGL 创建失败 → 回退到 SVG 建模
    console.warn('3D island fallback:', err)
    emit('fallback')
  }
}

onMounted(() => {
  init3D()
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(rafId)
  if (resizeObserver)
    resizeObserver.disconnect()
  if (controls)
    controls.dispose()
  if (scene) {
    scene.traverse((o) => {
      if (o.geometry)
        o.geometry.dispose()
      if (o.material) {
        const arr = Array.isArray(o.material) ? o.material : [o.material]
        arr.forEach(m => m.dispose())
      }
    })
  }
  if (renderer) {
    renderer.dispose()
    renderer.domElement.remove()
  }
})
</script>

<style scoped>
.scene3d-wrap {
  position: relative;
  width: 100%;
  border-radius: 16px;
  overflow: hidden;
  background: linear-gradient(180deg, #8fd3f4 0%, #d9f2ff 60%, #2bb7b0 100%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  user-select: none;
}
.scene3d-wrap.night {
  background: linear-gradient(180deg, #081530 0%, #1d3560 70%, #0b4d6e 100%);
}
.scene3d-host {
  width: 100%;
  height: 560px;
  position: relative;
}
.scene3d-host :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  /* OrbitControls 会写 inline touch-action:none；覆盖成 pan-y：
     页面可正常上下滑动，左右拖拽旋转海岛，双指捏合仍由 OrbitControls 缩放 */
  touch-action: pan-y !important;
}
.scene3d-host :deep(canvas:active) {
  cursor: grabbing;
}
.scene3d-labels {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.s3d-label {
  position: absolute;
  left: 0;
  top: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 10px;
  background: rgba(12, 38, 56, 0.72);
  color: #fff;
  font-size: 12px;
  line-height: 1.25;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(3px);
  will-change: transform;
}
.s3d-label.selected {
  background: rgba(21, 94, 89, 0.9);
  box-shadow:
    0 0 0 2px rgba(255, 224, 102, 0.9),
    0 3px 12px rgba(0, 0, 0, 0.3);
}
.s3d-label.dim {
  opacity: 0.78;
  background: rgba(35, 45, 58, 0.72);
}
.s3d-label.base {
  background: rgba(15, 82, 76, 0.86);
  font-weight: 700;
}
.s3d-label.gift {
  background: rgba(176, 112, 14, 0.9);
  font-weight: 700;
}
.s3d-label.boss {
  background: rgba(88, 28, 135, 0.92);
  font-weight: 700;
  color: #f5f3ff;
}
.sl-top {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 10.5px;
}
.sl-stars {
  color: #ffe066;
  letter-spacing: 0.5px;
}
.sl-lv {
  color: #8ff5e6;
  font-weight: 700;
}
.sl-todo {
  color: #ffd98a;
}
.sl-name {
  font-weight: 700;
}
.scene3d-toolbar {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  z-index: 3;
}
.t-btn {
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(12, 38, 56, 0.62);
  color: #fff;
  font-size: 12px;
  padding: 5px 11px;
  border-radius: 999px;
  cursor: pointer;
  min-height: 30px;
  backdrop-filter: blur(4px);
}
.t-btn.on,
.t-btn:hover {
  background: rgba(39, 190, 165, 0.88);
  color: #fff;
  border-color: rgba(255, 255, 255, 0.7);
}
.t-btn:focus-visible,
.q-btn:focus-visible {
  outline: 2px solid #ffe066;
  outline-offset: 2px;
}
.scene3d-quickbar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px 10px;
  background: rgba(10, 30, 45, 0.92);
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}
.q-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
  color: #f2f7fa;
  font-size: 12.5px;
  padding: 5px 10px;
  border-radius: 8px;
  cursor: pointer;
  min-height: 34px;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}
.q-btn:hover {
  background: rgba(255, 255, 255, 0.18);
}
.q-btn.active {
  background: rgba(39, 190, 165, 0.28);
  border-color: #27d2bf;
}
.q-btn.locked {
  opacity: 0.72;
}
.q-btn.q-base {
  border-color: rgba(255, 224, 102, 0.45);
}
.q-btn.q-gift {
  background: rgba(214, 146, 30, 0.3);
  border-color: #f5c542;
}
.q-btn.q-boss {
  background: rgba(126, 34, 206, 0.42);
  border-color: #c084fc;
  color: #f5f3ff;
}
.scene3d-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: rgba(14, 64, 90, 0.55);
  color: #fff;
  font-size: 14px;
  z-index: 4;
}
.spinner {
  width: 18px;
  height: 18px;
  border: 2.5px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffe066;
  border-radius: 50%;
  animation: s3d-spin 0.9s linear infinite;
}
@keyframes s3d-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (max-width: 767px) {
  .scene3d-wrap {
    border-radius: 14px;
  }
  .scene3d-host {
    height: clamp(250px, 36dvh, 320px);
  }
  .scene3d-host :deep(canvas) {
    touch-action: pan-y !important;
  }
  .scene3d-toolbar {
    top: 6px;
    left: 6px;
    right: 6px;
    gap: 4px;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    pointer-events: none;
    -webkit-overflow-scrolling: touch;
  }
  .scene3d-toolbar::-webkit-scrollbar {
    display: none;
  }
  .t-btn {
    flex: 0 0 auto;
    min-height: 34px;
    padding: 4px 11px;
    font-size: 12px;
    background: rgba(9, 35, 50, 0.74);
    pointer-events: auto;
  }
  .scene3d-quickbar {
    flex-wrap: nowrap;
    overflow-x: auto;
    justify-content: flex-start;
    gap: 6px;
    padding: 7px 8px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
  }
  .scene3d-quickbar::-webkit-scrollbar {
    display: none;
  }
  .q-btn {
    flex: 0 0 auto;
    min-height: 36px;
    padding: 4px 10px;
    font-size: 12.5px;
    gap: 4px;
  }
  .s3d-label {
    font-size: 10.5px;
    padding: 2px 6px;
    gap: 4px;
    border-radius: 8px;
  }
  .scene3d-loading {
    font-size: 12.5px;
    padding: 0 16px;
    text-align: center;
  }
}
@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: none;
  }
}
</style>
