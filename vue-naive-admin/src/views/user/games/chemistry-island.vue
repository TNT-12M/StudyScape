<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card :bordered="false" class="island-card">
        <template #header>
          <n-space align="center" size="small" wrap>
            <span class="island-title">🏝️ 化学小岛</span>
            <n-tag size="small" type="success">
              已通关 {{ aggregate.cleared }} 关
            </n-tag>
            <n-tag size="small" type="warning">
              小岛积分 {{ aggregate.score }}
            </n-tag>
            <n-tag size="small" type="info">
              排名 {{ myRank || '未上榜' }}
            </n-tag>
            <n-tag size="small">
              总积分 {{ points }}
            </n-tag>
          </n-space>
        </template>
        <template #header-extra>
          <n-space align="center">
            <n-tag v-if="checkin.streak" size="small" type="warning">
              🔥 连续 {{ checkin.streak }} 天
            </n-tag>
            <n-button
              type="primary" size="small"
              :disabled="checkin.checked_today" :loading="checkingIn"
              @click="doCheckin"
            >
              {{ checkin.checked_today ? '今日已打卡' : `每日打卡 +${checkin.points_per_checkin}` }}
            </n-button>
          </n-space>
        </template>

        <div class="island-map">
          <div class="sun" />
          <div class="cloud c1">
            ☁️
          </div>
          <div class="cloud c2">
            ☁️
          </div>
          <div class="island-shape" />
          <svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline :points="routePoints" />
          </svg>
          <button
            v-for="node in nodes" :key="node.key"
            class="node" :class="{ locked: !node.unlocked, selected: selected?.key === node.key }"
            :style="{ 'left': `${node.x}%`, 'top': `${node.y}%`, '--node-color': node.color }"
            :title="node.unlocked ? node.name : '先完成上一站'"
            type="button"
            @click="selectNode(node)"
          >
            <span class="node-icon">{{ node.unlocked ? node.icon : '🔒' }}</span>
            <span class="node-name">{{ node.name }}</span>
            <span class="node-stars">{{ '★'.repeat(node.stars) }}<span class="dim">{{ '★'.repeat(3 - node.stars) }}</span></span>
          </button>
        </div>
      </n-card>

      <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16">
        <n-gi>
          <n-card title="关卡挑战" :bordered="false">
            <template #header-extra>
              <n-button v-if="recommendation" size="small" type="warning" ghost @click="openRecommendation">
                今日推荐：{{ recommendation.node_name }} · 第 {{ recommendation.level }} 关
              </n-button>
            </template>
            <template v-if="selected">
              <n-space align="center" size="small" style="margin-bottom:12px">
                <span class="selected-icon" :style="{ background: `${selected.color}22`, borderColor: selected.color }">{{ selected.icon }}</span>
                <div>
                  <div class="selected-name">
                    {{ selected.name }}
                  </div>
                  <div class="muted">
                    {{ selected.desc }}
                  </div>
                </div>
              </n-space>
              <n-alert v-if="!selected.unlocked" type="warning" :show-icon="false" style="margin-bottom:12px">
                先完成上一站至少一个关卡，才能登上这一站。
              </n-alert>
              <n-space vertical>
                <div v-for="lv in selected.levels" :key="lv.level" class="level-row">
                  <div>
                    <b>{{ levelName(lv.level) }}</b>
                    <div class="muted">
                      <template v-if="lv.status === 'cleared'">
                        已通关 · 最好 {{ lv.best_score }} 分
                      </template>
                      <template v-else-if="lv.attempts">
                        已尝试 {{ lv.attempts }} 次 · 最好 {{ lv.best_score }} 分
                      </template>
                      <template v-else>
                        尚未挑战
                      </template>
                    </div>
                  </div>
                  <n-space align="center">
                    <span v-if="lv.stars" class="level-stars">{{ '★'.repeat(lv.stars) }}</span>
                    <n-tag v-if="lv.status === 'cleared'" size="small" type="success">
                      ★ 已通关
                    </n-tag>
                    <n-button size="small" :disabled="!selected.unlocked" @click="startLevel(lv.level)">
                      挑战
                    </n-button>
                  </n-space>
                </div>
              </n-space>
            </template>
            <n-empty v-else description="点击上方小岛上的站点" />
          </n-card>
        </n-gi>

        <n-gi>
          <n-card title="小岛榜单" :bordered="false">
            <template #header-extra>
              <n-button size="small" :loading="loading" @click="load">
                刷新
              </n-button>
            </template>
            <n-list v-if="leaderboard.length" size="small">
              <n-list-item v-for="(row, i) in leaderboard" :key="row.user_id">
                <n-space align="center" style="width:100%">
                  <span class="rank" :class="`rank-${i + 1}`">{{ i + 1 }}</span>
                  <n-avatar round :size="26" :src="row.avatar">
                    {{ (row.name || 'U').slice(0, 1) }}
                  </n-avatar>
                  <span class="board-name">{{ row.name }}</span>
                  <span class="board-meta">通关 {{ row.cleared }} · {{ row.score }} 分 · 打卡 {{ row.checkins }}</span>
                </n-space>
              </n-list-item>
            </n-list>
            <n-empty v-else description="还没有人上榜，来当第一个岛主" />
            <div class="muted" style="margin-top:10px">
              排名先按通关关卡数，再按最好成绩，最后按打卡次数。
            </div>
          </n-card>
        </n-gi>
      </n-grid>

      <n-card :bordered="false" title="小岛成就">
        <template #header-extra>
          <n-tag size="small" type="success">
            已获得 {{ achievements.earned }} / {{ achievements.total }}
          </n-tag>
        </template>
        <n-grid :cols="isMobile ? 2 : 4" :x-gap="12" :y-gap="12">
          <n-gi v-for="item in achievements.items" :key="item.key">
            <div class="achievement" :class="{ done: item.done }">
              <span class="ach-icon">{{ item.icon }}</span>
              <div class="ach-main">
                <b>{{ item.name }}</b>
                <div class="muted">
                  {{ item.desc }}
                </div>
              </div>
            </div>
          </n-gi>
        </n-grid>
        <n-divider />
        <div class="muted" style="margin-bottom:8px">
          近 14 天打卡
        </div>
        <div class="checkin-strip">
          <div v-for="d in checkinDays" :key="d.date" class="checkin-day" :class="{ checked: d.checked, today: d.is_today }">
            <span class="cd-label">{{ d.label }}</span>
            <span class="cd-dot">{{ d.checked ? '✓' : '·' }}</span>
            <span class="cd-week">{{ d.weekday }}</span>
          </div>
        </div>
      </n-card>
    </n-space>

    <!-- 答题弹窗 -->
    <n-modal v-model:show="quiz.show" preset="card" :title="quiz.title" style="width:min(640px,94vw)" :mask-closable="false">
      <template v-if="!quiz.done">
        <n-space align="center" justify="space-between" style="margin-bottom:12px">
          <n-tag size="small" type="info">
            第 {{ quiz.index + 1 }} / {{ quiz.questions.length }} 题
          </n-tag>
          <n-space size="small" align="center">
            <span class="hearts">{{ '❤️'.repeat(quiz.hearts) }}{{ '🤍'.repeat(3 - quiz.hearts) }}</span>
            <n-tag v-if="quiz.combo >= 2" size="small" type="warning">
              连对 x{{ quiz.combo }}
            </n-tag>
            <span class="muted">答对 {{ quiz.correctCount }} 题</span>
          </n-space>
        </n-space>
        <div class="quiz-content" :class="{ 'is-wrong-shake': wrongShake }">
          {{ currentQuestion?.content }}
        </div>
        <n-space vertical style="margin-top:14px">
          <n-button
            v-for="(opt, i) in currentQuestion?.options || []" :key="i"
            block :disabled="quiz.answered" :type="optionType(i)" :ghost="!quiz.answered"
            @click="choose(i)"
          >
            {{ letter(i) }}. {{ opt }}
          </n-button>
        </n-space>
        <n-alert v-if="quiz.answered" :type="quiz.lastCorrect ? 'success' : 'error'" :show-icon="false" style="margin-top:12px">
          {{ quiz.lastCorrect ? '答对了！' : '答错了。' }}
          <template v-if="currentQuestion?.explanation">
            {{ currentQuestion.explanation }}
          </template>
        </n-alert>
        <n-space justify="end" style="margin-top:14px">
          <n-button v-if="quiz.answered" type="primary" @click="nextQuestion">
            {{ quiz.index + 1 >= quiz.questions.length ? '查看结果' : '下一题' }}
          </n-button>
        </n-space>
      </template>
      <template v-else>
        <div class="quiz-result">
          <div class="result-score" :class="{ 'is-pop': scorePop }">
            {{ quiz.score }} 分
          </div>
          <div class="result-stars" :class="{ 'is-burst': starBurst }">
            {{ '★'.repeat(starsForScore(quiz.score)) }}{{ '☆'.repeat(3 - starsForScore(quiz.score)) }}
          </div>
          <div v-if="quiz.cleared && starBurst" class="star-confetti" aria-hidden="true">
            <span v-for="n in 10" :key="n" class="confetti-dot" :style="confettiStyle(n)" />
          </div>
          <n-tag :type="quiz.cleared ? 'success' : 'warning'" size="large">
            {{ quiz.cleared ? '关卡通过！' : '再试一次就能通过' }}
          </n-tag>
          <p class="muted">
            答对 {{ quiz.correctCount }} / {{ quiz.questions.length }} 题 · 最高连对 {{ quiz.maxCombo }} · 通过线 60 分
          </p>
          <n-collapse v-if="quiz.review.length" style="width:100%;text-align:left">
            <n-collapse-item title="查看本局题目回顾" name="review">
              <div v-for="(row, i) in quiz.review" :key="i" class="review-row">
                <div><b>第 {{ i + 1 }} 题</b> {{ row.content }}</div>
                <div class="muted">
                  你的选择：{{ row.picked >= 0 ? `${letter(row.picked)}. ${row.options[row.picked] || ''}` : '未作答' }}
                  · 正确答案：{{ letter(row.answer) }}. {{ row.options[row.answer] || '' }}
                </div>
                <div v-if="row.explanation" class="muted">
                  解析：{{ row.explanation }}
                </div>
              </div>
            </n-collapse-item>
          </n-collapse>
          <n-space justify="center">
            <n-button @click="quiz.show = false">
              返回小岛
            </n-button>
            <n-button type="primary" @click="startLevel(quiz.level)">
              再挑战一次
            </n-button>
          </n-space>
        </div>
      </template>
    </n-modal>
  </AppPage>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { gameApi } from '@/api/games'
