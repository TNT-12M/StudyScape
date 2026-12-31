<template>
  <AppPage show-footer>
    <template v-if="examView === 'workspace'">
      <div class="free-paper-page">
        <!-- ============ Hero ============ -->
        <section class="fp-hero" :class="{ 'is-compact': activeTab === 'mine' }">
          <div class="fp-hero-copy">
            <div class="fp-kicker">
              <i class="fp-kicker-dot" />
              自由组卷
              <em>FREE PAPER</em>
            </div>
            <h1 v-if="activeTab === 'bank'">
              把想要的题，<br><span>装进你的试卷里。</span>
            </h1>
            <h1 v-else>
              挑过的每一道题，<br><span>都在这里整装待发。</span>
            </h1>
            <p v-if="activeTab === 'bank'" class="fp-hero-desc">
              从题库自由挑题，把心仪的题目加入「试题栏」。一键组卷保存，或直接开启「疯狂刷题」——答一题、判一题、看解析。
            </p>
            <p v-else class="fp-hero-desc">
              查看你的专属试卷，开始一场限时自测，或直接开启「疯狂刷题」把它们刷透。
            </p>
            <div class="fp-hero-actions">
              <button type="button" class="fp-cta fp-cta--light" @click="focusBank">
                <span class="fp-cta-plus">＋</span> 开始选题
              </button>
              <button type="button" class="fp-cta fp-cta--ghost" @click="goCrazy">
                <span class="fp-cta-bolt">⚡</span> 疯狂刷题
              </button>
            </div>
            <div class="fp-hero-stats">
              <div>
                <strong>{{ bankTotalAll || '—' }}</strong>
                <span>道精选题库</span>
              </div>
              <i />
              <div>
                <strong>{{ papers.length }}</strong>
                <span>份我的试卷</span>
              </div>
              <i />
              <div>
                <strong>{{ selected.length }}</strong>
                <span>题在试题栏</span>
              </div>
            </div>
          </div>
          <div class="fp-hero-art" aria-hidden="true">
            <span class="fp-art-glow fp-art-glow--a" />
            <span class="fp-art-glow fp-art-glow--b" />
            <div class="fp-art-grid" />
            <div class="fp-art-sheet fp-art-sheet--back">
              <i /><i /><i />
            </div>
            <div class="fp-art-sheet fp-art-sheet--mid">
              <i /><i /><i /><i />
            </div>
            <div class="fp-art-question">
              <div class="fp-art-q-top">
                <span>单选题</span>
                <small>数学 · 基础</small>
              </div>
              <div class="fp-art-q-title">
                下列计算结果为负数的有？
              </div>
              <div class="fp-art-options">
                <span><b>A</b> (-2)+(-3)</span>
                <span><b>B</b> (-2)+3</span>
                <span><b>C</b> 2+(-3)</span>
                <span><b>D</b> 2+3</span>
              </div>
              <div class="fp-art-add">
                <i>＋</i> 加入试题栏
              </div>
            </div>
            <div class="fp-art-chip fp-art-chip--tray">
              <span class="fp-art-chip-icon">🧺</span>
              <div>
                <small>试题栏</small>
                <strong>{{ selected.length || 0 }} 题 · {{ selectedPointsText }} 分</strong>
              </div>
            </div>
            <div class="fp-art-chip fp-art-chip--crazy">
              <span class="fp-art-chip-icon">⚡</span>
              <div>
                <small>疯狂刷题</small>
                <strong>答一题 · 判一题</strong>
              </div>
            </div>
          </div>
        </section>

        <!-- ============ Tabs ============ -->
        <nav class="fp-tabs" aria-label="自由组卷功能">
          <button type="button" class="fp-tab" :class="{ 'is-active': activeTab === 'bank' }" @click="switchTab('bank')">
            <span class="fp-tab-icon">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" /><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20" /></svg>
            </span>
            题库选题
            <span class="fp-tab-hint">{{ total }}</span>
          </button>
          <button type="button" class="fp-tab" :class="{ 'is-active': activeTab === 'mine' }" @click="switchTab('mine')">
            <span class="fp-tab-icon">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></svg>
            </span>
            我的试卷
            <span class="fp-tab-hint">{{ papers.length }}</span>
          </button>
          <span class="fp-tabs-spacer" />
          <button type="button" class="fp-tray-link" :class="{ 'has-items': selected.length }" @click="trayDrawerOpen = true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>
            试题栏
            <b>{{ selected.length }}</b>
          </button>
        </nav>

        <!-- ============ Question Bank ============ -->
        <div v-if="activeTab === 'bank'" class="fp-workspace">
          <main ref="bankTopRef" class="fp-bank">
            <section class="fp-bank-head">
              <div class="fp-bank-head-copy">
                <span class="fp-section-kicker">QUESTION BANK</span>
                <h2>挑一挑，把好题放进试题栏</h2>
                <p>按学段、科目、题型和难度筛选，当前共 <b>{{ total }}</b> 道可组卷题目。</p>
              </div>
              <div class="fp-bank-head-play">
                <span class="fp-play-dot" />
                <div>
                  <small>另一种刷题方式</small>
                  <button type="button" @click="router.push('/app/crazy')">
                    直接疯狂刷题 →
                  </button>
                </div>
              </div>
            </section>

            <section class="fp-bank-tools">
              <div class="fp-search-row">
                <div class="fp-search-box">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.2-3.2" /></svg>
                  <input
                    v-model="filters.keyword"
                    type="search"
                    placeholder="搜索题干或选项关键词…"
                    aria-label="搜索题干关键词"
                    @keyup.enter="searchBank"
                  >
                  <button v-if="filters.keyword" type="button" class="fp-search-clear" aria-label="清除关键词" @click="clearKeyword">
                    ×
                  </button>
                </div>
                <button type="button" class="fp-search-btn" @click="searchBank">
                  搜索
                </button>
              </div>

              <div class="fp-type-tabs" role="tablist" aria-label="按题型筛选">
                <button
                  v-for="option in typeTabOptions"
                  :key="option.value"
                  type="button"
                  role="tab"
                  class="fp-type-tab"
                  :class="{ 'is-active': filters.qtype === option.value }"
                  :aria-selected="filters.qtype === option.value"
                  @click="applyType(option.value)"
                >
                  {{ option.label }}
                </button>
              </div>

              <div class="fp-filter-row">
                <label class="fp-filter-item">
                  <span>学段</span>
                  <n-select
                    v-model:value="filters.education_level"
                    :options="levelOptions"
                    size="small"
                    @update:value="onLevelChange"
                  />
                </label>
                <label class="fp-filter-item">
                  <span>科目</span>
                  <n-select
                    v-model:value="filters.subject"
                    :options="subjectOptions"
                    :disabled="!subjectOptions.length"
                    size="small"
                    placeholder="全部科目"
                    @update:value="onFilterChange"
                  />
                </label>
                <label class="fp-filter-item fp-filter-item--difficulty">
                  <span>难度</span>
                  <n-select
                    v-model:value="filters.difficulty"
                    :options="difficultyOptions"
                    size="small"
                    @update:value="onFilterChange"
                  />
                </label>
                <button type="button" class="fp-reset-btn" @click="resetFilters">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                  重置筛选
                </button>
              </div>
            </section>

            <n-spin :show="bankLoading">
              <div v-if="questions.length" class="fp-question-list">
                <article
                  v-for="question in questions"
                  :key="question.id"
                  class="fp-q-card"
                  :class="{ 'is-selected': selectedMap.has(question.id) }"
                >
                  <header class="fp-q-head">
                    <div class="fp-q-badges">
                      <span class="fp-badge fp-badge--subject">{{ question.subject }}</span>
                      <span class="fp-badge fp-badge--type" :class="`fp-badge--${question.question_type}`">{{ questionTypeLabel(question.question_type) }}</span>
                      <span class="fp-badge fp-badge--level">{{ levelLabel(question.education_level) }}</span>
                    </div>
                    <div class="fp-q-head-right">
                      <span class="fp-q-diff" :title="`难度：${difficultyLabel(question.difficulty)}`">
                        <i>{{ stars(question.difficulty) }}</i>
                        {{ difficultyLabel(question.difficulty) }}
                      </span>
                      <span class="fp-q-id">Q{{ question.id }}</span>
                    </div>
                  </header>

                  <div class="fp-q-content" v-html="renderQuestionContent(question)" />

                  <div v-if="showQuestionOptions(question)" class="fp-q-options">
                    <div v-for="(option, optionIndex) in question.options" :key="optionIndex" class="fp-q-option">
                      <span class="fp-option-letter">{{ letter(optionIndex) }}</span>
                      <span class="fp-option-text" v-html="renderOption(option)" />
                    </div>
                  </div>

                  <footer class="fp-q-foot">
                    <div class="fp-q-meta">
                      <span class="fp-points-pill"><i /> 默认 <b>{{ formatPoints(question.points) }}</b> 分</span>
                      <button type="button" class="fp-preview-link" @click="openPreview(question)">
                        查看完整题目
                      </button>
                    </div>
                    <button
                      type="button"
                      class="fp-add-btn"
                      :class="{ 'is-added': selectedMap.has(question.id) }"
                      @click="toggleQuestion(question)"
                    >
                      <svg v-if="selectedMap.has(question.id)" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7" /></svg>
                      <svg v-else viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
                      {{ selectedMap.has(question.id) ? '已加入试题栏' : '加入试题栏' }}
                    </button>
                  </footer>
                </article>
              </div>

              <div v-else-if="!bankLoading" class="fp-bank-empty">
                <div class="fp-empty-illustration" aria-hidden="true">
                  <span>?</span>
                </div>
                <h3>没有找到匹配的题目</h3>
                <p>换个关键词，或者放宽学段、题型、难度筛选试试看。</p>
                <button type="button" class="fp-text-action" @click="resetFilters">
                  清空全部筛选
                </button>
              </div>

              <div v-if="total > 0" class="fp-pagination">
                <span class="fp-pagination-summary">
                  显示第 {{ (pagination.page - 1) * pagination.pageSize + 1 }}–{{ Math.min(pagination.page * pagination.pageSize, total) }} 题，共 {{ total }} 题
                </span>
                <n-pagination
                  :page="pagination.page"
                  :page-size="pagination.pageSize"
                  :item-count="total"
                  :page-sizes="[6, 8, 12, 20]"
                  show-size-picker
                  :page-slot="5"
                  @update:page="handlePageChange"
                  @update:page-size="handlePageSizeChange"
                />
              </div>
            </n-spin>
          </main>

          <aside class="fp-tray-aside">
            <QuestionTray
              :items="selected"
              :max="maxSelect"
              :busy="trayBusy"
              @remove="removeSelected"
              @clear="clearSelected"
              @create="openEditorCreate"
              @crazy="startCrazyFromTray"
              @preview="openPreview"
            />
          </aside>
        </div>

        <!-- ============ My Papers ============ -->
        <div v-else class="fp-mine">
          <section class="fp-mine-head">
            <div>
              <span class="fp-section-kicker">MY PAPERS</span>
              <h2>我的试卷 <span class="fp-mine-count">{{ papers.length }}</span></h2>
              <p>自己挑的题，按自己的节奏考或练。</p>
            </div>
            <button type="button" class="fp-outline-btn" @click="switchTab('bank')">
              <span>＋</span> 继续选题
            </button>
          </section>

          <n-spin :show="loadingMine">
            <div v-if="papers.length" class="fp-paper-grid">
              <article v-for="paper in papers" :key="paper.id" class="fp-paper-card">
                <div class="fp-paper-cover" :class="paperCoverClass(paper)">
                  <span class="fp-cover-orb fp-cover-orb--a" />
                  <span class="fp-cover-orb fp-cover-orb--b" />
                  <div class="fp-paper-cover-top">
                    <span class="fp-paper-subject">{{ paper.subjects?.join(' · ') || '综合' }}</span>
                    <span class="fp-paper-qcount">{{ paper.question_count }} 题</span>
                  </div>
                  <h3 class="fp-paper-name">
                    {{ paper.name }}
                  </h3>
                  <div class="fp-paper-cover-foot">
                    <span v-for="group in paperTypeGroups(paper)" :key="group.type">{{ group.label }} {{ group.count }}</span>
                  </div>
                </div>
                <div class="fp-paper-body">
                  <p class="fp-paper-desc">
                    {{ paper.description || '一份自己挑选的专属练习。' }}
                  </p>
                  <div class="fp-paper-stats">
                    <div>
                      <span>试卷总分</span>
                      <strong>{{ formatPoints(paper.total_points) }}<small>分</small></strong>
                    </div>
                    <i />
                    <div>
                      <span>考试时长</span>
                      <strong>{{ paper.duration_minutes ? `${paper.duration_minutes} 分钟` : '不限时' }}</strong>
                    </div>
                    <i />
                    <div>
                      <span>已练次数</span>
                      <strong>{{ paper.submitted_attempt_count }}<small>次</small></strong>
                    </div>
                  </div>
                  <div class="fp-paper-time">
                    <span>更新于 {{ formatShortDate(paper.updated_at) }}</span>
                    <span v-if="paper.in_progress_attempt_id" class="fp-in-progress"><i /> 有一场考试进行中</span>
                  </div>
                </div>
                <div class="fp-paper-actions">
                  <div class="fp-paper-main-actions">
                    <button type="button" class="fp-paper-btn fp-paper-btn--exam" :disabled="startingId === paper.id" @click="startOrResumePaper(paper)">
                      {{ startingId === paper.id ? '准备中…' : paper.in_progress_attempt_id ? '继续考试' : '开始考试' }}
                      <span>→</span>
                    </button>
                    <button type="button" class="fp-paper-btn fp-paper-btn--crazy" :disabled="trayBusy" @click="startCrazyFromPaper(paper)">
                      <span>⚡</span> 疯狂刷题
                    </button>
                  </div>
                  <div class="fp-paper-extra">
                    <button
                      type="button"
                      :disabled="paper.attempt_count > 0 || editingId === paper.id"
                      :title="paper.attempt_count > 0 ? '已有作答记录，不能修改题目或设置' : '编辑试卷'"
                      @click="openEditorEdit(paper)"
                    >
                      {{ editingId === paper.id ? '加载中…' : '编辑' }}
                    </button>
                    <span>·</span>
                    <button type="button" class="is-danger" @click="deletePaper(paper)">
                      删除
                    </button>
                  </div>
                </div>
              </article>
            </div>

            <div v-else-if="!loadingMine" class="fp-mine-empty">
              <div class="fp-mine-empty-art" aria-hidden="true">
                <div class="fp-empty-sheet sheet-1">
                  <i /><i /><i />
                </div>
                <div class="fp-empty-sheet sheet-2">
                  <i /><i />
                </div>
                <span class="fp-empty-plus">＋</span>
              </div>
              <h3>还没有自己的试卷</h3>
              <p>去题库挑几道想练的题，加入试题栏后点击「去组卷」，你的第一份专属试卷就会出现在这里。</p>
              <div class="fp-empty-steps">
                <span><i>1</i> 筛选好题</span>
                <em>→</em>
                <span><i>2</i> 加入试题栏</span>
                <em>→</em>
                <span><i>3</i> 去组卷</span>
              </div>
              <button type="button" class="fp-mine-empty-btn" @click="switchTab('bank')">
                去题库挑题 <span>→</span>
              </button>
            </div>
          </n-spin>
        </div>

        <!-- ============ Question Preview ============ -->
        <n-modal v-model:show="previewShow" preset="card" title="题目预览" :style="{ width: 'min(820px, 96vw)' }" class="fp-preview-modal">
          <n-spin :show="previewLoading">
            <div v-if="previewData" class="fp-preview">
              <div class="fp-preview-top">
                <div class="fp-q-badges">
                  <span class="fp-badge fp-badge--subject">{{ previewData.subject }}</span>
                  <span class="fp-badge fp-badge--type" :class="`fp-badge--${previewData.question_type}`">{{ questionTypeLabel(previewData.question_type) }}</span>
                  <span class="fp-badge fp-badge--level">{{ levelLabel(previewData.education_level) }}</span>
                  <span class="fp-q-diff"><i>{{ stars(previewData.difficulty) }}</i> {{ difficultyLabel(previewData.difficulty) }}</span>
                </div>
                <span class="fp-q-id">Q{{ previewData.id }}</span>
              </div>
              <div class="fp-preview-content" v-html="renderQuestionContent(previewData)" />
              <div v-if="previewOptions.length" class="fp-preview-options">
                <div v-for="(option, optionIndex) in previewOptions" :key="optionIndex" class="fp-preview-option">
                  <span class="fp-option-letter">{{ letter(optionIndex) }}</span>
                  <span class="fp-option-text" v-html="renderOption(option)" />
                </div>
              </div>
              <div class="fp-preview-tip">
                <span>参考答案与解析将在作答提交后显示</span>
                <span>默认 {{ formatPoints(previewData.points) }} 分</span>
              </div>
            </div>
            <div v-else class="fp-preview-loading" />
          </n-spin>
          <template #footer>
            <div class="fp-preview-footer">
              <span>看清题目后，把它加进试题栏吧。</span>
              <n-space>
                <n-button @click="previewShow = false">
                  关闭
                </n-button>
                <n-button v-if="previewData" :type="previewIsSelected ? 'warning' : 'primary'" @click="togglePreviewQuestion">
                  {{ previewIsSelected ? '从试题栏移除' : '＋ 加入试题栏' }}
                </n-button>
              </n-space>
            </div>
          </template>
        </n-modal>

        <!-- ============ Paper Editor ============ -->
        <PaperEditorModal
          v-model:show="editorShow"
          :initial-paper="editorPaper"
          :initial-items="editorItems"
          :saving="savingPaper"
          @save="savePaper"
        />

        <!-- ============ Tray Drawer (all widths) ============ -->
        <n-drawer v-model:show="trayDrawerOpen" placement="right" :width="drawerWidth">
          <n-drawer-content :native-scrollbar="false" closable body-content-style="padding: 0; overflow: hidden; display: flex; flex-direction: column;">
            <template #header>
              <div class="fp-drawer-title">
                <span>试题栏</span>
                <small>{{ selected.length }} 题 · {{ selectedPointsText }} 分</small>
              </div>
            </template>
            <QuestionTray
              :items="selected"
              :max="maxSelect"
              :in-drawer="true"
              :busy="trayBusy"
              @remove="removeSelected"
              @clear="clearSelected"
              @create="openEditorFromDrawer"
              @crazy="startCrazyFromTray"
              @preview="openPreview"
            />
          </n-drawer-content>
        </n-drawer>

        <!-- Floating tray (hidden on wide desktop where sticky aside is visible) -->
        <button v-if="selected.length" type="button" class="fp-tray-fab" aria-label="打开试题栏" @click="trayDrawerOpen = true">
          <span class="fp-tray-fab-icon">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>
          </span>
          <span class="fp-tray-fab-copy">
            <strong>试题栏</strong>
            <small>{{ selected.length }} 题 · {{ selectedPointsText }} 分</small>
          </span>
          <span class="fp-tray-fab-arrow">→</span>
        </button>
      </div>
    </template>

    <AttemptRunner
      v-else-if="examView === 'doing'"
      :title="examPaper?.name || '我的试卷'"
      :questions="examQuestions"
      :duration="attemptDuration"
      :started-at="startedAt"
      :submitting="submitting"
      :storage-key="draftKey"
      @submit="submitExam"
    />
    <ResultPanel
      v-else
      :title="`${examPaper?.name || '我的试卷'} · 结果`"
      :attempt="examResult.attempt"
      :questions="examResult.questions"
      :summary="examResult.summary"
      :saving="savingGrade"
      @back="backToWorkspace"
      @save="saveExamGrades"
    />
  </AppPage>
