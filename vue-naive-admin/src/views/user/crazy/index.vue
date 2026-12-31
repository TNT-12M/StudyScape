<template>
  <AppPage show-footer>
    <!-- ============ Boot / Resume ============ -->
    <div v-if="booting" class="cz-boot">
      <span class="cz-boot-bolt">⚡</span>
      <h2>正在准备你的挑战…</h2>
      <p>马上就能开刷，请稍候。</p>
    </div>

    <!-- ============ Landing ============ -->
    <div v-else-if="phase === 'landing'" class="crazy-landing">
      <section class="cz-hero">
        <div class="cz-hero-copy">
          <span class="cz-kicker"><i>⚡</i> CRAZY PRACTICE <em>疯狂刷题</em></span>
          <h1>疯狂刷题<br><span>一刻不停。</span></h1>
          <p>一组题，一口气刷完。答一题、判一题、看解析，让每一次落笔都有即时回响。</p>
          <div class="cz-hero-badges">
            <span><i>✓</i> 即时判分</span>
            <span><i>✓</i> 逐题解析</span>
            <span><i>✓</i> 连对记录</span>
          </div>
        </div>
        <div class="cz-hero-art" aria-hidden="true">
          <span class="cz-art-glow cz-art-glow--a" />
          <span class="cz-art-glow cz-art-glow--b" />
          <div class="cz-art-ring ring-outer" />
          <div class="cz-art-ring ring-inner" />
          <div class="cz-art-bolt">
            ⚡
          </div>
          <div class="cz-art-bubble bubble-a">
            <span>🔥</span>
            <div><small>连对</small><strong>3 题</strong></div>
          </div>
          <div class="cz-art-bubble bubble-b">
            <span>✓</span>
            <div><small>回答正确</small><strong>+5 分</strong></div>
          </div>
          <div class="cz-art-bubble bubble-c">
            <span>02:36</span>
          </div>
        </div>
      </section>

      <n-spin :show="landingLoading">
        <div class="cz-landing-grid">
          <!-- Random challenge -->
          <section class="cz-panel cz-config">
            <header class="cz-panel-head">
              <span class="cz-step">01</span>
              <div>
                <h2>随机挑战</h2>
                <p>选好方向，从精选题库随机抽一组题，马上开刷。</p>
              </div>
            </header>
            <div class="cz-config-body">
              <div class="cz-field">
                <label>学段</label>
                <div class="cz-segment">
                  <button
                    v-for="level in levelOptions"
                    :key="level.value"
                    type="button"
                    :class="{ 'is-active': form.education_level === level.value }"
                    @click="chooseLevel(level.value)"
                  >
                    {{ level.label }}
                  </button>
                </div>
              </div>
              <div class="cz-field">
                <label>科目</label>
                <n-select
                  v-model:value="form.subject"
                  :options="subjectOptions"
                  size="large"
                  :disabled="!subjectOptions.length"
                  placeholder="请选择科目"
                />
              </div>
              <div class="cz-field">
                <label>题型</label>
                <div class="cz-type-pills">
                  <button
                    v-for="option in randomTypeOptions"
                    :key="option.value"
                    type="button"
                    :class="{ 'is-active': form.qtype === option.value }"
                    @click="form.qtype = option.value"
                  >
                    {{ option.label }}
                  </button>
                </div>
              </div>
              <div class="cz-field">
                <label>题量</label>
                <div class="cz-count-pills">
                  <button
                    v-for="count in countOptions"
                    :key="count"
                    type="button"
                    :class="{ 'is-active': form.count === count }"
                    @click="form.count = count"
                  >
                    <strong>{{ count }}</strong> 题
                  </button>
                </div>
              </div>
            </div>
            <footer class="cz-config-foot">
              <button type="button" class="cz-start-btn" :disabled="starting || !form.subject" @click="startRandom">
                <span class="cz-start-bolt">⚡</span>
                <span class="cz-start-copy">
                  <strong>{{ starting ? '正在抽题…' : '开始疯狂刷题' }}</strong>
                  <small>即时判分 · 不限时 · 可随时结束</small>
                </span>
                <span class="cz-start-arrow">→</span>
              </button>
            </footer>
          </section>

          <!-- My papers -->
          <section class="cz-panel cz-my-papers">
            <header class="cz-panel-head">
              <span class="cz-step cz-step--paper">02</span>
              <div>
                <h2>刷自己的试卷</h2>
                <p>把在「自由组卷」里挑好的题，变成一组即时反馈的挑战。</p>
              </div>
            </header>
            <div v-if="papers.length" class="cz-paper-list">
              <button
                v-for="(paper, index) in papers.slice(0, 5)"
                :key="paper.id"
                type="button"
                class="cz-paper-row"
                :disabled="starting"
                @click="startPaper(paper)"
              >
                <span class="cz-paper-mark" :class="`cz-paper-mark--${index % 4}`">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></svg>
                </span>
                <span class="cz-paper-info">
                  <strong>{{ paper.name }}</strong>
                  <small>{{ paper.question_count }} 题 · {{ formatPoints(paper.total_points) }} 分 · {{ paper.duration_minutes ? `${paper.duration_minutes} 分钟` : '不限时' }}</small>
                </span>
                <span class="cz-paper-go">刷这套 <i>→</i></span>
              </button>
            </div>
            <div v-else class="cz-paper-empty">
              <div class="cz-paper-empty-icon">
                📝
              </div>
              <div>
                <strong>还没有自己的试卷</strong>
                <p>去「自由组卷」挑几道题，保存后就能在这里一键开刷。</p>
              </div>
            </div>
            <footer class="cz-paper-foot">
              <button type="button" @click="router.push('/app/free-paper')">
                {{ papers.length ? '管理我的试卷' : '去自由组卷挑题' }} <span>→</span>
              </button>
            </footer>
          </section>
        </div>

        <!-- Recent results -->
        <section v-if="recentCards.length" class="cz-recent">
          <header class="cz-recent-head">
            <div>
              <span class="cz-section-kicker">RECENT RECORDS</span>
              <h2>最近战绩</h2>
            </div>
            <button type="button" @click="router.push('/app/attempts')">
              全部学习记录 →
            </button>
          </header>
          <div class="cz-recent-grid">
            <button v-for="card in recentCards" :key="card.id" type="button" class="cz-recent-card" @click="openRecent(card.data)">
              <span class="cz-recent-ring" :style="{ '--pct': `${card.accuracy}%` }">
                <strong>{{ card.accuracy }}<small>%</small></strong>
              </span>
              <span class="cz-recent-info">
                <strong>{{ card.title }}</strong>
                <small>{{ card.dateText }} · 答对 {{ card.correct }} / {{ card.total }} · 用时 {{ formatDuration(card.seconds) }}</small>
              </span>
              <span class="cz-recent-go">查看战绩 →</span>
            </button>
          </div>
        </section>

        <div class="cz-landing-tip">
          <span>💡 小提示</span>
          遇到不会的题别停留太久，先选一个答案，解析会告诉你为什么。
        </div>
      </n-spin>
    </div>

    <!-- ============ Run ============ -->
    <div v-else-if="phase === 'run'" class="cz-run">
      <header class="cz-run-bar">
        <button type="button" class="cz-run-back" @click="confirmLeaveRun">
          <span>←</span> 返回
        </button>
        <div class="cz-run-title">
          <span class="cz-run-title-bolt">⚡</span>
          <div>
            <strong>{{ runTitle }}</strong>
            <small>疯狂刷题 · 逐题即时判分</small>
          </div>
        </div>
        <div class="cz-run-hud">
          <div class="cz-hud-item">
            <span class="cz-hud-icon">⏱</span>
            <div><small>已用时</small><b>{{ elapsedText }}</b></div>
          </div>
          <div class="cz-hud-item cz-hud-item--streak" :class="{ 'is-hot': streak > 0 }">
            <span class="cz-hud-icon">🔥</span>
            <div><small>当前连对</small><b>{{ streak }} 题</b></div>
          </div>
          <button type="button" class="cz-finish-early" :disabled="finishing" @click="confirmFinishEarly">
            {{ finishing ? '结算中…' : '结束本组' }}
          </button>
        </div>
      </header>

      <section class="cz-progress">
        <div class="cz-progress-top">
          <span>第 <b>{{ currentIndex + 1 }}</b> / {{ runQuestions.length }} 题</span>
          <span>已完成 <b>{{ completedCount }}</b> 题 · 答对 <b class="is-good">{{ correctCount }}</b> 题</span>
        </div>
        <div class="cz-progress-track">
          <i :style="{ width: `${progressPercent}%` }" />
        </div>
        <div class="cz-dots" aria-label="答题进度">
          <span
            v-for="(question, index) in runQuestions"
            :key="question.id"
            class="cz-dot"
            :class="dotClass(question, index)"
          >{{ index + 1 }}</span>
        </div>
      </section>

      <section v-if="currentQuestion" class="cz-stage">
        <article
          class="cz-question-card"
          :class="{
            'is-correct': currentReveal && currentIsCorrect,
            'is-wrong': currentReveal && currentIsWrong,
            'is-pending': Boolean(currentReveal) && needsSelfGrade,
          }"
        >
          <header class="cz-q-head">
            <div class="cz-q-meta">
              <span class="cz-q-id">Q{{ currentQuestion.id }}</span>
              <span class="cz-q-type" :class="`type--${currentQuestion.question_type}`">{{ questionTypeLabel(currentQuestion.question_type) }}</span>
              <span class="cz-q-subject">{{ currentQuestion.subject }} · {{ levelLabel(currentQuestion.education_level) }} · {{ difficultyLabel(currentQuestion.difficulty) }}</span>
            </div>
            <div class="cz-q-score">
              <strong>{{ currentScoreLabel }}</strong>
              <small v-if="currentScoreLabel !== '待自评'">分</small>
            </div>
          </header>

          <div class="cz-q-body">
            <div class="cz-q-content" v-html="renderQuestionContent(currentQuestion)" />

            <div v-if="selectableOptions.length" class="cz-options" :class="{ 'is-multiple': isMultiple }">
              <button
                v-for="option in selectableOptions"
                :key="option.value"
                type="button"
                class="cz-option"
                :class="optionClass(option.value)"
                :disabled="Boolean(currentReveal)"
                @click="toggleOption(option.value)"
              >
                <span class="cz-option-letter">{{ option.mark }}</span>
                <span v-if="option.isJudge" class="cz-option-text cz-option-judge">{{ option.label }}</span>
                <span v-else class="cz-option-text" v-html="option.html" />
                <span v-if="currentReveal && optionIsCorrect(option.value)" class="cz-option-mark is-right">✓</span>
                <span v-else-if="currentReveal && isOptionSelected(option.value)" class="cz-option-mark is-wrong">×</span>
                <span v-else-if="isMultiple" class="cz-option-checkbox" :class="{ 'is-checked': isOptionSelected(option.value) }">
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7" /></svg>
                </span>
              </button>
            </div>

            <div v-if="isFillQuestion" class="cz-input-area">
              <template v-if="currentQuestion.question_type === 'multi_fill'">
                <div v-for="(_, blankIndex) in blankCount(currentQuestion)" :key="blankIndex" class="cz-blank-row">
                  <span>第 {{ blankIndex + 1 }} 空</span>
                  <n-input
                    :value="Array.isArray(currentAnswer) ? currentAnswer[blankIndex] || '' : ''"
                    size="large"
                    :disabled="Boolean(currentReveal)"
                    :placeholder="`请输入第 ${blankIndex + 1} 空的答案`"
                    @update:value="value => updateBlank(blankIndex, value)"
                  />
                </div>
              </template>
              <n-input
                v-else-if="currentQuestion.question_type === 'short'"
                type="textarea"
                :rows="5"
                :value="typeof currentAnswer === 'string' ? currentAnswer : ''"
                :disabled="Boolean(currentReveal)"
                placeholder="在这里写下你的解答思路…"
                @update:value="updateTextAnswer"
              />
              <n-input
                v-else
                size="large"
                :value="typeof currentAnswer === 'string' ? currentAnswer : ''"
                :disabled="Boolean(currentReveal)"
                placeholder="请输入你的答案，按回车或点击「提交答案」"
                @update:value="updateTextAnswer"
                @keyup.enter="onTextEnter"
              />
            </div>
          </div>

          <!-- Feedback after checking -->
          <div v-if="currentReveal" class="cz-feedback" :class="feedbackClass">
            <div class="cz-feedback-mark">
              <template v-if="needsSelfGrade">
                ◎
              </template>
              <template v-else-if="currentIsCorrect">
                ✓
              </template>
              <template v-else>
                ×
              </template>
            </div>
            <div class="cz-feedback-main">
              <div class="cz-feedback-title">
                <strong>{{ feedbackTitle }}</strong>
                <span v-if="currentReveal.auto_correct === 1" class="cz-gain">+{{ formatPoints(currentReveal.auto_score ?? currentQuestion.points) }} 分</span>
              </div>

              <div v-if="!needsSelfGrade || currentReveal.self_correct !== null" class="cz-answer-compare">
                <div class="cz-answer-box">
                  <small>你的答案</small>
                  <span v-html="renderAnswer(currentQuestion, currentReveal.student_answer ?? currentAnswer)" />
                </div>
                <div class="cz-answer-box cz-answer-box--key">
                  <small>参考答案</small>
                  <span v-html="renderAnswer(currentQuestion, currentReveal.correct_answer)" />
                </div>
              </div>

              <div v-if="needsSelfGrade" class="cz-self-grade">
                <p>参考答案已公布，请对照你的作答如实自评：</p>
                <div class="cz-self-buttons">
                  <button type="button" class="cz-self-btn cz-self-btn--yes" :disabled="marking" @click="markCurrent(true)">
                    <span>✓</span>
                    <div><strong>我答对了</strong><small>+{{ formatPoints(currentQuestion.points) }} 分</small></div>
                  </button>
                  <button type="button" class="cz-self-btn cz-self-btn--no" :disabled="marking" @click="markCurrent(false)">
                    <span>×</span>
                    <div><strong>还需要巩固</strong><small>记入待提升</small></div>
                  </button>
                </div>
              </div>

              <div class="cz-analysis">
                <div class="cz-analysis-head">
                  <span>💡 解题思路</span>
                  <small>REFERENCE</small>
                </div>
                <div v-if="currentReveal.explanation" class="cz-analysis-body" v-html="renderRichText(currentReveal.explanation)" />
                <p v-else class="cz-analysis-empty">
                  这道题暂无解析，可以结合参考答案复盘一下。
                </p>
              </div>
            </div>
          </div>

          <footer class="cz-card-foot">
            <div class="cz-foot-hint">
              <template v-if="!currentReveal">
                <i>提示</i>
                <span v-if="isMultiple">多选题请选出所有正确选项，再提交答案。</span>
                <span v-else-if="isFillQuestion">输入答案后提交，系统会立即为你判分。</span>
                <span v-else-if="currentQuestion.question_type === 'judge'">判断下列说法是否正确，再提交答案。</span>
                <span v-else>选定答案后点击「提交答案」，马上揭晓正误与解析。</span>
              </template>
              <template v-else-if="needsSelfGrade">
                <i>提示</i><span>先完成自评，再进入下一题。</span>
              </template>
              <template v-else-if="currentIsCorrect">
                <i>状态</i><span>手感正好，继续保持！</span>
              </template>
              <template v-else>
                <i>状态</i><span>别急，看懂解析比做对更重要。</span>
              </template>
            </div>
            <button v-if="!currentReveal" type="button" class="cz-submit-btn" :disabled="!canSubmit || checking" @click="checkCurrent">
              <span>{{ checking ? '正在判分…' : '提交答案' }}</span>
              <i>↵</i>
            </button>
            <button v-else type="button" class="cz-next-btn" :disabled="!canGoNext || finishing" @click="nextQuestion">
              <span>{{ finishing ? '结算中…' : isLastQuestion ? '查看本组战绩' : '下一题' }}</span>
              <i>→</i>
            </button>
          </footer>
        </article>
      </section>
    </div>

    <!-- ============ Result ============ -->
    <div v-else class="cz-result">
      <section class="cz-result-hero" :class="resultTone">
        <span class="cz-result-glow glow-a" />
        <span class="cz-result-glow glow-b" />
        <div class="cz-result-copy">
          <span class="cz-result-kicker"><i>⚡</i> CRAZY PRACTICE · 战绩出炉</span>
          <h1>{{ resultGreeting }}</h1>
          <p>{{ resultSubline }}</p>
          <div class="cz-result-chips">
            <span>{{ resultTitle }}</span>
            <span v-if="resultAttempt.submitted_at">{{ formatDate(resultAttempt.submitted_at) }}</span>
          </div>
        </div>
        <div class="cz-result-ring" :style="{ '--pct': `${resultAccuracy}%` }">
          <div class="cz-result-ring-inner">
            <strong>{{ resultAccuracy }}<small>%</small></strong>
            <span>正确率</span>
          </div>
        </div>
      </section>

      <section class="cz-result-stats">
        <div class="cz-rstat">
          <span class="cz-rstat-icon is-green">✓</span>
          <div><small>答对题数</small><strong>{{ resultCorrect }}<em> / {{ resultTotal }} 题</em></strong></div>
        </div>
        <div class="cz-rstat">
          <span class="cz-rstat-icon is-orange">★</span>
          <div><small>本组得分</small><strong>{{ formatPoints(resultEarned) }}<em> / {{ formatPoints(resultMax) }} 分</em></strong></div>
        </div>
        <div class="cz-rstat">
          <span class="cz-rstat-icon is-blue">⏱</span>
          <div><small>刷题用时</small><strong>{{ resultTime }}</strong></div>
        </div>
        <div class="cz-rstat">
          <span class="cz-rstat-icon is-red">🔥</span>
          <div><small>最高连对</small><strong>{{ resultMaxStreak }}<em> 题</em></strong></div>
        </div>
      </section>

      <section class="cz-result-actions">
        <button type="button" class="cz-result-btn cz-result-btn--primary" :disabled="starting" @click="retrySameSet">
          <span>↻</span> {{ starting ? '正在准备…' : '再刷一组' }}
        </button>
        <button v-if="wrongIds.length" type="button" class="cz-result-btn cz-result-btn--orange" :disabled="starting" @click="practiceWrongOnly">
          <span>🎯</span> 只刷错题（{{ wrongIds.length }}）
        </button>
        <button type="button" class="cz-result-btn cz-result-btn--ghost" @click="backToLanding">
          返回疯狂刷题
        </button>
        <button type="button" class="cz-result-btn cz-result-btn--ghost" @click="router.push('/app/free-paper')">
          去自由组卷
        </button>
      </section>

      <section class="cz-review">
        <header class="cz-review-head">
          <div>
            <span class="cz-section-kicker">REVIEW</span>
            <h2>逐题回顾</h2>
            <p>把错题看透，才算真正刷完。点击题目可以展开或收起详情。</p>
          </div>
          <span class="cz-review-count">{{ resultQuestions.length }} 题</span>
        </header>

        <div v-if="resultQuestions.length" class="cz-review-list">
          <article v-for="(question, index) in resultQuestions" :key="question.id" class="cz-review-card" :class="`is-${reviewStatus(question).class}`">
            <button type="button" class="cz-review-summary" :aria-expanded="expandedReview.has(question.id)" @click="toggleReview(question.id)">
              <span class="cz-review-no">{{ index + 1 }}</span>
              <span class="cz-review-summary-main">
                <span class="cz-review-meta">
                  <em :class="`is-${reviewStatus(question).class}`">{{ reviewStatus(question).label }}</em>
                  <i>{{ questionTypeLabel(question.question_type) }}</i>
                  <i>{{ question.subject }}</i>
                </span>
                <span class="cz-review-brief">{{ plainTextSummary(question.content, 70) }}</span>
              </span>
              <span class="cz-review-score" :class="`is-${reviewStatus(question).class}`">{{ reviewScoreLabel(question) }}</span>
              <span class="cz-review-chevron" :class="{ 'is-open': expandedReview.has(question.id) }">⌄</span>
            </button>
            <div v-if="expandedReview.has(question.id)" class="cz-review-body">
              <div class="cz-review-question" v-html="renderQuestionContent(question)" />
              <div v-if="reviewHasOptions(question)" class="cz-review-options">
                <div
                  v-for="(option, optionIndex) in question.options"
                  :key="optionIndex"
                  class="cz-review-option"
                  :class="reviewOptionClass(question, letter(optionIndex))"
                >
                  <span class="cz-option-letter">{{ letter(optionIndex) }}</span>
                  <span class="cz-option-text" v-html="renderOption(option)" />
                  <span v-if="reviewOptionClass(question, letter(optionIndex)).includes('is-correct')" class="cz-review-option-tag">正确答案</span>
                  <span v-else-if="reviewOptionClass(question, letter(optionIndex)).includes('is-wrong')" class="cz-review-option-tag">你的选择</span>
                </div>
              </div>
              <div class="cz-answer-compare cz-review-compare">
                <div class="cz-answer-box">
                  <small>你的答案</small>
                  <span v-if="answerEmpty(question)" class="is-empty">未作答</span>
                  <span v-else v-html="renderAnswer(question, question.student_answer)" />
                </div>
                <div class="cz-answer-box cz-answer-box--key">
                  <small>参考答案</small>
                  <span v-html="renderAnswer(question, question.correct_answer)" />
                </div>
              </div>
              <div class="cz-analysis cz-review-analysis">
                <div class="cz-analysis-head">
                  <span>💡 解题思路</span>
                  <small>REFERENCE</small>
                </div>
                <div v-if="question.explanation" class="cz-analysis-body" v-html="renderRichText(question.explanation)" />
                <p v-else class="cz-analysis-empty">
                  这道题暂无解析，可以结合参考答案复盘一下。
                </p>
              </div>
            </div>
          </article>
        </div>
        <n-empty v-else description="暂无题目回顾" />
      </section>
    </div>
  </AppPage>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { phpExamApi, phpFreePaperApi, phpPracticeApi, phpQuestionsApi } from '@/api/php-modules'
