/**
 * 元素祈愿 · 特效与玩法纯逻辑模块
 * - SummonCanvasStage：深空星云、星尘汇聚、流星彗星拖尾、冲击波光环、SSR 彩带星雨 Canvas 引擎
 * - SummonAudio：纯 WebAudio 合成音效（充能 riser、流星呼啸、出金和弦、翻牌铃音、星魂与心愿音效）
 * - 抽卡汇总 / 心愿定轨 / 星魂成长 / 免费模拟预演纯函数（与后端公示概率严格一致）
 */

export const RARITY_COLORS = {
  SSR: ['#fff7cc', '#ffe066', '#f5c542', '#fb923c', '#fffbeb'],
  SR: ['#f3e8ff', '#d8b4fe', '#a855f7', '#e879f9', '#7c3aed'],
  R: ['#e0f2fe', '#7dd3fc', '#38bdf8', '#60a5fa', '#bfdbfe'],
}

export const RARITY_HEX = {
  SSR: '#f5c542',
  SR: '#a855f7',
  R: '#38bdf8',
}

// ===================== 卡面种类（标准 / 闪光 / 星耀） =====================

export const VARIANT_META = {
  '': { key: '', label: '标准', essencePct: 0, color: '#94a3b8', icon: '' },
  'foil': { key: 'foil', label: '闪光', essencePct: 50, color: '#38bdf8', icon: '✦' },
  'holo': { key: 'holo', label: '星耀', essencePct: 100, color: '#f472b6', icon: '✧' },
}

export function variantLabel(variant) {
  return (VARIANT_META[variant] || VARIANT_META['']).label
}

export function variantEssencePct(variant) {
  return (VARIANT_META[variant] || VARIANT_META['']).essencePct
}

/** 与后端 islandPlusVariantChances 完全一致的千分比权重 */
export function variantChances(rarity) {
  if (rarity === 'SSR')
    return { holo: 120, foil: 280 }
  if (rarity === 'SR')
    return { holo: 40, foil: 160 }
  return { holo: 10, foil: 80 }
}

/** 与后端 islandPlusRollVariant 同规则（浏览器/模拟器用 Math.random） */
export function rollVariantJs(rarity) {
  const c = variantChances(rarity)
  const roll = randomInt(1000) + 1
  if (roll <= c.holo)
    return 'holo'
  if (roll <= c.holo + c.foil)
    return 'foil'
  return ''
}

/** 卡面种类加成后的重复转化精华（与后端 islandPlusVariantEssence 一致） */
export function variantEssenceJs(base, variant) {
  return Math.round(Number(base || 0) * (100 + variantEssencePct(variant)) / 100)
}

export function isSsrRarity(r) {
  return r === 'SSR'
}

/** 计算祈愿券抵扣后的十连/单抽星尘费用（与后端 islandPlusPullDustCost 保持一致） */
export function pullDustCostJs(times, ticketCount, prices = { single: 20, ten: 180 }) {
  const t = times === 10 ? 10 : 1
  const used = Math.max(0, Math.min(t, Number(ticketCount) || 0))
  const remain = t - used
  if (t === 10)
    return Math.round(Number(prices.ten || 180) * remain / 10)
  return remain * Number(prices.single || 20)
}

/** 星魂公式（与后端 islandPlusAwakenFromCopies 一致）：累计 2/4/6 张点亮 1/2/3 星 */
export function awakenFromCopies(copies) {
  return Math.max(0, Math.min(3, Math.floor(Math.max(1, Number(copies) || 1) / 2)))
}

export function cardEffectiveValue(stat, baseVal, level, copies) {
  const lv = Math.max(1, Number(level) || 1)
  const star = awakenFromCopies(copies)
  if (['heart', 'shield', 'eliminate', 'swap'].includes(stat))
    return Number(baseVal || 0) + Math.floor(lv / 5) + star
  return Number(baseVal || 0) + 2 * (lv - 1) + star * 8
}

function randomInt(maxExclusive) {
  return Math.floor(Math.random() * maxExclusive)
}

/** 心愿 SSR 抽取（与后端 islandPlusWishSsrPick 同规则，前端娱乐模拟用 Math.random） */
export function wishSsrPickJs(ssrPool, wishNo, wishPoints, maxPoints = 100, stepMiss = 50) {
  const pool = ssrPool && ssrPool.length ? ssrPool : [1, 6, 8, 26]
  const points = Math.max(0, Math.min(maxPoints, Number(wishPoints) || 0))
  const validWish = pool.includes(Number(wishNo))
  if (validWish && points >= maxPoints)
    return { no: Number(wishNo), wish_hit: true, wish_guaranteed: true, wish_points_after: 0 }
  const picked = Number(pool[randomInt(pool.length)])
  if (validWish && picked === Number(wishNo))
    return { no: picked, wish_hit: true, wish_guaranteed: false, wish_points_after: 0 }
  const next = validWish ? Math.min(maxPoints, points + stepMiss) : points
  return { no: picked, wish_hit: false, wish_guaranteed: false, wish_points_after: next }
}

