// PK 擂台赛冒烟测试：静态题库加载 + 组卷 + 抢答 + 道具 + 结算前流程
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { JSDOM } = require('D:/Deepseek harness/tools/node_modules/jsdom')
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../vue-naive-admin/dist/games')

const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8', '.js': 'text/javascript; charset=utf-8' }
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent((req.url || '/').split('?')[0])
  const target = path.join(ROOT, clean)
  if (!target.startsWith(ROOT) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    console.error('404:', clean, '->', target, 'ROOT=', ROOT)
    res.writeHead(404); res.end('not found'); return
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(target)] || 'application/octet-stream' })
  fs.createReadStream(target).pipe(res)
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port
const url = `http://127.0.0.1:${port}/pk-arena.html`

const dom = await JSDOM.fromURL(url, {
  runScripts: 'dangerously',
  resources: 'usable',
  pretendToBeVisual: true,
  beforeParse(window) {
    window.fetch = (input, init) => globalThis.fetch(new URL(String(input), window.location.href), init)
    window.AudioContext = undefined
  },
})
const { window } = dom
const doc = window.document
const sleep = ms => new Promise(r => setTimeout(r, ms))
const ok = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('  ✓ ' + msg) }

try {
  // 等待异步题库加载完成
  for (let i = 0; i < 80 && !doc.getElementById('bankTagline')?.textContent.includes('6000'); i++) await sleep(50)
  const tagline = doc.getElementById('bankTagline')?.textContent || ''
  ok(tagline.includes('6000'), `异步加载 6000 道精选题（${tagline}）`)
  ok(doc.getElementById('bankSubject')?.querySelector('.ms-count')?.textContent.includes('题'), '学科多选项显示各学科题数')
  const selectCheckboxes = (fieldId, values) => {
    const box = doc.getElementById(fieldId)
    box.querySelectorAll('input[type=checkbox]').forEach(i => { i.checked = values.includes(i.value) })
    box.dispatchEvent(new window.Event('change', { bubbles: true }))
  }

  // 开局：双人同屏 / 随机混合
  doc.querySelector('[data-action="start"]').click()
  const api = window.SS_PK
  ok(api.getState().phase === 'buzzing', '开局进入抢答阶段')
  const first = api.getQuestions()[0]
  ok(!!first && first.subject && first.options.length === 4 && Number.isInteger(first.answer), '首题结构完整')

  // Q 键抢答
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'q', bubbles: true }))
  ok(api.getState().phase === 'answering', '抢答后进入作答阶段')
  ok(doc.getElementById('powerBar').innerHTML.includes('换题'), '显示换题道具')
  ok(doc.getElementById('powerBar').innerHTML.includes('加时'), '显示加时道具')
  ok(doc.getElementById('powerBar').innerHTML.includes('排除两项'), '显示排除两项道具')

  // 换题道具
  const beforeText = doc.getElementById('stageBody').textContent
  doc.querySelector('[data-power="swap"]').click()
  const afterText = doc.getElementById('stageBody').textContent
  ok(beforeText !== afterText, '换题道具切换到同难度新题')
  ok(api.getState().phase === 'answering', '换题后仍可继续作答')

  // 加时道具
  const beforeTime = Number(doc.getElementById('timerText').textContent.replace('s', ''))
  doc.querySelector('[data-power="time"]').click()
  const afterTime = Number(doc.getElementById('timerText').textContent.replace('s', ''))
  ok(afterTime >= beforeTime + 2, `加时道具生效（${beforeTime}s → ${afterTime}s）`)

  // 排除两项
  doc.querySelector('[data-power="eliminate"]').click()
  ok(doc.querySelectorAll('#options .option.eliminated').length === 2, '排除两项标记 2 个错误选项')

  // 作答并进入下一阶段（按当前题干反查换题后的正确答案）
  const content = doc.querySelector('.q-content')?.textContent
  const cur = api.getQuestions().find(q => q.content === content)
  ok(cur && !doc.querySelector('#options .option')?.disabled, '换题后选项按钮可点击')
  const correct = doc.querySelector(`#options .option[data-index="${cur.answer}"]`)
  correct.click()
  await sleep(80)
  ok(['steal', 'reveal'].includes(api.getState().phase), '作答后进入补答或揭晓阶段')

  // 多选自由组合：学科(数学+物理) + 学段(初中+高中) + 难度(基础+中等) + 由易到难
  api.setMode('local')
  selectCheckboxes('bankSubject', ['数学', '物理'])
  selectCheckboxes('bankLevel', ['junior', 'senior'])
  selectCheckboxes('bankDifficulty', ['1', '2'])
  ok(doc.getElementById('bankSubjectBtn').textContent.includes('数学') && doc.getElementById('bankSubjectBtn').textContent.includes('物理'), '多选学科按钮显示已选标签')
  ok(doc.getElementById('bankDifficultyBtn').textContent.includes('基础') && doc.getElementById('bankDifficultyBtn').textContent.includes('中等'), '多选难度按钮显示已选标签')
  doc.getElementById('paperMode').value = 'ladder'
  doc.getElementById('rounds').value = '15'
  doc.querySelector('[data-action="start"]').click()
  const ladder = api.getOrder()
  const pool = api.getQuestions()
  ok(ladder.length === 15 && api.getState().totalRounds === 15, '多选组合取满 15 题一局')
  ok(pool.every(q => ['数学', '物理'].includes(q.subject) && ['junior', 'senior'].includes(q.education_level) && [1, 2].includes(q.difficulty)), '学科+学段+难度多选组合筛选生效')
  ok(new Set(ladder.map(q => q.id)).size === ladder.length, '一局内题目不重复')
  const ds = ladder.map(q => q.difficulty)
  ok(ds[0] <= ds[ds.length - 1], '由易到难组卷生效')

  // 注入服务端题源后仍可自由多选筛选，且答案映射不受影响
  selectCheckboxes('bankSubject', [])
  selectCheckboxes('bankLevel', [])
  selectCheckboxes('bankDifficulty', [])
  api.setQuestions([
    { question_id: 0, subject: '数学', education_level: 'junior', difficulty: 1, content: '一加一等于几？', options: ['1', '2', '3', '4'] },
    { question_id: 1, subject: '化学', education_level: 'senior', difficulty: 2, content: '水的化学式是什么？', options: ['H2O', 'CO2', 'O2', 'NaCl'] },
  ], { filters: { subjects: ['数学'] }, taxonomy: { subjects: ['数学', '化学'] } })
  ok(doc.getElementById('bankSubject').querySelectorAll('input[type=checkbox]').length === 2, 'setTaxonomy 对齐本站科目列表')
  ok(doc.getElementById('bankSubjectBtn').textContent.includes('数学'), 'setQuestions 同步外层已选筛选')
  api.setMode('local')
  doc.querySelector('[data-action="start"]').click()
  ok(api.getQuestions().length === 1 && api.getQuestions()[0].question_id === 0, '注入题源后多选筛选仍生效')
  api.setQuestions([])
  selectCheckboxes('bankSubject', [])
  selectCheckboxes('bankLevel', [])
  selectCheckboxes('bankDifficulty', [])

  // 限时冲刺
  api.setMode('sprint')
  doc.querySelector('[data-action="start"]').click()
  ok(api.getState().phase === 'sprint', '限时冲刺模式启动')
  ok(doc.getElementById('powerBar').innerHTML.includes('加时'), '冲刺模式显示加时道具')

  console.log('\nPK 擂台冒烟测试全部通过')
} finally {
  dom.window.close()
  server.close()
}