</template>

<script setup>
import { useWindowSize } from '@vueuse/core'
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { phpExamApi, phpFreePaperApi, phpQuestionsApi } from '@/api/php-modules'
import { useSessionStore } from '@/store'
import AttemptRunner from '@/views/user/components/AttemptRunner.vue'
import {
  parseDbDate,
  plainTextSummary,
  questionTypeLabel,
  renderOption,
  renderQuestionContent,
} from '@/views/user/components/question-utils'
import ResultPanel from '@/views/user/components/ResultPanel.vue'
import PaperEditorModal from './components/PaperEditorModal.vue'
import QuestionTray from './components/QuestionTray.vue'

const router = useRouter()
const session = useSessionStore()
const { width: windowWidth } = useWindowSize()
const message = window.$message
const dialog = window.$dialog

const TYPE_ORDER = ['single', 'multiple', 'judge', 'fill', 'multi_fill', 'short']
const levelOptions = [
  { label: '全部学段', value: '' },
  { label: '初中', value: 'junior' },
  { label: '高中', value: 'senior' },
]
const typeTabOptions = [
  { label: '全部', value: '' },
  { label: '单选题', value: 'single' },
  { label: '多选题', value: 'multiple' },
  { label: '判断题', value: 'judge' },
  { label: '填空题', value: 'fill' },
  { label: '多空填空', value: 'multi_fill' },
  { label: '简答题', value: 'short' },
]
const difficultyOptions = [
  { label: '全部难度', value: 0 },
  { label: '★ 入门', value: 1 },
  { label: '★★ 基础', value: 2 },
  { label: '★★★ 进阶', value: 3 },
  { label: '★★★★ 拔高', value: 4 },
  { label: '★★★★★ 挑战', value: 5 },
]
const coverPalette = {
  语文: 'cover-amber',
  数学: 'cover-blue',
  英语: 'cover-violet',
  物理: 'cover-indigo',
  化学: 'cover-emerald',
  生物: 'cover-green',
  历史: 'cover-rose',
  地理: 'cover-cyan',
  道德与法治: 'cover-orange',
  政治: 'cover-orange',
}