import { useSessionStore } from '@/store'
import {
  answerIsFilled,
  blankCount,
  formatDate,
  isMultipleQuestion,
  normalizeAnswer,
  parseDbDate,
  plainTextSummary,
  questionTypeLabel,
  renderAnswer,
  renderOption,
  renderQuestionContent,
  renderRichText,
} from '@/views/user/components/question-utils'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const message = window.$message
const dialog = window.$dialog

const phase = ref('landing')
const booting = ref(false)
const starting = ref(false)
const landingLoading = ref(false)

const levelOptions = [
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]
const randomTypeOptions = [
  { label: '全部题型', value: '' },
  { label: '单选题', value: 'single' },
  { label: '多选题', value: 'multiple' },
  { label: '判断题', value: 'judge' },
  { label: '填空题', value: 'fill' },
  { label: '多空填空', value: 'multi_fill' },
  { label: '简答题', value: 'short' },
]
const countOptions = [5, 10, 15, 20]

/* ---------------- Landing ---------------- */
const form = reactive({
  education_level: session.defaultEducationLevel || 'junior',
  subject: '',
  qtype: '',
  count: 10,
})
const subjects = ref([])
const papers = ref([])
const recentResults = ref([])
const subjectOptions = computed(() => subjects.value.map(subject => ({ label: subject, value: subject })))