import { useIsMobile } from '@/composables/useIsMobile'

/* ============================================================
 * 题目配置（框架阶段）
 * key = `${nodeKey}:${level}`，level 为 1/2/3
 * 每题：{ content, options: [...], answer: 0, explanation }
 * 目前只演示了「元素森林」第一关，其余关卡填空即可自动启用。
 * ============================================================ */
const NODE_QUESTIONS = {
  'element_forest:1': [
    { content: '下列元素符号表示铁的是？', options: ['Fe', 'Cu', 'Ag', 'Au'], answer: 0, explanation: 'Fe 是铁，Cu 是铜，Ag 是银，Au 是金。' },
    { content: '空气中体积分数最大的气体是？', options: ['氧气', '氮气', '二氧化碳', '稀有气体'], answer: 1, explanation: '氮气约占空气体积的 78%。' },
    { content: '下列物质中属于纯净物的是？', options: ['空气', '蒸馏水', '食盐水', '生铁'], answer: 1, explanation: '蒸馏水只由水一种物质组成。' },
    { content: '氯离子的符号是？', options: ['Cl-', 'Cl+', 'Cl2', 'Cl'], answer: 0, explanation: '氯原子得一个电子形成 Cl-。' },
    { content: '铜的元素符号是？', options: ['Cu', 'Ca', 'Co', 'Cr'], answer: 0, explanation: 'Cu 是铜，Ca 是钙，Co 是钴，Cr 是铬。' },
    { content: '地壳中含量最多的元素是？', options: ['氧', '硅', '铝', '铁'], answer: 0, explanation: '地壳中含量前四位：氧 > 硅 > 铝 > 铁。' },
    { content: '汞在常温下呈什么状态？', options: ['液态', '固态', '气态', '等离子态'], answer: 0, explanation: '汞（水银）是常温下唯一呈液态的金属。' },
  ],
  'element_forest:2': [
    { content: '下列元素中属于金属元素的是？', options: ['钠', '氧', '氯', '硫'], answer: 0, explanation: '钠是金属元素，其余是非金属。' },
    { content: '化合物中氧元素通常显的化合价是？', options: ['-2', '+2', '-1', '0'], answer: 0, explanation: '氧在化合物中通常为 -2 价。' },
    { content: '下列元素中非金属性最强的是？', options: ['氟', '氯', '溴', '碘'], answer: 0, explanation: '同主族从上到下非金属性减弱，氟最强。' },
    { content: '单质氧的化学式是？', options: ['O2', 'O', 'O3', 'O4'], answer: 0, explanation: '氧气由 O2 分子构成；O3 是臭氧。' },
    { content: '表示 2 个氢原子的是？', options: ['2H', 'H2', '2H2', 'H2O'], answer: 0, explanation: '元素符号前加数字表示原子个数；H2 表示一个氢分子。' },
    { content: '下列属于同一种元素的是？', options: ['H2O 与 H2', 'CO 与 CO2', 'O2 与 O3', 'Fe2O3 与 Fe3O4'], answer: 0, explanation: '元素是质子数相同的一类原子的总称，H2O 与 H2 都含氢元素；其余各组互为不同化合物或同素异形体，不算同种元素。' },
    { content: '钾的元素符号是？', options: ['K', 'P', 'Ka', 'Pt'], answer: 0, explanation: 'K 来自拉丁文 Kalium，是钾。' },
  ],
  'element_forest:3': [
    { content: '铝的化合价通常为？', options: ['+3', '+1', '+2', '-3'], answer: 0, explanation: '铝最外层 3 个电子，常见 +3 价。' },
    { content: '元素周期表中原子序数等于？', options: ['质子数', '中子数', '电子层数', '最外层电子数'], answer: 0, explanation: '原子序数 = 核电荷数 = 质子数 = 核外电子数。' },
    { content: '下列符号中表示 2 个水分子的是？', options: ['2H2O', 'H2O2', '(H2O)2', '2H2O2'], answer: 0, explanation: '化学式前加系数表示分子个数。' },
    { content: '离子化合物 NaCl 中钠元素的化合价为？', options: ['+1', '+2', '-1', '0'], answer: 0, explanation: '钠失去 1 个电子成 Na+，化合价 +1。' },
    { content: '相对原子质量以为基准的是？', options: ['碳-12 原子质量的 1/12', '氢原子质量', '氧原子质量', '氮原子质量'], answer: 0, explanation: '相对原子质量以碳-12 原子质量的 1/12 为标准。' },
    { content: '下列各组元素中都属于非金属的是？', options: ['C、S、P', 'Na、Mg、Al', 'Fe、Cu、Zn', 'K、Ca、Ba'], answer: 0, explanation: '碳、硫、磷都是非金属，其余组均为金属。' },
  ],
  'periodic_lighthouse:1': [
    { content: '氧元素的元素符号是？', options: ['O', 'H', 'C', 'N'], answer: 0, explanation: 'O 表示氧。' },
    { content: '原子中带正电的粒子是？', options: ['质子', '电子', '中子', '分子'], answer: 0, explanation: '质子带正电，电子带负电，中子不带电。' },
    { content: '氢原子的核电荷数是？', options: ['1', '2', '0', '8'], answer: 0, explanation: '氢原子质子数为 1，核电荷数即 1。' },
    { content: '元素周期表有多少个周期（目前）？', options: ['7', '8', '6', '9'], answer: 0, explanation: '目前元素周期表共有 7 个周期。' },
    { content: '第一周期的元素有？', options: ['氢和氦', '氢、氦、锂', '锂和铍', '只有氢'], answer: 0, explanation: '第一周期只有氢和氦两种元素。' },
    { content: '氦的元素符号是？', options: ['He', 'H', 'Hg', 'Ha'], answer: 0, explanation: 'He 是氦，稀有气体。' },
  ],
  'periodic_lighthouse:2': [
    { content: '同周期的元素原子具有相同的？', options: ['电子层数', '质子数', '最外层电子数', '相对原子质量'], answer: 0, explanation: '同一周期电子层数相同，从左到右最外层电子数递增。' },
    { content: '稀有气体原子最外层电子数（He 除外）为？', options: ['8', '2', '1', '7'], answer: 0, explanation: '稀有气体（He 除外）最外层 8 电子稳定结构。' },
    { content: '钠原子最容易失去的电子在？', options: ['最外层', '最内层', '次外层', '原子核内'], answer: 0, explanation: '金属原子化学反应中最外层电子容易失去。' },
    { content: '氯原子最外层有 7 个电子，容易？', options: ['得 1 个电子', '失 7 个电子', '得 7 个电子', '不失不得'], answer: 0, explanation: '最外层 7 电子倾向得 1 个电子形成 8 电子稳定结构。' },
    { content: '镁原子的核外电子排布是？', options: ['2、8、2', '2、2、8', '8、2、2', '2、10'], answer: 0, explanation: '镁 12 个电子，分三层排布 2、8、2。' },
    { content: '门捷列夫编制元素周期表的主要依据是？', options: ['相对原子质量与性质规律', '元素的颜色', '元素的产地', '发现时间'], answer: 0, explanation: '门捷列夫按相对原子质量递增排列，并留空预言未知元素。' },
  ],
  'periodic_lighthouse:3': [
    { content: '第三周期最右边的元素是？', options: ['氩', '氯', '硫', '钾'], answer: 0, explanation: '第三周期以稀有气体氩结尾；钾是第四周期开头。' },
    { content: '周期表中金属元素与非金属元素的分界线附近元素常具有？', options: ['半导体性质', '强金属性', '强非金属性', '放射性'], answer: 0, explanation: '分界线附近的元素（如硅、锗）常用作半导体材料。' },
    { content: '碘元素位于周期表中第几周期？', options: ['第五', '第四', '第三', '第六'], answer: 0, explanation: '碘（I，53 号）位于第五周期卤族。' },
    { content: '同主族元素从上到下，原子半径变化趋势是？', options: ['逐渐增大', '逐渐减小', '不变', '先增后减'], answer: 0, explanation: '电子层数增多，原子半径逐渐增大。' },
    { content: '下列元素位于同一族的是？', options: ['F 与 Cl', 'Na 与 Mg', 'Fe 与 Cu', 'H 与 He'], answer: 0, explanation: '氟和氯同属卤族（第 ⅦA 族）。' },
    { content: '硫原子的最外层电子数是？', options: ['6', '2', '8', '4'], answer: 0, explanation: '硫 16 号元素，排布 2、8、6。' },
  ],
  'reaction_canyon:1': [
    { content: '下列属于化学变化的是？', options: ['铁生锈', '冰融化', '水蒸发', '玻璃破碎'], answer: 0, explanation: '铁生锈有新物质生成，是化学变化。' },
    { content: '蜡烛燃烧的主要产物是？', options: ['水和二氧化碳', '只有水', '只有二氧化碳', '氧气'], answer: 0, explanation: '蜡烛（石蜡）燃烧生成水和二氧化碳。' },
    { content: '木炭在氧气中燃烧的现象是？', options: ['发出白光', '淡蓝色火焰', '黄色火星', '紫色蒸气'], answer: 0, explanation: '木炭在氧气中剧烈燃烧、发出白光，生成使澄清石灰水变浑浊的气体。' },
    { content: '硫在空气中燃烧发出？', options: ['淡蓝色火焰', '白光', '红热', '蓝紫色火焰'], answer: 0, explanation: '硫在空气中淡蓝色火焰，在氧气中是明亮的蓝紫色火焰。' },
    { content: '下列现象属于缓慢氧化的是？', options: ['食物腐烂', '铁水铸造成铁锅', '灯泡发光', '水结冰'], answer: 0, explanation: '缓慢氧化进行得很慢、不易察觉，如食物腐烂、呼吸作用。' },
    { content: '化学反应前后一定不变的是？', options: ['元素种类和原子个数', '物质的种类', '分子的个数', '物质的颜色'], answer: 0, explanation: '化学变化中原子是化学变化的最小粒子，元素种类与原子个数不变。' },
  ],
  'reaction_canyon:2': [
    { content: '铁丝在氧气中燃烧的产物是？', options: ['四氧化三铁', '三氧化二铁', '氧化亚铁', '碳酸铁'], answer: 0, explanation: '铁在氧气中剧烈燃烧，火星四射，生成黑色固体四氧化三铁。' },
    { content: '实验室分解过氧化氢制氧气时，加入二氧化锰的作用是？', options: ['加快分解速率', '增加产氧量', '降低氧气密度', '中和杂质'], answer: 0, explanation: '二氧化锰是该反应的催化剂，加快过氧化氢分解速率，但不改变产氧总量。' },
    { content: '催化剂在化学反应中的作用是？', options: ['改变化学反应速率', '增加生成物质量', '提供热量', '改变产物种类'], answer: 0, explanation: '催化剂只改变反应速率，不改变生成物质量与种类。' },
    { content: '下列反应属于化合反应的是？', options: ['C + O2 点燃 CO2', 'H2CO3 分解', '甲烷燃烧', '碳酸钙与盐酸'], answer: 0, explanation: '化合反应是多变一：碳与氧气生成二氧化碳符合。' },
    { content: '燃烧的三个条件不包括？', options: ['氮气', '可燃物', '氧气（或空气）', '温度达到着火点'], answer: 0, explanation: '燃烧需要可燃物、助燃物（氧气）和温度达到着火点；氮气不支持燃烧。' },
    { content: '灭火的原理不包括？', options: ['降低可燃物着火点', '隔绝氧气', '清除可燃物', '降温到着火点以下'], answer: 0, explanation: '着火点是物质固有属性，不能被降低；只能降温或隔氧。' },
  ],
  'reaction_canyon:3': [
    { content: '质量守恒定律的微观解释是？', options: ['原子种类、数目、质量都不变', '分子不可再分', '原子可以湮灭', '电子发生转移'], answer: 0, explanation: '化学变化中原子重组但种类、数目、质量均不变，故总质量守恒。' },
    { content: '置换反应的通式是？', options: ['A + BC → AC + B', 'A + B → AB', 'AB → A + B', 'AB + CD → AD + CB'], answer: 0, explanation: '置换反应是单质与化合物反应生成另一种单质与另一种化合物。' },
    { content: 'CO 还原氧化铁的化学方程式中，氧化剂是？', options: ['Fe2O3', 'CO', 'Fe', 'CO2'], answer: 0, explanation: 'Fe2O3 提供氧被还原，作氧化剂；CO 作还原剂。' },
    { content: '下列关于燃烧与缓慢氧化的说法正确的是？', options: ['都是氧化反应', '燃烧不需要氧气', '缓慢氧化一定发光', '燃烧一定是化合反应'], answer: 0, explanation: '燃烧和缓慢氧化都是与氧的反应，本质相同、剧烈程度不同。' },
    { content: '金属活动性顺序中，最不活泼的是？', options: ['金', '钾', '锌', '铜'], answer: 0, explanation: '活动性顺序：钾 > 锌 > 铜 > 金，金最不活泼。' },
    { content: '酸碱中和反应的实质是？', options: ['H+ 与 OH- 结合生成水', '生成盐沉淀', '电子转移', '分子分解'], answer: 0, explanation: '中和反应的实质是酸中的氢离子与碱中的氢氧根离子结合成水。' },
  ],
  'lab_dock:1': [
    { content: '取用粉末状药品应使用？', options: ['药匙', '镊子', '坩埚钳', '滴管'], answer: 0, explanation: '粉末状固体用药匙或纸槽。' },
    { content: '给试管加热时，液体体积不应超过试管容积的？', options: ['1/3', '1/2', '2/3', '全部'], answer: 0, explanation: '防止液体沸腾溅出，通常不超过 1/3。' },
    { content: '酒精灯的火焰温度最高的部分是？', options: ['外焰', '内焰', '焰心', '都一样'], answer: 0, explanation: '外焰与氧气接触充分，温度最高，加热应用外焰。' },
    { content: '熄灭酒精灯的正确方法是？', options: ['用灯帽盖灭', '用嘴吹灭', '用水浇灭', '扔在地上踩灭'], answer: 0, explanation: '用嘴吹灭可能引燃灯内酒精，必须用灯帽盖灭。' },
    { content: '量取 10 mL 液体应选用的量筒规格是？', options: ['10 mL', '100 mL', '50 mL', '500 mL'], answer: 0, explanation: '量筒量程越接近所量体积误差越小，选 10 mL。' },
    { content: '天平称量时，药品应放在？', options: ['左盘，右盘放砝码', '右盘，左盘放砝码', '任意盘', '纸上直接放'], answer: 0, explanation: '托盘天平遵循「左物右码」。' },
  ],
  'lab_dock:2': [
    { content: '过滤操作中玻璃棒的作用是？', options: ['引流', '搅拌加速溶解', '转移固体', '测定 pH'], answer: 0, explanation: '过滤时玻璃棒靠在三层滤纸处起引流作用。' },
    { content: '蒸发结晶时当出现较多固体时应？', options: ['停止加热用余热蒸干', '继续加热至完全干', '加水稀释', '立即倒出'], answer: 0, explanation: '出现大量固体时停止加热，利用余热蒸干，防止固体飞溅。' },
    { content: '检验氧气的方法是？', options: ['带火星的木条复燃', '澄清石灰水变浑浊', '紫色石蕊变红', '燃着的木条熄灭'], answer: 0, explanation: '氧气能使带火星的木条复燃。' },
    { content: '检验二氧化碳的方法是？', options: ['通入澄清石灰水变浑浊', '带火星木条复燃', '湿润石蕊纸花变蓝', '闻气味'], answer: 0, explanation: 'CO2 使澄清石灰水变浑浊是其特征检验法。' },
    { content: '浓硫酸稀释的正确操作是？', options: ['酸沿器壁慢慢注入水中并搅拌', '水注入酸中', '直接混合', '加热混合'], answer: 0, explanation: '浓硫酸密度大、溶解放热，必须酸入水并不断搅拌；水入酸会暴沸溅出。' },
    { content: 'pH 试纸的正确使用方法是？', options: ['用玻璃棒蘸待测液点在试纸上', '试纸伸入溶液', '先用水润湿试纸', '用手指蘸取'], answer: 0, explanation: '试纸不能伸入溶液，也不能先润湿（会稀释待测液）。' },
  ],
  'lab_dock:3': [
    { content: '气体制取中检查气密性的原理是？', options: ['利用压强差', '利用重力', '利用浮力', '利用磁性'], answer: 0, explanation: '通过改变体系压强观察液面变化或气泡，判断装置是否漏气。' },
    { content: '加热高锰酸钾制氧气，试管口应？', options: ['略向下倾斜', '向上倾斜', '水平放置', '塞紧橡皮塞不排气'], answer: 0, explanation: '试管口略向下倾斜防止冷凝水回流炸裂试管。' },
    { content: '排水法收集氧气的依据是？', options: ['氧气不易溶于水', '氧气密度比空气大', '氧气有颜色', '氧气有毒'], answer: 0, explanation: '不易溶于水的气体可用排水法收集，纯度较高。' },
    { content: '向上排空气法适用于收集？', options: ['密度比空气大的气体', '密度比空气小的气体', '难溶气体', '所有气体'], answer: 0, explanation: '密度比空气大的气体（如 CO2、O2）用向上排空气法。' },
    { content: '实验室用大理石与稀盐酸制 CO2，不宜用稀硫酸的原因是？', options: ['生成微溶的硫酸钙覆盖表面使反应停止', '反应太快', '产生有毒气体', '不产生气体'], answer: 0, explanation: '稀硫酸与碳酸钙生成的硫酸钙微溶，覆盖在大理石表面使反应逐渐停止。' },
    { content: '洗气瓶中盛放浓硫酸干燥气体，气体应从？', options: ['长管进短管出', '短管进长管出', '任意方向', '不能干燥'], answer: 0, explanation: '洗气遵循「长进短出」，气体必须与干燥剂充分接触。' },
  ],
  'mole_beach:1': [
    { content: '1 mol 任何物质含有的粒子数约为？', options: ['6.02×10^23', '3.14×10^23', '1.6×10^19', '9.8×10^23'], answer: 0, explanation: '阿伏加德罗常数约为 6.02×10^23 /mol。' },
    { content: '水的摩尔质量约为？', options: ['18 g/mol', '2 g/mol', '32 g/mol', '44 g/mol'], answer: 0, explanation: 'H2O 的相对分子质量为 18。' },
    { content: '摩尔质量的单位是？', options: ['g/mol', 'g', 'mol/L', 'kg'], answer: 0, explanation: '摩尔质量单位是克每摩尔。' },
    { content: '1 个水分子的质量约是？', options: ['3×10^-26 kg', '18 g', '6.02×10^23 g', '1 g'], answer: 0, explanation: '一个水分子质量 ≈ 18/(6.02×10^23) g ≈ 3×10^-26 kg。' },
    { content: '氧气的相对分子质量是？', options: ['32', '16', '8', '64'], answer: 0, explanation: 'O2 相对分子质量 = 16 × 2 = 32。' },
    { content: '物质的量符号是？', options: ['n', 'm', 'M', 'N'], answer: 0, explanation: '物质的量用 n 表示，质量 m，摩尔质量 M，粒子数 N。' },
  ],
  'mole_beach:2': [
    { content: '9 g 水的物质的量约为？', options: ['0.5 mol', '1 mol', '9 mol', '18 mol'], answer: 0, explanation: 'n = m/M = 9/18 = 0.5 mol。' },
    { content: '2 mol O2 含有的氧原子数为？', options: ['约 2.408×10^24', '约 6.02×10^23', '约 3.01×10^23', '约 1.204×10^24'], answer: 0, explanation: '2 mol O2 含 4 mol O 原子 = 4 × 6.02×10^23 ≈ 2.408×10^24。' },
    { content: '44 g CO2 的物质的量是？', options: ['1 mol', '44 mol', '2 mol', '0.44 mol'], answer: 0, explanation: 'n = 44/44 = 1 mol。' },
    { content: '化学方程式计算中，物质质量比等于？', options: ['相对分子质量 × 化学计量数之比', '化学计量数之比', '摩尔质量之比', '任意比'], answer: 0, explanation: '按方程式各物质（计量数 × 相对分子/原子质量）成比例。' },
    { content: '标准状况下，1 mol 气体的体积约为？', options: ['22.4 L', '18 L', '1 L', '100 L'], answer: 0, explanation: '标准状况（0 ℃、101 kPa）气体摩尔体积约 22.4 L/mol。' },
    { content: '3.01×10^23 个水分子的物质的量约为？', options: ['0.5 mol', '1 mol', '3 mol', '6 mol'], answer: 0, explanation: 'n = N/NA = 3.01×10^23 ÷ 6.02×10^23 = 0.5 mol。' },
  ],
  'mole_beach:3': [
    { content: '电解水 2H2O → 2H2↑ + O2↑，36 g 水完全电解生成氢气？', options: ['4 g', '32 g', '36 g', '2 g'], answer: 0, explanation: '36 g 水 = 2 mol，生成 2 mol H2 = 4 g。' },
    { content: '0.5 mol H2SO4 中含氢原子？', options: ['1 mol', '0.5 mol', '2 mol', '0.25 mol'], answer: 0, explanation: '每个 H2SO4 含 2 个 H，0.5 mol × 2 = 1 mol H。' },
    { content: '相同质量的镁和铝与足量酸反应，产生氢气更多的是？', options: ['铝', '镁', '一样多', '无法判断'], answer: 0, explanation: '每 g 铝产氢量高于镁（Al: 1/9 mol/g，Mg: 1/12 mol/g），铝更多。' },
    { content: '设 NA 为阿伏加德罗常数，下列正确的是？', options: ['1 mol CO2 含 NA 个碳原子', '1 mol 氢含 NA 个氢原子', 'NA 个氧分子质量为 16 g', '1 mol 水含 NA 个原子'], answer: 0, explanation: '1 mol CO2 含 1 mol C 即 NA 个碳原子；其余表述混淆分子/原子概念。' },
    { content: '配制 500 mL 1 mol/L NaCl 溶液需 NaCl？', options: ['29.25 g', '58.5 g', '5.85 g', '292.5 g'], answer: 0, explanation: 'n = 0.5 L × 1 mol/L = 0.5 mol，m = 0.5 × 58.5 = 29.25 g。' },
    { content: '同温同压下，相同体积的任何气体含有相同的？', options: ['分子数', '原子数', '质量', '密度'], answer: 0, explanation: '阿伏加德罗定律：同温同压下相同体积气体含相同分子数。' },
  ],
  'atom_peak:1': [
    { content: '原子核由什么组成？', options: ['质子和中子', '质子和电子', '中子和电子', '只有质子'], answer: 0, explanation: '原子核由质子和中子组成，电子在核外。' },
    { content: '决定元素种类的是？', options: ['质子数', '中子数', '电子数', '相对原子质量'], answer: 0, explanation: '质子数（核电荷数）决定元素种类。' },
    { content: '原子中质量最小的是？', options: ['电子', '质子', '中子', '一样大'], answer: 0, explanation: '电子质量约为质子的 1/1836。' },
    { content: '原子呈电中性的原因是？', options: ['质子数等于电子数', '没有电荷', '中子带电', '质子带负电'], answer: 0, explanation: '质子带正电、电子带负电，数目相等故整体电中性。' },
    { content: '相对原子质量约等于？', options: ['质子数 + 中子数', '质子数 × 2', '电子数', '中子数'], answer: 0, explanation: '原子的质量集中在核上，相对原子质量 ≈ 质子数 + 中子数。' },
    { content: '碳-14 与碳-12 属于？', options: ['同种元素的不同核素', '不同元素', '同一种物质', '化合物'], answer: 0, explanation: '质子数相同中子数不同，互为同位素（不同核素）。' },
  ],
  'atom_peak:2': [
    { content: '离子是？', options: ['带电的原子或原子团', '不带电的分子', '原子核', '新的元素'], answer: 0, explanation: '原子得失电子后形成带电的离子。' },
    { content: '钠原子失去一个电子后变成？', options: ['Na+', 'Na-', 'Ne', 'Mg+'], answer: 0, explanation: '钠失去最外层 1 个电子成为带正电的钠离子 Na+。' },
    { content: '化学变化中一定改变的是？', options: ['分子的种类', '原子的数目', '元素的种类', '原子核'], answer: 0, explanation: '化学变化的本质是分子分解为原子、原子重组为新分子，分子种类必变。' },
    { content: '分子与原子的本质区别是？', options: ['化学变化中分子可分而原子不可分', '分子大原子小', '分子运动原子不动', '分子能构成物质'], answer: 0, explanation: '在化学变化中分子可以再分，原子是化学变化的最小粒子。' },
    { content: '决定原子质量的主要粒子是？', options: ['质子和中子', '电子', '质子和电子', '中子和电子'], answer: 0, explanation: '电子质量极小可忽略，原子质量主要由质子和中子贡献。' },
    { content: '最外层电子数决定原子的？', options: ['化学性质', '原子序数', '元素类别', '质量数'], answer: 0, explanation: '最外层电子数决定原子在化学反应中的行为，即化学性质。' },
  ],
  'atom_peak:3': [
    { content: '原子的实际质量与相对原子质量的关系是？', options: ['相对原子质量是实际质量的比值', '完全相等', '无关', '成反比'], answer: 0, explanation: '相对原子质量 = 实际质量 ÷ (碳-12 原子质量 × 1/12) 的比值。' },
    { content: '同位素原子的区别在于？', options: ['中子数不同', '质子数不同', '元素符号不同', '电子数不同'], answer: 0, explanation: '同位素质子数相同、中子数不同。' },
    { content: '卢瑟福通过 α 粒子散射实验提出？', options: ['原子核式结构模型', '道尔顿实心球模型', '电子云模型', '葡萄干面包模型'], answer: 0, explanation: 'α 散射实验表明原子中心有一个很小的带正电的核。' },
    { content: '下列关于原子的说法错误的是？', options: ['原子一定比分子小', '原子由核与电子构成', '原子可以构成分子', '原子不带电'], answer: 0, explanation: '不能笼统说原子比分子小，如铁原子质量远大于氢分子；其余说法正确。' },
    { content: '核外电子分层排布的原因是？', options: ['能量不同', '质量不同', '电荷不同', '体积不同'], answer: 0, explanation: '电子能量不同，能量低的在离核近的层运动。' },
    { content: '化学变化中，原子的变化实质是？', options: ['最外层电子的得失或共用', '原子核分裂', '质子转移', '中子重组'], answer: 0, explanation: '化学变化只涉及核外电子（尤其是最外层）的得失或共用，原子核不变。' },
  ],
}