function skillTextOf(meta, val) {
  const label = meta.stat_label || meta.stat || '加成'
  const unit = meta.unit || ''
  return `${label} +${val}${unit}`
}

/**
 * 免费模拟预演（纯前端娱乐，不触碰后端与真实资产）：
 * 按每 10 抽一组应用十连 SR 保底，30 抽 SSR 保底、心愿定轨与星魂规则均与真实祈愿一致。
 */
export function simulateGachaPulls({ count = 10, pity = 0, wishNo = 0, wishPoints = 0, catalog = [], ownedMap = {} } = {}) {
  const byRarity = { SSR: [], SR: [], R: [] }
  const metaMap = {}
  for (const c of catalog) {
    const r = c.rarity || 'R'
    if (byRarity[r])
      byRarity[r].push(Number(c.no))
    metaMap[Number(c.no)] = c
  }
  if (!byRarity.SSR.length)
    byRarity.SSR = [1, 6, 8, 26]

  const localOwned = {}
  for (const [k, v] of Object.entries(ownedMap || {})) {
    const numKey = Number(k)
    if (!Number.isFinite(numKey) || !v || typeof v !== 'object')
      continue
    localOwned[numKey] = {
      level: Math.max(1, Number(v.level) || 1),
      copies: Math.max(1, Number(v.copies) || 1),
    }
  }
  const squad = Array.isArray(ownedMap.squad) ? [...ownedMap.squad] : []

  let curPity = Math.max(0, Math.min(29, Number(pity) || 0))
  let curWishPoints = Math.max(0, Math.min(100, Number(wishPoints) || 0))
  const results = []
  let essenceTotal = 0

  const n = Math.max(1, Number(count) || 10)
  for (let base = 0; base < n; base += 10) {
    const batchLen = Math.min(10, n - base)
    let gotSrPlus = false
    for (let i = 0; i < batchLen; i++) {
      const pityBefore = curPity
      curPity++
      let rarity = ''
      if (curPity >= 30) {
        rarity = 'SSR'
      }
      else {
        const roll = randomInt(10000) + 1
        if (roll <= 600)
          rarity = 'SSR'
        else if (roll <= 3000)
          rarity = 'SR'
        else rarity = 'R'
      }
      if (batchLen === 10 && i === 9 && !gotSrPlus && rarity === 'R')
        rarity = 'SR'
      if (rarity === 'SSR' || rarity === 'SR')
        gotSrPlus = true

      let wishHit = false
      let wishGuaranteed = false
      let no = 0
      if (rarity === 'SSR') {
        const pick = wishSsrPickJs(byRarity.SSR, wishNo, curWishPoints)
        no = pick.no
        wishHit = pick.wish_hit
        wishGuaranteed = pick.wish_guaranteed
        curWishPoints = pick.wish_points_after
        curPity = 0
      }
      else {
        const pool = byRarity[rarity].length ? byRarity[rarity] : byRarity.R
        no = Number(pool[randomInt(pool.length)])
      }

      const c = metaMap[no] || { no, symbol: String(no), name: '元素', rarity, cat: '', color: '#94a3b8', stat: 'boss_pct', base_val: 5, stat_label: '加成', unit: '%' }
      const isNew = !localOwned[no]
      const awakenBefore = isNew ? 0 : awakenFromCopies(localOwned[no].copies)
      const variant = rollVariantJs(rarity)
      let essenceGain = 0
      if (!isNew) {
        essenceGain = variantEssenceJs(rarity === 'SSR' ? 50 : (rarity === 'SR' ? 20 : 8), variant)
        essenceTotal += essenceGain
        localOwned[no].copies += 1
      }
      else {
        localOwned[no] = { level: 1, copies: 1 }
        if (squad.length < 3 && !squad.includes(no))
          squad.push(no)
      }
      const copiesAfter = localOwned[no].copies
      const levelAfter = localOwned[no].level
      const awakenAfter = awakenFromCopies(copiesAfter)
      const awakenUp = Math.max(0, awakenAfter - awakenBefore)
      const skillVal = cardEffectiveValue(c.stat, c.base_val, levelAfter, copiesAfter)

      results.push({
        no,
        symbol: c.symbol,
        name: c.name,
        rarity,
        color: c.color || '#94a3b8',
        cat: c.cat || '',
        group: c.group || '',
        period: c.period || '',
        fact: c.fact || '',
        stat_label: c.stat_label || '',
        skill: skillTextOf(c, skillVal),
        skill_val: skillVal,
        is_new: isNew,
        essence_gained: essenceGain,
        level: levelAfter,
        copies: copiesAfter,
        awaken: awakenAfter,
        awaken_before: awakenBefore,
        awaken_up: awakenUp,
        max_awaken: 3,
        wish_hit: wishHit,
        wish_guaranteed: wishGuaranteed,
        variant,
        variant_label: variantLabel(variant),
        pity_before: pityBefore,
      })
    }
  }
  return { results, essence_gained: essenceTotal, simulated: true, wish_no: wishNo, wish_points: curWishPoints, end_pity: curPity }
}