async function fetchSubjects() {
  try {
    const result = await phpQuestionsApi.subjects({ education_level: form.education_level })
    subjects.value = result.data?.subjects || []
    if (!subjects.value.includes(form.subject)) {
      form.subject = subjects.value.includes('数学') ? '数学' : (subjects.value[0] || '')
    }
  }
  catch (error) {
    subjects.value = []
    form.subject = ''
    message?.error(error.message || '科目加载失败')
  }
}
async function chooseLevel(level) {
  if (form.education_level === level)
    return
  form.education_level = level
  form.subject = ''
  await fetchSubjects()
}

async function loadLanding() {
  landingLoading.value = true
  try {
    const [papersResult, attemptsResult] = await Promise.all([
      phpFreePaperApi.mine(),
      phpExamApi.mine().catch(() => ({ data: { attempts: [] } })),
      fetchSubjects(),
    ])
    papers.value = papersResult.data?.papers || []
    const recent = (attemptsResult.data?.attempts || [])
      .filter(attempt => attempt.practice_mode === 'crazy' && attempt.status === 'submitted')
      .slice(0, 3)
    const enriched = await Promise.all(recent.map(async (attempt) => {
      try {
        return (await phpPracticeApi.result(attempt.id)).data || null
      }
      catch {
        return null
      }
    }))
    recentResults.value = enriched.filter(Boolean)
  }
  catch (error) {
    message?.error(error.message || '刷题首页加载失败')
  }
  finally {
    landingLoading.value = false
  }
}