const { isMobile } = useIsMobile()
const loading = ref(false)
const nodes = ref([])
const aggregate = reactive({ cleared: 0, score: 0, checkins: 0 })
const checkin = reactive({ checked_today: false, streak: 0, points_per_checkin: 5 })
const leaderboard = ref([])
const myRank = ref(0)
const points = ref(0)
const selectedKey = ref('')
const checkingIn = ref(false)
const achievements = reactive({ items: [], earned: 0, total: 0 })
const checkinDays = ref([])
const recommendation = ref(null)
/* 动效状态：答错抖动 / 结算分数弹出 / 星星迸发 */
const wrongShake = ref(false)
const scorePop = ref(false)
const starBurst = ref(false)

function triggerWrongShake() {
  wrongShake.value = false
  requestAnimationFrame(() => {
    wrongShake.value = true
    setTimeout(() => (wrongShake.value = false), 450)
  })
}
function triggerStarBurst() {
  starBurst.value = false
  scorePop.value = false
  requestAnimationFrame(() => {
    starBurst.value = true
    scorePop.value = true
  })
}
function confettiStyle(n) {
  const angle = (n / 10) * Math.PI * 2
  return {
    '--dx': `${Math.cos(angle) * 90}px`,
    '--dy': `${Math.sin(angle) * 70}px`,
    '--delay': `${(n % 5) * 60}ms`,
    '--hue': `${n * 36}`,
  }
}