/**
 * 大样本祈愿统计模拟（欧气实验室）：一次模拟数百上千抽，返回概率/出金间隔分布/心愿命中表现。
 */
export function simulateBatchStats({ count = 100, pity = 0, wishNo = 0, wishPoints = 0, catalog = [] } = {}) {
  const ssrPool = catalog.filter(c => c.rarity === 'SSR').map(c => Number(c.no))
  let curPity = Math.max(0, Math.min(29, Number(pity) || 0))
  let curWishPoints = Math.max(0, Math.min(100, Number(wishPoints) || 0))
  let ssr = 0
  let sr = 0
  let r = 0
  let wishHits = 0
  let wishGuarantees = 0
  let curGap = curPity
  const gaps = []
  let multiGoldBatches = 0

  const total = Math.max(1, Math.min(100000, Number(count) || 100))
  for (let base = 0; base < total; base += 10) {
    const batchLen = Math.min(10, total - base)
    let gotSrPlus = false
    let batchSsr = 0
    for (let i = 0; i < batchLen; i++) {
      curPity++
      curGap++
      let rarity = ''
      if (curPity >= 30) {
        rarity = 'SSR'
      }
      else {
        const roll = randomInt(10000) + 1
        if (roll <= 600)
          rarity = 'SSR'
        else if (roll <= 3000)
          rarity = 'SR'
        else rarity = 'R'
      }
      if (batchLen === 10 && i === 9 && !gotSrPlus && rarity === 'R')
        rarity = 'SR'
      if (rarity === 'SSR' || rarity === 'SR')
        gotSrPlus = true

      if (rarity === 'SSR') {
        ssr++
        batchSsr++
        gaps.push(curGap)
        curGap = 0
        const pick = wishSsrPickJs(ssrPool.length ? ssrPool : [1, 6, 8, 26], wishNo, curWishPoints)
        curWishPoints = pick.wish_points_after
        if (pick.wish_hit)
          wishHits++
        if (pick.wish_guaranteed)
          wishGuarantees++
        curPity = 0
      }
      else if (rarity === 'SR') {
        sr++
      }
      else {
        r++
      }
    }
    if (batchSsr >= 2)
      multiGoldBatches++
  }

  const maxGap = gaps.length ? Math.max(...gaps) : 0
  const avgGap = gaps.length ? Number((gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1)) : null
  return {
    count: total,
    ssr,
    sr,
    r,
    ssrRate: Number((ssr * 100 / total).toFixed(2)),
    srRate: Number((sr * 100 / total).toFixed(2)),
    rRate: Number((r * 100 / total).toFixed(2)),
    avgGap,
    maxGap,
    wishHits,
    wishGuarantees,
    multiGoldBatches,
    endPity: curPity,
  }
}

/** 抽卡结果汇总与趣味战报 */
export function summarizeResults(list = [], essenceGained = 0) {
  const items = Array.isArray(list) ? list : []
  const ssrCount = items.filter(r => r.rarity === 'SSR').length
  const srCount = items.filter(r => r.rarity === 'SR').length
  const newCount = items.filter(r => r.is_new).length
  const awakenUpCount = items.filter(r => Number(r.awaken_up) > 0).length
  const wishHitCount = items.filter(r => r.wish_hit).length
  const holoCount = items.filter(r => r.variant === 'holo').length
  const foilCount = items.filter(r => r.variant === 'foil').length
  const hasSsr = ssrCount > 0
  const hasSrOrUp = hasSsr || srCount > 0
  const topRarity = hasSsr ? 'SSR' : (srCount > 0 ? 'SR' : 'R')

  let badge = ''
  let headline = '星尘回响，元素齐聚'
  if (ssrCount >= 3) {
    badge = '👑 三重星冠 · 逆天欧皇'
    headline = '三金降临！整片星海的传说之力都被你唤醒了'
  }
  else if (ssrCount === 2) {
    badge = '🌟🌟 双金同辉 · 欧气爆棚'
    headline = '一次召唤双 SSR 同现，今晚的小岛为你放烟花'
  }
  else if (hasSsr) {
    const last = items[items.length - 1]
    if (last && last.rarity === 'SSR') {
      badge = '🌟 压轴出金 · 完美收官'
      headline = '金光在最后一抽压轴绽放，心跳拉满！'
    }
    else {
      badge = '🌟 金光闪现 · 喜提传说'
      headline = '金色流星精准命中，传说元素加入图鉴！'
    }
  }
  else if (srCount >= 3) {
    badge = '💜 紫气东来 · 群星璀璨'
    headline = `一口气收获 ${srCount} 张 SR，稀有元素大丰收`
  }
  else if (srCount >= 1) {
    badge = '💜 紫晶共鸣'
    headline = '稀有之光回应了你的祈愿'
  }
  else if (items.length >= 10) {
    badge = '✦ 星尘积攒 · 蓄力未来'
    headline = '保底进度稳步推进，每一颗星尘都算数'
  }
  if (wishHitCount > 0) {
    headline += ' · 心愿如约而至！'
  }

  return { newCount, essenceGained: Number(essenceGained || 0), ssrCount, srCount, awakenUpCount, wishHitCount, holoCount, foilCount, hasSsr, hasSrOrUp, topRarity, badge, headline }
}

