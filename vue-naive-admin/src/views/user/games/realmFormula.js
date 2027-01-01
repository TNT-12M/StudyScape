/**
 * 化学式解析（与管理端 PHP 的 islandPlusFormulaAtoms 规则一致）：
 * 支持括号，如 H2SO4 → {H:2,S:1,O:4}；Ca(OH)2 → {Ca:1,O:2,H:2}；
 * 解析失败返回 null。
 */
export function parseFormulaAtoms(formula) {
  const f = String(formula ?? '').replace(/\s+/g, '')
  if (!f || !/^[A-Z0-9()]+$/i.test(f))
    return null
  let pos = 0
  const parseGroup = () => {
    const counts = {}
    while (pos < f.length) {
      const ch = f[pos]
      if (ch === '(') {
        pos++
        const inner = parseGroup()
        if (!inner)
          return null
        if (f[pos] === ')')
          pos++
        else
          return null
        let num = ''
        while (pos < f.length && /\d/.test(f[pos])) {
          num += f[pos]
          pos++
        }
        const mult = num === '' ? 1 : Number.parseInt(num, 10)
        if (!(mult > 0))
          return null
        for (const k of Object.keys(inner))
          counts[k] = (counts[k] || 0) + inner[k] * mult
      }
      else if (ch === ')') {
        return counts
      }
      else if (/[A-Z]/.test(ch)) {
        const m = /^([A-Z][a-z]?)(\d*)/.exec(f.slice(pos))
        if (!m)
          return null
        const el = m[1]
        const num = m[2] === '' ? 1 : Number.parseInt(m[2], 10)
        if (!(num > 0))
          return null
        counts[el] = (counts[el] || 0) + num
        pos += m[0].length
      }
      else {
        return null
      }
    }
    return counts
  }
  const out = parseGroup()
  if (!out || pos !== f.length || !Object.keys(out).length)
    return null
  return out
}

/** 把元素计数渲染成易读的收集串，如 {H:2,O:1} → 'H×2 · O×1' */
export function atomsText(atoms) {
  const o = atoms || {}
  const keys = Object.keys(o).filter(k => o[k] > 0)
  if (!keys.length)
    return ''
  return keys.map(k => `${k}×${o[k]}`).join(' · ')
}