const selected = computed(() => nodes.value.find(n => n.key === selectedKey.value) || null)
const routePoints = computed(() => nodes.value.map(n => `${n.x},${n.y}`).join(' '))

const quiz = reactive({
  show: false,
  title: '',
  nodeKey: '',
  level: 1,
  questions: [],
  session: '',
  index: 0,
  picked: -1,
  answered: false,
  lastCorrect: false,
  correctCount: 0,
  score: 0,
  cleared: false,
  done: false,
  hearts: 3,
  combo: 0,
  maxCombo: 0,
  review: [],
})
const currentQuestion = computed(() => quiz.questions[quiz.index] || null)

function levelName(level) {
  return ({ 1: '基础关', 2: '进阶关', 3: '挑战关' })[level] || `第 ${level} 关`
}

function starsForScore(score) {
  const s = Number(score) || 0
  if (s >= 100)
    return 3
  if (s >= 80)
    return 2
  if (s >= 60)
    return 1
  return 0
}

async function load() {
  loading.value = true
  try {
    const res = await gameApi.islandBootstrap()
    const data = res.data || {}
    nodes.value = data.nodes || []
    Object.assign(aggregate, data.aggregate || {})
    Object.assign(checkin, data.checkin || {})
    leaderboard.value = data.leaderboard || []
    myRank.value = Number(data.my_rank || 0)
    points.value = Number(data.points || 0)
    Object.assign(achievements, data.achievements || { items: [], earned: 0, total: 0 })
    checkinDays.value = data.checkin_days || []
    recommendation.value = data.recommendation || null
    if (!selectedKey.value && nodes.value.length)
      selectedKey.value = nodes.value[0].key
    if (!nodes.value.some(n => n.key === selectedKey.value) && nodes.value.length)
      selectedKey.value = nodes.value[0].key
  }
  catch (e) { $message.error(e.message || '小岛加载失败') }
  finally { loading.value = false }
}