/**
 * 抽卡庆祝面板文案（纯函数，便于确定性测试）：
 * 根据一批结果决定是否撒花与撒什么花；返回 null 表示这批没有值得庆祝的内容。
 */
export function celebrationFor(list = []) {
  const items = Array.isArray(list) ? list : []
  const ssr = items.filter(r => r.rarity === 'SSR')
  const holo = items.filter(r => r.variant === 'holo')
  const foil = items.filter(r => r.variant === 'foil')
  const wish = items.filter(r => r.wish_guaranteed)
  const awakenUps = items.filter(r => Number(r.awaken_up) > 0)
  const newCards = items.filter(r => r.is_new)
  const hardPity = ssr.some(r => Number(r.pity_before) >= 29)
  if (!ssr.length && !holo.length)
    return null

  const tone = wish.length ? 'wish' : (ssr.length >= 2 ? 'multi' : (ssr.length ? 'ssr' : 'holo'))
  let title = ''
  if (wish.length)
    title = '🌟 命定星轨 · 心愿必中'
  else if (ssr.length >= 3)
    title = `👑 三黄蛋！SSR ×${ssr.length}`
  else if (ssr.length === 2)
    title = '👑 双黄蛋！SSR ×2'
  else if (ssr.length === 1)
    title = hardPity ? '🔥 硬保底出金 · 第 30 抽必中' : '🌟 欧皇时刻 · SSR 降临'
  else
    title = '✧ 星耀卡面 · 虹彩光辉'

  const chips = []
  if (ssr.length)
    chips.push(`SSR ×${ssr.length}`)
  if (holo.length)
    chips.push(`星耀 ×${holo.length}`)
  if (foil.length)
    chips.push(`闪光 ×${foil.length}`)
  if (wish.length)
    chips.push('命定必中')
  if (awakenUps.length)
    chips.push(`星魂 +${awakenUps.length}`)
  if (newCards.length)
    chips.push(`NEW ×${newCards.length}`)

  return {
    tone,
    title,
    sub: ssr.length ? '金色流星划破长空，元素精灵为你倾倒！' : '卡面泛起虹彩，这是万里挑一的星耀！',
    chips,
    ssr: ssr.length,
    holo: holo.length,
    foil: foil.length,
    wish: wish.length,
    hardPity,
  }
}

// ===================== WebAudio 纯合成音效引擎 =====================

export class SummonAudio {
  constructor(storageKey = 'island_summon_sound_enabled') {
    this.storageKey = storageKey
    this.ctx = null
    this.enabled = true
    try {
      const saved = window.localStorage.getItem(storageKey)
      if (saved !== null)
        this.enabled = saved === '1'
    }
    catch {}
  }