const recentCards = computed(() => recentResults.value.map((data) => {
  const summary = data.summary || {}
  const total = Number(summary.total_count || data.questions?.length || 0)
  const correct = Number(summary.auto_correct_count || 0) + Number(summary.correct_count || 0)
  const accuracy = total ? Math.round(correct / total * 100) : 0
  const attempt = data.attempt || {}
  const start = parseDbDate(attempt.started_at).getTime()
  const end = parseDbDate(attempt.submitted_at).getTime()
  const seconds = Number.isFinite(end - start) ? Math.max(0, Math.round((end - start) / 1000)) : 0
  const date = parseDbDate(attempt.submitted_at)
  const dateText = Number.isNaN(date.getTime())
    ? ''
    : `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return {
    id: attempt.id,
    data,
    total,
    correct,
    accuracy,
    seconds,
    dateText,
    title: data.title || attempt.title || '疯狂刷题',
  }
}))

function openRecent(data) {
  setResultData(data)
}

/* ---------------- Start / Resume ---------------- */
const attemptId = ref(null)
async function startCrazyRequest(payload) {
  if (starting.value)
    return
  starting.value = true
  try {
    const result = await phpFreePaperApi.crazyStart(payload)
    enterRun(result.data || {})
    syncAttemptUrl(attemptId.value)
  }
  catch (error) {
    message?.error(error.message || '开始疯狂刷题失败')
  }
  finally {
    starting.value = false
  }
}
function startRandom() {
  if (!form.subject)
    return message?.warning('请先选择科目')
  startCrazyRequest({
    mode: 'random',
    education_level: form.education_level,
    subject: form.subject,
    qtype: form.qtype || undefined,
    count: form.count,
  })
}
function startPaper(paper) {
  startCrazyRequest({ paper_id: paper.id })
}
function syncAttemptUrl(aid) {
  try {
    const href = router.resolve({ path: '/app/crazy', query: { attempt_id: aid } }).href
    window.history.replaceState(window.history.state, '', href)
  }
  catch {}
}
function clearAttemptUrl() {
  try {
    const href = router.resolve({ path: '/app/crazy' }).href
    window.history.replaceState(window.history.state, '', href)
  }
  catch {}
}
function scrollPageTop() {
  nextTick(() => {
    document.querySelector('.user-content .cus-scroll')?.scrollTo({ top: 0 })
  })
}

/* ---------------- Run state ---------------- */
const runTitle = ref('疯狂刷题')
const runStartedAt = ref('')
const runQuestions = ref([])
const answers = ref({})
const revealed = ref({})
const currentIndex = ref(0)
const checking = ref(false)
const marking = ref(false)
const finishing = ref(false)
const elapsedSeconds = ref(0)
let ticker = null

const currentQuestion = computed(() => runQuestions.value[currentIndex.value] || null)
const currentAnswer = computed(() => {
  const question = currentQuestion.value
  if (!question)
    return ''
  return normalizeAnswer(question, answers.value[question.id])
})
const currentReveal = computed(() => {
  const question = currentQuestion.value
  return question ? revealed.value[question.id] || null : null
})
const isMultiple = computed(() => Boolean(currentQuestion.value) && (isMultipleQuestion(currentQuestion.value) || currentQuestion.value.question_type === 'multiple'))
const isFillQuestion = computed(() => Boolean(currentQuestion.value) && ['fill', 'multi_fill', 'short'].includes(currentQuestion.value.question_type))
const isLastQuestion = computed(() => currentIndex.value >= runQuestions.value.length - 1)
const completedCount = computed(() => runQuestions.value.filter(question => Boolean(revealed.value[question.id])).length)
const correctCount = computed(() => Object.values(revealed.value).filter(reveal => revealIsCorrect(reveal)).length)
const progressPercent = computed(() => {
  const total = runQuestions.value.length
  return total ? Math.round(completedCount.value / total * 100) : 0
})
const streak = computed(() => {
  let count = 0
  for (const question of runQuestions.value) {
    const reveal = revealed.value[question.id]
    if (!reveal)
      break
    if (revealIsCorrect(reveal))
      count++
    else count = 0
  }
  return count
})
const elapsedText = computed(() => formatDuration(elapsedSeconds.value))
const canSubmit = computed(() => {
  const question = currentQuestion.value
  if (!question || currentReveal.value)
    return false
  return answerIsFilled(question, { [question.id]: currentAnswer.value })
})
const needsSelfGrade = computed(() => {
  const reveal = currentReveal.value
  if (!reveal)
    return false
  if (reveal.self_correct !== null && reveal.self_correct !== undefined)
    return false
  return reveal.needs_self_grade === true || (reveal.auto_correct === null && reveal.auto_score === null)
})
const currentIsCorrect = computed(() => revealIsCorrect(currentReveal.value))
const currentIsWrong = computed(() => Boolean(currentReveal.value) && !needsSelfGrade.value && !currentIsCorrect.value)
const canGoNext = computed(() => Boolean(currentReveal.value) && !needsSelfGrade.value)
const currentScoreLabel = computed(() => {
  if (!currentReveal.value)
    return formatPoints(currentQuestion.value?.points)
  if (needsSelfGrade.value)
    return '待自评'
  if (currentIsCorrect.value) {
    const reveal = currentReveal.value
    const score = reveal.auto_correct === 1 ? reveal.auto_score : reveal.self_score
    return `+${formatPoints(score ?? currentQuestion.value?.points)}`
  }
  return '+0'
})
const convertCorrectSet = computed(() => {
  if (!currentReveal.value || !currentQuestion.value)
    return new Set()
  return parseCorrectSet(currentQuestion.value.question_type, currentReveal.value.correct_answer)
})
const selectableOptions = computed(() => {
  const question = currentQuestion.value
  if (!question)
    return []
  if (question.question_type === 'judge') {
    return [
      { value: 'T', mark: '✓', isJudge: true, label: '说法正确' },
      { value: 'F', mark: '×', isJudge: true, label: '说法错误' },
    ]
  }
  if (['single', 'multiple', 'multi'].includes(question.question_type) && Array.isArray(question.options)) {
    return question.options.map((option, index) => ({
      value: letter(index),
      mark: letter(index),
      isJudge: false,
      html: renderOption(option),
    }))
  }
  return []
})
const feedbackClass = computed(() => {
  if (needsSelfGrade.value)
    return 'is-pending'
  return currentIsCorrect.value ? 'is-correct' : 'is-wrong'
})
const feedbackTitle = computed(() => {
  if (needsSelfGrade.value)
    return '参考答案已公布，请完成自评'
  if (currentReveal.value?.auto_correct === null)
    return currentReveal.value?.self_correct === 1 ? '自评：已经掌握' : '自评：还需要巩固'
  return currentIsCorrect.value ? '回答正确！' : '这题没答对，看看解析吧'
})

function letter(index) {
  return String.fromCharCode(65 + index)
}
function formatPoints(value) {
  const number = Number(value)
  if (!Number.isFinite(number))
    return '0'
  return Number.isInteger(number) ? String(number) : number.toFixed(1)
}
function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0)
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
function levelLabel(value) {
  return value === 'junior' ? '初中' : value === 'senior' ? '高中' : '通用'
}
function difficultyLabel(value) {
  const map = { 1: '入门', 2: '基础', 3: '进阶', 4: '拔高', 5: '挑战' }
  return map[Number(value)] || '基础'
}
function revealIsCorrect(reveal) {
  return Boolean(reveal) && (reveal.auto_correct === 1 || reveal.self_correct === 1)
}
function parseCorrectSet(type, raw) {
  const set = new Set()
  if (raw === null || raw === undefined)
    return set
  let value = raw
  if (typeof raw === 'string' && /^\s*\[/.test(raw)) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed))
        value = parsed
    }
    catch {}
  }
  if (Array.isArray(value)) {
    value.forEach((item) => {
      const text = String(item ?? '').trim().toUpperCase()
      if (text)
        set.add(text)
    })
    return set
  }
  const text = String(value).trim()
  if (!text)
    return set
  if (['multiple', 'multi'].includes(type)) {
    if (/^[A-Z]+$/i.test(text) && text.length > 1) {
      text.toUpperCase().split('').forEach(item => set.add(item))
      return set
    }
    text.replace(/[[\]"]/g, '').split(/[,，、\s]+/).filter(Boolean).forEach(item => set.add(item.toUpperCase()))
    return set
  }
  if (['single', 'judge'].includes(type)) {
    text.toUpperCase().split('').filter(item => /[A-Z]/.test(item)).forEach(item => set.add(item))
    return set
  }
  set.add(text.toUpperCase())
  return set
}

/* ---------------- Run actions ---------------- */
const result = ref(null)
function enterRun(data) {
  if (!data?.attempt_id || !Array.isArray(data.questions) || !data.questions.length) {
    throw new Error('未获取到题目，请稍后重试')
  }
  attemptId.value = data.attempt_id
  runTitle.value = data.title || data.attempt?.title || '疯狂刷题'
  runStartedAt.value = data.attempt?.started_at || ''
  runQuestions.value = data.questions.map(question => ({ ...question }))
  answers.value = {}
  revealed.value = {}
  currentIndex.value = 0
  result.value = null
  phase.value = 'run'
  startTicker()
  scrollPageTop()
}
function hydrateRun(data) {
  attemptId.value = data.attempt?.id || attemptId.value
  runTitle.value = data.title || data.attempt?.title || '疯狂刷题'
  runStartedAt.value = data.attempt?.started_at || ''
  runQuestions.value = (data.questions || []).map(question => ({ ...question }))
  const nextAnswers = {}
  const nextRevealed = {}
  runQuestions.value.forEach((question) => {
    if (!question.judged)
      return
    nextAnswers[question.id] = normalizeAnswer(question, question.student_answer)
    nextRevealed[question.id] = {
      question_id: question.id,
      student_answer: question.student_answer,
      auto_correct: question.auto_correct ?? null,
      auto_score: question.auto_score ?? null,
      self_correct: question.self_correct ?? null,
      self_score: question.self_score ?? null,
      correct_answer: question.correct_answer ?? '',
      explanation: question.explanation ?? '',
      judged_at: question.judged_at ?? '',
      needs_self_grade: question.auto_correct === null && question.self_correct === null,
    }
  })
  answers.value = nextAnswers
  revealed.value = nextRevealed
  const firstUnjudged = runQuestions.value.findIndex(question => !nextRevealed[question.id])
  currentIndex.value = firstUnjudged >= 0 ? firstUnjudged : Math.max(0, runQuestions.value.length - 1)
  result.value = null
  phase.value = 'run'
  startTicker()
  scrollPageTop()
}

function setAnswer(value) {
  const question = currentQuestion.value
  if (!question || currentReveal.value)
    return
  answers.value = { ...answers.value, [question.id]: value }
}
function toggleOption(value) {
  if (currentReveal.value)
    return
  if (isMultiple.value) {
    const current = Array.isArray(currentAnswer.value) ? [...currentAnswer.value] : []
    const index = current.indexOf(value)
    if (index >= 0)
      current.splice(index, 1)
    else current.push(value)
    setAnswer(current.sort())
  }
  else {
    setAnswer(value)
  }
}
function isOptionSelected(value) {
  const answer = currentAnswer.value
  if (Array.isArray(answer))
    return answer.includes(value)
  return answer === value
}
function optionIsCorrect(value) {
  return convertCorrectSet.value.has(String(value).toUpperCase())
}
function optionClass(value) {
  const classes = []
  if (!currentReveal.value && isOptionSelected(value))
    classes.push('is-selected')
  if (currentReveal.value) {
    if (optionIsCorrect(value))
      classes.push('is-correct')
    else if (isOptionSelected(value))
      classes.push('is-wrong')
  }
  return classes
}
function updateBlank(index, value) {
  const question = currentQuestion.value
  if (!question)
    return
  const values = Array.isArray(currentAnswer.value) ? [...currentAnswer.value] : Array.from({ length: blankCount(question) }).fill('')
  values[index] = value
  setAnswer(values)
}
function updateTextAnswer(value) {
  setAnswer(value)
}
function onTextEnter(event) {
  if (currentReveal.value) {
    if (canGoNext.value && !finishing.value)
      nextQuestion()
    return
  }
  if (currentQuestion.value?.question_type === 'fill' && canSubmit.value && !checking.value)
    checkCurrent()
  else if (event)
    event.preventDefault?.()
}

async function checkCurrent() {
  const question = currentQuestion.value
  if (!question || currentReveal.value || checking.value || !attemptId.value)
    return
  if (!canSubmit.value)
    return message?.warning('请先作答，再提交答案')
  checking.value = true
  try {
    const answer = currentAnswer.value
    const result = await phpFreePaperApi.crazyCheck({
      attempt_id: attemptId.value,
      question_id: question.id,
      student_answer: Array.isArray(answer) ? answer : String(answer ?? ''),
    })
    revealed.value = { ...revealed.value, [question.id]: { ...(result.data || {}) } }
  }
  catch (error) {
    message?.error(error.message || '提交答案失败')
  }
  finally {
    checking.value = false
  }
}

async function markCurrent(correct) {
  const question = currentQuestion.value
  if (!question || !currentReveal.value || marking.value)
    return
  marking.value = true
  try {
    const result = await phpFreePaperApi.crazyMark({
      attempt_id: attemptId.value,
      question_id: question.id,
      correct: correct ? 1 : 0,
    })
    revealed.value = {
      ...revealed.value,
      [question.id]: {
        ...revealed.value[question.id],
        ...(result.data || {}),
        needs_self_grade: false,
      },
    }
    message?.success(correct ? '已标记为掌握，继续加油！' : '已标记为待巩固，看懂解析也是进步')
  }
  catch (error) {
    message?.error(error.message || '保存自评失败')
  }
  finally {
    marking.value = false
  }
}

async function finishSession() {
  if (finishing.value || !attemptId.value)
    return false
  finishing.value = true
  try {
    const result = await phpFreePaperApi.crazyFinish(attemptId.value)
    setResultData(result.data || {})
    return true
  }
  catch (error) {
    message?.error(error.message || '结算失败')
    return false
  }
  finally {
    finishing.value = false
  }
}
function nextQuestion() {
  if (!currentReveal.value)
    return
  if (needsSelfGrade.value)
    return message?.warning('请先完成本题自评，再继续')
  if (currentIndex.value < runQuestions.value.length - 1) {
    let next = currentIndex.value + 1
    while (next < runQuestions.value.length - 1 && revealed.value[runQuestions.value[next].id]) next++
    currentIndex.value = next
    scrollPageTop()
    return
  }
  finishSession()
}
function confirmFinishEarly() {
  if (finishing.value)
    return
  if (completedCount.value >= runQuestions.value.length)
    return finishSession()
  const remaining = runQuestions.value.length - completedCount.value
  dialog?.warning({
    title: '结束本组练习',
    content: `还有 ${remaining} 道题没有完成，结束后未作答的题目将按未答计分。确定要现在结束吗？`,
    positiveText: '结束并查看战绩',
    negativeText: '继续作答',
    onPositiveClick: async () => finishSession(),
  })
}
function confirmLeaveRun() {
  if (finishing.value)
    return
  dialog?.warning({
    title: '退出本组练习？',
    content: '已提交的题目会保留在学习记录里，之后可以从「我的作答」继续完成。',
    positiveText: '退出',
    negativeText: '继续刷题',
    onPositiveClick: () => {
      stopTicker()
      clearAttemptUrl()
      phase.value = 'landing'
      loadLanding()
      scrollPageTop()
    },
  })
}

function dotClass(question, index) {
  const reveal = revealed.value[question.id]
  if (!reveal)
    return index === currentIndex.value ? 'is-current' : 'is-todo'
  if (needsSelfGradeFor(reveal))
    return 'is-pending'
  return revealIsCorrect(reveal) ? 'is-right' : 'is-wrong'
}
function needsSelfGradeFor(reveal) {
  if (!reveal)
    return false
  if (reveal.self_correct !== null && reveal.self_correct !== undefined)
    return false
  return reveal.needs_self_grade === true || (reveal.auto_correct === null && reveal.auto_score === null)
}
function startTicker() {
  stopTicker()
  updateElapsed()
  ticker = window.setInterval(updateElapsed, 1000)
}
function stopTicker() {
  if (ticker) {
    window.clearInterval(ticker)
    ticker = null
  }
}
function updateElapsed() {
  const start = parseDbDate(runStartedAt.value).getTime()
  elapsedSeconds.value = Number.isFinite(start) ? Math.max(0, Math.floor((Date.now() - start) / 1000)) : 0
}

/* ---------------- Result ---------------- */
const expandedReview = ref(new Set())
const resultAttempt = computed(() => result.value?.attempt || {})
const resultQuestions = computed(() => result.value?.questions || [])
const resultSummary = computed(() => result.value?.summary || {})
const resultCorrect = computed(() => Number(resultSummary.value.auto_correct_count || 0) + Number(resultSummary.value.correct_count || 0))
const resultTotal = computed(() => Number(resultSummary.value.total_count || resultQuestions.value.length || 0))
const resultEarned = computed(() => Number(resultSummary.value.auto_score_total || 0) + Number(resultSummary.value.self_score_total || 0))
const resultMax = computed(() => Number(resultSummary.value.max_possible || 0))
const resultAccuracy = computed(() => resultTotal.value ? Math.round(resultCorrect.value / resultTotal.value * 100) : 0)
const resultTitle = computed(() => result.value?.title || resultAttempt.value.title || runTitle.value || '疯狂刷题')
const resultTime = computed(() => {
  const start = parseDbDate(resultAttempt.value.started_at).getTime()
  const end = parseDbDate(resultAttempt.value.submitted_at).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end))
    return formatDuration(elapsedSeconds.value)
  return formatDuration(Math.max(0, Math.round((end - start) / 1000)))
})
const resultMaxStreak = computed(() => {
  let best = 0
  let current = 0
  resultQuestions.value.forEach((question) => {
    if (questionIsCorrect(question) === true) {
      current++
      best = Math.max(best, current)
    }
    else {
      current = 0
    }
  })
  return best
})
const wrongIds = computed(() => resultQuestions.value.filter(question => questionIsCorrect(question) === false).map(question => question.id))
const resultTone = computed(() => {
  if (resultAccuracy.value >= 80)
    return 'is-fire'
  if (resultAccuracy.value >= 60)
    return 'is-good'
  return 'is-calm'
})
const resultGreeting = computed(() => {
  if (resultAccuracy.value === 100)
    return '全部答对，太强了！'
  if (resultAccuracy.value >= 80)
    return '状态火热，继续保持！'
  if (resultAccuracy.value >= 60)
    return '稳步提升，越来越稳！'
  return '越练越勇，查漏补缺！'
})
const resultSubline = computed(() => {
  const wrong = resultQuestions.value.length - resultCorrect.value
  if (wrong === 0)
    return `本组 ${resultTotal.value} 题全部答对，最高连对 ${resultMaxStreak.value} 题。给自己点个赞！`
  return `本组答对 ${resultCorrect.value} 题，最高连对 ${resultMaxStreak.value} 题。把错题再过一遍，下次一定会更稳。`
})

function questionIsCorrect(question) {
  if (question.auto_correct === 1 || question.self_correct === 1)
    return true
  if (question.auto_correct === 0 || question.self_correct === 0)
    return false
  return null
}
function setResultData(data) {
  if (!data)
    return
  stopTicker()
  result.value = data
  const wrongSet = new Set((data.questions || []).filter(question => questionIsCorrect(question) !== true).map(question => question.id))
  expandedReview.value = wrongSet
  if (data.title || data.attempt?.title)
    runTitle.value = data.title || data.attempt?.title
  phase.value = 'result'
  scrollPageTop()
}
function showResultById(aid) {
  return phpPracticeApi.result(aid).then((response) => {
    setResultData(response.data || {})
  })
}
function toggleReview(id) {
  const next = new Set(expandedReview.value)
  if (next.has(id))
    next.delete(id)
  else next.add(id)
  expandedReview.value = next
}
function reviewStatus(question) {
  const correct = questionIsCorrect(question)
  if (correct === true)
    return { label: '答对', class: 'right' }
  if (correct === false)
    return { label: '答错', class: 'wrong' }
  return { label: '待自评', class: 'pending' }
}
function pointsOfQuestion(question) {
  return Number(question.max_points ?? question.points ?? 1)
}
function reviewScoreLabel(question) {
  const status = reviewStatus(question)
  if (status.class === 'right')
    return `+${formatPoints(pointsOfQuestion(question))} 分`
  if (status.class === 'wrong')
    return '0 分'
  return '待自评'
}
function reviewHasOptions(question) {
  return Array.isArray(question.options) && question.options.length > 0 && !['judge', 'fill'].includes(question.question_type)
}
function reviewSelected(question, value) {
  const answer = normalizeAnswer(question, question.student_answer)
  if (Array.isArray(answer))
    return answer.some(item => String(item ?? '').toUpperCase() === value)
  return String(answer ?? '').toUpperCase() === value
}
function reviewOptionClass(question, value) {
  const selected = reviewSelected(question, value)
  const correct = parseCorrectSet(question.question_type, question.correct_answer).has(value)
  if (correct)
    return 'is-correct'
  if (selected)
    return 'is-wrong'
  return ''
}
function answerEmpty(question) {
  const value = question.student_answer
  if (Array.isArray(value))
    return !value.some(item => String(item ?? '').trim() !== '')
  return value === null || value === undefined || String(value).trim() === ''
}

async function retrySameSet() {
  if (!resultQuestions.value.length)
    return
  await startCrazyRequest({
    question_ids: resultQuestions.value.map(question => question.id),
    title: `再战 · ${resultTitle.value}`,
  })
}
async function practiceWrongOnly() {
  if (!wrongIds.value.length)
    return message?.info('本组没有错题，全部答对啦！')
  await startCrazyRequest({
    question_ids: wrongIds.value,
    title: `错题重练 · ${resultTitle.value}`,
  })
}
function backToLanding() {
  stopTicker()
  clearAttemptUrl()
  result.value = null
  phase.value = 'landing'
  loadLanding()
  scrollPageTop()
}

/* ---------------- Resume / lifecycle ---------------- */
async function resumeCrazy(aid) {
  try {
    const response = await phpFreePaperApi.crazyGet(aid)
    const data = response.data || {}
    if (data.attempt?.status === 'submitted') {
      await showResultById(aid)
    }
    else {
      hydrateRun(data)
    }
  }
  catch (error) {
    message?.error(error.message || '恢复刷题记录失败')
    clearAttemptUrl()
    phase.value = 'landing'
    await loadLanding()
  }
}

async function onKeydown(event) {
  if (phase.value !== 'run' || !currentQuestion.value)
    return
  if (event.ctrlKey || event.metaKey || event.altKey)
    return
  const target = event.target
  const tag = target?.tagName
  const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable
  if (isEditable) {
    if (event.key === 'Enter' && !event.shiftKey && currentQuestion.value.question_type === 'fill') {
      if (currentReveal.value && canGoNext.value) {
        event.preventDefault()
        nextQuestion()
      }
      else if (!currentReveal.value && canSubmit.value && !checking.value) {
        event.preventDefault()
        checkCurrent()
      }
    }
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    if (!currentReveal.value && canSubmit.value && !checking.value)
      checkCurrent()
    else if (currentReveal.value && canGoNext.value && !finishing.value)
      nextQuestion()
    return
  }
  if (!currentReveal.value && /^[a-f]$/i.test(event.key)) {
    const value = event.key.toUpperCase()
    if (selectableOptions.value.some(option => option.value === value)) {
      event.preventDefault()
      toggleOption(value)
    }
  }
  else if (!currentReveal.value && currentQuestion.value.question_type === 'judge') {
    if (event.key === '1')
      toggleOption('T')
    if (event.key === '2')
      toggleOption('F')
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  const attemptQuery = Number(route.query.attempt_id || 0)
  const paperQuery = Number(route.query.paper_id || 0)
  if (attemptQuery || paperQuery) {
    booting.value = true
    try {
      if (attemptQuery) {
        await resumeCrazy(attemptQuery)
      }
      else if (paperQuery) {
        await startCrazyRequest({ paper_id: paperQuery })
        if (phase.value === 'run')
          syncAttemptUrl(attemptId.value)
        else await loadLanding()
      }
    }
    finally {
      booting.value = false
    }
    return
  }
  await loadLanding()
})
onUnmounted(() => {
  stopTicker()
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.crazy-landing,
.cz-run,
.cz-result {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: var(--fp-text, #1f2937);
}
.cz-boot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 420px;
  text-align: center;
}
.cz-boot-bolt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  margin-bottom: 15px;
  font-size: 38px;
  background: linear-gradient(135deg, #fff7ed, #ffedd5);
  border: 1px solid #fed7aa;
  border-radius: 24px;
  box-shadow: 0 12px 28px rgba(249, 115, 22, 0.14);
  animation: cz-pulse 1.4s ease-in-out infinite;
}
.cz-boot h2 {
  margin: 0 0 5px;
  font-size: 19px;
  font-weight: 750;
}
.cz-boot p {
  margin: 0;
  font-size: 12px;
  color: var(--fp-text-3, #6b7280);
}

/* ================= Hero ================= */
.cz-hero {
  position: relative;
  display: flex;
  align-items: stretch;
  min-height: 294px;
  overflow: hidden;
  color: #fff;
  background:
    radial-gradient(circle at 82% 18%, rgba(251, 146, 60, 0.52), transparent 34%),
    radial-gradient(circle at 12% 112%, rgba(168, 85, 247, 0.38), transparent 36%),
    linear-gradient(120deg, #171436 0%, #2e1a56 45%, #6b2418 100%);
  border-radius: 24px;
  box-shadow: 0 18px 44px rgba(38, 18, 70, 0.24);
}
.cz-hero::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  background-image: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px);
  background-size: 24px 24px;
  opacity: 0.4;
  mask-image: linear-gradient(90deg, transparent 25%, #000 100%);
}
.cz-hero-copy {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 32px 24px 30px 38px;
}
.cz-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px 5px 8px;
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.12em;
  color: #fde68a;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(253, 230, 138, 0.22);
  border-radius: 99px;
  backdrop-filter: blur(8px);
}
.cz-kicker i {
  font-size: 13px;
  font-style: normal;
}
.cz-kicker em {
  font-size: 10.5px;
  font-style: normal;
  letter-spacing: 0.06em;
  opacity: 0.7;
}
.cz-hero h1 {
  margin: 15px 0 9px;
  font-size: clamp(30px, 3.6vw, 43px);
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: 0.02em;
}
.cz-hero h1 span {
  color: transparent;
  background: linear-gradient(90deg, #fbbf24, #fb923c 60%, #fde68a);
  background-clip: text;
  -webkit-background-clip: text;
}
.cz-hero p {
  max-width: 510px;
  margin: 0;
  font-size: 13px;
  line-height: 1.85;
  color: rgba(255, 237, 213, 0.8);
}
.cz-hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 18px;
}
.cz-hero-badges span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 11px;
  color: #fef3c7;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
}
.cz-hero-badges i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  font-size: 9px;
  font-style: normal;
  font-weight: 700;
  color: #431407;
  background: #fbbf24;
  border-radius: 50%;
}
.cz-hero-art {
  position: relative;
  flex: 0 0 38%;
  min-width: 290px;
  overflow: hidden;
}
.cz-art-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(2px);
}
.cz-art-glow--a {
  top: 8px;
  right: 36px;
  width: 240px;
  height: 240px;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.35), transparent 64%);
}
.cz-art-glow--b {
  right: 180px;
  bottom: -30px;
  width: 170px;
  height: 170px;
  background: radial-gradient(circle, rgba(192, 132, 252, 0.3), transparent 65%);
}
.cz-art-ring {
  position: absolute;
  top: 50%;
  right: 48px;
  border-radius: 50%;
  transform: translateY(-50%);
}
.ring-outer {
  width: 226px;
  height: 226px;
  border: 1px dashed rgba(253, 230, 138, 0.3);
  animation: cz-rotate 26s linear infinite;
}
.ring-inner {
  width: 166px;
  height: 166px;
  right: 78px;
  border: 1px solid rgba(251, 191, 36, 0.22);
  box-shadow:
    0 0 0 16px rgba(251, 191, 36, 0.04),
    0 0 0 42px rgba(251, 191, 36, 0.025);
}
.cz-art-bolt {
  position: absolute;
  top: 50%;
  right: 86px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 150px;
  height: 150px;
  font-size: 78px;
  line-height: 1;
  background: linear-gradient(145deg, #fb923c, #f59e0b);
  border: 2px solid rgba(255, 255, 255, 0.24);
  border-radius: 44px;
  box-shadow:
    0 22px 46px rgba(120, 53, 15, 0.45),
    inset 0 2px 0 rgba(255, 255, 255, 0.32);
  transform: translateY(-50%) rotate(-7deg);
  animation: cz-float 3.8s ease-in-out infinite;
  text-shadow: 0 4px 0 rgba(124, 45, 18, 0.25);
}
.cz-art-bubble {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 11px;
  color: #fff7ed;
  background: rgba(44, 22, 66, 0.7);
  border: 1px solid rgba(255, 237, 213, 0.2);
  border-radius: 12px;
  box-shadow: 0 10px 24px rgba(20, 10, 36, 0.32);
  backdrop-filter: blur(10px);
  animation: cz-float 4.2s ease-in-out infinite;
}
.bubble-a {
  top: 38px;
  right: 26px;
  animation-delay: -1.2s;
}
.bubble-b {
  right: 36px;
  bottom: 32px;
  animation-delay: -2.4s;
}
.bubble-c {
  left: 14px;
  top: 42px;
  padding: 7px 11px;
  font-size: 12px;
  font-weight: 700;
  color: #fde68a;
  animation-delay: -0.5s;
}
.cz-art-bubble > span:first-child {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  font-size: 14px;
  background: rgba(251, 146, 60, 0.24);
  border-radius: 8px;
}
.cz-art-bubble > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.cz-art-bubble small {
  font-size: 8.5px;
  color: rgba(255, 237, 213, 0.65);
}
.cz-art-bubble strong {
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

/* ================= Landing grid ================= */
.cz-landing-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  gap: 16px;
  margin-top: 18px;
}
.cz-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.09);
  border-radius: 19px;
  box-shadow: 0 6px 20px rgba(15, 76, 82, 0.05);
}
.cz-panel-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 17px 18px 10px;
}
.cz-step {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  font-size: 12px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #f97316, #f59e0b);
  border-radius: 11px;
  box-shadow: 0 5px 12px rgba(249, 115, 22, 0.22);
}
.cz-step--paper {
  background: linear-gradient(135deg, #0f766e, #14b8a6);
  box-shadow: 0 5px 12px rgba(20, 184, 166, 0.2);
}
.cz-panel-head h2 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 750;
}
.cz-panel-head p {
  margin: 3px 0 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--fp-text-3, #6b7280);
}
.cz-config-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 5px 18px 15px;
}
.cz-field {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.cz-field > label {
  flex: 0 0 34px;
  padding-top: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--fp-text-2, #4b5563);
}
.cz-field > :not(label) {
  flex: 1;
  min-width: 0;
}
.cz-segment {
  display: inline-flex;
  gap: 3px;
  padding: 3px;
  background: var(--fp-surface-2, #f3f4f6);
  border-radius: 10px;
}
.cz-segment button {
  flex: 1;
  padding: 6px 17px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.cz-segment button.is-active {
  font-weight: 650;
  color: #9a3412;
  background: #fff;
  box-shadow: 0 2px 7px rgba(15, 23, 42, 0.08);
}
.cz-type-pills,
.cz-count-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cz-type-pills button {
  padding: 6px 11px;
  font: inherit;
  font-size: 11.5px;
  color: var(--fp-text-2, #4b5563);
  background: var(--fp-surface-2, #f3f4f6);
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.cz-type-pills button:hover {
  color: #c2410c;
  background: #fff7ed;
}
.cz-type-pills button.is-active {
  font-weight: 650;
  color: #c2410c;
  background: #fff7ed;
  border-color: #fdba74;
}
.cz-count-pills button {
  padding: 6px 10px;
  font: inherit;
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
  background: var(--fp-surface-2, #f3f4f6);
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
}
.cz-count-pills button strong {
  font-size: 13px;
  font-weight: 750;
}
.cz-count-pills button.is-active {
  color: #c2410c;
  background: #fff7ed;
  border-color: #fdba74;
}
.cz-count-pills button.is-active strong {
  color: #ea580c;
}
.cz-config-foot {
  margin-top: auto;
  padding: 0 18px 17px;
}
.cz-start-btn {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 11px 14px;
  font: inherit;
  color: #fff;
  text-align: left;
  background: linear-gradient(120deg, #ea580c, #f97316 55%, #f59e0b);
  border: none;
  border-radius: 13px;
  cursor: pointer;
  box-shadow: 0 9px 20px rgba(249, 115, 22, 0.26);
  transition:
    transform 0.16s,
    box-shadow 0.16s,
    opacity 0.16s;
}
.cz-start-btn:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 24px rgba(249, 115, 22, 0.34);
}
.cz-start-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.cz-start-bolt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  font-size: 20px;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 10px;
}
.cz-start-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
}
.cz-start-copy strong {
  font-size: 14px;
  font-weight: 700;
}
.cz-start-copy small {
  font-size: 10px;
  opacity: 0.82;
}
.cz-start-arrow {
  font-size: 17px;
  opacity: 0.9;
}

/* My papers panel */
.cz-paper-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 5px 14px 12px;
}
.cz-paper-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  font: inherit;
  text-align: left;
  color: inherit;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 11px;
  cursor: pointer;
  transition: all 0.16s;
}
.cz-paper-row:hover:not(:disabled) {
  background: #fff7ed;
  border-color: #fed7aa;
  transform: translateX(2px);
}
.cz-paper-row:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.cz-paper-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  color: #fff;
  background: linear-gradient(135deg, #e11d48, #fb7185);
  border-radius: 11px;
}
.cz-paper-mark--1 {
  background: linear-gradient(135deg, #4f46e5, #818cf8);
}
.cz-paper-mark--2 {
  background: linear-gradient(135deg, #0f766e, #2dd4bf);
}
.cz-paper-mark--3 {
  background: linear-gradient(135deg, #b45309, #fbbf24);
}
.cz-paper-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.cz-paper-info strong {
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cz-paper-info small {
  font-size: 10px;
  color: var(--fp-text-3, #6b7280);
}
.cz-paper-go {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 600;
  color: #c2410c;
  white-space: nowrap;
}
.cz-paper-go i {
  font-style: normal;
  transition: transform 0.15s;
  display: inline-block;
}
.cz-paper-row:hover .cz-paper-go i {
  transform: translateX(2px);
}
.cz-paper-empty {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 6px 16px 14px;
  padding: 16px;
  background: linear-gradient(135deg, #f0fdfa, #f8fafc);
  border: 1px dashed rgba(15, 118, 110, 0.18);
  border-radius: 13px;
}
.cz-paper-empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  font-size: 21px;
  background: #fff;
  border-radius: 11px;
  box-shadow: 0 3px 9px rgba(15, 76, 82, 0.07);
}
.cz-paper-empty strong {
  display: block;
  margin-bottom: 2px;
  font-size: 12.5px;
  font-weight: 650;
}
.cz-paper-empty p {
  margin: 0;
  font-size: 11px;
  line-height: 1.55;
  color: var(--fp-text-3, #6b7280);
}
.cz-paper-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: auto;
  padding: 0 18px 15px;
}
.cz-paper-foot button {
  padding: 4px 0;
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  color: #0f766e;
  background: transparent;
  border: none;
  cursor: pointer;
}
.cz-paper-foot button:hover {
  text-decoration: underline;
}
.cz-paper-foot span {
  display: inline-block;
  transition: transform 0.15s;
}
.cz-paper-foot button:hover span {
  transform: translateX(2px);
}

/* Recent */
.cz-recent {
  margin-top: 2px;
}
.cz-recent-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 9px;
}
.cz-section-kicker {
  display: block;
  margin-bottom: 2px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: #f97316;
}
.cz-recent-head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 750;
}
.cz-recent-head button {
  padding: 3px 0;
  font: inherit;
  font-size: 11.5px;
  color: #0f766e;
  background: transparent;
  border: none;
  cursor: pointer;
}
.cz-recent-head button:hover {
  text-decoration: underline;
}
.cz-recent-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.cz-recent-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.09);
  border-radius: 14px;
  cursor: pointer;
  box-shadow: 0 3px 12px rgba(15, 76, 82, 0.04);
  transition: all 0.16s;
}
.cz-recent-card:hover {
  border-color: rgba(249, 115, 22, 0.35);
  box-shadow: 0 7px 18px rgba(15, 76, 82, 0.08);
  transform: translateY(-1px);
}
.cz-recent-ring {
  --pct: 0%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  background: conic-gradient(#f97316 var(--pct), #ffedd5 0);
  border-radius: 50%;
}
.cz-recent-ring strong {
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  width: 37px;
  height: 37px;
  font-size: 13px;
  font-weight: 760;
  line-height: 36px;
  color: #9a3412;
  background: var(--fp-surface, #fff);
  border-radius: 50%;
  text-align: center;
}
.cz-recent-ring small {
  font-size: 8px;
  margin-left: 1px;
}
.cz-recent-info {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.cz-recent-info strong {
  overflow: hidden;
  font-size: 12px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cz-recent-info small {
  font-size: 9.5px;
  color: var(--fp-text-3, #6b7280);
  line-height: 1.45;
}
.cz-recent-go {
  display: none;
  flex: 0 0 auto;
  font-size: 10.5px;
  color: #c2410c;
}
.cz-landing-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 4px;
  padding: 9px 12px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--fp-text-3, #6b7280);
  text-align: center;
  background: rgba(255, 247, 237, 0.6);
  border-radius: 11px;
}
.cz-landing-tip span {
  font-weight: 650;
  color: #b45309;
  white-space: nowrap;
}

/* ================= Run ================= */
.cz-run {
  gap: 13px;
}
.cz-run-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 11px 14px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(249, 115, 22, 0.13);
  border-radius: 17px;
  box-shadow: 0 4px 16px rgba(124, 45, 18, 0.05);
}
.cz-run-back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  font: inherit;
  font-size: 12px;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
}
.cz-run-back:hover {
  color: #c2410c;
  background: #fff7ed;
}
.cz-run-back span {
  font-size: 15px;
}
.cz-run-title {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 150px;
}
.cz-run-title-bolt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  font-size: 18px;
  background: linear-gradient(135deg, #fff7ed, #ffedd5);
  border: 1px solid #fed7aa;
  border-radius: 10px;
}
.cz-run-title > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.cz-run-title strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 750;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cz-run-title small {
  font-size: 10px;
  color: var(--fp-text-3, #6b7280);
}
.cz-run-hud {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cz-hud-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px 5px 7px;
  background: var(--fp-surface-2, #f8fafc);
  border: 1px solid transparent;
  border-radius: 10px;
}
.cz-hud-item--streak.is-hot {
  background: #fff7ed;
  border-color: #fed7aa;
}
.cz-hud-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 25px;
  font-size: 14px;
  background: #fff;
  border-radius: 8px;
}
.cz-hud-item > div {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.cz-hud-item small {
  font-size: 8.5px;
  color: var(--fp-text-3, #6b7280);
  white-space: nowrap;
}
.cz-hud-item b {
  font-size: 12px;
  font-weight: 720;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cz-hud-item--streak.is-hot b {
  color: #ea580c;
}
.cz-finish-early {
  padding: 6px 11px;
  font: inherit;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: 1px solid var(--fp-border, #e5e7eb);
  border-radius: 9px;
  cursor: pointer;
  white-space: nowrap;
}
.cz-finish-early:hover:not(:disabled) {
  color: #c2410c;
  border-color: #fdba74;
  background: #fff7ed;
}
.cz-finish-early:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.cz-progress {
  padding: 2px 4px;
}
.cz-progress-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 7px;
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
}
.cz-progress-top b {
  font-weight: 750;
  color: var(--fp-text, #1f2937);
}
.cz-progress-top b.is-good {
  color: #059669;
}
.cz-progress-track {
  height: 6px;
  overflow: hidden;
  background: rgba(249, 115, 22, 0.1);
  border-radius: 6px;
}
.cz-progress-track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #f97316, #f59e0b 60%, #fbbf24);
  border-radius: 6px;
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.cz-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 9px;
}
.cz-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 25px;
  font-size: 10.5px;
  font-weight: 650;
  color: var(--fp-text-3, #6b7280);
  background: var(--fp-surface-2, #f3f4f6);
  border: 1px solid transparent;
  border-radius: 8px;
  transition: all 0.2s;
}
.cz-dot.is-current {
  color: #fff;
  background: linear-gradient(135deg, #f97316, #fb923c);
  box-shadow: 0 4px 9px rgba(249, 115, 22, 0.28);
  transform: translateY(-1px);
}
.cz-dot.is-right {
  color: #047857;
  background: #d1fae5;
  border-color: #a7f3d0;
}
.cz-dot.is-wrong {
  color: #be123c;
  background: #ffe4e6;
  border-color: #fecdd3;
}
.cz-dot.is-pending {
  color: #b45309;
  background: #fef3c7;
  border-color: #fde68a;
}

.cz-stage {
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
}
.cz-question-card {
  overflow: hidden;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(249, 115, 22, 0.14);
  border-radius: 21px;
  box-shadow:
    0 14px 38px rgba(76, 29, 149, 0.07),
    0 2px 8px rgba(124, 45, 18, 0.04);
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
.cz-question-card.is-correct {
  border-color: rgba(16, 185, 129, 0.4);
  box-shadow: 0 14px 38px rgba(5, 150, 105, 0.09);
}
.cz-question-card.is-wrong {
  border-color: rgba(244, 63, 94, 0.35);
}
.cz-question-card.is-pending {
  border-color: rgba(245, 158, 11, 0.4);
}
.cz-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px 0;
}
.cz-q-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.cz-q-id {
  padding: 2px 7px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 10px;
  color: #c2410c;
  background: #fff7ed;
  border-radius: 6px;
}
.cz-q-type {
  padding: 2px 8px;
  font-size: 10.5px;
  font-weight: 650;
  color: #6d28d9;
  background: #f5f3ff;
  border-radius: 6px;
}
.cz-q-type.type--single {
  color: #1d4ed8;
  background: #eff6ff;
}
.cz-q-type.type--multiple {
  color: #6d28d9;
  background: #f5f3ff;
}
.cz-q-type.type--judge {
  color: #b45309;
  background: #fffbeb;
}
.cz-q-type.type--fill,
.cz-q-type.type--multi_fill {
  color: #047857;
  background: #ecfdf5;
}
.cz-q-type.type--short {
  color: #be185d;
  background: #fdf2f8;
}
.cz-q-subject {
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
}
.cz-q-score {
  display: flex;
  align-items: baseline;
  gap: 2px;
  flex: 0 0 auto;
  color: #ea580c;
}
.cz-q-score strong {
  font-size: 19px;
  font-weight: 780;
  font-variant-numeric: tabular-nums;
}
.cz-q-score small {
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
}
.cz-q-body {
  padding: 16px 24px 18px;
}
.cz-q-content {
  font-size: 16px;
  line-height: 1.9;
  color: var(--fp-text, #1f2937);
  overflow-wrap: anywhere;
}
.cz-q-content :deep(img) {
  max-width: 100%;
  max-height: 340px;
  height: auto;
  object-fit: contain;
  border-radius: 6px;
  margin: 4px 0;
}
.cz-q-content :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
}
.cz-q-content :deep(.katex-display) {
  margin: 10px 0;
  overflow-x: auto;
  overflow-y: hidden;
}
.cz-q-content :deep(.question-blank) {
  display: inline-block;
  padding: 1px 8px;
  margin: 0 3px;
  font-size: 12px;
  color: #0f766e;
  background: #e6fffa;
  border-radius: 4px;
}
.cz-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 17px;
}
.cz-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 12px 13px;
  font: inherit;
  font-size: 14px;
  line-height: 1.65;
  color: var(--fp-text-2, #374151);
  text-align: left;
  background: var(--fp-surface, #fff);
  border: 1.5px solid var(--fp-border, #e5e7eb);
  border-radius: 13px;
  cursor: pointer;
  transition:
    border-color 0.16s,
    background 0.16s,
    box-shadow 0.16s,
    transform 0.16s;
}
.cz-option:hover:not(:disabled) {
  border-color: #fb923c;
  background: #fffbf7;
  transform: translateY(-1px);
  box-shadow: 0 5px 13px rgba(249, 115, 22, 0.09);
}
.cz-option:disabled {
  cursor: default;
}
.cz-option-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 27px;
  width: 27px;
  height: 27px;
  margin-top: 1px;
  font-size: 12px;
  font-weight: 750;
  color: #6b7280;
  background: var(--fp-surface-2, #f3f4f6);
  border-radius: 9px;
  transition: all 0.16s;
}
.cz-option-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.cz-option-text :deep(p) {
  margin: 0;
}
.cz-option-text :deep(img) {
  max-width: 100%;
  max-height: 120px;
  object-fit: contain;
  vertical-align: middle;
}
.cz-option-judge {
  font-size: 14px;
  font-weight: 550;
  padding-top: 1px;
}
.cz-option.is-selected {
  color: #9a3412;
  background: #fff7ed;
  border-color: #fb923c;
  box-shadow: 0 0 0 3px rgba(251, 146, 60, 0.13);
}
.cz-option.is-selected .cz-option-letter {
  color: #fff;
  background: linear-gradient(135deg, #f97316, #fb923c);
}
.cz-option.is-correct {
  color: #065f46;
  background: #ecfdf5;
  border-color: #34d399;
  box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.11);
}
.cz-option.is-correct .cz-option-letter {
  color: #fff;
  background: #10b981;
}
.cz-option.is-wrong {
  color: #9f1239;
  background: #fff1f2;
  border-color: #fb7185;
}
.cz-option.is-wrong .cz-option-letter {
  color: #fff;
  background: #f43f5e;
}
.cz-option-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  margin-top: 3px;
  font-size: 13px;
  font-weight: 800;
  border-radius: 50%;
}
.cz-option-mark.is-right {
  color: #fff;
  background: #10b981;
}
.cz-option-mark.is-wrong {
  color: #fff;
  background: #f43f5e;
}
.cz-option-checkbox {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  margin-top: 3px;
  color: transparent;
  border: 1.5px solid #d1d5db;
  border-radius: 6px;
  transition: all 0.15s;
}
.cz-option-checkbox.is-checked {
  color: #fff;
  background: #f97316;
  border-color: #f97316;
}
.cz-input-area {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 17px;
}
.cz-blank-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.cz-blank-row > span {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--fp-text-3, #6b7280);
}

/* Feedback */
.cz-feedback {
  display: flex;
  gap: 12px;
  margin: 0 24px 17px;
  padding: 15px 16px 16px;
  border-radius: 15px;
}
.cz-feedback.is-correct {
  background: linear-gradient(145deg, rgba(236, 253, 245, 0.95), rgba(240, 253, 250, 0.8));
  border: 1px solid #a7f3d0;
}
.cz-feedback.is-wrong {
  background: linear-gradient(145deg, rgba(255, 241, 242, 0.95), rgba(255, 247, 237, 0.8));
  border: 1px solid #fecdd3;
}
.cz-feedback.is-pending {
  background: linear-gradient(145deg, rgba(255, 251, 235, 0.96), rgba(255, 247, 237, 0.85));
  border: 1px solid #fde68a;
}
.cz-feedback-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 33px;
  width: 33px;
  height: 33px;
  font-size: 20px;
  font-weight: 750;
  color: #fff;
  border-radius: 11px;
}
.cz-feedback.is-correct .cz-feedback-mark {
  background: linear-gradient(135deg, #059669, #34d399);
  box-shadow: 0 5px 12px rgba(16, 185, 129, 0.22);
}
.cz-feedback.is-wrong .cz-feedback-mark {
  background: linear-gradient(135deg, #e11d48, #fb7185);
  box-shadow: 0 5px 12px rgba(244, 63, 94, 0.2);
}
.cz-feedback.is-pending .cz-feedback-mark {
  background: linear-gradient(135deg, #d97706, #fbbf24);
  box-shadow: 0 5px 12px rgba(245, 158, 11, 0.22);
}
.cz-feedback-main {
  flex: 1;
  min-width: 0;
}
.cz-feedback-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 9px;
}
.cz-feedback-title strong {
  font-size: 14px;
  font-weight: 750;
}
.cz-feedback.is-correct .cz-feedback-title strong {
  color: #047857;
}
.cz-feedback.is-wrong .cz-feedback-title strong {
  color: #be123c;
}
.cz-feedback.is-pending .cz-feedback-title strong {
  color: #b45309;
}
.cz-gain {
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 700;
  color: #047857;
  background: #d1fae5;
  border-radius: 99px;
}
.cz-answer-compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 11px;
}
.cz-answer-box {
  padding: 8px 11px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(15, 23, 42, 0.06);
  border-radius: 10px;
}
.cz-answer-box small {
  display: block;
  margin-bottom: 3px;
  font-size: 9.5px;
  color: var(--fp-text-3, #6b7280);
}
.cz-answer-box > span {
  display: block;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.cz-answer-box > span.is-empty {
  color: var(--fp-text-3, #9ca3af);
  font-weight: 400;
}
.cz-answer-box--key {
  background: rgba(236, 253, 245, 0.7);
  border-color: rgba(52, 211, 153, 0.22);
}
.cz-answer-box--key > span {
  color: #047857;
}
.cz-answer-box :deep(img) {
  max-width: 100%;
  max-height: 160px;
  object-fit: contain;
}
.cz-self-grade {
  margin-bottom: 11px;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.66);
  border-radius: 11px;
}
.cz-self-grade p {
  margin: 0 0 8px;
  font-size: 11.5px;
  color: #92400e;
}
.cz-self-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.cz-self-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  font: inherit;
  text-align: left;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.15s;
}
.cz-self-btn > span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  font-size: 12px;
  font-weight: 800;
  border-radius: 7px;
}
.cz-self-btn > div {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.cz-self-btn strong {
  font-size: 11.5px;
  font-weight: 650;
}
.cz-self-btn small {
  font-size: 9.5px;
  opacity: 0.8;
}
.cz-self-btn--yes {
  color: #047857;
  background: #ecfdf5;
  border: 1px solid #6ee7b7;
}
.cz-self-btn--yes > span {
  color: #fff;
  background: #10b981;
}
.cz-self-btn--yes:hover:not(:disabled) {
  background: #d1fae5;
}
.cz-self-btn--no {
  color: #be123c;
  background: #fff1f2;
  border: 1px solid #fecdd3;
}
.cz-self-btn--no > span {
  color: #fff;
  background: #f43f5e;
}
.cz-self-btn--no:hover:not(:disabled) {
  background: #ffe4e6;
}
.cz-self-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.cz-analysis {
  overflow: hidden;
  background: rgba(255, 255, 255, 0.74);
  border: 1px solid rgba(15, 23, 42, 0.06);
  border-radius: 11px;
}
.cz-analysis-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: rgba(15, 118, 110, 0.055);
  border-bottom: 1px solid rgba(15, 118, 110, 0.07);
}
.cz-analysis-head span {
  font-size: 11.5px;
  font-weight: 700;
  color: #0f5d56;
}
.cz-analysis-head small {
  font-size: 8.5px;
  letter-spacing: 0.14em;
  color: #94a3b8;
}
.cz-analysis-body {
  padding: 10px 12px 12px;
  font-size: 13px;
  line-height: 1.85;
  color: var(--fp-text-2, #374151);
  overflow-wrap: anywhere;
}
.cz-analysis-body :deep(img) {
  max-width: 100%;
  max-height: 260px;
  height: auto;
  border-radius: 5px;
}
.cz-analysis-body :deep(p) {
  margin: 0 0 6px;
}
.cz-analysis-body :deep(p:last-child) {
  margin-bottom: 0;
}
.cz-analysis-body :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
}
.cz-analysis-body :deep(.katex-display) {
  margin: 6px 0;
  overflow-x: auto;
  overflow-y: hidden;
}
.cz-analysis-empty {
  margin: 0;
  padding: 12px;
  font-size: 12px;
  color: var(--fp-text-3, #6b7280);
}
.cz-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px 15px;
  border-top: 1px solid rgba(15, 23, 42, 0.055);
  background: rgba(248, 250, 252, 0.5);
}
.cz-foot-hint {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--fp-text-3, #6b7280);
}
.cz-foot-hint i {
  flex: 0 0 auto;
  padding: 2px 6px;
  font-size: 9.5px;
  font-style: normal;
  font-weight: 650;
  color: #c2410c;
  background: #ffedd5;
  border-radius: 5px;
}
.cz-submit-btn,
.cz-next-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex: 0 0 auto;
  min-width: 138px;
  height: 42px;
  padding: 0 19px;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.16s;
  white-space: nowrap;
}
.cz-submit-btn {
  color: #fff;
  background: linear-gradient(120deg, #ea580c, #f97316 60%, #f59e0b);
  box-shadow: 0 6px 15px rgba(249, 115, 22, 0.26);
}
.cz-submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 9px 18px rgba(249, 115, 22, 0.33);
}
.cz-submit-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}
.cz-submit-btn i,
.cz-next-btn i {
  font-style: normal;
  opacity: 0.75;
  font-size: 13px;
}
.cz-next-btn {
  color: #fff;
  background: linear-gradient(120deg, #0f766e, #0d9488 60%, #14b8a6);
  box-shadow: 0 6px 15px rgba(15, 118, 110, 0.24);
}
.cz-next-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 9px 18px rgba(15, 118, 110, 0.3);
}
.cz-next-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  box-shadow: none;
}

/* ================= Result ================= */
.cz-result-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  min-height: 226px;
  overflow: hidden;
  padding: 28px 36px;
  color: #fff;
  background: linear-gradient(122deg, #171436 0%, #3b1b5e 48%, #7c2d12 100%);
  border-radius: 24px;
  box-shadow: 0 18px 44px rgba(38, 18, 70, 0.22);
}
.cz-result-hero.is-fire {
  background: linear-gradient(122deg, #2a153f 0%, #7c2d12 55%, #b45309 100%);
}
.cz-result-hero.is-good {
  background: linear-gradient(122deg, #171436 0%, #3b1b5e 52%, #9a3412 100%);
}
.cz-result-hero.is-calm {
  background: linear-gradient(122deg, #141e3a 0%, #1e3a5f 50%, #3b1b5e 100%);
}
.cz-result-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(2px);
  pointer-events: none;
}
.glow-a {
  top: -100px;
  right: 120px;
  width: 300px;
  height: 300px;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.34), transparent 65%);
}
.glow-b {
  left: 20%;
  bottom: -150px;
  width: 300px;
  height: 300px;
  background: radial-gradient(circle, rgba(192, 132, 252, 0.25), transparent 66%);
}
.cz-result-copy {
  position: relative;
  z-index: 1;
  min-width: 0;
}
.cz-result-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.12em;
  color: #fde68a;
}
.cz-result-kicker i {
  font-style: normal;
}
.cz-result-hero h1 {
  margin: 11px 0 8px;
  font-size: clamp(25px, 3vw, 35px);
  font-weight: 800;
  line-height: 1.3;
}
.cz-result-hero p {
  max-width: 540px;
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: rgba(255, 237, 213, 0.78);
}
.cz-result-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 15px;
}
.cz-result-chips span {
  padding: 4px 10px;
  font-size: 10.5px;
  color: rgba(255, 255, 255, 0.86);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
}
.cz-result-ring {
  --pct: 0%;
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 148px;
  width: 148px;
  height: 148px;
  background: conic-gradient(#fbbf24 var(--pct), rgba(255, 255, 255, 0.13) 0);
  border-radius: 50%;
  box-shadow: 0 14px 34px rgba(8, 4, 24, 0.28);
}
.cz-result-ring::before {
  position: absolute;
  inset: 8px;
  content: '';
  background: #251b4c;
  border-radius: 50%;
}
.cz-result-ring-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}
.cz-result-ring-inner strong {
  font-size: 38px;
  font-weight: 800;
  line-height: 1.1;
  color: #fef3c7;
  font-variant-numeric: tabular-nums;
}
.cz-result-ring-inner strong small {
  margin-left: 1px;
  font-size: 16px;
  font-weight: 650;
}
.cz-result-ring-inner span {
  font-size: 10.5px;
  color: rgba(255, 237, 213, 0.62);
}
.cz-result-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 15px;
}
.cz-rstat {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 14px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.09);
  border-radius: 15px;
  box-shadow: 0 3px 12px rgba(15, 76, 82, 0.035);
}
.cz-rstat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  font-size: 16px;
  font-weight: 750;
  border-radius: 11px;
}
.cz-rstat-icon.is-green {
  color: #047857;
  background: #ecfdf5;
}
.cz-rstat-icon.is-orange {
  color: #c2410c;
  background: #fff7ed;
}
.cz-rstat-icon.is-blue {
  color: #1d4ed8;
  background: #eff6ff;
}
.cz-rstat-icon.is-red {
  color: #be123c;
  background: #fff1f2;
}
.cz-rstat > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.cz-rstat small {
  font-size: 10px;
  color: var(--fp-text-3, #6b7280);
}
.cz-rstat strong {
  font-size: 16px;
  font-weight: 750;
  color: var(--fp-text, #1f2937);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cz-rstat strong em {
  font-size: 10px;
  font-style: normal;
  font-weight: 400;
  color: var(--fp-text-3, #6b7280);
}
.cz-result-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 3px;
}
.cz-result-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 39px;
  padding: 0 17px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 650;
  border-radius: 11px;
  cursor: pointer;
  transition: all 0.16s;
  white-space: nowrap;
}
.cz-result-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.cz-result-btn--primary {
  color: #fff;
  background: linear-gradient(120deg, #ea580c, #f97316 60%, #f59e0b);
  border: none;
  box-shadow: 0 5px 13px rgba(249, 115, 22, 0.24);
}
.cz-result-btn--primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 17px rgba(249, 115, 22, 0.31);
}
.cz-result-btn--orange {
  color: #9a3412;
  background: #fff7ed;
  border: 1px solid #fdba74;
}
.cz-result-btn--orange:hover:not(:disabled) {
  background: #ffedd5;
}
.cz-result-btn--ghost {
  color: var(--fp-text-2, #4b5563);
  background: var(--fp-surface, #fff);
  border: 1px solid var(--fp-border, #e5e7eb);
}
.cz-result-btn--ghost:hover {
  color: #0f766e;
  border-color: #5eead4;
  background: #f0fdfa;
}
.cz-review {
  margin-top: 3px;
}
.cz-review-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 11px;
}
.cz-review-head h2 {
  margin: 0;
  font-size: 19px;
  font-weight: 760;
}
.cz-review-head p {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
}
.cz-review-count {
  flex: 0 0 auto;
  padding: 4px 11px;
  font-size: 11.5px;
  font-weight: 650;
  color: #0f766e;
  background: #e6fffa;
  border-radius: 99px;
}
.cz-review-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cz-review-card {
  overflow: hidden;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.1);
  border-radius: 15px;
  box-shadow: 0 3px 11px rgba(15, 76, 82, 0.035);
}
.cz-review-card.is-wrong {
  border-left: 3px solid #fb7185;
}
.cz-review-card.is-right {
  border-left: 3px solid #34d399;
}
.cz-review-card.is-pending {
  border-left: 3px solid #fbbf24;
}
.cz-review-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 13px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: transparent;
  border: none;
  cursor: pointer;
}
.cz-review-summary:hover {
  background: rgba(240, 253, 250, 0.45);
}
.cz-review-no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 27px;
  width: 27px;
  height: 27px;
  font-size: 11.5px;
  font-weight: 750;
  color: var(--fp-text-3, #6b7280);
  background: var(--fp-surface-2, #f3f4f6);
  border-radius: 9px;
}
.cz-review-card.is-right .cz-review-no {
  color: #047857;
  background: #d1fae5;
}
.cz-review-card.is-wrong .cz-review-no {
  color: #be123c;
  background: #ffe4e6;
}
.cz-review-card.is-pending .cz-review-no {
  color: #b45309;
  background: #fef3c7;
}
.cz-review-summary-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.cz-review-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 10px;
  color: var(--fp-text-3, #6b7280);
}
.cz-review-meta em {
  padding: 1px 6px;
  font-style: normal;
  font-weight: 650;
  border-radius: 4px;
}
.cz-review-meta em.is-right {
  color: #047857;
  background: #ecfdf5;
}
.cz-review-meta em.is-wrong {
  color: #be123c;
  background: #fff1f2;
}
.cz-review-meta em.is-pending {
  color: #b45309;
  background: #fffbeb;
}
.cz-review-meta i {
  font-style: normal;
}
.cz-review-brief {
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 550;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cz-review-score {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cz-review-score.is-right {
  color: #059669;
}
.cz-review-score.is-wrong {
  color: #e11d48;
}
.cz-review-score.is-pending {
  color: #d97706;
}
.cz-review-chevron {
  flex: 0 0 auto;
  font-size: 17px;
  line-height: 1;
  color: var(--fp-text-3, #9ca3af);
  transition: transform 0.2s;
}
.cz-review-chevron.is-open {
  transform: rotate(180deg);
}
.cz-review-body {
  padding: 4px 16px 16px 50px;
}
.cz-review-question {
  font-size: 13.5px;
  line-height: 1.85;
  color: var(--fp-text, #1f2937);
  overflow-wrap: anywhere;
}
.cz-review-question :deep(img) {
  max-width: 100%;
  max-height: 220px;
  height: auto;
  object-fit: contain;
}
.cz-review-question :deep(table) {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-collapse: collapse;
}
.cz-review-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 10px 0;
}
.cz-review-option {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 7px 9px;
  font-size: 12px;
  line-height: 1.65;
  background: var(--fp-surface-2, #f8fafc);
  border: 1px solid transparent;
  border-radius: 9px;
}
.cz-review-option.is-correct {
  background: #ecfdf5;
  border-color: #6ee7b7;
}
.cz-review-option.is-correct .cz-option-letter {
  color: #fff;
  background: #10b981;
  border-color: #10b981;
}
.cz-review-option.is-wrong {
  background: #fff1f2;
  border-color: #fecdd3;
}
.cz-review-option.is-wrong .cz-option-letter {
  color: #fff;
  background: #f43f5e;
  border-color: #f43f5e;
}
.cz-review-option-tag {
  flex: 0 0 auto;
  align-self: center;
  padding: 2px 6px;
  font-size: 9px;
  font-weight: 650;
  border-radius: 4px;
}
.cz-review-option.is-correct .cz-review-option-tag {
  color: #047857;
  background: #d1fae5;
}
.cz-review-option.is-wrong .cz-review-option-tag {
  color: #be123c;
  background: #ffe4e6;
}
.cz-review-compare {
  margin: 10px 0;
}
.cz-review-analysis {
  margin-top: 2px;
}

/* ================= Animations ================= */
@keyframes cz-float {
  0%,
  100% {
    translate: 0 0;
  }
  50% {
    translate: 0 -7px;
  }
}
@keyframes cz-rotate {
  to {
    transform: translateY(-50%) rotate(360deg);
  }
}
@keyframes cz-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.06);
  }
}

/* ================= Responsive ================= */
@media (max-width: 1080px) {
  .cz-hero-art {
    min-width: 250px;
    flex-basis: 34%;
  }
  .cz-art-ring {
    right: 26px;
  }
  .ring-inner {
    right: 56px;
  }
  .cz-art-bolt {
    right: 64px;
    width: 130px;
    height: 130px;
    font-size: 68px;
  }
  .bubble-a {
    right: 8px;
  }
  .bubble-b {
    right: 10px;
  }
  .cz-recent-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 900px) {
  .cz-hero-art {
    display: none;
  }
  .cz-hero-copy {
    padding: 28px 26px;
  }
  .cz-landing-grid {
    grid-template-columns: 1fr;
  }
  .cz-result-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 768px) {
  .crazy-landing,
  .cz-run,
  .cz-result {
    gap: 13px;
  }
  .cz-hero {
    min-height: 0;
    border-radius: 19px;
  }
  .cz-hero-copy {
    padding: 23px 19px 21px;
  }
  .cz-hero h1 {
    margin-top: 12px;
    font-size: 31px;
  }
  .cz-hero p {
    font-size: 12px;
    line-height: 1.8;
  }
  .cz-landing-grid {
    margin-top: 13px;
    gap: 12px;
  }
  .cz-panel {
    border-radius: 16px;
  }
  .cz-panel-head {
    padding: 14px 14px 8px;
  }
  .cz-config-body {
    padding: 4px 14px 12px;
  }
  .cz-config-foot {
    padding: 0 14px 14px;
  }
  .cz-field {
    gap: 8px;
  }
  .cz-field > label {
    flex-basis: 30px;
    padding-top: 7px;
    font-size: 11.5px;
  }
  .cz-paper-list {
    padding: 4px 10px 10px;
  }
  .cz-paper-row {
    padding: 8px 7px;
  }
  .cz-paper-go {
    font-size: 10px;
  }
  .cz-paper-empty {
    margin: 4px 12px 12px;
    padding: 13px;
  }
  .cz-recent-grid {
    gap: 8px;
  }
  .cz-landing-tip {
    align-items: flex-start;
    font-size: 10.5px;
    padding: 8px 10px;
  }
  .cz-run-bar {
    padding: 9px 10px;
    gap: 8px;
    border-radius: 14px;
  }
  .cz-run-title {
    order: 2;
    flex-basis: calc(100% - 60px);
  }
  .cz-run-hud {
    order: 3;
    flex-basis: 100%;
    justify-content: space-between;
  }
  .cz-run-back {
    order: 1;
  }
  .cz-finish-early {
    margin-left: auto;
  }
  .cz-progress {
    padding: 1px 2px;
  }
  .cz-stage {
    max-width: none;
  }
  .cz-question-card {
    border-radius: 17px;
  }
  .cz-q-head {
    padding: 13px 14px 0;
  }
  .cz-q-subject {
    display: none;
  }
  .cz-q-body {
    padding: 13px 14px 15px;
  }
  .cz-q-content {
    font-size: 15px;
    line-height: 1.85;
  }
  .cz-options {
    grid-template-columns: 1fr;
    gap: 8px;
    margin-top: 14px;
  }
  .cz-option {
    padding: 10px 11px;
    font-size: 13.5px;
    border-radius: 12px;
  }
  .cz-feedback {
    margin: 0 12px 13px;
    padding: 12px;
    gap: 9px;
    border-radius: 13px;
  }
  .cz-feedback-mark {
    flex-basis: 28px;
    width: 28px;
    height: 28px;
    font-size: 17px;
    border-radius: 9px;
  }
  .cz-answer-compare {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .cz-card-foot {
    padding: 10px 14px 12px;
    flex-wrap: wrap;
  }
  .cz-foot-hint {
    flex-basis: 100%;
    font-size: 11px;
  }
  .cz-submit-btn,
  .cz-next-btn {
    width: 100%;
  }
  .cz-blank-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }
  .cz-blank-row :deep(.n-input) {
    width: 100%;
  }
  .cz-result-hero {
    flex-direction: column;
    align-items: flex-start;
    padding: 22px 19px;
    gap: 16px;
    border-radius: 19px;
  }
  .cz-result-ring {
    position: relative;
    flex-basis: 112px;
    width: 112px;
    height: 112px;
    align-self: center;
  }
  .cz-result-ring::before {
    inset: 6px;
  }
  .cz-result-ring-inner strong {
    font-size: 28px;
  }
  .cz-result-ring-inner strong small {
    font-size: 12px;
  }
  .cz-result-ring-inner span {
    font-size: 9px;
  }
  .cz-result-hero p {
    max-width: 100%;
    font-size: 12px;
  }
  .cz-result-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 11px;
  }
  .cz-rstat {
    padding: 10px;
    gap: 7px;
    border-radius: 13px;
  }
  .cz-rstat-icon {
    flex-basis: 29px;
    width: 29px;
    height: 29px;
    font-size: 14px;
  }
  .cz-rstat strong {
    font-size: 14px;
  }
  .cz-result-actions {
    gap: 6px;
  }
  .cz-result-btn {
    height: 36px;
    padding: 0 12px;
    font-size: 11.5px;
  }
  .cz-review-body {
    padding: 3px 12px 13px 12px;
  }
  .cz-review-options {
    grid-template-columns: 1fr;
  }
  .cz-review-summary {
    padding: 10px;
    gap: 7px;
  }
  .cz-review-extra {
    display: none;
  }
  .cz-review-brief {
    font-size: 12px;
  }
}
@media (max-width: 380px) {
  .cz-hero h1 {
    font-size: 27px;
  }
  .cz-result-ring {
    position: relative;
    align-self: center;
  }
}
@media (prefers-reduced-motion: reduce) {
  .cz-art-ring,
  .cz-art-bolt,
  .cz-art-bubble,
  .cz-boot-bolt {
    animation: none;
  }
}
</style>