function selectNode(node) {
  selectedKey.value = node.key
  if (!node.unlocked)
    $message.info('先完成上一站至少一个关卡')
}

function openRecommendation() {
  if (!recommendation.value)
    return
  const node = nodes.value.find(n => n.key === recommendation.value.node_key)
  if (!node)
    return
  selectedKey.value = node.key
  startLevel(recommendation.value.level)
}

async function doCheckin() {
  checkingIn.value = true
  try {
    const res = await gameApi.islandCheckin()
    $message.success(res.message || '打卡成功')
    checkin.checked_today = true
    checkin.streak = Number(res.data?.streak || checkin.streak)
    points.value = Number(res.data?.points ?? points.value)
    await load()
  }
  catch (e) { $message.error(e.message || '打卡失败') }
  finally { checkingIn.value = false }
}

/** 每关题量：从题池随机抽题，重玩不重复 */
const LEVEL_QUESTION_COUNT = 6

function shufflePool(list) {
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

async function startLevel(level) {
  if (!selected.value)
    return
  quiz.show = true
  quiz.done = false
  quiz.index = 0
  quiz.picked = -1
  quiz.answered = false
  quiz.correctCount = 0
  quiz.score = 0
  quiz.cleared = false
  quiz.hearts = 3
  quiz.combo = 0
  quiz.maxCombo = 0
  quiz.review = []
  quiz.session = ''
  quiz.questions = []
  quiz.title = `${selected.value.name} · ${levelName(level)}`

  // 优先从题库后端取题（服务端判题、防作弊），失败降级本地题池
  try {
    const res = await gameApi.islandQuestions({ node: selected.value.key, level, count: LEVEL_QUESTION_COUNT })
    const items = Array.isArray(res?.data?.items) ? res.data.items : []
    if (items.length) {
      Object.assign(quiz, {
        nodeKey: selected.value.key,
        level,
        questions: items.map(q => ({ ...q, answer: -1 })),
        session: String(res.data.session || ''),
      })
      $message.success(`已从题库取到 ${items.length} 题（服务端判题）`)
      return
    }
  }
  catch { /* 题库不可用时降级本地题目 */ }

  const pool = NODE_QUESTIONS[`${selected.value.key}:${level}`] || []
  if (!pool.length) {
    quiz.show = false
    $message.info('这一关的题目还在路上：在 NODE_QUESTIONS 里填入即可开始。')
    return
  }
  const questions = shufflePool(pool).slice(0, Math.min(LEVEL_QUESTION_COUNT, pool.length))
  Object.assign(quiz, {
    nodeKey: selected.value.key,
    level,
    questions: questions.map(q => ({ ...q })),
    session: '',
  })
}

function letter(i) {
  return 'ABCD'[i] || '?'
}

function optionType(i) {
  if (!quiz.answered)
    return 'default'
  if (i === currentQuestion.value?.answer)
    return 'success'
  if (i === quiz.picked)
    return 'error'
  return 'default'
}

let audioCtx = null
function playTone(freq = 660, duration = 0.08, type = 'sine', gain = 0.04) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const osc = audioCtx.createOscillator()
    const g = audioCtx.createGain()
    osc.type = type
    osc.frequency.value = freq
    g.gain.value = gain
    osc.connect(g).connect(audioCtx.destination)
    osc.start()
    osc.stop(audioCtx.currentTime + duration)
  }
  catch {}
}