  unlock() {
    if (!this.enabled || typeof window === 'undefined')
      return
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx)
        return
      if (!this.ctx)
        this.ctx = new Ctx()
      if (this.ctx.state === 'suspended')
        this.ctx.resume()
    }
    catch {}
  }

  setEnabled(v) {
    this.enabled = Boolean(v)
    try {
      window.localStorage.setItem(this.storageKey, this.enabled ? '1' : '0')
    }
    catch {}
    if (this.enabled)
      this.unlock()
  }

  destroy() {
    try {
      if (this.ctx && this.ctx.state !== 'closed')
        this.ctx.close()
    }
    catch {}
    this.ctx = null
  }

  _tone({ freq = 440, endFreq = null, type = 'sine', delay = 0, dur = 0.25, gain = 0.06 }) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running')
      return
    try {
      const t0 = this.ctx.currentTime + delay
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, t0)
      if (endFreq)
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur)
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.025, dur * 0.2))
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
      osc.connect(g).connect(this.ctx.destination)
      osc.start(t0)
      osc.stop(t0 + dur + 0.03)
    }
    catch {}
  }

  _noise({ delay = 0, dur = 0.4, gain = 0.05, fStart = 300, fEnd = 2400, q = 2.5 }) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running')
      return
    try {
      const sr = this.ctx.sampleRate
      const len = Math.max(1, Math.floor(sr * dur))
      const buf = this.ctx.createBuffer(1, len, sr)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const filter = this.ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      const t0 = this.ctx.currentTime + delay
      filter.frequency.setValueAtTime(fStart, t0)
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t0 + dur)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.25)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
      src.connect(filter).connect(g).connect(this.ctx.destination)
      src.start(t0)
      src.stop(t0 + dur + 0.02)
    }
    catch {}
  }

  charge() {
    this.unlock()
    this._tone({ freq: 180, endFreq: 880, type: 'triangle', dur: 0.72, gain: 0.045 })
    this._tone({ freq: 360, endFreq: 1320, type: 'sine', delay: 0.12, dur: 0.62, gain: 0.03 })
    this._noise({ dur: 0.7, gain: 0.025, fStart: 500, fEnd: 3600, q: 3 })
  }

  meteor(rarity = 'SSR') {
    this.unlock()
    const dur = rarity === 'SSR' ? 0.68 : (rarity === 'SR' ? 0.55 : 0.42)
    this._noise({ dur, gain: 0.08, fStart: 3200, fEnd: 260, q: 1.6 })
    this._tone({ freq: 980, endFreq: 220, type: 'sine', dur, gain: 0.04 })
  }

  impact(rarity = 'SSR') {
    this.unlock()
    if (rarity === 'SSR') {
      this._tone({ freq: 130, endFreq: 36, type: 'sine', dur: 0.65, gain: 0.13 })
      this._tone({ freq: 80, endFreq: 32, type: 'triangle', dur: 0.8, gain: 0.08 })
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      chord.forEach((f, i) => {
        this._tone({ freq: f, type: 'triangle', delay: 0.06 + i * 0.065, dur: 1.05 - i * 0.06, gain: 0.065 })
        this._tone({ freq: f * 2, type: 'sine', delay: 0.06 + i * 0.065, dur: 0.55, gain: 0.022 })
      })
    }
    else if (rarity === 'SR') {
      this._tone({ freq: 140, endFreq: 55, type: 'sine', dur: 0.4, gain: 0.08 })
      ;[587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        this._tone({ freq: f, type: 'triangle', delay: 0.04 + i * 0.07, dur: 0.7, gain: 0.055 })
      })
    }
    else {
      this._tone({ freq: 659.25, type: 'sine', dur: 0.25, gain: 0.05 })
      this._tone({ freq: 880, type: 'sine', delay: 0.07, dur: 0.3, gain: 0.045 })
    }
  }

  flip(rarity = 'R') {
    this.unlock()
    this._noise({ dur: 0.09, gain: 0.04, fStart: 1800, fEnd: 600, q: 1.4 })
    if (rarity === 'SSR') {
      ;[1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => this._tone({ freq: f, type: 'sine', delay: i * 0.045, dur: 0.55, gain: 0.045 }))
    }
    else if (rarity === 'SR') {
      this._tone({ freq: 880, type: 'triangle', dur: 0.3, gain: 0.05 })
      this._tone({ freq: 1174.66, type: 'sine', delay: 0.05, dur: 0.35, gain: 0.045 })
    }
    else {
      this._tone({ freq: 659.25, type: 'triangle', dur: 0.18, gain: 0.04 })
    }
  }

  starUp() {
    this.unlock()
    ;[1046.5, 1318.51, 1567.98].forEach((f, i) => this._tone({ freq: f, type: 'sine', delay: i * 0.05, dur: 0.32, gain: 0.045 }))
  }

  wish() {
    this.unlock()
    ;[523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone({ freq: f, type: 'triangle', delay: i * 0.065, dur: 0.65, gain: 0.045 }))
  }
}

// ===================== Canvas 星尘 / 流星 / 纸屑特效引擎 =====================

function hexToRgb(hex) {
  const m = String(hex || '').replace('#', '')
  if (m.length === 3) {
    return [Number.parseInt(m[0] + m[0], 16), Number.parseInt(m[1] + m[1], 16), Number.parseInt(m[2] + m[2], 16)]
  }
  if (m.length === 6)
    return [Number.parseInt(m.slice(0, 2), 16), Number.parseInt(m.slice(2, 4), 16), Number.parseInt(m.slice(4, 6), 16)]
  return [245, 197, 66]
}

function rgba(arr, a) {
  return `rgba(${arr[0]}, ${arr[1]}, ${arr[2]}, ${a})`
}

export class SummonCanvasStage {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas
    this.ctx = canvas ? canvas.getContext('2d') : null
    this.reducedMotion = Boolean(reducedMotion)
    this.w = 0
    this.h = 0
    this.dpr = 1
    this.rafId = 0
    this.running = false
    this.lastTs = 0
    this.mode = 'idle'
    this.accentHex = '#f5c542'
    this.glowStrength = 0.25
    this.time = 0