/* ---------------- Page / tabs ---------------- */
const activeTab = ref('bank')
const bankTotalAll = ref(0)
const bankTopRef = ref(null)

function scrollPageTop() {
  nextTick(() => {
    document.querySelector('.user-content .cus-scroll')?.scrollTo({ top: 0, behavior: 'smooth' })
  })
}
function switchTab(tab) {
  activeTab.value = tab
  if (tab === 'mine')
    loadMine()
  scrollPageTop()
}
async function focusBank() {
  if (activeTab.value !== 'bank') {
    activeTab.value = 'bank'
    await nextTick()
  }
  bankTopRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
const selected = ref([])
const maxSelect = ref(100)
function goCrazy() {
  if (selected.value.length)
    return startCrazyFromTray()
  router.push('/app/crazy')
}

/* ---------------- Question bank ---------------- */
const bankLoading = ref(false)
const questions = ref([])
const total = ref(0)
const subjectOptions = ref([])
const filters = reactive({ education_level: '', subject: '', qtype: '', difficulty: 0, keyword: '' })
const pagination = reactive({ page: 1, pageSize: 8 })

async function loadSubjects() {
  try {
    const result = await phpQuestionsApi.subjects({ education_level: filters.education_level || undefined })
    subjectOptions.value = [
      { label: '全部科目', value: '' },
      ...(result.data?.subjects || []).map(subject => ({ label: subject, value: subject })),
    ]
    if (filters.subject && !subjectOptions.value.some(item => item.value === filters.subject))
      filters.subject = ''
  }
  catch (error) {
    message?.error(error.message || '科目加载失败')
  }
}

async function loadBank(page = pagination.page) {
  bankLoading.value = true
  try {
    const result = await phpFreePaperApi.bank({
      education_level: filters.education_level || undefined,
      subject: filters.subject || undefined,
      qtype: filters.qtype || undefined,
      difficulty: filters.difficulty || undefined,
      keyword: filters.keyword.trim() || undefined,
      page,
      page_size: pagination.pageSize,
    })
    const data = result.data || {}
    questions.value = data.items || []
    total.value = Number(data.total) || 0
    pagination.page = Number(data.page) || page
    maxSelect.value = Number(data.max_select) || 100
    if (pagination.page > 1 && !questions.value.length && total.value > 0) {
      pagination.page = Math.max(1, Number(data.total_pages) || 1)
      bankLoading.value = false
      return loadBank(pagination.page)
    }
  }
  catch (error) {
    message?.error(error.message || '题库加载失败')
  }
  finally {
    bankLoading.value = false
  }
}

async function loadHeroStats() {
  try {
    const result = await phpFreePaperApi.bank({ page: 1, page_size: 1 })
    bankTotalAll.value = Number(result.data?.total) || 0
  }
  catch {}
}

async function onLevelChange() {
  filters.subject = ''
  pagination.page = 1
  await loadSubjects()
  await loadBank(1)
}
function onFilterChange() {
  searchBank()
}
function applyType(type) {
  filters.qtype = type
  searchBank()
}
function searchBank() {
  pagination.page = 1
  loadBank(1)
}
function clearKeyword() {
  filters.keyword = ''
  searchBank()
}
async function resetFilters() {
  filters.education_level = ''
  filters.subject = ''
  filters.qtype = ''
  filters.difficulty = 0
  filters.keyword = ''
  pagination.page = 1
  await loadSubjects()
  await loadBank(1)
}
function handlePageChange(page) {
  pagination.page = page
  loadBank(page)
  nextTick(() => bankTopRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
function handlePageSizeChange(size) {
  pagination.pageSize = size
  pagination.page = 1
  loadBank(1)
}

/* ---------------- Helpers ---------------- */
function letter(index) {
  return String.fromCharCode(65 + index)
}
function levelLabel(value) {
  return value === 'junior' ? '初中' : value === 'senior' ? '高中' : (value || '通用')
}
function formatPoints(value) {
  const number = Number(value)
  if (!Number.isFinite(number))
    return '0'
  return Number.isInteger(number) ? String(number) : number.toFixed(1)
}
function stars(value) {
  const count = Math.min(5, Math.max(1, Number(value) || 1))
  return `${'★'.repeat(count)}${'☆'.repeat(5 - count)}`
}
function difficultyLabel(value) {
  const map = { 1: '入门', 2: '基础', 3: '进阶', 4: '拔高', 5: '挑战' }
  return map[Number(value)] || '基础'
}
function showQuestionOptions(question) {
  return Array.isArray(question.options)
    && question.options.length > 0
    && !['judge', 'fill'].includes(question.question_type)
}
function formatShortDate(value) {
  if (!value)
    return '刚刚'
  const date = parseDbDate(value)
  if (Number.isNaN(date.getTime()))
    return String(value)
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
}

/* ---------------- 试题栏 ---------------- */
const trayDrawerOpen = ref(false)
const trayBusy = ref(false)
const selectedMap = computed(() => new Set(selected.value.map(item => item.id)))
const selectedPointsText = computed(() => formatPoints(selected.value.reduce((sum, item) => sum + (Number(item.points) || 0), 0)))
const trayStorageKey = computed(() => `studyscape:free-paper:tray:${session.user?.id || 'guest'}`)
const drawerWidth = computed(() => Math.min(420, Math.max(320, Math.round(windowWidth.value * 0.92))))

function questionSnapshot(question, pointsOverride) {
  const bankPoints = Number(question.points ?? 1)
  const points = Number(pointsOverride ?? question.paper_points ?? bankPoints)
  return {
    id: Number(question.id),
    subject: question.subject || '',
    education_level: question.education_level || '',
    question_type: question.question_type || 'single',
    points: Number.isFinite(points) ? points : 1,
    default_points: Number.isFinite(bankPoints) && bankPoints > 0 ? bankPoints : 1,
    preview: plainTextSummary(question.content, 86) || `题目 Q${question.id}`,
  }
}
function toggleQuestion(question) {
  const index = selected.value.findIndex(item => item.id === question.id)
  if (index >= 0) {
    selected.value.splice(index, 1)
    return
  }
  if (selected.value.length >= maxSelect.value) {
    message?.warning(`试题栏最多可放 ${maxSelect.value} 道题`)
    return
  }
  selected.value.push(questionSnapshot(question))
}
function removeSelected(item) {
  const index = selected.value.findIndex(entry => entry.id === item.id)
  if (index >= 0)
    selected.value.splice(index, 1)
}
function clearSelected() {
  if (!selected.value.length)
    return
  if (selected.value.length === 1) {
    selected.value = []
    return
  }
  dialog?.warning({
    title: '清空试题栏',
    content: `确定移除已选的 ${selected.value.length} 道题吗？你的「我的试卷」不会受影响。`,
    positiveText: '清空',
    negativeText: '再想想',
    onPositiveClick: () => { selected.value = [] },
  })
}
function loadTray() {
  try {
    const raw = JSON.parse(localStorage.getItem(trayStorageKey.value) || '[]')
    if (!Array.isArray(raw))
      return
    const seen = new Set()
    const restored = []
    raw.forEach((item) => {
      const id = Number(item?.id)
      if (!id || seen.has(id) || restored.length >= 100)
        return
      const points = Number(item.points)
      if (!Number.isFinite(points) || points < 0.5 || points > 100)
        return
      seen.add(id)
      restored.push({
        id,
        subject: String(item.subject || ''),
        education_level: String(item.education_level || ''),
        question_type: String(item.question_type || 'single'),
        points,
        default_points: Number(item.default_points) || points,
        preview: String(item.preview || `题目 Q${id}`),
      })
    })
    selected.value = restored
  }
  catch {}
}
watch(selected, (value) => {
  try {
    localStorage.setItem(trayStorageKey.value, JSON.stringify(value))
  }
  catch {}
}, { deep: true })

function openEditorFromDrawer() {
  trayDrawerOpen.value = false
  openEditorCreate()
}
async function startCrazyFromTray() {
  if (!selected.value.length)
    return message?.warning('请先从题库选择题目')
  if (trayBusy.value)
    return
  trayBusy.value = true
  try {
    const result = await phpFreePaperApi.crazyStart({
      question_ids: selected.value.map(item => ({ id: item.id })),
    })
    const data = result.data || {}
    if (!data.attempt_id)
      throw new Error('未能创建刷题记录')
    trayDrawerOpen.value = false
    router.push({ path: '/app/crazy', query: { attempt_id: data.attempt_id } })
  }
  catch (error) {
    message?.error(error.message || '开始疯狂刷题失败')
  }
  finally {
    trayBusy.value = false
  }
}

/* ---------------- Preview ---------------- */
const previewShow = ref(false)
const previewLoading = ref(false)
const previewData = ref(null)
const previewIsSelected = computed(() => previewData.value ? selectedMap.value.has(previewData.value.id) : false)
const previewOptions = computed(() => showQuestionOptions(previewData.value || {}) ? previewData.value.options : [])
async function openPreview(question) {
  previewShow.value = true
  previewLoading.value = true
  previewData.value = null
  try {
    let full = questions.value.find(item => item.id === question.id)
    if (!full?.content) {
      const result = await phpQuestionsApi.get(question.id)
      full = result.data?.question || null
    }
    if (!full)
      throw new Error('题目不存在或已下架')
    previewData.value = full
  }
  catch (error) {
    message?.error(error.message || '题目加载失败')
    previewShow.value = false
  }
  finally {
    previewLoading.value = false
  }
}
function togglePreviewQuestion() {
  if (previewData.value)
    toggleQuestion(previewData.value)
}

/* ---------------- My papers ---------------- */
const loadingMine = ref(false)
const papers = ref([])
const startingId = ref(null)
const editingId = ref(null)

async function loadMine() {
  loadingMine.value = true
  try {
    const result = await phpFreePaperApi.mine()
    papers.value = result.data?.papers || []
  }
  catch (error) {
    message?.error(error.message || '我的试卷加载失败')
  }
  finally {
    loadingMine.value = false
  }
}
function paperCoverClass(paper) {
  return coverPalette[paper.subjects?.[0]] || 'cover-teal'
}
function paperTypeGroups(paper) {
  const counts = paper.type_counts || {}
  return TYPE_ORDER.filter(type => counts[type]).map(type => ({
    type,
    label: questionTypeLabel(type).replace('题', ''),
    count: counts[type],
  }))
}

const editorShow = ref(false)
const editorPaper = ref(null)
const editorItems = ref([])
const savingPaper = ref(false)

function openEditorCreate() {
  if (!selected.value.length)
    return message?.warning('请先从题库选择题目')
  const now = new Date()
  const subjects = [...new Set(selected.value.map(item => item.subject).filter(Boolean))]
  const mainSubject = subjects.length === 1 ? subjects[0] : (subjects.length > 1 ? '综合' : '')
  editorPaper.value = {
    name: `${mainSubject ? `${mainSubject} · ` : ''}我的专属练习 · ${now.getMonth() + 1}月${now.getDate()}日`,
    description: '',
    duration_minutes: 45,
  }
  editorItems.value = selected.value.map(item => ({ ...item }))
  editorShow.value = true
}

async function openEditorEdit(paper) {
  if (paper.attempt_count > 0)
    return message?.info('这份试卷已有作答记录，不能再修改题目或设置')
  editingId.value = paper.id
  try {
    const result = await phpFreePaperApi.get(paper.id)
    const data = result.data || {}
    editorPaper.value = data.paper || paper
    editorItems.value = (data.questions || []).map(question => questionSnapshot(question, question.paper_points))
    editorShow.value = true
  }
  catch (error) {
    message?.error(error.message || '试卷加载失败')
  }
  finally {
    editingId.value = null
  }
}

async function savePaper(payload) {
  if (savingPaper.value)
    return
  savingPaper.value = true
  try {
    const isEdit = Boolean(payload.paper_id)
    await phpFreePaperApi.save(payload)
    message?.success(isEdit ? '试卷已更新' : '试卷已保存，可以开始考试或疯狂刷题啦')
    editorShow.value = false
    if (!isEdit)
      selected.value = []
    await loadMine()
    activeTab.value = 'mine'
    scrollPageTop()
  }
  catch (error) {
    message?.error(error.message || '保存试卷失败')
  }
  finally {
    savingPaper.value = false
  }
}

function deletePaper(paper) {
  dialog?.warning({
    title: '删除我的试卷',
    content: paper.attempt_count > 0
      ? `《${paper.name}》已有 ${paper.attempt_count} 次作答记录，删除试卷会一并清除这些记录，且无法恢复。确定继续吗？`
      : `确定删除《${paper.name}》吗？删除后无法恢复。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await phpFreePaperApi.remove(paper.id)
        message?.success('试卷已删除')
        await loadMine()
      }
      catch (error) {
        message?.error(error.message || '删除试卷失败')
        return false
      }
    },
  })
}

function startCrazyFromPaper(paper) {
  router.push({ path: '/app/crazy', query: { paper_id: paper.id } })
}

/* ---------------- Exam attempt on my paper ---------------- */
const examView = ref('workspace')
const examPaper = ref(null)
const examQuestions = ref([])
const examResult = ref({ attempt: null, questions: [], summary: {} })
const currentAttemptId = ref(null)
const attemptDuration = ref(0)
const startedAt = ref('')
const submitting = ref(false)
const savingGrade = ref(false)
const draftKey = computed(() => currentAttemptId.value ? `exam-draft-${currentAttemptId.value}` : '')

async function startOrResumePaper(paper) {
  if (paper.in_progress_attempt_id)
    return resumePaperAttempt(paper.in_progress_attempt_id, paper)
  if (paper.duration_minutes > 0) {
    // eslint-disable-next-line no-alert
    const confirmed = window.confirm(`《${paper.name}》限时 ${paper.duration_minutes} 分钟，开始后将立即计时，确定开始吗？`)
    if (!confirmed)
      return
  }
  startingId.value = paper.id
  try {
    const result = await phpFreePaperApi.start(paper.id)
    enterExamAttempt(result.data || {}, paper)
    message?.success('已开始考试，沉下心来，加油！')
  }
  catch (error) {
    message?.error(error.message || '开始考试失败')
  }
  finally {
    startingId.value = null
  }
}

async function resumePaperAttempt(attemptId, paper) {
  startingId.value = paper?.id || null
  try {
    const result = await phpExamApi.get(attemptId)
    const data = result.data || {}
    if (data.attempt?.status === 'submitted') {
      await showExamResult({ id: attemptId, paper_id: data.attempt?.paper_id })
      return
    }
    enterExamAttempt(data, data.paper || paper)
  }
  catch (error) {
    message?.error(error.message || '恢复考试失败')
  }
  finally {
    startingId.value = null
  }
}

function enterExamAttempt(data, paper) {
  const aid = data.attempt_id || data.attempt?.id
  if (!aid) {
    message?.error('未获取到作答记录')
    return
  }
  currentAttemptId.value = aid
  examPaper.value = data.paper || paper || null
  examQuestions.value = Array.isArray(data.questions) ? data.questions : []
  attemptDuration.value = Number(data.attempt?.duration_minutes ?? examPaper.value?.duration_minutes ?? 0)
  startedAt.value = data.attempt?.started_at || ''
  examResult.value = { attempt: null, questions: [], summary: {} }
  examView.value = 'doing'
  trayDrawerOpen.value = false
  scrollPageTop()
}

async function submitExam(answers, forced = false) {
  if (!currentAttemptId.value)
    return
  submitting.value = true
  const payload = examQuestions.value.map((question) => {
    let value = answers[question.id]
    if (['multi', 'multiple', 'multi_fill'].includes(question.question_type) && !Array.isArray(value))
      value = []
    if (!Array.isArray(value) && value == null)
      value = ''
    return { question_id: question.id, student_answer: value }
  })
  try {
    const result = await phpExamApi.submit({ attempt_id: currentAttemptId.value, answers: payload })
    if (result.data?.overdue || forced)
      message?.warning('已提交，部分作答可能超时')
    await showExamResult({ id: currentAttemptId.value })
  }
  catch (error) {
    message?.error(error.message || '提交答卷失败')
  }
  finally {
    submitting.value = false
  }
}

async function showExamResult(attempt) {
  const id = attempt.id || currentAttemptId.value
  if (!id)
    return
  try {
    const result = await phpExamApi.result(id)
    examResult.value = result.data || { attempt: null, questions: [], summary: {} }
    currentAttemptId.value = id
    examPaper.value = result.data?.paper || examPaper.value
    examView.value = 'result'
    scrollPageTop()
    await loadMine()
  }
  catch (error) {
    message?.error(error.message || '结果加载失败')
  }
}

async function saveExamGrades(grades) {
  if (!currentAttemptId.value)
    return
  savingGrade.value = true
  try {
    await phpExamApi.selfGrade({ attempt_id: currentAttemptId.value, grades })
    message?.success('自评已保存')
    await showExamResult({ id: currentAttemptId.value })
  }
  catch (error) {
    message?.error(error.message || '保存自评失败')
  }
  finally {
    savingGrade.value = false
  }
}

function backToWorkspace() {
  examView.value = 'workspace'
  activeTab.value = 'mine'
  loadMine()
  scrollPageTop()
}

onMounted(async () => {
  loadTray()
  if (session.defaultEducationLevel)
    filters.education_level = session.defaultEducationLevel
  loadHeroStats()
  await Promise.all([loadSubjects(), loadBank(1), loadMine()])
})
</script>

<style scoped>
.free-paper-page {
  --fp-ink: #0f2e2c;
  --fp-teal: #0f766e;
  --fp-orange: #f97316;
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: var(--fp-text, #1f2937);
}

/* ================= Hero ================= */
.fp-hero {
  position: relative;
  display: flex;
  align-items: stretch;
  min-height: 322px;
  overflow: hidden;
  color: #fff;
  background:
    radial-gradient(circle at 80% 20%, rgba(45, 212, 191, 0.3), transparent 38%),
    radial-gradient(circle at 8% 110%, rgba(251, 146, 60, 0.23), transparent 36%),
    linear-gradient(122deg, #0b2f33 0%, #0e4f52 46%, #0d5d5a 100%);
  border-radius: 24px;
  box-shadow: 0 18px 44px rgba(11, 62, 64, 0.2);
}
.fp-hero::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  background-image: radial-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px);
  background-size: 22px 22px;
  opacity: 0.35;
  mask-image: linear-gradient(90deg, transparent 30%, #000 100%);
}
.fp-hero-copy {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  min-width: 0;
  padding: 34px 26px 30px 38px;
}
.fp-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px 5px 9px;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.08em;
  color: #ccfbf1;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(153, 246, 228, 0.22);
  border-radius: 99px;
  backdrop-filter: blur(8px);
}
.fp-kicker-dot {
  width: 6px;
  height: 6px;
  background: #5eead4;
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgba(94, 234, 212, 0.15);
}
.fp-kicker em {
  font-size: 10px;
  font-style: normal;
  font-weight: 600;
  letter-spacing: 0.16em;
  opacity: 0.55;
}
.fp-hero h1 {
  margin: 16px 0 10px;
  font-size: clamp(26px, 3.1vw, 36px);
  font-weight: 760;
  line-height: 1.28;
  letter-spacing: 0.01em;
}
.fp-hero h1 span {
  color: #fbd38d;
}
.fp-hero-desc {
  max-width: 560px;
  margin: 0;
  font-size: 13px;
  line-height: 1.85;
  color: rgba(226, 252, 247, 0.76);
}
.fp-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
.fp-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 20px;
  font: inherit;
  font-size: 13.5px;
  font-weight: 650;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.16s,
    box-shadow 0.16s,
    background 0.16s;
}
.fp-cta:hover {
  transform: translateY(-1px);
}
.fp-cta--light {
  color: #0b3b3c;
  background: #fff;
  box-shadow: 0 8px 20px rgba(4, 32, 34, 0.25);
}
.fp-cta--light:hover {
  box-shadow: 0 11px 24px rgba(4, 32, 34, 0.32);
}
.fp-cta--ghost {
  color: #fff4e6;
  background: rgba(249, 115, 22, 0.16);
  border: 1px solid rgba(253, 186, 116, 0.45);
}
.fp-cta--ghost:hover {
  background: rgba(249, 115, 22, 0.26);
}
.fp-cta-plus {
  font-size: 17px;
  font-weight: 500;
  line-height: 1;
}
.fp-cta-bolt {
  font-size: 16px;
  line-height: 1;
}
.fp-hero-stats {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 22px;
}
.fp-hero-stats > div {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.fp-hero-stats strong {
  font-size: 19px;
  font-weight: 720;
  color: #fef3c7;
  font-variant-numeric: tabular-nums;
}
.fp-hero-stats span {
  font-size: 11px;
  color: rgba(226, 252, 247, 0.6);
}
.fp-hero-stats > i {
  width: 1px;
  height: 16px;
  background: rgba(204, 251, 241, 0.18);
}
.fp-hero.is-compact {
  min-height: 0;
}
.fp-hero.is-compact .fp-hero-art {
  display: none;
}
.fp-hero.is-compact .fp-hero-copy {
  padding: 24px 34px 23px;
}
.fp-hero.is-compact h1 {
  margin: 11px 0 7px;
  font-size: clamp(23px, 2.5vw, 30px);
}
.fp-hero.is-compact .fp-hero-desc {
  max-width: 760px;
}
.fp-hero.is-compact .fp-hero-actions {
  margin-top: 14px;
}
.fp-hero.is-compact .fp-hero-stats {
  margin-top: 14px;
}

/* Decorative stack */
.fp-hero-art {
  position: relative;
  z-index: 1;
  flex: 0 0 42%;
  min-width: 330px;
  max-width: 480px;
  min-height: 322px;
}
.fp-art-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(2px);
}
.fp-art-glow--a {
  top: 28px;
  right: 58px;
  width: 210px;
  height: 210px;
  background: radial-gradient(circle, rgba(45, 212, 191, 0.28), transparent 66%);
}
.fp-art-glow--b {
  right: 180px;
  bottom: 8px;
  width: 160px;
  height: 160px;
  background: radial-gradient(circle, rgba(251, 146, 60, 0.22), transparent 66%);
}
.fp-art-grid {
  position: absolute;
  top: 50%;
  right: 36px;
  width: 230px;
  height: 230px;
  border: 1px solid rgba(153, 246, 228, 0.14);
  border-radius: 50%;
  transform: translateY(-50%);
  box-shadow:
    0 0 0 22px rgba(153, 246, 228, 0.03),
    0 0 0 52px rgba(153, 246, 228, 0.025);
}
.fp-art-sheet {
  position: absolute;
  right: 54px;
  width: 258px;
  height: 176px;
  padding: 24px 22px;
  border-radius: 17px;
}
.fp-art-sheet i {
  display: block;
  height: 8px;
  margin-bottom: 12px;
  border-radius: 6px;
}
.fp-art-sheet--back {
  top: 46px;
  background: rgba(204, 251, 241, 0.12);
  border: 1px solid rgba(204, 251, 241, 0.15);
  transform: rotate(9deg);
}
.fp-art-sheet--back i {
  background: rgba(204, 251, 241, 0.22);
}
.fp-art-sheet--back i:nth-child(1) {
  width: 42%;
}
.fp-art-sheet--back i:nth-child(2) {
  width: 72%;
}
.fp-art-sheet--back i:nth-child(3) {
  width: 56%;
}
.fp-art-sheet--mid {
  top: 58px;
  right: 72px;
  background: rgba(240, 253, 250, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.25);
  transform: rotate(-6deg);
}
.fp-art-sheet--mid i {
  background: rgba(255, 255, 255, 0.33);
}
.fp-art-sheet--mid i:nth-child(1) {
  width: 52%;
}
.fp-art-sheet--mid i:nth-child(2) {
  width: 88%;
}
.fp-art-sheet--mid i:nth-child(3) {
  width: 76%;
}
.fp-art-sheet--mid i:nth-child(4) {
  width: 40%;
}
.fp-art-question {
  position: absolute;
  top: 66px;
  right: 58px;
  width: 258px;
  padding: 16px 18px 15px;
  color: #163c3d;
  background: linear-gradient(155deg, #ffffff, #f5fffd);
  border-radius: 17px;
  box-shadow:
    0 22px 42px rgba(3, 32, 34, 0.34),
    0 2px 6px rgba(3, 32, 34, 0.12);
  transform: rotate(2.5deg);
}
.fp-art-q-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.fp-art-q-top span {
  padding: 2px 8px;
  font-size: 10px;
  font-weight: 650;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 6px;
}
.fp-art-q-top small {
  font-size: 9px;
  color: #7b9697;
}
.fp-art-q-title {
  margin-bottom: 11px;
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.5;
}
.fp-art-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.fp-art-options span {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 7px;
  font-size: 9.5px;
  color: #476466;
  background: #f2f9f8;
  border-radius: 7px;
  white-space: nowrap;
}
.fp-art-options b {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  font-size: 8.5px;
  color: #0f766e;
  background: #fff;
  border: 1px solid #d5efec;
  border-radius: 50%;
}
.fp-art-add {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 12px;
  padding: 7px;
  font-size: 11px;
  font-weight: 650;
  color: #0f766e;
  background: #ecfdf9;
  border: 1px dashed #99e1d8;
  border-radius: 8px;
}
.fp-art-add i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  font-size: 11px;
  font-style: normal;
  color: #fff;
  background: #0f766e;
  border-radius: 50%;
}
.fp-art-chip {
  position: absolute;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 13px 9px 10px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 13px;
  box-shadow: 0 12px 26px rgba(3, 32, 34, 0.25);
  backdrop-filter: blur(10px);
}
.fp-art-chip--tray {
  top: 30px;
  right: 28px;
  transform: rotate(-3deg);
}
.fp-art-chip--crazy {
  right: 24px;
  bottom: 22px;
  transform: rotate(2deg);
}
.fp-art-chip-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 31px;
  height: 31px;
  font-size: 16px;
  background: #e6fffa;
  border-radius: 10px;
}
.fp-art-chip--crazy .fp-art-chip-icon {
  background: #fff7ed;
}
.fp-art-chip > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
  color: #163c3d;
}
.fp-art-chip small {
  font-size: 9px;
  color: #7b9697;
}
.fp-art-chip strong {
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

/* ================= Tabs ================= */
.fp-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.09);
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(15, 76, 82, 0.04);
}
.fp-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 16px;
  font: inherit;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: none;
  border-radius: 11px;
  cursor: pointer;
  transition: all 0.16s;
}
.fp-tab:hover {
  color: #0f766e;
  background: rgba(20, 184, 166, 0.06);
}
.fp-tab.is-active {
  color: #0f4f4b;
  background: linear-gradient(135deg, #d5faf4, #ecfdf9);
  box-shadow: inset 0 0 0 1px rgba(20, 184, 166, 0.14);
}
.fp-tab-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.fp-tab-hint {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 21px;
  height: 19px;
  padding: 0 6px;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(15, 118, 110, 0.09);
  border-radius: 99px;
}
.fp-tab.is-active .fp-tab-hint {
  color: #fff;
  background: #0f766e;
}
.fp-tabs-spacer {
  flex: 1;
}
.fp-tray-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 6px;
  padding: 8px 12px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  color: #0f766e;
  background: #f0fdfa;
  border: 1px solid #ccfbf1;
  border-radius: 11px;
  cursor: pointer;
}
.fp-tray-link b {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  font-size: 10.5px;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 99px;
}
.fp-tray-link.has-items {
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #14b8a6);
  border-color: transparent;
}
.fp-tray-link.has-items b {
  color: #b45309;
  background: #fef3c7;
}

/* ================= Workspace ================= */
.fp-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.fp-bank {
  min-width: 0;
}
.fp-tray-aside {
  display: none;
}
.fp-bank-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}
.fp-section-kicker {
  display: block;
  margin-bottom: 3px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: #14b8a6;
}
.fp-bank-head h2,
.fp-mine-head h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 760;
  letter-spacing: 0.005em;
}
.fp-bank-head p,
.fp-mine-head p {
  margin: 5px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--fp-text-3, #6b7280);
}
.fp-bank-head p b {
  color: #0f766e;
  font-weight: 700;
}
.fp-bank-head-play {
  display: none;
  align-items: center;
  gap: 9px;
  flex: 0 0 auto;
  padding: 8px 12px;
  background: linear-gradient(135deg, #fff7ed, #fffbeb);
  border: 1px solid #fed7aa;
  border-radius: 13px;
}
.fp-play-dot {
  width: 8px;
  height: 8px;
  background: #f97316;
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgba(249, 115, 22, 0.13);
}
.fp-bank-head-play > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.fp-bank-head-play small {
  font-size: 9.5px;
  color: #a16207;
}
.fp-bank-head-play button {
  padding: 0;
  font: inherit;
  font-size: 11.5px;
  font-weight: 650;
  color: #c2410c;
  background: transparent;
  border: none;
  cursor: pointer;
}
.fp-bank-tools {
  padding: 14px;
  margin-bottom: 12px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.09);
  border-radius: 17px;
  box-shadow: 0 4px 16px rgba(15, 76, 82, 0.035);
}
.fp-search-row {
  display: flex;
  gap: 8px;
}
.fp-search-box {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 38px;
  padding: 0 12px;
  color: #94a3b8;
  background: rgba(240, 253, 250, 0.65);
  border: 1px solid rgba(15, 118, 110, 0.12);
  border-radius: 11px;
  transition: all 0.16s;
}
.fp-search-box:focus-within {
  background: #fff;
  border-color: rgba(13, 148, 136, 0.55);
  box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.11);
  color: #0f766e;
}
.fp-search-box input {
  flex: 1;
  min-width: 0;
  padding: 0;
  font: inherit;
  font-size: 13px;
  color: var(--fp-text, #1f2937);
  background: transparent;
  border: none;
  outline: none;
}
.fp-search-box input::placeholder {
  color: #9ca3af;
}
.fp-search-box input::-webkit-search-cancel-button {
  display: none;
}
.fp-search-clear {
  width: 22px;
  height: 22px;
  padding: 0;
  font-size: 18px;
  line-height: 1;
  color: #94a3b8;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
}
.fp-search-clear:hover {
  color: #475569;
  background: #e2e8f0;
}
.fp-search-btn {
  padding: 0 19px;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #0d9488);
  border: none;
  border-radius: 11px;
  cursor: pointer;
  box-shadow: 0 4px 10px rgba(15, 118, 110, 0.18);
}
.fp-search-btn:hover {
  filter: brightness(1.05);
}
.fp-type-tabs {
  display: flex;
  gap: 5px;
  margin-top: 12px;
  overflow-x: auto;
  scrollbar-width: none;
}
.fp-type-tabs::-webkit-scrollbar {
  display: none;
}
.fp-type-tab {
  flex: 0 0 auto;
  padding: 6px 13px;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  color: var(--fp-text-2, #4b5563);
  background: var(--fp-surface-2, #f3f4f6);
  border: 1px solid transparent;
  border-radius: 99px;
  cursor: pointer;
  transition: all 0.15s;
}
.fp-type-tab:hover {
  color: #0f766e;
  background: #ecfdf9;
}
.fp-type-tab.is-active {
  font-weight: 650;
  color: #0f5d56;
  background: #d5faf4;
  border-color: rgba(20, 184, 166, 0.22);
}
.fp-filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed rgba(15, 118, 110, 0.12);
}
.fp-filter-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
}
.fp-filter-item > span {
  flex: 0 0 auto;
  white-space: nowrap;
}
.fp-filter-item :deep(.n-select) {
  width: 122px;
}
.fp-filter-item--difficulty :deep(.n-select) {
  width: 130px;
}
.fp-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  padding: 5px 4px;
  font: inherit;
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: none;
  cursor: pointer;
  white-space: nowrap;
}
.fp-reset-btn:hover {
  color: #0f766e;
}

/* ================= Question cards ================= */
.fp-question-list {
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.fp-q-card {
  position: relative;
  padding: 15px 17px 12px;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.1);
  border-radius: 17px;
  box-shadow: 0 3px 12px rgba(15, 76, 82, 0.032);
  transition:
    border-color 0.18s,
    box-shadow 0.18s,
    transform 0.18s;
}
.fp-q-card:hover {
  border-color: rgba(13, 148, 136, 0.28);
  box-shadow: 0 9px 24px rgba(15, 76, 82, 0.075);
  transform: translateY(-1px);
}
.fp-q-card.is-selected {
  border-color: rgba(20, 184, 166, 0.5);
  background: linear-gradient(155deg, rgba(240, 253, 250, 0.85), var(--fp-surface, #fff) 38%);
  box-shadow: 0 7px 20px rgba(13, 148, 136, 0.08);
}
.fp-q-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 9px;
}
.fp-q-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}
.fp-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.5;
  border-radius: 6px;
  white-space: nowrap;
}
.fp-badge--subject {
  color: #0f5d56;
  background: #e6fffa;
}
.fp-badge--type {
  color: #2563eb;
  background: #eff6ff;
}
.fp-badge--single {
  color: #2563eb;
  background: #eff6ff;
}
.fp-badge--multiple {
  color: #7c3aed;
  background: #f5f3ff;
}
.fp-badge--judge {
  color: #b45309;
  background: #fffbeb;
}
.fp-badge--fill {
  color: #047857;
  background: #ecfdf5;
}
.fp-badge--multi_fill {
  color: #0e7490;
  background: #ecfeff;
}
.fp-badge--short {
  color: #be185d;
  background: #fdf2f8;
}
.fp-badge--level {
  color: var(--fp-text-3, #6b7280);
  background: var(--fp-surface-2, #f3f4f6);
  font-weight: 500;
}
.fp-q-head-right {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 9px;
}
.fp-q-diff {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: var(--fp-text-3, #6b7280);
  white-space: nowrap;
}
.fp-q-diff i {
  font-size: 9px;
  font-style: normal;
  letter-spacing: 0.05em;
  color: #f59e0b;
}
.fp-q-id {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 10px;
  color: var(--fp-text-3, #9ca3af);
  opacity: 0.75;
}
.fp-q-content {
  max-height: 150px;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.85;
  color: var(--fp-text, #1f2937);
  overflow-wrap: anywhere;
}
.fp-q-content :deep(img) {
  max-width: 100%;
  max-height: 180px;
  height: auto;
  object-fit: contain;
  border-radius: 5px;
}
.fp-q-content :deep(table) {
  max-width: 100%;
  border-collapse: collapse;
  overflow-x: auto;
  display: block;
}
.fp-q-content :deep(.katex-display) {
  margin: 6px 0;
  overflow-x: auto;
  overflow-y: hidden;
}
.fp-q-content :deep(.question-blank) {
  display: inline-block;
  padding: 1px 7px;
  margin: 0 2px;
  font-size: 11px;
  color: #0f766e;
  background: #e6fffa;
  border-radius: 4px;
}
.fp-q-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 14px;
  margin-top: 8px;
}
.fp-q-option {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 4px 6px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--fp-text-2, #4b5563);
  background: rgba(248, 250, 252, 0.7);
  border-radius: 7px;
}
.fp-option-letter {
  display: inline-flex;
  flex: 0 0 19px;
  align-items: center;
  justify-content: center;
  width: 19px;
  height: 19px;
  margin-top: 1px;
  font-size: 10.5px;
  font-weight: 700;
  color: #0f766e;
  background: #fff;
  border: 1px solid rgba(15, 118, 110, 0.17);
  border-radius: 50%;
}
.fp-option-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.fp-option-text :deep(img) {
  max-width: 100%;
  max-height: 100px;
  object-fit: contain;
  vertical-align: middle;
}
.fp-option-text :deep(p) {
  margin: 0;
}
.fp-q-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 11px;
  padding-top: 10px;
  border-top: 1px dashed rgba(15, 118, 110, 0.11);
}
.fp-q-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}
.fp-points-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
  white-space: nowrap;
}
.fp-points-pill > i {
  width: 5px;
  height: 5px;
  margin-right: 2px;
  background: #f59e0b;
  border-radius: 50%;
}
.fp-points-pill b {
  font-weight: 700;
  color: #b45309;
}
.fp-preview-link {
  padding: 2px 0;
  font: inherit;
  font-size: 11.5px;
  color: #0f766e;
  background: transparent;
  border: none;
  cursor: pointer;
  white-space: nowrap;
}
.fp-preview-link:hover {
  text-decoration: underline;
}
.fp-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  padding: 7px 13px;
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  color: #0f766e;
  background: #ecfdf9;
  border: 1px solid rgba(15, 118, 110, 0.2);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.16s;
  white-space: nowrap;
}
.fp-add-btn:hover {
  color: #fff;
  background: #0f766e;
  border-color: #0f766e;
  box-shadow: 0 5px 12px rgba(15, 118, 110, 0.2);
}
.fp-add-btn.is-added {
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #14b8a6);
  border-color: transparent;
  box-shadow: 0 4px 10px rgba(20, 184, 166, 0.2);
}
.fp-add-btn.is-added:hover {
  filter: brightness(0.97);
}
.fp-bank-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56px 20px 62px;
  text-align: center;
  background: var(--fp-surface, #fff);
  border: 1px dashed rgba(15, 118, 110, 0.16);
  border-radius: 17px;
}
.fp-empty-illustration {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 74px;
  height: 74px;
  margin-bottom: 12px;
  color: #14b8a6;
  background: radial-gradient(circle at 35% 30%, #ccfbf1, #f0fdfa);
  border-radius: 50%;
  border: 1px dashed rgba(15, 118, 110, 0.25);
}
.fp-empty-illustration span {
  font-size: 30px;
  font-weight: 750;
  transform: rotate(8deg);
}
.fp-bank-empty h3 {
  margin: 0 0 5px;
  font-size: 15px;
  font-weight: 700;
}
.fp-bank-empty p {
  margin: 0 0 14px;
  font-size: 12px;
  color: var(--fp-text-3, #6b7280);
  line-height: 1.6;
}
.fp-text-action {
  padding: 2px 0;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  color: #0f766e;
  background: transparent;
  border: none;
  cursor: pointer;
}
.fp-text-action:hover {
  text-decoration: underline;
}
.fp-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 16px;
  padding: 4px 2px;
}
.fp-pagination-summary {
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
}

/* ================= My papers ================= */
.fp-mine {
  display: flex;
  flex-direction: column;
}
.fp-mine-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}
.fp-mine-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 24px;
  margin-left: 4px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 700;
  color: #0f766e;
  vertical-align: middle;
  background: #ccfbf1;
  border-radius: 99px;
}
.fp-outline-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 14px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  color: #0f766e;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.25);
  border-radius: 11px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s;
}
.fp-outline-btn:hover {
  background: #ecfdf9;
  border-color: #14b8a6;
}
.fp-outline-btn span {
  font-size: 15px;
  font-weight: 500;
}
.fp-paper-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.fp-paper-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--fp-surface, #fff);
  border: 1px solid rgba(15, 118, 110, 0.1);
  border-radius: 19px;
  box-shadow: 0 6px 18px rgba(15, 76, 82, 0.055);
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}
.fp-paper-card:hover {
  box-shadow: 0 13px 30px rgba(15, 76, 82, 0.1);
  transform: translateY(-2px);
}
.fp-paper-cover {
  position: relative;
  overflow: hidden;
  min-height: 142px;
  padding: 17px 18px 15px;
  color: #fff;
  background: linear-gradient(130deg, #0f766e, #14b8a6);
}
.fp-paper-cover.cover-blue {
  background: linear-gradient(130deg, #1e3a8a, #2563eb 60%, #38bdf8);
}
.fp-paper-cover.cover-violet {
  background: linear-gradient(130deg, #4c1d95, #7c3aed 60%, #c084fc);
}
.fp-paper-cover.cover-indigo {
  background: linear-gradient(130deg, #312e81, #4f46e5 60%, #818cf8);
}
.fp-paper-cover.cover-emerald {
  background: linear-gradient(130deg, #065f46, #059669 60%, #34d399);
}
.fp-paper-cover.cover-green {
  background: linear-gradient(130deg, #14532d, #16a34a 60%, #86efac);
}
.fp-paper-cover.cover-amber {
  background: linear-gradient(130deg, #92400e, #d97706 60%, #fbbf24);
}
.fp-paper-cover.cover-orange {
  background: linear-gradient(130deg, #9a3412, #ea580c 60%, #fdba74);
}
.fp-paper-cover.cover-rose {
  background: linear-gradient(130deg, #881337, #e11d48 60%, #fb7185);
}
.fp-paper-cover.cover-cyan {
  background: linear-gradient(130deg, #164e63, #0891b2 60%, #67e8f9);
}
.fp-paper-cover.cover-teal {
  background: linear-gradient(130deg, #115e59, #0d9488 60%, #5eead4);
}
.fp-cover-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
.fp-cover-orb--a {
  top: -42px;
  right: -26px;
  width: 154px;
  height: 154px;
  background: rgba(255, 255, 255, 0.12);
}
.fp-cover-orb--b {
  right: 54px;
  bottom: -76px;
  width: 146px;
  height: 146px;
  border: 24px solid rgba(255, 255, 255, 0.08);
}
.fp-paper-cover-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fp-paper-subject {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  font-size: 10.5px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  backdrop-filter: blur(4px);
}
.fp-paper-qcount {
  padding: 2px 7px;
  font-size: 10.5px;
  background: rgba(0, 0, 0, 0.14);
  border-radius: 99px;
}
.fp-paper-name {
  position: relative;
  z-index: 1;
  margin: 13px 0 11px;
  font-size: 18px;
  font-weight: 750;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.fp-paper-cover-foot {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}
.fp-paper-cover-foot span {
  padding: 2px 7px;
  font-size: 10px;
  color: rgba(255, 255, 255, 0.83);
  background: rgba(255, 255, 255, 0.12);
  border-radius: 5px;
}
.fp-paper-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 14px 17px 10px;
}
.fp-paper-desc {
  display: -webkit-box;
  min-height: 39px;
  margin: 0 0 12px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.65;
  color: var(--fp-text-2, #4b5563);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
}
.fp-paper-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 4px;
  background: rgba(240, 253, 250, 0.55);
  border-radius: 11px;
}
.fp-paper-stats > div {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
}
.fp-paper-stats > i {
  width: 1px;
  height: 23px;
  background: rgba(15, 118, 110, 0.11);
}
.fp-paper-stats span {
  font-size: 10px;
  color: var(--fp-text-3, #6b7280);
}
.fp-paper-stats strong {
  font-size: 13px;
  font-weight: 700;
  color: var(--fp-text, #1f2937);
  white-space: nowrap;
}
.fp-paper-stats strong small {
  margin-left: 1px;
  font-size: 9px;
  font-weight: 400;
  color: var(--fp-text-3, #6b7280);
}
.fp-paper-time {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;
  font-size: 10.5px;
  color: var(--fp-text-3, #9ca3af);
}
.fp-in-progress {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #b45309;
}
.fp-in-progress i {
  width: 5px;
  height: 5px;
  background: #f59e0b;
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.15);
}
.fp-paper-actions {
  padding: 0 17px 14px;
}
.fp-paper-main-actions {
  display: flex;
  gap: 8px;
}
.fp-paper-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  flex: 1;
  height: 38px;
  padding: 0 12px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 650;
  border: none;
  border-radius: 11px;
  cursor: pointer;
  transition: all 0.16s;
  white-space: nowrap;
}
.fp-paper-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.fp-paper-btn--exam {
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #0d9488);
  box-shadow: 0 4px 11px rgba(15, 118, 110, 0.22);
}
.fp-paper-btn--exam:hover:not(:disabled) {
  box-shadow: 0 7px 15px rgba(15, 118, 110, 0.28);
  transform: translateY(-1px);
}
.fp-paper-btn--crazy {
  color: #c2410c;
  background: #fff7ed;
  border: 1px solid #fed7aa;
}
.fp-paper-btn--crazy:hover:not(:disabled) {
  background: #ffedd5;
  border-color: #fdba74;
}
.fp-paper-extra {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 9px;
  font-size: 11px;
  color: #d1d5db;
}
.fp-paper-extra button {
  padding: 1px 2px;
  font: inherit;
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
  background: transparent;
  border: none;
  cursor: pointer;
}
.fp-paper-extra button:hover:not(:disabled) {
  color: #0f766e;
}
.fp-paper-extra button.is-danger:hover {
  color: #dc2626;
}
.fp-paper-extra button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.fp-mine-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 44px 22px 52px;
  text-align: center;
  background: var(--fp-surface, #fff);
  border: 1px dashed rgba(15, 118, 110, 0.18);
  border-radius: 20px;
}
.fp-mine-empty-art {
  position: relative;
  width: 170px;
  height: 124px;
  margin-bottom: 16px;
}
.fp-empty-sheet {
  position: absolute;
  width: 96px;
  height: 112px;
  padding: 20px 14px;
  background: #fff;
  border: 1px solid #ccfbf1;
  border-radius: 12px;
  box-shadow: 0 8px 20px rgba(15, 76, 82, 0.1);
}
.fp-empty-sheet i {
  display: block;
  height: 6px;
  margin-bottom: 9px;
  background: #d5f5f0;
  border-radius: 4px;
}
.fp-empty-sheet i:nth-child(1) {
  width: 55%;
  background: #99f6e4;
}
.fp-empty-sheet i:nth-child(2) {
  width: 92%;
}
.fp-empty-sheet i:nth-child(3) {
  width: 72%;
}
.fp-empty-sheet.sheet-1 {
  left: 18px;
  top: 4px;
  transform: rotate(-9deg);
}
.fp-empty-sheet.sheet-2 {
  right: 18px;
  top: 8px;
  transform: rotate(8deg);
  background: #f0fdfa;
}
.fp-empty-plus {
  position: absolute;
  left: 50%;
  bottom: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  font-size: 22px;
  font-weight: 400;
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #14b8a6);
  border: 3px solid var(--fp-surface, #fff);
  border-radius: 50%;
  transform: translateX(-50%);
  box-shadow: 0 5px 12px rgba(15, 118, 110, 0.25);
}
.fp-mine-empty h3 {
  margin: 0 0 6px;
  font-size: 17px;
  font-weight: 750;
}
.fp-mine-empty p {
  max-width: 450px;
  margin: 0;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--fp-text-3, #6b7280);
}
.fp-empty-steps {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  margin: 16px 0 18px;
  font-size: 11.5px;
  color: var(--fp-text-2, #4b5563);
}
.fp-empty-steps span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  background: #f0fdfa;
  border-radius: 99px;
}
.fp-empty-steps span i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  font-size: 9.5px;
  font-style: normal;
  font-weight: 700;
  color: #0f766e;
  background: #ccfbf1;
  border-radius: 50%;
}
.fp-empty-steps em {
  font-style: normal;
  color: #99f6e4;
}
.fp-mine-empty-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 20px;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #0d9488);
  border: none;
  border-radius: 11px;
  cursor: pointer;
  box-shadow: 0 5px 13px rgba(15, 118, 110, 0.22);
}
.fp-mine-empty-btn:hover {
  filter: brightness(1.05);
}

/* ================= Preview modal ================= */
.fp-preview {
  font-size: 14px;
  line-height: 1.85;
}
.fp-preview-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}
.fp-preview-content {
  padding: 8px 0 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.fp-preview-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 6px;
}
.fp-preview-content :deep(table) {
  max-width: 100%;
  display: block;
  overflow-x: auto;
}
.fp-preview-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 12px;
  margin-top: 2px;
}
.fp-preview-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  background: var(--fp-surface-2, #f7f8fa);
  border-radius: 9px;
}
.fp-preview-option .fp-option-letter {
  flex-basis: 21px;
  width: 21px;
  height: 21px;
  font-size: 11px;
}
.fp-preview-tip {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 10px;
  font-size: 11px;
  color: var(--fp-text-3, #6b7280);
  border-top: 1px dashed rgba(15, 118, 110, 0.15);
}
.fp-preview-loading {
  min-height: 160px;
}
.fp-preview-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.fp-preview-footer > span {
  font-size: 11.5px;
  color: var(--fp-text-3, #6b7280);
}

/* ================= Drawer & floating tray ================= */
.fp-drawer-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.fp-drawer-title span {
  font-size: 16px;
  font-weight: 750;
  color: var(--fp-text, #1f2937);
}
.fp-drawer-title small {
  font-size: 11px;
  font-weight: 400;
  color: var(--fp-text-3, #6b7280);
}
.fp-tray-fab {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 90;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 15px 9px 10px;
  font: inherit;
  color: #fff;
  background: linear-gradient(135deg, #0f766e, #0d9488 55%, #14b8a6);
  border: none;
  border-radius: 16px;
  box-shadow:
    0 12px 28px rgba(15, 118, 110, 0.36),
    0 3px 8px rgba(15, 118, 110, 0.2);
  cursor: pointer;
  transition:
    transform 0.16s,
    box-shadow 0.16s;
}
.fp-tray-fab:hover {
  transform: translateY(-2px);
  box-shadow: 0 15px 32px rgba(15, 118, 110, 0.42);
}
.fp-tray-fab-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  background: rgba(255, 255, 255, 0.17);
  border-radius: 10px;
}
.fp-tray-fab-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
}
.fp-tray-fab-copy strong {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.fp-tray-fab-copy small {
  font-size: 10px;
  color: rgba(204, 251, 241, 0.85);
  white-space: nowrap;
}
.fp-tray-fab-arrow {
  margin-left: 3px;
  font-size: 16px;
  opacity: 0.8;
}

/* ================= Responsive ================= */
@media (min-width: 1200px) {
  .fp-bank-head-play {
    display: flex;
  }
}
@media (min-width: 1380px) {
  .fp-workspace {
    grid-template-columns: minmax(0, 1fr) 332px;
  }
  .fp-tray-aside {
    position: sticky;
    top: 12px;
    display: block;
  }
  .fp-tray-fab,
  .fp-tray-link {
    display: none;
  }
}
@media (max-width: 980px) {
  .fp-hero-art {
    display: none;
  }
  .fp-hero-copy {
    padding: 30px 28px 28px;
  }
  .fp-paper-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 768px) {
  .free-paper-page {
    gap: 14px;
  }
  .fp-hero {
    min-height: 0;
    border-radius: 19px;
  }
  .fp-hero-copy {
    padding: 24px 20px 22px;
  }
  .fp-hero.is-compact .fp-hero-copy {
    padding: 20px 18px 19px;
  }
  .fp-hero.is-compact h1 {
    font-size: 23px;
  }
  .fp-hero h1 {
    margin-top: 13px;
    font-size: 25px;
  }
  .fp-hero-desc {
    font-size: 12px;
    line-height: 1.8;
  }
  .fp-hero-actions {
    margin-top: 16px;
  }
  .fp-cta {
    padding: 9px 16px;
    font-size: 12.5px;
  }
  .fp-hero-stats {
    gap: 12px;
    margin-top: 18px;
    flex-wrap: wrap;
  }
  .fp-hero-stats strong {
    font-size: 17px;
  }
  .fp-hero-stats span {
    font-size: 10px;
  }
  .fp-tabs {
    padding: 5px;
    border-radius: 13px;
    overflow-x: auto;
  }
  .fp-tab {
    padding: 8px 10px;
    font-size: 12.5px;
    white-space: nowrap;
  }
  .fp-tab-hint {
    display: none;
  }
  .fp-tray-link {
    margin-right: 2px;
    padding: 7px 9px;
    font-size: 11.5px;
  }
  .fp-bank-head,
  .fp-mine-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }
  .fp-bank-head h2,
  .fp-mine-head h2 {
    font-size: 18px;
  }
  .fp-bank-tools {
    padding: 10px;
    border-radius: 15px;
  }
  .fp-search-btn {
    padding: 0 14px;
  }
  .fp-filter-row {
    gap: 8px;
  }
  .fp-filter-item {
    flex: 1 1 calc(50% - 4px);
  }
  .fp-filter-item :deep(.n-select),
  .fp-filter-item--difficulty :deep(.n-select) {
    flex: 1;
    width: auto;
    min-width: 0;
  }
  .fp-reset-btn {
    flex-basis: 100%;
    justify-content: flex-end;
    margin-left: 0;
  }
  .fp-q-card {
    padding: 13px 13px 11px;
    border-radius: 15px;
  }
  .fp-q-head-right .fp-q-diff {
    display: none;
  }
  .fp-q-content {
    max-height: 160px;
    font-size: 13.5px;
  }
  .fp-q-options {
    grid-template-columns: 1fr;
    gap: 4px;
  }
  .fp-q-foot {
    align-items: center;
  }
  .fp-preview-options {
    grid-template-columns: 1fr;
  }
  .fp-pagination {
    flex-direction: column;
    align-items: center;
  }
  .fp-paper-cover {
    min-height: 132px;
    padding: 15px 15px 13px;
  }
  .fp-paper-name {
    font-size: 17px;
  }
  .fp-paper-body {
    padding: 12px 14px 9px;
  }
  .fp-paper-actions {
    padding: 0 14px 13px;
  }
  .fp-mine-empty {
    padding: 30px 16px 38px;
  }
  .fp-tray-fab {
    right: 14px;
    bottom: 74px;
    padding: 7px 13px 7px 8px;
    border-radius: 14px;
  }
  .fp-tray-fab-icon {
    width: 30px;
    height: 30px;
  }
}
@media (max-width: 420px) {
  .fp-hero h1 {
    font-size: 23px;
  }
  .fp-bank-head p {
    max-width: 95%;
  }
  .fp-q-foot {
    align-items: flex-end;
  }
  .fp-q-meta {
    gap: 6px;
  }
  .fp-add-btn {
    padding: 7px 10px;
    font-size: 11.5px;
  }
  .fp-paper-btn {
    font-size: 12px;
    padding: 0 8px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fp-q-card,
  .fp-paper-card,
  .fp-cta,
  .fp-tray-fab {
    transition: none;
  }
}
</style>