async function choose(i) {
  if (quiz.answered)
    return
  quiz.picked = i
  quiz.answered = true
  // 服务端判题（后端取题时）：答案不下发前端，防作弊
  if (quiz.session && Number.isInteger(currentQuestion.value?.question_id)) {
    try {
      const res = await gameApi.islandAnswer({ session: quiz.session, question_id: currentQuestion.value.question_id, answer: i })
      quiz.lastCorrect = Boolean(res?.data?.correct)
    }
    catch {
      quiz.lastCorrect = false
      $message.warning('判题服务暂不可用，本题按答错处理')
    }
  }
  else {
    quiz.lastCorrect = i === currentQuestion.value?.answer
  }
  if (quiz.lastCorrect) {
    quiz.correctCount += 1
    quiz.combo += 1
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo)
    // 连对音效随 combo 升调，最高到 1046×1.5，营造「越答越顺」的听感
    const base = 880 * Math.min(1.5, 1 + quiz.combo * 0.08)
    playTone(base, 0.09, 'triangle', 0.04)
    setTimeout(playTone, 90, base * 1.25, 0.07, 'triangle', 0.03)
  }
  else {
    quiz.hearts = Math.max(0, quiz.hearts - 1)
    quiz.combo = 0
    playTone(180, 0.15, 'sawtooth', 0.04)
    triggerWrongShake()
  }
  quiz.review.push({
    content: currentQuestion.value?.content || '',
    options: currentQuestion.value?.options || [],
    answer: currentQuestion.value?.answer ?? -1,
    picked: i,
    correct: quiz.lastCorrect,
    explanation: currentQuestion.value?.explanation || '',
  })
  // 实时保存进度：每答一题就写一次（状态仍是进行中）
  const percent = Math.round(quiz.correctCount * 100 / quiz.questions.length)
  gameApi.islandSaveProgress({
    node_key: quiz.nodeKey,
    level: quiz.level,
    status: 'playing',
    score: percent,
  }).catch(() => {})
}