    this.stars = []
    this.particles = []
    this.meteors = []
    this.rings = []
    this.confetti = []
    this.flash = 0
    this.flashRgb = [255, 240, 180]
    this.shake = 0

    this._resizeHandler = () => this.resize()
  }

  start() {
    if (!this.canvas || !this.ctx || this.running)
      return
    this.running = true
    this.resize()
    this._initStars()
    window.addEventListener('resize', this._resizeHandler, { passive: true })
    this.lastTs = performance.now()
    this.rafId = requestAnimationFrame(this._loop)
  }

  stop() {
    this.running = false
    if (this.rafId)
      cancelAnimationFrame(this.rafId)
    this.rafId = 0
    window.removeEventListener('resize', this._resizeHandler)
    this.particles = []
    this.meteors = []
    this.rings = []
    this.confetti = []
    this.flash = 0
    this.shake = 0
  }

  resize() {
    if (!this.canvas || !this.ctx)
      return
    const rect = this.canvas.getBoundingClientRect()
    if (!rect.width || !rect.height)
      return
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.w = rect.width
    this.h = rect.height
    this.canvas.width = Math.round(rect.width * this.dpr)
    this.canvas.height = Math.round(rect.height * this.dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
  }

  _initStars() {
    const count = Math.min(110, Math.max(40, Math.floor(this.w * this.h / 11000)))
    this.stars = []
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: 0.6 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 1.2,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -0.08 - Math.random() * 0.18,
      })
    }
  }

  setMode(mode) {
    this.mode = mode
    if (mode === 'charge') {
      this.accentHex = '#f5c542'
      this.glowStrength = 0.34
    }
  }

  setAccent(rarity) {
    this.accentHex = RARITY_HEX[rarity] || RARITY_HEX.SSR
  }

  /** 流星划过天际 → 撞击星核爆开冲击波与星尘（Promise 在撞击瞬间 resolve） */
  launchMeteor(rarity = 'SSR') {
    this.setAccent(rarity)
    if (this.reducedMotion || !this.ctx) {
      this.glowStrength = 0.55
      this.impactBurst(this.w * 0.5, this.h * 0.46, rarity, true)
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      const fromLeft = Math.random() > 0.35
      const sx = fromLeft ? -this.w * 0.08 : this.w * 1.08
      const sy = -this.h * 0.06
      const tx = this.w * 0.5
      const ty = this.h * 0.44
      const duration = rarity === 'SSR' ? 1050 : (rarity === 'SR' ? 950 : 850)
      this.meteors.push({
        sx,
        sy,
        tx,
        ty,
        rarity,
        start: performance.now(),
        duration,
        done: false,
        onImpact: () => {
          this.impactBurst(tx, ty, rarity, true)
          resolve()
        },
      })
    })
  }

  /** 冲击波 + 星尘四散 + （SSR）漫天金色彩带 */
  impactBurst(cx, cy, rarity = 'SSR', celebrateBig = true) {
    this.accentHex = RARITY_HEX[rarity] || RARITY_HEX.SSR
    this.flashRgb = rarity === 'SSR' ? [255, 224, 120] : (rarity === 'SR' ? [216, 180, 254] : [125, 211, 252])
    this.flash = this.reducedMotion ? 0.12 : (rarity === 'SSR' ? 0.72 : (rarity === 'SR' ? 0.42 : 0.24))
    this.shake = this.reducedMotion ? 0 : (rarity === 'SSR' ? 13 : (rarity === 'SR' ? 6 : 2.5))
    this.glowStrength = rarity === 'SSR' ? 0.72 : 0.5

    const palette = (RARITY_COLORS[rarity] || RARITY_COLORS.SSR).map(hexToRgb)
    this.rings.push(
      { x: cx, y: cy, r: 12, vr: rarity === 'SSR' ? 15 : 10, alpha: 0.95, width: rarity === 'SSR' ? 5 : 3, color: palette[2] },
      { x: cx, y: cy, r: 4, vr: rarity === 'SSR' ? 10 : 7, alpha: 0.8, width: 2.5, color: palette[1] },
    )

    const burstCount = this.reducedMotion ? 16 : (rarity === 'SSR' ? 150 : (rarity === 'SR' ? 90 : 50))
    for (let i = 0; i < burstCount; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = (rarity === 'SSR' ? 2.5 : 1.8) + Math.random() * (rarity === 'SSR' ? 13 : 9)
      const col = palette[i % palette.length]
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 1.2 + Math.random() * 3.2,
        life: 1,
        decay: 0.009 + Math.random() * 0.014,
        drag: 0.965,
        gravity: 0.045,
        color: col,
      })
    }

    if (celebrateBig && rarity === 'SSR' && !this.reducedMotion)
      this._spawnConfetti(this.w * 0.5, this.h * 0.25, 150)
  }

  /** 翻牌局部庆祝（SSR 撒金、SR 撒紫星） */
  celebrateRarity(rarity = 'SSR') {
    if (!this.ctx || this.reducedMotion)
      return
    const palette = (RARITY_COLORS[rarity] || RARITY_COLORS.SSR).map(hexToRgb)
    const count = rarity === 'SSR' ? 42 : 20
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: Math.random() * this.w,
        y: -12 - Math.random() * 50,
        vx: (Math.random() - 0.5) * 1.6,
        vy: 1.5 + Math.random() * 2.6,
        size: 3 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        va: (Math.random() - 0.5) * 0.25,
        tilt: Math.random() * Math.PI,
        color: palette[i % palette.length],
        life: 1,
      })
    }
  }

  _spawnConfetti(cx, cy, count) {
    const palette = [[255, 215, 70], [255, 245, 190], [251, 146, 60], [250, 204, 21], [244, 114, 182], [125, 211, 252]]
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7
      const sp = 4 + Math.random() * 12
      this.confetti.push({
        x: cx + (Math.random() - 0.5) * 80,
        y: cy + (Math.random() - 0.5) * 30,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 4 + Math.random() * 5,
        angle: Math.random() * Math.PI * 2,
        va: (Math.random() - 0.5) * 0.35,
        tilt: Math.random() * Math.PI,
        color: palette[i % palette.length],
        life: 1.25,
      })
    }
  }

  _spawnChargeParticle() {
    if (this.particles.length > 220)
      return
    const cx = this.w * 0.5
    const cy = this.h * 0.44
    const a = Math.random() * Math.PI * 2
    const dist = Math.min(this.w, this.h) * (0.36 + Math.random() * 0.18)
    const x = cx + Math.cos(a) * dist
    const y = cy + Math.sin(a) * dist
    const speed = 0.035 + Math.random() * 0.035
    this.particles.push({
      x,
      y,
      vx: (cx - x) * speed - Math.sin(a) * 1.6,
      vy: (cy - y) * speed + Math.cos(a) * 1.6,
      r: 1.2 + Math.random() * 2.2,
      life: 0.9,
      decay: 0.018 + Math.random() * 0.016,
      drag: 0.99,
      gravity: 0,
      orbit: true,
      color: hexToRgb(RARITY_COLORS.SSR[this.mode === 'charge' ? 2 : 1]),
    })
  }

  _loop = (ts) => {
    if (!this.running)
      return
    const dtMs = Math.max(1, Math.min(48, ts - this.lastTs || 16.67))
    const dt = dtMs / 16.67
    this.lastTs = ts
    this.time += dtMs * 0.001
    this.draw(dt, ts)
    this.rafId = requestAnimationFrame(this._loop)
  }

  draw(dt, ts) {
    const ctx = this.ctx
    if (!ctx)
      return
    const w = this.w
    const h = this.h
    const accentRgb = hexToRgb(this.accentHex)

    ctx.save()
    if (this.shake > 0.2) {
      const sx = (Math.random() - 0.5) * this.shake
      const sy = (Math.random() - 0.5) * this.shake
      ctx.translate(sx, sy)
      this.shake *= 0.86 ** dt
    }

    // 深空星云底色 + 中央星核辉光
    ctx.fillStyle = '#070b1e'
    ctx.fillRect(-20, -20, w + 40, h + 40)

    const cx = w * 0.5
    const cy = h * 0.44
    this.glowStrength += (0.28 - this.glowStrength) * 0.015 * dt
    const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.65)
    halo.addColorStop(0, rgba(accentRgb, Math.min(0.5, this.glowStrength)))
    halo.addColorStop(0.35, rgba(accentRgb, this.glowStrength * 0.35))
    halo.addColorStop(1, 'rgba(7, 11, 30, 0)')
    ctx.fillStyle = halo
    ctx.fillRect(-20, -20, w + 40, h + 40)

    // 背景常驻闪烁星尘
    for (const s of this.stars) {
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (s.y < -5) {
        s.y = h + 5
        s.x = Math.random() * w
      }
      if (s.x < -5)
        s.x = w + 5
      if (s.x > w + 5)
        s.x = -5
      const tw = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * s.speed * 2.2 + s.phase))
      ctx.fillStyle = `rgba(224, 242, 254, ${tw * 0.85})`
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
      ctx.fill()
    }

    // 充能阶段星尘向中心汇聚
    if (this.mode === 'charge' && !this.reducedMotion) {
      for (let k = 0; k < 3; k++) this._spawnChargeParticle()
      // 中心呼吸星核
      const pulse = 1 + 0.12 * Math.sin(this.time * 9)
      const coreR = Math.min(w, h) * 0.09 * pulse
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.6)
      core.addColorStop(0, 'rgba(255, 251, 235, 0.95)')
      core.addColorStop(0.25, rgba(accentRgb, 0.8))
      core.addColorStop(1, rgba(accentRgb, 0))
      ctx.fillStyle = core
      ctx.beginPath()
      ctx.arc(cx, cy, coreR * 2.6, 0, Math.PI * 2)
      ctx.fill()
    }

    // 流星（彗星头 + 长渐变尾迹）
    const now = performance.now()
    for (const m of this.meteors) {
      if (m.done)
        continue
      const t = Math.min(1, (now - m.start) / m.duration)
      const ease = t * t * (3 - 2 * t)
      const x = m.sx + (m.tx - m.sx) * ease
      const y = m.sy + (m.ty - m.sy) * ease
      const tailLen = 0.16
      const tBack = Math.max(0, ease - tailLen)
      const bx = m.sx + (m.tx - m.sx) * tBack
      const by = m.sy + (m.ty - m.sy) * tBack

      const grad = ctx.createLinearGradient(bx, by, x, y)
      const col = hexToRgb((RARITY_COLORS[m.rarity] || RARITY_COLORS.SSR)[2])
      const bright = hexToRgb((RARITY_COLORS[m.rarity] || RARITY_COLORS.SSR)[0])
      grad.addColorStop(0, rgba(col, 0))
      grad.addColorStop(0.6, rgba(col, 0.75))
      grad.addColorStop(1, rgba(bright, 1))
      ctx.strokeStyle = grad
      ctx.lineCap = 'round'
      ctx.lineWidth = m.rarity === 'SSR' ? 9 : 6
      ctx.beginPath()
      ctx.moveTo(bx, by)
      ctx.lineTo(x, y)
      ctx.stroke()

      // 外围柔和光晕核
      ctx.fillStyle = rgba(col, 0.28)
      ctx.beginPath()
      ctx.arc(x, y, m.rarity === 'SSR' ? 24 : 16, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fffbeb'
      ctx.beginPath()
      ctx.arc(x, y, m.rarity === 'SSR' ? 9 : 6, 0, Math.PI * 2)
      ctx.fill()

      // 流星沿途散落细星尘
      if (!this.reducedMotion && Math.random() < 0.85) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1.5,
          vy: (Math.random() - 0.5) * 1.5,
          r: 1 + Math.random() * 1.6,
          life: 0.7,
          decay: 0.035,
          drag: 0.96,
          gravity: 0.02,
          color: bright,
        })
      }

      if (t >= 1) {
        m.done = true
        if (m.onImpact)
          m.onImpact()
      }
    }
    this.meteors = this.meteors.filter(m => !m.done)

    // 冲击波扩散环
    for (const r of this.rings) {
      r.r += r.vr * dt
      r.vr *= 0.94 ** dt
      r.alpha -= 0.018 * dt
      if (r.alpha <= 0)
        continue
      ctx.strokeStyle = rgba(r.color, Math.max(0, r.alpha))
      ctx.lineWidth = r.width
      ctx.beginPath()
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2)
      ctx.stroke()
    }
    this.rings = this.rings.filter(r => r.alpha > 0)

    // 星尘粒子
    for (const p of this.particles) {
      p.vx = p.vx * p.drag ** dt
      p.vy = p.vy * p.drag ** dt + p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= p.decay * dt
      if (p.life <= 0)
        continue
      ctx.fillStyle = rgba(p.color, Math.min(1, p.life * 0.25))
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = rgba(p.color, Math.min(1, p.life))
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fill()
    }
    this.particles = this.particles.filter(p => p.life > 0)

    // 彩带 / 纸片（带翻面明暗变化模拟 3D 飘落）
    for (const c of this.confetti) {
      c.vy = Math.min(3.4, c.vy + 0.09 * dt)
      c.vx *= 0.985 ** dt
      c.x += c.vx * dt + Math.sin(c.angle * 2) * 0.6 * dt
      c.y += c.vy * dt
      c.angle += c.va * dt
      c.tilt += 0.14 * dt
      c.life -= 0.006 * dt
      if (c.life <= 0 || c.y > h + 30)
        continue
      ctx.save()
      ctx.translate(c.x, c.y)
      ctx.rotate(c.angle)
      ctx.scale(1, Math.cos(c.tilt))
      ctx.fillStyle = rgba(c.color, Math.min(1, c.life))
      ctx.fillRect(-c.size / 2, -c.size * 0.35, c.size, c.size * 0.7)
      ctx.restore()
    }
    this.confetti = this.confetti.filter(c => c.life > 0 && c.y <= h + 30)

    ctx.restore()

    // 全屏闪光覆盖层（出金白金色爆闪渐隐）
    if (this.flash > 0.01) {
      ctx.fillStyle = rgba(this.flashRgb, Math.min(0.85, this.flash))
      ctx.fillRect(0, 0, w, h)
      this.flash *= 0.89 ** dt
    }
    void ts
  }
}