async function nextQuestion() {
  if (quiz.hearts <= 0 || quiz.index + 1 >= quiz.questions.length) {
    await finishQuiz()
    return
  }
  quiz.index += 1
  quiz.picked = -1
  quiz.answered = false
  quiz.lastCorrect = false
}

async function finishQuiz() {
  quiz.score = Math.round(quiz.correctCount * 100 / quiz.questions.length)
  quiz.cleared = quiz.score >= 60
  quiz.done = true
  // 通关：三连琶音；失败：下行双音
  if (quiz.cleared) {
    playTone(523, 0.12, 'triangle', 0.05)
    setTimeout(playTone, 120, 659, 0.12, 'triangle', 0.05)
    setTimeout(playTone, 240, 784, 0.16, 'triangle', 0.05)
    setTimeout(playTone, 380, 1046, 0.22, 'triangle', 0.05)
    triggerStarBurst()
  }
  else {
    playTone(330, 0.16, 'sine', 0.04)
    setTimeout(playTone, 180, 262, 0.22, 'sine', 0.04)
  }
  try {
    await gameApi.islandSaveProgress({
      node_key: quiz.nodeKey,
      level: quiz.level,
      status: quiz.cleared ? 'cleared' : 'playing',
      score: quiz.score,
    })
    $message.success(quiz.cleared ? '关卡通过，进度已保存' : '成绩已保存')
    await load()
  }
  catch (e) { $message.error(e.message || '保存失败') }
}

onMounted(load)
</script>

<style scoped>
.island-title {
  font-size: 20px;
  font-weight: 800;
}
.island-map {
  position: relative;
  height: 420px;
  border-radius: 16px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 55%, #1f6f7a 0%, #14505f 45%, #0d3140 100%);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.sun {
  position: absolute;
  right: 8%;
  top: 8%;
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: radial-gradient(circle, #ffe58a, #f5c542 70%);
  box-shadow: 0 0 40px rgba(245, 197, 66, 0.65);
}
.cloud {
  position: absolute;
  font-size: 30px;
  opacity: 0.75;
  animation: drift 26s linear infinite;
}
.cloud.c1 {
  top: 12%;
  left: 8%;
}
.cloud.c2 {
  top: 22%;
  left: 55%;
  animation-duration: 34s;
  animation-delay: -8s;
}
@keyframes drift {
  0% {
    transform: translateX(-10px);
  }
  50% {
    transform: translateX(18px);
  }
  100% {
    transform: translateX(-10px);
  }
}
.island-shape {
  position: absolute;
  inset: 12% 10% 10%;
  background: radial-gradient(ellipse at 50% 45%, #6fbf73 0%, #4a9a58 42%, #2f6f45 70%, #235237 100%);
  border-radius: 48% 52% 44% 56% / 46% 44% 56% 54%;
  box-shadow:
    inset 0 -18px 40px rgba(0, 0, 0, 0.25),
    0 18px 40px rgba(0, 0, 0, 0.25);
  opacity: 0.92;
}
.route {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.route polyline {
  fill: none;
  stroke: rgba(255, 255, 255, 0.55);
  stroke-width: 0.6;
  stroke-dasharray: 2 1.6;
  stroke-linecap: round;
}
.node {
  position: absolute;
  transform: translate(-50%, -50%);
  border: none;
  background: transparent;
  color: #fff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 0;
  width: 96px;
}
.node-icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 26px;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--node-color) 85%, #fff), var(--node-color));
  border: 3px solid rgba(255, 255, 255, 0.85);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.35);
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}
.node:hover .node-icon {
  transform: translateY(-3px) scale(1.05);
}
.node.selected .node-icon {
  box-shadow:
    0 0 0 4px rgba(255, 255, 255, 0.35),
    0 10px 24px rgba(0, 0, 0, 0.45);
}
.node.locked {
  opacity: 0.65;
}
.node.locked .node-icon {
  filter: grayscale(0.7);
}
.node-name {
  font-size: 12px;
  font-weight: 700;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
  white-space: nowrap;
}
.node-stars {
  font-size: 11px;
  color: #f5c542;
  letter-spacing: 1px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
}
.node-stars .dim {
  color: rgba(255, 255, 255, 0.35);
}
.selected-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 22px;
  border: 2px solid;
  flex-shrink: 0;
}
.selected-name {
  font-weight: 800;
}
.level-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 10px;
}
.rank {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 800;
  background: var(--n-color-embedded);
  flex-shrink: 0;
}
.rank-1 {
  background: #f5c542;
  color: #3a2a00;
}
.level-stars {
  color: #f5c542;
  font-size: 14px;
  letter-spacing: 1px;
}
.rank-2 {
  background: #cfd8e3;
  color: #2a3442;
}
.rank-3 {
  background: #d99a6c;
  color: #3a1f0a;
}
.board-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.board-meta {
  color: var(--app-text-3);
  font-size: 12px;
  white-space: nowrap;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
.quiz-content {
  font-size: 17px;
  line-height: 1.8;
  font-weight: 600;
}
.quiz-result {
  text-align: center;
  padding: 12px;
}
.result-score {
  font-size: 40px;
  font-weight: 900;
  color: rgb(var(--primary-color, 49, 108, 114));
  margin-bottom: 8px;
}
.result-stars {
  font-size: 26px;
  color: #f5c542;
  letter-spacing: 4px;
  margin-bottom: 6px;
}
/* ---- 打磨动效（纯 CSS，零外部资源）---- */
.quiz-content.is-wrong-shake {
  animation: quiz-shake 0.4s ease;
}
@keyframes quiz-shake {
  20% {
    transform: translateX(-6px);
  }
  40% {
    transform: translateX(5px);
  }
  60% {
    transform: translateX(-4px);
  }
  80% {
    transform: translateX(3px);
  }
}
.result-score.is-pop {
  animation: score-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes score-pop {
  0% {
    transform: scale(0.4);
    opacity: 0;
  }
  70% {
    transform: scale(1.15);
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
.result-stars.is-burst {
  animation: star-burst 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes star-burst {
  0% {
    transform: scale(0.3) rotate(-30deg);
    opacity: 0;
  }
  60% {
    transform: scale(1.25) rotate(6deg);
  }
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}
.star-confetti {
  position: relative;
  height: 0;
}
.confetti-dot {
  position: absolute;
  left: 50%;
  top: -18px;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: hsl(var(--hue, 40), 85%, 60%);
  animation: confetti-fly 0.9s ease-out var(--delay, 0ms) forwards;
  opacity: 0;
}
@keyframes confetti-fly {
  0% {
    transform: translate(0, 0) rotate(0deg) scale(0.6);
    opacity: 1;
  }
  100% {
    transform: translate(var(--dx, 0), var(--dy, -60px)) rotate(280deg) scale(1);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .quiz-content.is-wrong-shake,
  .result-score.is-pop,
  .result-stars.is-burst,
  .confetti-dot {
    animation: none;
  }
}
.hearts {
  letter-spacing: 1px;
}
.review-row {
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
  font-size: 13px;
  line-height: 1.7;
}

@media (max-width: 900px) {
  .island-map {
    height: 330px;
  }
  .node {
    width: 74px;
  }
  .node-icon {
    width: 42px;
    height: 42px;
    font-size: 21px;
  }
  .node-name {
    font-size: 10.5px;
  }
  .node-stars {
    font-size: 9px;
  }
}
.achievement {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  border: 1px dashed var(--n-border-color);
  border-radius: 10px;
  opacity: 0.55;
  height: 100%;
}
.achievement.done {
  opacity: 1;
  border-style: solid;
  border-color: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 45%, var(--n-border-color));
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 6%, transparent);
}
.ach-icon {
  font-size: 26px;
  flex-shrink: 0;
}
.ach-main {
  min-width: 0;
}
.ach-main b {
  font-size: 13.5px;
}
.checkin-strip {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.checkin-day {
  flex: 0 0 auto;
  width: 52px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  padding: 6px 4px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: var(--app-text-3);
}
.checkin-day.checked {
  border-color: rgb(var(--primary-color, 49, 108, 114));
  color: rgb(var(--primary-color, 49, 108, 114));
  background: color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 8%, transparent);
}
.checkin-day.today {
  box-shadow: 0 0 0 2px color-mix(in srgb, rgb(var(--primary-color, 49, 108, 114)) 25%, transparent);
}
.cd-dot {
  font-size: 14px;
  font-weight: 700;
}
.cd-week {
  font-size: 10px;
}
</style>
