<template>
  <NModal
    :show="show"
    preset="card"
    class="island-summon-modal"
    :title="modalTitle"
    style="width:min(960px,95vw)"
    :mask-closable="phase !== 'meteor' && phase !== 'charging'"
    :closable="true"
    @update:show="onModalShowChange"
  >
    <div ref="rootRef" class="summon-v2" :class="{ 'is-cinematic': isCinematic }" :data-phase="phase" :data-view="viewTab">
      <!-- 过场全屏星幕：仅充能 / 流星阶段渲染，避免深空底压住浅色正文文字 -->
      <canvas v-if="isCinematic" ref="fxStageCanvas" class="fx-stage-canvas" />

      <!-- 流星撞击冲击闪光 + 出金庆祝层（纯演出，不拦截任何点击） -->
      <div v-if="impactFlash" class="impact-flash" :class="`if-${impactFlash}`" aria-hidden="true" />
      <div v-if="celebration" class="ssr-celebration" :class="`tone-${celebration.tone}`" role="status" aria-live="polite">
        <div class="cele-rays" aria-hidden="true" />
        <div class="cele-body">
          <div class="cele-title">
            {{ celebration.title }}
          </div>
          <div class="cele-sub">
            {{ celebration.sub }}
          </div>
          <div class="cele-chips">
            <span v-for="c in celebration.chips" :key="c" class="cele-chip">{{ c }}</span>
          </div>
        </div>
      </div>

      <!-- 顶部工具条：页签 + 音效开关 + 立即揭晓开关 -->
      <div v-show="!isCinematic" class="top-bar">
        <div class="nav-tabs" role="tablist" aria-label="祈愿功能切换">
          <button
            v-for="t in viewTabs"
            :key="t.key"
            type="button"
            class="nav-tab"
            :class="{ active: viewTab === t.key }"
            :data-tab="t.key"
            role="tab"
            :aria-selected="viewTab === t.key"
            @click="switchViewTab(t.key)"
          >
            <span>{{ t.icon }}</span>
            <span>{{ t.label }}</span>
          </button>
        </div>
        <div class="top-toggles">
          <button
            type="button"
            class="icon-toggle sound-toggle"
            :class="{ on: soundEnabled }"
            :title="soundEnabled ? '关闭音效' : '开启音效'"
            :aria-label="soundEnabled ? '关闭抽卡音效' : '开启抽卡音效'"
            @click="toggleSound"
          >
            {{ soundEnabled ? '🔊 音效' : '🔇 静音' }}
          </button>
          <label class="instant-toggle" title="开启后跳过流星飞行，直接闪现金色冲击与全部卡面">
            <input v-model="instantMode" type="checkbox" @change="onInstantModeChange">
            <span>立即揭晓</span>
          </label>
        </div>
      </div>

      <!-- ==================== 页签 1：祈愿大厅 ==================== -->
      <template v-if="viewTab === 'pull'">
        <!-- 顶部池子信息（空闲 / 结果 / 模拟态均紧凑展示，动画阶段隐藏让位星幕） -->
        <div v-if="!isCinematic" class="pool-banner" :class="{ compact: phase === 'result' }">
          <div class="pool-title-row">
            <div>
              <div class="pool-title">
                ✦ 星尘汇聚，唤醒元素精灵
              </div>
              <div class="pool-sub muted">
                前四周期 36 种元素 · SSR 6% · 30 抽硬保底 · 心愿定轨 · 重复卡点亮星魂
              </div>
            </div>
            <div class="pool-chips">
              <span class="res-chip summon-dust">✦ 星尘 {{ displayDust }}</span>
              <span class="res-chip summon-essence">✨ 精华 {{ essence }}</span>
              <span class="res-chip summon-tickets">🎫 祈愿券 {{ tickets }}</span>
            </div>
          </div>

          <div class="bars-row">
            <div class="pity-box">
              <div class="pity-head">
                <span>SSR 保底 <b class="pity-count">{{ pity }} / {{ pitySsr }}</b></span>
                <span class="pity-left muted">{{ pityLeft <= 5 ? `🔥 临门一脚！再抽 ${pityLeft} 次必出金` : `再抽 ${pityLeft} 次必出 SSR` }}</span>
              </div>
              <div class="pity-track" role="progressbar" :aria-valuenow="pity" aria-valuemin="0" :aria-valuemax="pitySsr">
                <div class="pity-fill" :class="{ hot: pityLeft <= 5 }" :style="{ width: `${pityPercent}%` }" />
              </div>
            </div>
            <div class="luck-mini" :title="pullStats.luck?.desc">
              <span class="luck-title">{{ pullStats.luck?.title || '初踏星途' }}</span>
              <span class="luck-sub muted">已抽 {{ pullStats.total_pulls }} · 出金 {{ pullStats.total_ssr }}</span>
            </div>
          </div>
        </div>

        <!-- 心愿定轨面板 -->
        <div v-if="!isCinematic && phase !== 'result'" class="wish-panel">
          <div class="wish-head">
            <div class="wish-title">
              💫 心愿定轨
              <span v-if="wishNo" class="wish-active-pill">已锁定 {{ wishSymbol(wishNo) }} · {{ wishName(wishNo) }}</span>
              <span v-else class="wish-none-pill muted">未选择（心愿值暂停累积）</span>
            </div>
            <button
              v-if="wishNo"
              type="button"
              class="wish-clear-btn"
              :disabled="wishSaving"
              @click="setWishTarget(0)"
            >
              取消心愿（保留心愿值）
            </button>
          </div>

          <div class="wish-options">
            <button
              v-for="s in ssrChoices"
              :key="s.no"
              type="button"
              class="wish-opt"
              :class="{ active: Number(wishNo) === Number(s.no) }"
              :data-wish="s.no"
              :disabled="wishSaving"
              @click="setWishTarget(wishNo === s.no ? 0 : s.no)"
            >
              <span class="wish-opt-sym" :style="{ color: s.color }">{{ s.symbol }}</span>
              <span class="wish-opt-name">{{ s.name }}</span>
              <span v-if="wishNo === s.no" class="wish-opt-check">✓</span>
            </button>
          </div>

          <div class="wish-progress-row">
            <div class="wish-track" :class="{ full: wishPoints >= 100 }" title="心愿值满 100 下次 SSR 必定是你的心愿元素">
              <div class="wish-fill" :style="{ width: `${wishPoints}%` }" />
              <span class="wish-track-label">{{ wishPoints >= 100 ? '🌟 命定已就绪 · 下次出金必中心愿！' : `心愿值 ${wishPoints} / 100` }}</span>
            </div>
            <div class="wish-rule muted">
              SSR 未中心愿 <b>+50</b> 心愿值 · 出心愿 <b>清零</b> · 换目标不清空
            </div>
          </div>
        </div>

        <!-- 祈愿操作按钮组（空闲态） -->
        <div v-if="!isCinematic && phase !== 'result'" class="summon-actions-wrap">
          <div class="summon-actions">
            <NButton
              class="pull-btn pull-free"
              size="medium"
              :disabled="!freePullAvailable || pulling"
              @click="doPull(1, 1, 0)"
            >
              {{ freePullAvailable ? '🎁 每日免费单抽' : '今日免费已领' }}
            </NButton>
            <NButton
              class="pull-btn pull-ticket"
              type="warning"
              ghost
              :disabled="pulling || tickets < 1"
              @click="doPull(1, 0, 1)"
            >
              🎫 用券单抽（剩 {{ tickets }}）
            </NButton>
            <NButton
              class="pull-btn pull-one"
              type="primary"
              ghost
              :disabled="pulling || localDust < prices.single"
              @click="doPull(1, 0, 0)"
            >
              召唤 1 次 · {{ prices.single }} ✦
            </NButton>
            <NButton
              class="pull-btn pull-ten"
              type="primary"
              :disabled="pulling || !canAffordTen"
              @click="doPull(10, 0, autoUseTenTickets)"
            >
              十连召唤 · {{ tenEffectiveCost }} ✦
              <span v-if="autoUseTenTickets > 0" class="ticket-inline">（抵 {{ autoUseTenTickets }} 券）</span>
            </NButton>
          </div>

          <div v-if="tickets > 0" class="ticket-mix-bar">
            <label class="mix-label">
              <span>🎫 十连用券抵扣：</span>
              <NInputNumber
                v-model:value="tenTicketInput"
                class="ten-ticket-input"
                size="tiny"
                :min="0"
                :max="Math.min(10, tickets)"
                :show-button="true"
                :disabled="pulling"
                @update:value="onTenTicketInput"
              />
              <span class="muted">/ {{ tickets }} 张</span>
            </label>
            <button
              type="button"
              class="mix-quick"
              @click="setTenTicketPreset(10)"
            >
              券拉满
            </button>
            <button
              type="button"
              class="mix-quick"
              @click="setTenTicketPreset(0)"
            >
              纯星尘
            </button>
            <span v-if="!canAffordTen && phase !== 'result'" class="muted mix-short">
              当前十连需 {{ tenEffectiveCost }} ✦（星尘不足还差 {{ tenEffectiveCost - localDust }} ✦）
            </span>
          </div>

          <div v-if="localDust < prices.single && !freePullAvailable && tickets < 1" class="muted funds-tip">
            星尘不够啦：去闯关拿首通/升星奖励、炼金发现新配方，或挂机收取星尘后再来召唤吧！也可以先去「欧气实验室」免费模拟过把瘾～
          </div>

          <div class="idle-stage">
            <div class="idle-orb-wrap" aria-hidden="true">
              <div class="idle-orbit orbit-1" />
              <div class="idle-orbit orbit-2" />
              <div class="idle-orbit orbit-3" />
              <div class="idle-core">
                ✦
              </div>
            </div>
            <div class="idle-hint muted">
              流星色泽即好运预兆：金色流星必出 SSR，紫色必出 SR+。点击卡背可逐张亲手翻牌！
            </div>
            <div class="idle-links">
              <button type="button" class="text-link" @click="switchViewTab('lab')">
                🎲 免费模拟器
              </button>
              <button type="button" class="text-link" @click="switchViewTab('records')">
                📜 欧气与记录
              </button>
              <button type="button" class="text-link" @click="switchViewTab('guide')">
                ⭐ 星魂养成指南
              </button>
            </div>
          </div>
        </div>

        <!-- 流星蓄力 & 划破天际舞台 -->
        <div v-if="isCinematic" class="summon-charging cinematic-hud" aria-live="polite">
          <div class="cinematic-glass">
            <div v-if="phase === 'charging'" class="charge-ritual">
              <div class="charge-spinner">
                <span class="cs-ring r1" />
                <span class="cs-ring r2" />
                <span class="cs-core">✦</span>
              </div>
              <div class="charging-text">
                {{ chargeTexts[chargeTextIdx] }}
              </div>
              <div class="charge-sub muted">
                {{ tenTicketPreviewText }}
              </div>
            </div>
            <div v-else class="meteor-ritual">
              <div class="meteor-badge" :class="`rarity-${meteorRarity}`">
                {{ meteorHintText }}
              </div>
              <div class="meteor-tip muted">
                星尘流星正在划破天际…
              </div>
            </div>
          </div>
          <button type="button" class="skip-charge-btn" data-skip-charge @click="skipCinematic">
            跳过动画 · 立即揭晓 »
          </button>
        </div>

        <!-- 抽卡结果 -->
        <div v-else-if="phase === 'result' && results.length" class="summon-results" :data-count="results.length">
          <div class="result-topline">
            <div v-if="simMode" class="sim-banner">
              🧪 模拟预演 · 未消耗真实资产（模拟保底 {{ simPity }}/30 · 模拟心愿 {{ simWishPoints }}/100）
              <button type="button" class="sim-exit-btn" @click="exitSimMode">
                切回真实祈愿
              </button>
            </div>
            <div class="result-toolbar">
              <span v-if="!allRevealed" class="muted reveal-progress">
                已揭晓 {{ revealedCount }} / {{ results.length }}
              </span>
              <NButton
                v-if="!allRevealed"
                size="tiny"
                type="warning"
                class="reveal-all-btn"
                @click="revealAllCards"
              >
                ⚡ 一键揭晓全部
              </NButton>
              <span v-else class="reveal-done-tag">✦ 已全部揭晓 · 点卡牌查看档案与星魂</span>
            </div>
          </div>

          <div class="summon-summary" :class="{ 'is-gold': visibleSummary.hasSsr && allRevealed, 'is-sr': visibleSummary.hasSrOrUp && !visibleSummary.hasSsr }">
            <div class="summary-headline">
              {{ visibleSummary.hasSsr || allRevealed ? summary.badge : (visibleSummary.hasSrOrUp ? '💜 紫晶共鸣已现' : '✦ 星尘汇聚中…') }}
            </div>
            <div v-if="allRevealed" class="summary-sub muted">
              {{ summary.headline }}
            </div>
            <div class="summary-chips">
              <span v-if="visibleSummary.newCount > 0" class="summary-chip new-chip">NEW 新卡 ×{{ visibleSummary.newCount }}</span>
              <span v-if="visibleSummary.essenceGained > 0" class="summary-chip essence-chip">重复转化 +{{ visibleSummary.essenceGained }} ✨</span>
              <span v-if="visibleSummary.ssrCount > 0" class="summary-chip ssr-chip">👑 SSR ×{{ visibleSummary.ssrCount }}</span>
              <span v-if="visibleSummary.awakenUpCount > 0" class="summary-chip awaken-chip">⭐ {{ visibleSummary.awakenUpCount }} 张点亮新星魂</span>
              <span v-if="visibleSummary.wishHitCount > 0" class="summary-chip wish-chip">💫 心愿达成 ×{{ visibleSummary.wishHitCount }}</span>
              <span v-if="visibleSummary.holoCount > 0" class="summary-chip holo-chip">✧ 星耀卡面 ×{{ visibleSummary.holoCount }}</span>
              <span v-else-if="visibleSummary.foilCount > 0" class="summary-chip foil-chip">✦ 闪光卡面 ×{{ visibleSummary.foilCount }}</span>
            </div>
          </div>

          <div class="result-stage">
            <canvas ref="fxResultCanvas" class="fx-result-canvas" aria-hidden="true" />
            <div class="result-grid" :class="{ 'single-card': results.length === 1, 'is-many': results.length > 10 }">
              <div
                v-for="(r, idx) in results"
                :key="`${r.no}-${idx}`"
                class="result-card-wrap"
                :data-idx="idx"
              >
                <SummonCard
                  class="result-card"
                  :card="r"
                  :index="idx"
                  :revealed="Boolean(revealedFlags[idx])"
                  :selected="selectedCardIdx === idx"
                  @reveal="revealSingle"
                  @select="onCardSelect"
                />
              </div>
            </div>

            <!-- 选中的元素卡详情与星魂卡 -->
            <div v-if="selectedCard" class="card-inspector" :class="`rarity-${selectedCard.rarity}`">
              <div class="insp-badge" :style="{ background: `${selectedCard.color || '#7dd3fc'}33`, color: selectedCard.color || '#0284c7' }">
                {{ selectedCard.symbol }}
              </div>
              <div class="insp-body">
                <div class="insp-title">
                  <b>{{ selectedCard.name }}（{{ selectedCard.no }} 号 · {{ selectedCard.rarity }}）</b>
                  <span v-if="Number(selectedCard.awaken_up) > 0" class="insp-up-tag">🎉 新点亮第 {{ selectedCard.awaken }} 星魂！</span>
                  <span v-if="selectedCard.variant" class="insp-var-tag">
                    {{ selectedCard.variant === 'holo' ? '✧ 星耀卡面' : '✦ 闪光卡面' }} · 重复精华 +{{ selectedCard.variant_bonus }}%
                  </span>
                </div>
                <div class="insp-skill">
                  ⚡ 当前出战：{{ selectedCard.skill }}
                  <span class="muted"> · 星魂 {{ selectedCard.awaken }}/{{ selectedCard.max_awaken || 3 }}（累计 {{ selectedCard.copies }} 张）</span>
                </div>
                <div v-if="selectedCard.fact" class="insp-fact muted">
                  🧪 {{ selectedCard.fact }}
                </div>
              </div>
            </div>
          </div>

          <div class="result-actions">
            <template v-if="simMode">
              <NButton class="sim-again-ten" type="warning" @click="doSimPull(simLastCount >= 50 ? simLastCount : 10)">
                🧪 再来一次免费模拟（{{ simLastCount >= 50 ? `${simLastCount} 连` : '十连' }}）
              </NButton>
              <NButton @click="switchViewTab('lab')">
                🎲 返回欧气实验室
              </NButton>
              <NButton type="primary" ghost @click="exitSimMode">
                去真实祈愿
              </NButton>
            </template>
            <template v-else>
              <NButton
                class="again-ten-btn"
                type="primary"
                :disabled="pulling || !canAffordTen"
                @click="doPull(10, 0, autoUseTenTickets)"
              >
                再来一次十连 · {{ tenEffectiveCost }} ✦
                <span v-if="autoUseTenTickets > 0" class="ticket-inline">（抵 {{ autoUseTenTickets }} 券）</span>
              </NButton>
              <NButton
                class="again-one-btn"
                ghost
                :disabled="pulling || localDust < prices.single"
                @click="doPull(1, 0, 0)"
              >
                单抽 · {{ prices.single }} ✦
              </NButton>
              <NButton class="auto-squad-btn" secondary :disabled="squadBusy" @click="quickAutoSquad">
                ⚔️ 一键最强编队
              </NButton>
              <NButton class="go-cards-btn" @click="goCards">
                图鉴 / 星魂升级
              </NButton>
              <NButton class="close-summon-btn" @click="close">
                收下奖励
              </NButton>
            </template>
          </div>
        </div>
      </template>

      <!-- ==================== 页签 2：召唤记录与欧气 ==================== -->
      <template v-else-if="viewTab === 'records'">
        <div class="records-pane">
          <div class="stats-grid">
            <div class="stat-tile">
              <div class="stat-val">
                {{ historyPullStats.total_pulls || 0 }}
              </div>
              <div class="stat-key muted">
                累计祈愿次数
              </div>
            </div>
            <div class="stat-tile gold">
              <div class="stat-val">
                {{ historyPullStats.total_ssr || 0 }}
              </div>
              <div class="stat-key muted">
                SSR 总数（{{ ssrRateText }}）
              </div>
            </div>
            <div class="stat-tile">
              <div class="stat-val">
                {{ historyPullStats.avg_ssr != null ? `${historyPullStats.avg_ssr} 抽` : '—' }}
              </div>
              <div class="stat-key muted">
                平均出金间隔
              </div>
            </div>
            <div class="stat-tile purple">
              <div class="stat-val">
                {{ historyPity }} / {{ pitySsr }}
              </div>
              <div class="stat-key muted">
                当前保底进度
              </div>
            </div>
          </div>

          <div class="luck-card">
            <div class="luck-card-title">
              🏅 {{ historyPullStats.luck?.title || pullStats.luck?.title || '初踏星途' }}
            </div>
            <div class="muted luck-card-desc">
              {{ historyPullStats.luck?.desc || pullStats.luck?.desc }}
            </div>
          </div>

          <div class="records-head">
            <b>📜 最近祈愿流水</b>
            <NButton size="tiny" quaternary :loading="historyLoading" @click="loadHistory">
              刷新
            </NButton>
          </div>

          <div v-if="historyLoading && !historyBatches.length" class="muted pane-loading">
            正在翻阅星尘编年史…
          </div>
          <div v-else-if="!historyBatches.length" class="muted empty-box">
            还没有祈愿记录哦，去「祈愿大厅」点亮第一颗流星吧！
          </div>
          <div v-else class="batch-list">
            <div v-for="b in visibleBatches" :key="b.batch" class="batch-row">
              <div class="batch-meta">
                <span class="batch-tag" :class="`src-${b.source}`">{{ sourceLabel(b.source, b.items.length) }}</span>
                <span class="batch-time muted">{{ formatDateTime(b.created_at) }}</span>
                <span v-if="b.ssr_count" class="batch-ssr-tag">👑 SSR×{{ b.ssr_count }}</span>
                <span v-if="b.new_count" class="batch-new-tag">{{ b.new_count }} NEW</span>
              </div>
              <div class="mini-cards">
                <div
                  v-for="(it, i) in b.items"
                  :key="`${it.id}-${i}`"
                  class="mini-card"
                  :class="[`mc-${it.rarity}`, it.variant ? `mc-var-${it.variant}` : '']"
                  :title="`${it.name}(${it.symbol}) · ${it.rarity}${it.variant ? ` · ${it.variant_label}卡面` : ''}${it.rarity === 'SSR' ? ` · 第 ${it.gap} 抽出的金` : ''}${it.is_new ? ' · 新卡' : ''}${it.awaken_up ? ` · 星魂+${it.awaken_up}` : ''}`"
                >
                  <span class="mc-sym">{{ it.symbol }}</span>
                  <span v-if="it.variant" class="mc-var-dot">{{ it.variant === 'holo' ? '✧' : '✦' }}</span>
                  <span v-if="it.is_new" class="mc-dot new">N</span>
                  <span v-else-if="it.awaken_up" class="mc-dot up">★</span>
                  <span v-if="it.wish_guaranteed" class="mc-wish" title="命定心愿">命</span>
                </div>
              </div>
            </div>
            <div v-if="historyBatches.length > batchLimit" class="batch-more">
              <NButton size="small" ghost type="primary" @click="batchLimit += 15">
                展开更多批次（已显示 {{ visibleBatches.length }} / {{ historyBatches.length }}）
              </NButton>
            </div>
          </div>
        </div>
      </template>

      <!-- ==================== 页签 3：欧气实验室（免费模拟器） ==================== -->
      <template v-else-if="viewTab === 'lab'">
        <div class="lab-pane">
          <div class="lab-section">
            <div class="lab-sec-head">
              <b>🎲 大样本概率实验室</b>
              <span class="muted lab-sub">纯前端蒙特卡洛模拟（含 30 抽硬保底、十连 SR 保底与心愿定轨），完全不消耗任何游戏资产</span>
            </div>
            <div class="lab-controls">
              <label class="lab-count-ctrl">
                <span>模拟抽数：</span>
                <NInputNumber v-model:value="simCount" :min="100" :max="100000" :step="100" size="small" class="sim-count-input" />
              </label>
              <div class="lab-quick">
                <button v-for="n in [100, 500, 1000, 5000, 10000]" :key="n" type="button" class="chip-btn" :class="{ on: simCount === n }" @click="simCount = n">
                  {{ n }} 抽
                </button>
              </div>
              <NButton type="primary" size="small" @click="runBatchSim">
                🚀 运行 {{ simCount }} 次模拟
              </NButton>
            </div>

            <div v-if="batchSim" class="sim-stats-box" data-sim-stats>
              <div v-for="row in simRateRows" :key="row.key" class="sim-rate-row">
                <span class="sim-rate-label" :class="`rarity-text-${row.key}`">{{ row.key }}（理论 {{ row.theory }}%）</span>
                <div class="sim-rate-bar-track">
                  <div class="sim-rate-bar-fill" :class="`rarity-fill-${row.key}`" :style="{ width: `${Math.min(100, row.actual)}%` }" />
                </div>
                <span class="sim-rate-num">{{ row.actual }}%（{{ row.count }} 张）</span>
              </div>
              <div class="sim-facts">
                <span class="fact-pill">📏 平均 {{ batchSim.avgGap != null ? batchSim.avgGap : '—' }} 抽一金</span>
                <span class="fact-pill">⏱️ 最久 {{ batchSim.maxGap || '—' }} 抽才出金</span>
                <span class="fact-pill">🌟🌟 十连多金 {{ batchSim.multiGoldBatches }} 次</span>
                <span v-if="simCountWishEnabled" class="fact-pill">💫 心愿命中 {{ batchSim.wishHits }} 次（命定 {{ batchSim.wishGuarantees }} 次）</span>
              </div>
            </div>
          </div>

          <div class="lab-section free-sim-section">
            <div class="lab-sec-head">
              <b>🧪 免费无限爽抽模拟器</b>
              <span class="muted lab-sub">用与真实祈愿完全相同的概率与心愿/星魂规则尽情十连，结果以完整流星动画展示</span>
            </div>
            <div class="free-sim-info">
              <span class="muted">连续模拟时模拟保底与模拟心愿值会真实推进（当前模拟进度：保底 {{ simPity }} / 30、心愿值 {{ simWishPoints }} / 100）：</span>
              <button type="button" class="mix-quick" data-sim-reset="0" @click="resetSimProgress(0)">
                把模拟进度重置为 0
              </button>
              <button type="button" class="mix-quick" @click="resetSimProgress(null)">
                跟随当前真实保底
              </button>
            </div>
            <div class="free-sim-actions">
              <NButton class="sim-one-btn" @click="doSimPull(1)">
                🧪 免费模拟单抽
              </NButton>
              <NButton class="sim-ten-btn" type="warning" @click="doSimPull(10)">
                🧪 免费模拟十连（流星特效）
              </NButton>
              <NButton class="sim-100-btn" type="primary" ghost @click="doSimPull(100)">
                ⚡ 一次模拟 100 抽
              </NButton>
            </div>
          </div>
        </div>
      </template>

      <!-- ==================== 页签 4：星魂指南与概率公示 ==================== -->
      <template v-else>
        <div class="guide-pane">
          <div class="guide-card star-guide">
            <div class="guide-title">
              ⭐ 星魂觉醒 · 每一张重复卡都更有意义
            </div>
            <p class="muted">
              重复卡不再只是转化为精华：累计获得张数达到 <b>2 / 4 / 6 张</b>时，元素卡自动点亮 <b>1★ / 2★ / 3★ 星魂</b>（满星魂 3 阶）。星魂与卡牌等级共同决定实战属性！
            </p>
            <div class="star-table">
              <div class="star-th">
                星魂阶数
              </div>
              <div class="star-th">
                累计获得
              </div>
              <div class="star-th">
                次数类加成（爱心/护盾/排除/换题）
              </div>
              <div class="star-th">
                百分比类加成（领主伤害/星尘收益）
              </div>
              <div v-for="row in starRows" :key="row.star" class="star-row-group">
                <span class="star-td star-stars">{{ '★'.repeat(row.star) || '基础' }}</span>
                <span class="star-td">{{ row.copies }} 张</span>
                <span class="star-td">+{{ row.countBonus }} 次</span>
                <span class="star-td">+{{ row.pctBonus }}%</span>
              </div>
            </div>
            <p class="muted small-note">
              重复卡仍会照常转化元素精华（R +8 / SR +20 / SSR +50），用于等级突破；等级提升与星魂点亮都会即时提升出战加成，让你的战队越练越强！
            </p>
          </div>

          <div v-if="ownedAwakenList.length" class="guide-card">
            <div class="guide-title">
              🏆 我的星魂养成一览（{{ ownedAwakenList.length }} / 36 已拥有）
            </div>
            <div class="owned-awaken-grid">
              <div v-for="c in ownedAwakenList" :key="c.no" class="oa-item" :class="`rarity-${c.rarity}`">
                <span class="oa-sym" :style="{ color: c.color }">{{ c.symbol }}</span>
                <span class="oa-name">{{ c.name }}</span>
                <span class="oa-stars">{{ '★'.repeat(c.awaken || 0) }}{{ '☆'.repeat(3 - (c.awaken || 0)) }}</span>
                <span class="oa-next muted">{{ c.next_awaken_copies ? `再获 ${c.next_awaken_copies - c.copies} 张升星` : '满星魂' }}</span>
              </div>
            </div>
          </div>

          <div class="guide-card">
            <div class="guide-title">
              📜 概率与保底规则公示
            </div>
            <div class="rules-list muted">
              <p>· 基础概率：SSR <b>{{ rates.SSR }}%</b>（H 氢 / C 碳 / O 氧 / Fe 铁 各 1.5%）、SR <b>{{ rates.SR }}%</b>、R <b>{{ rates.R }}%</b>。</p>
              <p>· 保底机制：累计 <b>30 抽必出 SSR</b>（出 SSR 即重置保底）；每次十连必含至少 1 张 SR 及以上。</p>
              <p>· 心愿定轨：选择一张 SSR 作为心愿目标后，SSR 未中心愿时心愿值 +50（满 100 下次 SSR 必中心愿），中心愿清零；更换心愿不清空已积攒的心愿值。</p>
              <p>· 卡面种类：每次召唤有概率出现 <b>闪光</b>（重复精华 +50%）或 <b>星耀</b>（重复精华 +100%）卡面，稀有度越高越容易出；SSR 星耀 12% / 闪光 28%，R 星耀 1% / 闪光 8%。</p>
              <p>· 祈愿券：单抽可抵 20 ✦ 星尘（免星尘抽卡），十连也可投入 1~10 张券按比例抵扣星尘（每张抵 18 ✦），实现「券+星尘」混合十连。</p>
              <p>· 免费与价格：每日首次单抽免费；单抽 20 ✦ 星尘，十连 180 ✦ 星尘（9 折）。祈愿券可通过每日全勤宝箱与成长手册获得。</p>
            </div>
          </div>
        </div>
      </template>
    </div>
  </NModal>
</template>

<script setup>
import { NButton, NInputNumber, NModal } from 'naive-ui'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { gameApi } from '@/api/games'
import SummonCard from './summon/SummonCard.vue'
import {
  celebrationFor,
  simulateBatchStats,
  simulateGachaPulls,
  summarizeResults,
  SummonAudio,
  SummonCanvasStage,
} from './summon/summonFx'

const props = defineProps({
  show: { type: Boolean, default: false },
  dust: { type: Number, default: 0 },
})
const emit = defineEmits(['update:show', 'pulled', 'go-cards', 'squad-changed'])

const viewTabs = [
  { key: 'pull', icon: '🔮', label: '祈愿大厅' },
  { key: 'records', icon: '📜', label: '召唤记录' },
  { key: 'lab', icon: '🎲', label: '欧气实验室' },
  { key: 'guide', icon: '⭐', label: '星魂指南' },
]
const chargeTexts = ['✨ 星尘微粒正在向你汇聚…', '🔮 元素星盘开启，解析原子序数…', '🌌 锁定元素之门，流星即将升空…']
const GO_CARDS_EVENT = 'go-cards'
const SQUAD_CHANGED_EVENT = 'squad-changed'

const rootRef = ref(null)
const fxStageCanvas = ref(null)
const fxResultCanvas = ref(null)
const viewTab = ref('pull')
const pulling = ref(false)
const wishSaving = ref(false)
const squadBusy = ref(false)
const phase = ref('idle') // idle | charging | meteor | result
const results = ref([])
const revealedFlags = ref([])
const revealedCount = computed(() => revealedFlags.value.filter(Boolean).length)
const allRevealed = computed(() => results.value.length > 0 && revealedCount.value >= results.value.length)
const selectedCardIdx = ref(-1)
const selectedCard = computed(() => (selectedCardIdx.value >= 0 ? results.value[selectedCardIdx.value] || null : null))
// 抽卡庆祝层与冲击闪光：纯前端演出，不改变任何抽卡结果
const celebration = ref(null)
const impactFlash = ref('')
let celebrationTimer = 0
let flashTimer = 0

const localDust = ref(Number(props.dust) || 0)
// 星尘数字滚动：服务端余额变化时从旧值平滑滚到新值，避免数字瞬变
const displayDust = ref(Number(props.dust) || 0)
let dustRaf = 0
// 弹窗刚打开时的第一次同步直接落值（避免数字滚动和「初始星尘」断言抢时间），之后的变化才滚动
let dustPrimed = false
watch(localDust, (to) => {
  const target = Number(to) || 0
  if (!dustPrimed) {
    dustPrimed = true
    displayDust.value = target
    return
  }
  const from = Number(displayDust.value) || 0
  if (from === target) {
    return
  }
  if (typeof requestAnimationFrame !== 'function') {
    displayDust.value = target
    return
  }
  const start = performance.now()
  cancelAnimationFrame(dustRaf)
  const step = (ts) => {
    const t = Math.min(1, (ts - start) / 520)
    displayDust.value = Math.round(from + (target - from) * (1 - (1 - t) ** 3))
    if (t < 1)
      dustRaf = requestAnimationFrame(step)
    else
      displayDust.value = target
  }
  dustRaf = requestAnimationFrame(step)
})
const essence = ref(0)
const tickets = ref(0)
const pity = ref(0)
const pitySsr = ref(30)
const freePullAvailable = ref(false)
const prices = ref({ single: 20, ten: 180 })
const rates = ref({ SSR: 6, SR: 24, R: 70 })
const catalog = ref([])
const wishNo = ref(0)
const wishPoints = ref(0)
const pullStats = ref({ total_pulls: 0, total_ssr: 0, total_sr: 0, avg_ssr: null, luck: { title: '初踏星途', desc: '' } })

const tenTicketInput = ref(0)
const autoTenTickets = ref(true)
const simMode = ref(false)
const simLastCount = ref(10)
const simCount = ref(1000)
const batchSim = ref(null)
const simPity = ref(0)
const simWishPoints = ref(0)
const simCountWishEnabled = computed(() => Number(wishNo.value) > 0)

let reducedMotion = false
try {
  reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}
catch {}
const audio = new SummonAudio()
const soundEnabled = ref(audio.enabled)
const instantMode = ref(reducedMotion)
const chargeTextIdx = ref(0)
const chargeTimerText = ref(null)

const historyLoading = ref(false)
const historyBatches = ref([])
const historyPullStats = ref({})
const historyPity = ref(0)
const batchLimit = ref(12)

let stageFx = null
let resultFx = null
let flowToken = 0
let flowTimers = []
let skipRequested = false
let pendingPayload = null
let autoRevealRunning = false
let simCopiesMap = null

const ssrChoices = computed(() => {
  const fixed = [
    { no: 1, symbol: 'H', name: '氢', color: '#0284c7' },
    { no: 6, symbol: 'C', name: '碳', color: '#475569' },
    { no: 8, symbol: 'O', name: '氧', color: '#0ea5e9' },
    { no: 26, symbol: 'Fe', name: '铁', color: '#ea580c' },
  ]
  return fixed.map((f) => {
    const found = catalog.value.find(c => Number(c.no) === f.no)
    return found ? { ...f, symbol: found.symbol, name: found.name, color: found.color || f.color } : f
  })
})

const modalTitle = computed(() => {
  if (viewTab.value === 'records')
    return '📜 星尘编年史 · 召唤记录与欧气'
  if (viewTab.value === 'lab')
    return '🎲 欧气实验室 · 免费模拟与概率探秘'
  if (viewTab.value === 'guide')
    return '⭐ 星魂指南 · 规则与养成图鉴'
  return '🔮 元素祈愿 · 星尘召唤'
})

const isCinematic = computed(() => phase.value === 'charging' || phase.value === 'meteor')
// 流星相位里 pendingPayload 不是响应式的，靠这个 ref 把本次抽卡的最高稀有度提前送达模板，
// 否则 meteorRarity 会一直是上一轮缓存的 R，金色流星永远不会出现。
const meteorTopRarity = ref('')
const meteorRarity = computed(() => {
  if (meteorTopRarity.value)
    return meteorTopRarity.value
  const list = results.value || []
  if (list.some(r => r.rarity === 'SSR'))
    return 'SSR'
  if (list.some(r => r.rarity === 'SR'))
    return 'SR'
  return 'R'
})
const meteorHintText = computed(() => {
  if (meteorRarity.value === 'SSR')
    return '🌟 金色流星划破长空 · SSR 降临预兆！'
  if (meteorRarity.value === 'SR')
    return '💜 紫色流星辉映星穹 · 稀有之力回应'
  return '💙 蓝色流星轻盈掠过 · 星尘之力汇聚'
})

const pityLeft = computed(() => Math.max(0, pitySsr.value - pity.value))
const pityPercent = computed(() => pitySsr.value ? Math.max(0, Math.min(100, Math.round(pity.value / pitySsr.value * 100))) : 0)

const autoUseTenTickets = computed(() => {
  if (!autoTenTickets.value)
    return 0
  return Math.max(0, Math.min(10, Number(tenTicketInput.value) || 0, Number(tickets.value) || 0))
})
const tenEffectiveCost = computed(() => {
  const remain = 10 - autoUseTenTickets.value
  return Math.round(Number(prices.value.ten || 180) * remain / 10)
})
const canAffordTen = computed(() => localDust.value >= tenEffectiveCost.value)
const tenTicketPreviewText = computed(() => '')

const summary = computed(() => summarizeResults(results.value, 0))
const visibleSummary = computed(() => {
  const list = results.value.filter((_, i) => revealedFlags.value[i])
  const full = summarizeResults(list, 0)
  const ess = list.reduce((acc, r) => acc + Number(r.essence_gained || 0), 0)
  return { ...full, essenceGained: ess }
})

const starRows = [
  { star: 0, copies: 1, countBonus: 0, pctBonus: 0 },
  { star: 1, copies: 2, countBonus: 1, pctBonus: 8 },
  { star: 2, copies: 4, countBonus: 2, pctBonus: 16 },
  { star: 3, copies: 6, countBonus: 3, pctBonus: 24 },
]

const ownedAwakenList = computed(() =>
  catalog.value
    .filter(c => c.owned)
    .slice()
    .sort((a, b) => (Number(b.awaken || 0) - Number(a.awaken || 0)) || (Number(b.copies || 0) - Number(a.copies || 0)) || a.no - b.no),
)

const visibleBatches = computed(() => historyBatches.value.slice(0, batchLimit.value))
const ssrRateText = computed(() => {
  const tp = Number(historyPullStats.value.total_pulls || 0)
  const ts = Number(historyPullStats.value.total_ssr || 0)
  return tp > 0 ? `${(ts * 100 / tp).toFixed(2)}%` : '0%'
})
const simRateRows = computed(() => {
  if (!batchSim.value)
    return []
  const b = batchSim.value
  return [
    { key: 'SSR', theory: Number(rates.value.SSR), actual: b.ssrRate, count: b.ssr },
    { key: 'SR', theory: Number(rates.value.SR), actual: b.srRate, count: b.sr },
    { key: 'R', theory: Number(rates.value.R), actual: b.rRate, count: b.r },
  ]
})

watch(() => props.dust, (v) => {
  if (Number.isFinite(Number(v)))
    localDust.value = Number(v)
})

watch(() => props.show, (visible) => {
  if (visible) {
    dustPrimed = false
    abortFlow()
    phase.value = 'idle'
    results.value = []
    revealedFlags.value = []
    simMode.value = false
    viewTab.value = 'pull'
    selectedCardIdx.value = -1
    skipRequested = false
    nextTick(() => {
      init()
    })
  }
  else {
    abortFlow()
    if (phase.value !== 'idle')
      phase.value = 'idle'
    stopAllFx()
  }
})

onBeforeUnmount(() => {
  abortFlow()
  audio.destroy()
  stopAllFx()
  cancelAnimationFrame(dustRaf)
  clearTimeout(celebrationTimer)
  clearTimeout(flashTimer)
  stageFx = null
  resultFx = null
})

function clearFlowTimers() {
  if (flowTimers.length) {
    flowTimers.forEach(clearTimeout)
    flowTimers = []
  }
  if (chargeTimerText.value) {
    clearInterval(chargeTimerText.value)
    chargeTimerText.value = null
  }
}

function abortFlow() {
  flowToken++
  clearFlowTimers()
  autoRevealRunning = false
  pulling.value = false
}

function scheduleFlow(fn, ms, token) {
  const t = setTimeout(() => {
    if (token === flowToken)
      fn()
  }, ms)
  flowTimers.push(t)
  return t
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/** 结果揭晓时的庆祝层：SSR / 多金 / 命定 / 星耀卡面各有不同标题，4.2s 后自动收场 */
function showCelebration(list) {
  const c = celebrationFor(list)
  if (!c) {
    clearTimeout(celebrationTimer)
    celebration.value = null
    return
  }
  celebration.value = c
  clearTimeout(celebrationTimer)
  // 停留足够久让人看清，并在下一步操作（再抽/一键揭晓/切页签）时提前收场
  celebrationTimer = setTimeout(() => {
    celebration.value = null
  }, reducedMotion ? 2000 : 10000)
}

function dismissCelebration() {
  celebration.value = null
  clearTimeout(celebrationTimer)
}

/** 流星撞击瞬间的全屏冲击闪光（纯 CSS 演出） */
function flashImpact(rarity) {
  impactFlash.value = rarity || 'SSR'
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    impactFlash.value = ''
  }, reducedMotion ? 120 : 640)
}

function ensureStageFx() {
  if (stageFx && stageFx.canvas === fxStageCanvas.value) {
    stageFx.resize()
    return
  }
  if (fxStageCanvas.value) {
    if (stageFx)
      stageFx.stop()
    stageFx = new SummonCanvasStage(fxStageCanvas.value, { reducedMotion })
  }
}

function ensureResultFx() {
  if (resultFx && resultFx.canvas === fxResultCanvas.value) {
    resultFx.resize()
    return
  }
  if (fxResultCanvas.value) {
    if (resultFx)
      resultFx.stop()
    resultFx = new SummonCanvasStage(fxResultCanvas.value, { reducedMotion })
  }
}

function stopAllFx() {
  if (stageFx)
    stageFx.stop()
  if (resultFx)
    resultFx.stop()
}

function onModalShowChange(v) {
  emit('update:show', v)
}

function toggleSound() {
  audio.setEnabled(!soundEnabled.value)
  soundEnabled.value = audio.enabled
  if (audio.enabled)
    audio.flip('SR')
}

function onInstantModeChange() {
  try {
    window.localStorage.setItem('island_summon_instant_mode', instantMode.value ? '1' : '0')
  }
  catch {}
}

function switchViewTab(key) {
  if (key === viewTab.value)
    return
  abortFlow()
  clearFlowTimers()
  if (phase.value !== 'idle')
    phase.value = 'idle'
  results.value = []
  revealedFlags.value = []
  selectedCardIdx.value = -1
  if (simMode.value)
    exitSimMode(true)
  viewTab.value = key
  nextTick(() => {
    if (key === 'records')
      loadHistory()
    if (key === 'lab' && !batchSim.value)
      runBatchSim()
  })
}

function switchViewTabForcePull() {
  clearFlowTimers()
  viewTab.value = 'pull'
}

function wishSymbol(no) {
  return ssrChoices.value.find(s => Number(s.no) === Number(no))?.symbol || ''
}

function wishName(no) {
  return ssrChoices.value.find(s => Number(s.no) === Number(no))?.name || ''
}

function onTenTicketInput(v) {
  autoTenTickets.value = true
  const maxT = Math.min(10, tickets.value)
  tenTicketInput.value = Math.max(0, Math.min(maxT, Number(v) || 0))
}

function setTenTicketPreset(n) {
  autoTenTickets.value = true
  tenTicketInput.value = Math.max(0, Math.min(n, 10, tickets.value))
}

function syncState(st) {
  if (!st)
    return
  if (st.dust != null)
    localDust.value = Number(st.dust)
  essence.value = Number(st.essence ?? essence.value)
  tickets.value = Number(st.tickets ?? tickets.value)
  pity.value = Number(st.pity ?? pity.value)
  freePullAvailable.value = Boolean(st.free_pull_available ?? freePullAvailable.value)
  wishNo.value = Number(st.wish_no ?? wishNo.value ?? 0)
  wishPoints.value = Number(st.wish_points ?? wishPoints.value ?? 0)
  if (st.pull_stats)
    pullStats.value = st.pull_stats
  tenTicketInput.value = Math.min(10, tickets.value)
}

async function init() {
  try {
    const savedInstant = window.localStorage.getItem('island_summon_instant_mode')
    if (savedInstant !== null)
      instantMode.value = savedInstant === '1'
    else if (reducedMotion)
      instantMode.value = true
  }
  catch {}

  try {
    const res = await gameApi.islandCardsBootstrap()
    const d = res.data || {}
    localDust.value = Number(d.dust ?? d.state?.dust ?? props.dust ?? localDust.value)
    essence.value = Number(d.essence ?? essence.value)
    tickets.value = Number(d.tickets ?? tickets.value)
    pity.value = Number(d.pity ?? pity.value)
    pitySsr.value = Number(d.pity_ssr ?? 30)
    freePullAvailable.value = Boolean(d.free_pull_available)
    if (d.prices)
      prices.value = d.prices
    if (d.rates)
      rates.value = d.rates
    catalog.value = d.catalog || []
    wishNo.value = Number(d.wish_no ?? 0)
    wishPoints.value = Number(d.wish_points ?? 0)
    tenTicketInput.value = Math.min(10, tickets.value)
    autoTenTickets.value = true
    if (d.pull_stats)
      pullStats.value = d.pull_stats
    if (simPity.value === 0 && simWishPoints.value === 0) {
      simPity.value = pity.value
      simWishPoints.value = wishPoints.value
    }
  }
  catch (e) {
    $message.warning(e.message || '召唤池加载失败，请稍后重试')
  }
}

async function setWishTarget(targetNo) {
  if (wishSaving.value)
    return
  const next = Number(targetNo) || 0
  if (next === Number(wishNo.value) && next !== 0)
    return
  wishSaving.value = true
  try {
    const res = await gameApi.islandWishSet({ wish_no: next })
    const d = res.data || {}
    wishNo.value = Number(d.wish_no ?? next)
    wishPoints.value = Number(d.wish_points ?? wishPoints.value)
    audio.wish()
    $message.success(res.message || '心愿目标已更新')
  }
  catch (e) {
    $message.warning(e.message || '心愿设置失败，请稍后再试')
  }
  finally {
    wishSaving.value = false
  }
}

async function loadHistory() {
  historyLoading.value = true
  try {
    const res = await gameApi.islandPullHistory({ limit: 80 })
    const d = res.data || {}
    historyBatches.value = Array.isArray(d.batches) ? d.batches : []
    historyPullStats.value = d.pull_stats || {}
    historyPity.value = Number(d.pity ?? pity.value)
  }
  catch (e) {
    $message.warning(e.message || '祈愿记录加载失败')
  }
  finally {
    historyLoading.value = false
  }
}

function runBatchSim() {
  batchSim.value = simulateBatchStats({
    count: Number(simCount.value) || 1000,
    pity: pity.value,
    wishNo: wishNo.value,
    wishPoints: wishPoints.value,
    catalog: catalog.value,
  })
  audio.flip('SR')
}

function sourceLabel(source, count) {
  if (source === 'free')
    return '每日免费'
  if (source === 'ticket')
    return count >= 10 ? '祈愿券十连' : '祈愿券单抽'
  if (source === 'mix')
    return `券+星尘${count >= 10 ? '十连' : ''}`
  return count >= 10 ? '十连召唤' : '单抽'
}

function formatDateTime(raw) {
  if (!raw)
    return ''
  const s = String(raw)
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/)
  if (!m)
    return s.slice(5, 16)
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]))
  const bj = new Date(utc + 8 * 3600 * 1000)
  const pad = n => String(n).padStart(2, '0')
  return `${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())}`
}

// ===================== 真实抽卡流程（流星 + 逐张翻牌） =====================

async function doPull(times, useFree, useTicketCount = 0) {
  if (pulling.value)
    return
  const n = times === 10 ? 10 : 1
  const ticketsWanted = Math.max(0, Math.min(n, Number(useTicketCount) || 0))
  if (useFree !== 1 && ticketsWanted > tickets.value) {
    $message.warning('祈愿券数量不足，请调整抵扣数量')
    return
  }
  const neededDust = useFree === 1
    ? 0
    : (n === 10
        ? Math.round(Number(prices.value.ten || 180) * (n - ticketsWanted) / 10)
        : (n - ticketsWanted) * Number(prices.value.single || 20))
  if (useFree !== 1 && localDust.value < neededDust) {
    $message.warning(`星尘不足，本次还需 ${neededDust} ✦（当前 ${localDust.value} ✦）`)
    return
  }

  simMode.value = false
  const token = ++flowToken
  clearFlowTimers()
  pulling.value = true
  skipRequested = false
  pendingPayload = null
  beginChargeVisual(token)

  try {
    const [res] = await Promise.all([
      gameApi.islandPull({ times: n, use_free: useFree ? 1 : 0, use_ticket: ticketsWanted }),
      delay(instantMode.value ? 320 : 950),
    ])
    if (token !== flowToken)
      return
    pendingPayload = res.data || null
    if (!pendingPayload || !Array.isArray(pendingPayload.results))
      throw new Error('召唤结果为空')

    applyServerState(pendingPayload)
    pulling.value = false

    if (instantMode.value || skipRequested)
      startResultReveal(true, token)
    else
      startMeteorFlight(token)
  }
  catch (e) {
    if (token !== flowToken)
      return
    pulling.value = false
    phase.value = results.value.length ? 'result' : 'idle'
    stopAllFx()
    $message.warning(e.message || '召唤失败，请稍后再试')
  }
}

function beginChargeVisual(token) {
  dismissCelebration()
  phase.value = 'charging'
  results.value = []
  revealedFlags.value = []
  selectedCardIdx.value = -1
  chargeTextIdx.value = 0
  clearFlowTimers()
  chargeTimerText.value = setInterval(() => {
    chargeTextIdx.value = (chargeTextIdx.value + 1) % chargeTexts.length
  }, 520)
  audio.charge()
  nextTick(() => {
    if (token !== flowToken)
      return
    ensureStageFx()
    if (stageFx) {
      stageFx.resize()
      if (!stageFx.running)
        stageFx.start()
      stageFx.setMode('charge')
      stageFx.setAccent('SSR')
    }
  })
}

function applyServerState(d) {
  if (!d.simulated) {
    syncState(d.state || null)
    if (Array.isArray(d.catalog))
      catalog.value = d.catalog
    emit('pulled', d)
  }
}

function startMeteorFlight(token) {
  clearFlowTimers()
  phase.value = 'meteor'
  const list = pendingPayload?.results || []
  const topRarity = list.some(r => r.rarity === 'SSR') ? 'SSR' : (list.some(r => r.rarity === 'SR') ? 'SR' : 'R')
  meteorTopRarity.value = topRarity
  nextTick(async () => {
    if (token !== flowToken || phase.value !== 'meteor')
      return
    ensureStageFx()
    if (stageFx) {
      stageFx.resize()
      if (!stageFx.running)
        stageFx.start()
      stageFx.setMode('meteor')
    }
    audio.meteor(topRarity)
    if (stageFx)
      await stageFx.launchMeteor(topRarity)
    if (token !== flowToken || phase.value !== 'meteor')
      return
    flashImpact(topRarity)
    audio.impact(topRarity)
    startResultReveal(false, token)
  })
}

function startResultReveal(instant = false, token = flowToken) {
  if (!pendingPayload || token !== flowToken)
    return
  clearFlowTimers()
  const list = pendingPayload.results || []
  results.value = list
  revealedFlags.value = list.map(() => Boolean(instant))
  selectedCardIdx.value = list.length === 1 ? 0 : -1
  phase.value = 'result'
  meteorTopRarity.value = ''
  pulling.value = false
  showCelebration(list)
  nextTick(() => {
    if (token !== flowToken)
      return
    if (stageFx)
      stageFx.stop()
    ensureResultFx()
    if (resultFx) {
      resultFx.start()
      resultFx.setMode('result')
      const top = list.some(r => r.rarity === 'SSR') ? 'SSR' : (list.some(r => r.rarity === 'SR') ? 'SR' : 'R')
      resultFx.impactBurst(resultFx.w * 0.5, resultFx.h * 0.22, top, top === 'SSR' && !instant)
      if (instant) {
        audio.impact(top)
        list.forEach((r, i) => {
          if (r.rarity === 'SSR')
            scheduleFlow(() => burstAtCard(i, 'SSR'), 120 + i * 40, token)
        })
      }
    }
    if (!instant)
      runAutoRevealCascade(token)
  })
}

async function runAutoRevealCascade(token) {
  if (autoRevealRunning)
    return
  autoRevealRunning = true
  const list = results.value
  for (let i = 0; i < list.length; i++) {
    if (token !== flowToken || !autoRevealRunning)
      return
    if (revealedFlags.value[i])
      continue
    const card = list[i]
    if (card.rarity === 'SSR')
      await delay(reducedMotion ? 0 : 220)
    if (token !== flowToken)
      return
    if (!revealedFlags.value[i])
      doFlipOne(i)
    if (!instantMode.value)
      await delay(reducedMotion ? 20 : (card.rarity === 'SSR' ? 260 : 165))
  }
  autoRevealRunning = false
}

function doFlipOne(i) {
  if (!results.value[i] || revealedFlags.value[i])
    return
  const card = results.value[i]
  revealedFlags.value = revealedFlags.value.map((v, idx) => (idx === i ? true : v))
  audio.flip(card.rarity)
  if (card.rarity === 'SSR' || card.rarity === 'SR')
    nextTick(() => burstAtCard(i, card.rarity))
  if (Number(card.awaken_up) > 0)
    scheduleFlow(() => audio.starUp(), 80, flowToken)
}

function revealSingle(i) {
  if (phase.value !== 'result' || revealedFlags.value[i])
    return
  doFlipOne(i)
}

function revealAllCards() {
  if (phase.value !== 'result')
    return
  dismissCelebration()
  const token = flowToken
  autoRevealRunning = false
  clearFlowTimers()
  const wasIncomplete = !allRevealed.value
  if (!wasIncomplete)
    return
  const top = summary.value.topRarity
  audio.impact(top)
  // 级联翻牌：一张接一张翻开（立即揭晓 / 减少动效时一次性全开），比瞬间全亮更有抽卡仪式感
  const step = (instantMode.value || reducedMotion) ? 0 : 55
  const total = results.value.length
  for (let i = 0; i < total; i++) {
    scheduleFlow(() => doFlipOne(i), i * step, token)
  }
  scheduleFlow(() => {
    burstAtCard(Math.min(total - 1, Math.floor(total / 2)), top)
    if (top === 'SSR') {
      burstAtCard(0, 'SSR')
      burstAtCard(total - 1, 'SSR')
    }
  }, total * step + 80, token)
}

function skipCinematic() {
  if (phase.value === 'meteor') {
    startResultReveal(true, flowToken)
    return
  }
  if (phase.value !== 'charging')
    return
  skipRequested = true
  if (pendingPayload)
    startResultReveal(true, flowToken)
  else
    $message.info('祈愿结果计算中，返回后立即揭晓…')
}

function burstAtCard(idx, rarity = 'SSR') {
  if (!resultFx || !fxResultCanvas.value || !rootRef.value || idx < 0)
    return
  const wrap = rootRef.value.querySelector(`.result-card-wrap[data-idx="${idx}"]`)
  const canvasRect = fxResultCanvas.value.getBoundingClientRect()
  if (!wrap || !canvasRect.width) {
    resultFx.impactBurst(resultFx.w * 0.5, resultFx.h * 0.25, rarity, rarity === 'SSR')
    return
  }
  const rect = wrap.getBoundingClientRect()
  const cx = rect.left + rect.width * 0.5 - canvasRect.left
  const cy = rect.top + rect.height * 0.45 - canvasRect.top
  resultFx.setAccent(rarity)
  resultFx.impactBurst(cx, cy, rarity, false)
  resultFx.celebrateRarity(rarity)
}

function onCardSelect(card) {
  const idx = results.value.indexOf(card)
  selectedCardIdx.value = idx >= 0 ? idx : -1
  audio.flip(card.rarity)
}

async function quickAutoSquad() {
  if (squadBusy.value)
    return
  squadBusy.value = true
  try {
    const res = await gameApi.islandSquadAction({ op: 'auto' })
    const d = res.data || {}
    if (d.state)
      syncState(d.state)
    if (Array.isArray(d.catalog))
      catalog.value = d.catalog
    $message.success(res.message || '已按当前卡池自动排出最强战队')
    emit(SQUAD_CHANGED_EVENT, d)
  }
  catch (e) {
    $message.warning(e.message || '自动编队失败')
  }
  finally {
    squadBusy.value = false
  }
}

function resetSimProgress(mode = 0) {
  simCopiesMap = null
  if (mode === null) {
    simPity.value = Number(pity.value)
    simWishPoints.value = Number(wishPoints.value)
  }
  else {
    simPity.value = 0
    simWishPoints.value = 0
  }
  $message.success(`模拟进度已设为：保底 ${simPity.value} / 30、心愿值 ${simWishPoints.value} / 100`)
}

function exitSimMode(silent = false) {
  simMode.value = false
  simCopiesMap = null
  abortFlow()
  phase.value = 'idle'
  results.value = []
  revealedFlags.value = []
  selectedCardIdx.value = -1
  stopAllFx()
  viewTab.value = 'pull'
  init()
  if (!silent)
    $message.info('已切回真实祈愿，抽卡将使用真实星尘与祈愿券')
}

function doSimPull(count = 10) {
  const n = Number(count) === 100 ? 100 : (Number(count) === 1 ? 1 : 10)
  abortFlow()
  simLastCount.value = n
  simMode.value = true

  const ownedMap = {}
  if (!simCopiesMap) {
    simCopiesMap = {}
    for (const c of catalog.value) {
      if (c.owned)
        simCopiesMap[c.no] = Number(c.copies || 1)
    }
  }
  for (const c of catalog.value) {
    const cp = simCopiesMap[Number(c.no)]
    if (cp)
      ownedMap[c.no] = { level: Math.max(1, Number(c.level || 1)), copies: cp }
  }
  const out = simulateGachaPulls({
    count: n,
    pity: simPity.value,
    wishNo: wishNo.value,
    wishPoints: simWishPoints.value,
    catalog: catalog.value,
    ownedMap,
  })
  for (const r of out.results)
    simCopiesMap[Number(r.no)] = Number(r.copies || 1)
  simPity.value = Number(out.end_pity || 0)
  simWishPoints.value = Number(out.wish_points || 0)

  pendingPayload = { results: out.results, simulated: true }
  switchViewTabForcePull()
  const token = flowToken
  pulling.value = true
  skipRequested = false
  beginChargeVisual(token)

  // 模拟预演走与真实祈愿完全一致的流星飞行与逐张翻牌演出，只是不发后端请求
  const waitMs = instantMode.value ? 160 : (reducedMotion ? 80 : 720)
  scheduleFlow(() => {
    if (token !== flowToken)
      return
    pulling.value = false
    if (instantMode.value || skipRequested)
      startResultReveal(true, token)
    else
      startMeteorFlight(token)
  }, waitMs, token)
}

function goCards() {
  if (simMode.value)
    exitSimMode(true)
  emit(GO_CARDS_EVENT)
  emit('update:show', false)
}

function close() {
  if (simMode.value)
    exitSimMode(true)
  emit('update:show', false)
}
</script>

<style scoped>
.muted {
  color: inherit;
  opacity: 0.68;
}
.summon-v2 {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 380px;
}
.fx-stage-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 1;
  border-radius: 14px;
}
.fx-result-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
  border-radius: 16px;
}
.result-stage {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  background: radial-gradient(ellipse at 50% 0%, #1c2550 0%, #0b1028 55%, #070a18 100%);
  padding: 8px 6px 10px;
  border: 1px solid rgba(122, 145, 255, 0.18);
  box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.35);
}

/* 顶部页签栏 */
.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  z-index: 5;
}
.nav-tabs {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  padding: 3px;
  border-radius: 12px;
  background: rgba(127, 127, 127, 0.11);
}
.nav-tab {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 12px;
  font-weight: 700;
  padding: 5px 11px;
  border-radius: 9px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.18s ease;
}
.nav-tab:hover {
  background: rgba(127, 127, 127, 0.12);
}
.nav-tab.active {
  background: linear-gradient(135deg, rgba(49, 108, 114, 0.95), rgba(28, 87, 98, 0.95));
  color: #fff;
  box-shadow: 0 3px 10px rgba(49, 108, 114, 0.3);
}
.top-toggles {
  display: flex;
  align-items: center;
  gap: 8px;
}
.icon-toggle {
  border: 1px solid rgba(128, 128, 128, 0.3);
  background: rgba(127, 127, 127, 0.08);
  color: inherit;
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
}
.icon-toggle.on {
  border-color: rgba(245, 158, 11, 0.55);
  background: rgba(245, 158, 11, 0.12);
}
.instant-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  cursor: pointer;
  user-select: none;
}
.instant-toggle input {
  accent-color: #f59e0b;
}

/* 池子信息 */
.pool-banner {
  position: relative;
  z-index: 2;
  padding: 12px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(var(--primary-color, 49, 108, 114), 0.14), rgba(245, 197, 66, 0.12));
  border: 1px solid rgba(128, 128, 128, 0.2);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pool-banner.compact {
  padding: 9px 13px;
  gap: 7px;
}
.pool-title-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}
.pool-title {
  font-size: 15px;
  font-weight: 800;
}
.pool-sub {
  font-size: 11.5px;
  margin-top: 2px;
}
.pool-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.res-chip {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.15);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}
.summon-dust {
  color: #b45309;
}
.summon-essence {
  color: #7c3aed;
}
.summon-tickets {
  color: #0369a1;
}

.bars-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 14px;
  align-items: center;
}
.pity-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pity-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  gap: 8px;
  flex-wrap: wrap;
}
.pity-count {
  color: rgb(var(--primary-color, 49, 108, 114));
}
.pity-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.2);
  overflow: hidden;
}
.pity-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f5c542, #f97316);
  transition: width 0.4s ease;
}
.pity-fill.hot {
  animation: pityHot 0.9s ease-in-out infinite alternate;
}
@keyframes pityHot {
  from {
    box-shadow: 0 0 4px rgba(245, 158, 11, 0.5);
  }
  to {
    box-shadow: 0 0 16px rgba(245, 158, 11, 0.95);
    filter: brightness(1.15);
  }
}
.luck-mini {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.luck-title {
  font-size: 11.5px;
  font-weight: 800;
  color: #b45309;
}
.luck-sub {
  font-size: 10.5px;
}

/* 心愿定轨 */
.wish-panel {
  position: relative;
  z-index: 2;
  border-radius: 14px;
  padding: 11px 13px;
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.09), rgba(245, 197, 66, 0.08));
  border: 1px solid rgba(236, 72, 153, 0.22);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.wish-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.wish-title {
  font-size: 13px;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.wish-active-pill {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(236, 72, 153, 0.2), rgba(245, 158, 11, 0.2));
  color: #be185d;
}
.wish-none-pill {
  font-size: 11px;
  font-weight: 400;
}
.wish-clear-btn {
  border: 0;
  background: transparent;
  color: inherit;
  opacity: 0.65;
  font-size: 11px;
  cursor: pointer;
  text-decoration: underline;
}
.wish-options {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.wish-opt {
  position: relative;
  border: 1.5px solid rgba(128, 128, 128, 0.25);
  border-radius: 12px;
  padding: 7px 6px;
  background: rgba(255, 255, 255, 0.65);
  color: #1e293b;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.wish-opt:hover {
  transform: translateY(-2px);
  border-color: rgba(236, 72, 153, 0.5);
}
.wish-opt.active {
  border-color: #ec4899;
  background: linear-gradient(180deg, #fff1f2, #fef3c7);
  box-shadow:
    0 4px 14px rgba(236, 72, 153, 0.25),
    0 0 0 2px rgba(236, 72, 153, 0.15);
}
.wish-opt-sym {
  font-size: 22px;
  font-weight: 900;
  line-height: 1.1;
}
.wish-opt-name {
  font-size: 11px;
  font-weight: 700;
}
.wish-opt-check {
  position: absolute;
  top: 4px;
  right: 7px;
  font-size: 11px;
  font-weight: 900;
  color: #ec4899;
}
.wish-progress-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wish-track {
  position: relative;
  height: 22px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.16);
  overflow: hidden;
}
.wish-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ec4899, #f59e0b, #fde047);
  transition: width 0.45s cubic-bezier(0.22, 0.85, 0.25, 1);
}
.wish-track.full .wish-fill {
  animation: wishGlow 1s ease-in-out infinite alternate;
}
@keyframes wishGlow {
  from {
    filter: brightness(1);
  }
  to {
    filter: brightness(1.25) drop-shadow(0 0 8px rgba(245, 158, 11, 0.8));
  }
}
.wish-track-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  color: #4a044e;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.75);
}
.wish-rule {
  font-size: 11px;
  text-align: center;
}

/* 召唤按钮与券抵扣 */
.summon-actions-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.summon-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
}
.ticket-inline {
  font-size: 11px;
  opacity: 0.9;
  margin-left: 4px;
}
.ticket-mix-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 11.5px;
}
.mix-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ten-ticket-input {
  width: 96px;
}
.mix-quick {
  border: 1px solid rgba(127, 127, 127, 0.3);
  background: rgba(127, 127, 127, 0.08);
  color: inherit;
  border-radius: 999px;
  padding: 2px 10px;
  font-size: 11px;
  cursor: pointer;
}
.mix-quick:hover {
  background: rgba(245, 158, 11, 0.16);
}
.mix-short {
  font-size: 11px;
}
.funds-tip {
  font-size: 12px;
  text-align: center;
}

/* 空闲星盘插画 */
.idle-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 14px 0 6px;
}
.idle-orb-wrap {
  position: relative;
  width: 120px;
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.idle-orbit {
  position: absolute;
  border-radius: 50%;
  border: 1.5px dashed rgba(245, 158, 11, 0.45);
}
.orbit-1 {
  inset: 4px;
  animation: spinSlow 18s linear infinite;
}
.orbit-2 {
  inset: 20px;
  border-style: solid;
  border-color: rgba(56, 189, 248, 0.4);
  animation: spinRev 12s linear infinite;
}
.orbit-3 {
  inset: 35px;
  animation: spinSlow 8s linear infinite;
}
.idle-core {
  font-size: 34px;
  color: #f59e0b;
  text-shadow: 0 0 18px rgba(245, 158, 11, 0.6);
  animation: floatStar 2.4s ease-in-out infinite alternate;
}
@keyframes spinSlow {
  to {
    transform: rotate(360deg);
  }
}
@keyframes spinRev {
  to {
    transform: rotate(-360deg);
  }
}
@keyframes floatStar {
  from {
    transform: translateY(-3px) scale(0.94);
  }
  to {
    transform: translateY(3px) scale(1.08);
  }
}

.idle-hint {
  font-size: 12px;
  text-align: center;
  max-width: 560px;
}
.idle-links {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  justify-content: center;
}
.text-link {
  border: 0;
  background: transparent;
  color: rgb(var(--primary-color, 49, 108, 114));
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* 流星深空舞台 HUD */
.summon-charging {
  position: relative;
  height: clamp(360px, 56vh, 500px);
  border-radius: 20px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 20px 16px 16px;
  overflow: hidden;
}
.cinematic-glass {
  margin-top: auto;
  margin-bottom: 10px;
  padding: 12px 20px;
  border-radius: 999px;
  background: rgba(7, 11, 30, 0.62);
  border: 1px solid rgba(245, 197, 66, 0.3);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: #fef3c7;
  text-align: center;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.35);
}
.charge-ritual {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.charge-spinner {
  position: relative;
  width: 64px;
  height: 64px;
  margin-bottom: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cs-ring {
  position: absolute;
  border-radius: 50%;
  border: 2px solid transparent;
}
.cs-ring.r1 {
  inset: 0;
  border-top-color: #fde047;
  border-right-color: #fb923c;
  animation: spinSlow 1.1s linear infinite;
}
.cs-ring.r2 {
  inset: 9px;
  border-bottom-color: #38bdf8;
  border-left-color: #c084fc;
  animation: spinRev 0.8s linear infinite;
}
.cs-core {
  font-size: 22px;
  color: #fde047;
}
.charging-text {
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.5px;
}
.charge-sub {
  font-size: 11px;
}
.meteor-ritual {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}
.meteor-badge {
  font-size: 16px;
  font-weight: 900;
  letter-spacing: 0.5px;
}
.meteor-badge.rarity-SSR {
  color: #fde047;
  text-shadow: 0 0 18px rgba(245, 197, 66, 0.8);
}
.meteor-badge.rarity-SR {
  color: #d8b4fe;
  text-shadow: 0 0 14px rgba(168, 85, 247, 0.8);
}
.meteor-badge.rarity-R {
  color: #7dd3fc;
}
.meteor-tip {
  font-size: 11px;
  color: rgba(224, 242, 254, 0.75);
}
.skip-charge-btn {
  margin-top: 8px;
  border: 1px solid rgba(254, 240, 138, 0.4);
  background: rgba(15, 23, 42, 0.7);
  color: #fde68a;
  border-radius: 999px;
  padding: 6px 16px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}
.skip-charge-btn:hover {
  background: rgba(245, 158, 11, 0.25);
  color: #fff;
}

/* 抽卡结果 */
.summon-results {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.result-topline {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.sim-banner {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 4px 10px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 800;
  background: rgba(245, 158, 11, 0.18);
  color: #b45309;
  border: 1px solid rgba(245, 158, 11, 0.4);
}
.sim-exit-btn {
  border: 0;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 700;
  background: #b45309;
  color: #fff;
  cursor: pointer;
}
.result-toolbar {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.reveal-progress {
  font-size: 11.5px;
}
.reveal-done-tag {
  font-size: 11px;
  opacity: 0.72;
}

.summon-summary {
  border-radius: 14px;
  padding: 9px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: rgba(127, 127, 127, 0.1);
  border: 1px solid rgba(127, 127, 127, 0.16);
  text-align: center;
}
.summon-summary.is-gold {
  background: linear-gradient(135deg, rgba(245, 197, 66, 0.24), rgba(249, 115, 22, 0.14));
  border-color: rgba(245, 158, 11, 0.45);
  box-shadow: 0 0 22px rgba(245, 197, 66, 0.2);
}
.summon-summary.is-sr {
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.16), rgba(236, 72, 153, 0.08));
}
.summary-headline {
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.3px;
}
.summary-sub {
  font-size: 11.5px;
}
.summary-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
  margin-top: 2px;
}
.summary-chip {
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
}
.new-chip {
  background: rgba(var(--primary-color, 49, 108, 114), 0.14);
  color: rgb(var(--primary-color, 49, 108, 114));
}
.essence-chip {
  background: rgba(147, 51, 234, 0.12);
  color: #7c3aed;
}
.ssr-chip {
  background: linear-gradient(90deg, #fde68a, #f5c542);
  color: #3a2a00;
}
.awaken-chip {
  background: rgba(245, 158, 11, 0.18);
  color: #b45309;
}
.wish-chip {
  background: rgba(236, 72, 153, 0.14);
  color: #be185d;
}

.result-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  padding: 4px 6px;
}
.result-grid.single-card {
  grid-template-columns: minmax(160px, 190px);
  justify-content: center;
  padding: 10px 0;
}
.result-grid.is-many {
  max-height: 54vh;
  overflow-y: auto;
  padding-right: 10px;
}
.result-card-wrap {
  width: 100%;
}

.card-inspector {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 8px 8px 2px;
  padding: 10px 13px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.86);
  border: 1.5px solid rgba(128, 128, 128, 0.25);
  color: #1e293b;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}
.card-inspector.rarity-SSR {
  border-color: #f5c542;
  background: linear-gradient(135deg, #fffbeb, #fff7d6);
}
.card-inspector.rarity-SR {
  border-color: #a855f7;
  background: linear-gradient(135deg, #faf5ff, #f3e8ff);
}
.card-inspector.rarity-R {
  border-color: #60a5fa;
  background: linear-gradient(135deg, #f8fbff, #eff6ff);
}
.insp-badge {
  width: 54px;
  height: 54px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 900;
  flex: 0 0 auto;
}
.insp-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.insp-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.insp-up-tag {
  font-size: 11px;
  font-weight: 800;
  color: #b45309;
}
.insp-skill {
  font-size: 12px;
  font-weight: 700;
}
.insp-skill .muted {
  font-weight: 400;
}
.insp-fact {
  font-size: 11.5px;
  line-height: 1.55;
}

.result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding-top: 2px;
}

/* 记录页 */
.records-pane,
.lab-pane,
.guide-pane {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.stat-tile {
  border-radius: 13px;
  padding: 11px 8px;
  text-align: center;
  background: rgba(127, 127, 127, 0.1);
  border: 1px solid rgba(127, 127, 127, 0.15);
}
.stat-tile.gold {
  background: linear-gradient(180deg, rgba(245, 197, 66, 0.22), rgba(245, 197, 66, 0.06));
}
.stat-tile.purple {
  background: linear-gradient(180deg, rgba(168, 85, 247, 0.16), rgba(168, 85, 247, 0.05));
}
.stat-val {
  font-size: 21px;
  font-weight: 900;
}
.stat-key {
  font-size: 11px;
  margin-top: 2px;
}
.luck-card {
  border-radius: 13px;
  padding: 10px 14px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.14), rgba(236, 72, 153, 0.1));
  border: 1px solid rgba(245, 158, 11, 0.28);
}
.luck-card-title {
  font-size: 14px;
  font-weight: 900;
  color: #b45309;
}
.luck-card-desc {
  font-size: 12px;
  margin-top: 2px;
}
.records-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}
.pane-loading,
.empty-box {
  text-align: center;
  padding: 32px 10px;
  font-size: 13px;
}
.batch-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 48vh;
  overflow-y: auto;
  padding-right: 2px;
}
.batch-row {
  border-radius: 12px;
  padding: 8px 10px;
  background: rgba(127, 127, 127, 0.07);
  border: 1px solid rgba(127, 127, 127, 0.14);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.batch-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.batch-tag {
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.16);
}
.batch-tag.src-ticket,
.batch-tag.src-mix {
  background: rgba(56, 189, 248, 0.16);
  color: #0369a1;
}
.batch-time {
  font-size: 10.5px;
}
.batch-ssr-tag {
  color: #b45309;
  font-weight: 800;
}
.batch-new-tag {
  color: #dc2626;
  font-weight: 700;
}
.mini-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.mini-card {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid transparent;
  background: #fff;
}
.mc-sym {
  font-size: 14px;
  font-weight: 900;
}
.mini-card.mc-R {
  border-color: rgba(59, 130, 246, 0.55);
  background: #eff6ff;
}
.mini-card.mc-R .mc-sym {
  color: #1d4ed8;
}
.mini-card.mc-SR {
  border-color: rgba(147, 51, 234, 0.65);
  background: #faf5ff;
  box-shadow: 0 0 8px rgba(168, 85, 247, 0.2);
}
.mini-card.mc-SR .mc-sym {
  color: #7e22ce;
}
.mini-card.mc-SSR {
  border-color: #f59e0b;
  background: linear-gradient(135deg, #fef3c7, #fde68a);
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.45);
}
.mini-card.mc-SSR .mc-sym {
  color: #92400e;
}
.mc-dot {
  position: absolute;
  right: -4px;
  top: -4px;
  font-size: 8px;
  font-weight: 900;
  border-radius: 999px;
  padding: 0 3px;
  line-height: 12px;
  color: #fff;
}
.mc-dot.new {
  background: #ef4444;
}
.mc-dot.up {
  background: #f59e0b;
}
.mc-wish {
  position: absolute;
  bottom: -4px;
  left: -4px;
  font-size: 8px;
  background: #ec4899;
  color: #fff;
  border-radius: 4px;
  padding: 0 2px;
}
.batch-more {
  display: flex;
  justify-content: center;
  padding: 4px 0;
}

/* 实验室 */
.lab-section {
  border-radius: 14px;
  padding: 13px 14px;
  background: rgba(127, 127, 127, 0.08);
  border: 1px solid rgba(127, 127, 127, 0.15);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.lab-sec-head {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 13.5px;
}
.lab-sub {
  font-size: 11.5px;
}
.lab-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.lab-count-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}
.sim-count-input {
  width: 124px;
}
.lab-quick {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.chip-btn {
  border: 1px solid rgba(127, 127, 127, 0.28);
  background: transparent;
  color: inherit;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  cursor: pointer;
}
.chip-btn.on {
  background: rgba(49, 108, 114, 0.9);
  border-color: transparent;
  color: #fff;
}
.sim-stats-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 4px;
}
.sim-rate-row {
  display: grid;
  grid-template-columns: 140px 1fr 132px;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
}
.sim-rate-label {
  font-weight: 800;
}
.rarity-text-SSR {
  color: #b45309;
}
.rarity-text-SR {
  color: #7c3aed;
}
.rarity-text-R {
  color: #1d4ed8;
}
.sim-rate-bar-track {
  height: 10px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.16);
  overflow: hidden;
}
.sim-rate-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.5s ease;
}
.rarity-fill-SSR {
  background: linear-gradient(90deg, #f5c542, #fb923c);
}
.rarity-fill-SR {
  background: linear-gradient(90deg, #9333ea, #d946ef);
}
.rarity-fill-R {
  background: linear-gradient(90deg, #2563eb, #38bdf8);
}
.sim-rate-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}
.sim-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.fact-pill {
  font-size: 11.5px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(127, 127, 127, 0.12);
  font-weight: 600;
}
.free-sim-section {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(49, 108, 114, 0.08));
}
.free-sim-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
}
.free-sim-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* 星魂指南 */
.guide-card {
  border-radius: 14px;
  padding: 13px 14px;
  background: rgba(127, 127, 127, 0.08);
  border: 1px solid rgba(127, 127, 127, 0.16);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.guide-title {
  font-size: 13.5px;
  font-weight: 800;
}
.guide-card p {
  margin: 0;
  font-size: 12px;
  line-height: 1.65;
}
.star-table {
  display: grid;
  grid-template-columns: 80px 80px 1.3fr 1.2fr;
  border: 1px solid rgba(127, 127, 127, 0.2);
  border-radius: 10px;
  overflow: hidden;
  font-size: 11.5px;
}
.star-th {
  background: rgba(245, 158, 11, 0.16);
  font-weight: 800;
  padding: 6px;
  text-align: center;
}
.star-row-group {
  display: contents;
}
.star-td {
  padding: 6px;
  text-align: center;
  border-top: 1px solid rgba(127, 127, 127, 0.13);
}
.star-stars {
  color: #f59e0b;
  font-weight: 900;
}
.small-note {
  font-size: 11px !important;
}
.owned-awaken-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 7px;
  max-height: 30vh;
  overflow-y: auto;
}
.oa-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 7px 6px;
  border-radius: 10px;
  border: 1px solid rgba(127, 127, 127, 0.2);
  background: rgba(255, 255, 255, 0.72);
  color: #1e293b;
}
.oa-item.rarity-SSR {
  border-color: rgba(245, 158, 11, 0.55);
  background: #fffbeb;
}
.oa-sym {
  font-size: 20px;
  font-weight: 900;
}
.oa-name {
  font-size: 11px;
  font-weight: 700;
}
.oa-stars {
  font-size: 11px;
  color: #f59e0b;
  font-weight: 800;
}
.oa-next {
  font-size: 9.5px;
}
.rules-list p {
  margin: 4px 0 !important;
}

@media (max-width: 640px) {
  .summon-v2 {
    gap: 10px;
    min-height: 320px;
  }
  .nav-tab {
    font-size: 11px;
    padding: 4px 8px;
  }
  .top-toggles {
    gap: 5px;
  }
  .icon-toggle,
  .instant-toggle {
    font-size: 10.5px;
  }
  .pool-title {
    font-size: 13.5px;
  }
  .bars-row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .luck-mini {
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }
  .wish-options {
    gap: 6px;
  }
  .wish-opt-sym {
    font-size: 19px;
  }
  .summon-actions .pull-btn {
    flex: 1 1 calc(50% - 6px);
    min-height: 40px;
    font-size: 12px;
  }
  .result-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
    padding: 4px 2px;
  }
  .result-stage {
    padding: 6px 3px 8px;
  }
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .sim-rate-row {
    grid-template-columns: 98px 1fr 100px;
    font-size: 10.5px;
  }
  .star-table {
    grid-template-columns: 60px 62px 1fr 1fr;
    font-size: 10px;
  }
  .star-th,
  .star-td {
    padding: 5px 3px;
  }
  .summon-charging {
    height: min(54dvh, 430px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .idle-orbit,
  .idle-core,
  .cs-ring,
  .pity-fill.hot,
  .wish-track.full .wish-fill {
    animation: none !important;
  }
}

/* ===================== 卡面种类 / 冲击闪光 / 出金庆祝 ===================== */
.mc-var-dot {
  position: absolute;
  right: 1px;
  bottom: 1px;
  font-size: 8px;
  line-height: 1;
  color: #fff;
  text-shadow: 0 0 4px rgba(15, 23, 42, 0.6);
}
.mini-card.mc-var-foil {
  box-shadow: 0 0 9px rgba(34, 211, 238, 0.55);
}
.mini-card.mc-var-holo {
  border-color: #f472b6;
  background: linear-gradient(135deg, #fdf2ff, #e0f2fe 55%, #fef9c3);
  box-shadow: 0 0 11px rgba(244, 114, 182, 0.55);
}

.insp-var-tag {
  margin-left: 6px;
  font-size: 11px;
  font-weight: 800;
  color: #be185d;
  background: linear-gradient(90deg, rgba(244, 114, 182, 0.18), rgba(56, 189, 248, 0.18));
  border-radius: 999px;
  padding: 0 7px;
}

.summary-chip.holo-chip {
  color: #7e22ce;
  background: linear-gradient(90deg, rgba(244, 114, 182, 0.22), rgba(56, 189, 248, 0.22));
  animation: chipGlow 2.2s ease-in-out infinite;
}
.summary-chip.foil-chip {
  color: #0e7490;
  background: rgba(34, 211, 238, 0.16);
}

.wish-track.full {
  animation: wishReady 1.8s ease-in-out infinite;
}

.impact-flash {
  position: absolute;
  inset: 0;
  z-index: 60;
  pointer-events: none;
  border-radius: 14px;
  animation: impactFade 0.64s ease-out forwards;
}
.if-SSR {
  background: radial-gradient(
    circle at 50% 42%,
    rgba(255, 251, 235, 0.95),
    rgba(245, 197, 66, 0.55) 32%,
    rgba(245, 197, 66, 0) 68%
  );
}
.if-SR {
  background: radial-gradient(
    circle at 50% 42%,
    rgba(250, 245, 255, 0.9),
    rgba(168, 85, 247, 0.45) 34%,
    rgba(168, 85, 247, 0) 70%
  );
}
.if-R {
  background: radial-gradient(
    circle at 50% 42%,
    rgba(240, 249, 255, 0.85),
    rgba(56, 189, 248, 0.35) 34%,
    rgba(56, 189, 248, 0) 70%
  );
}

.ssr-celebration {
  position: absolute;
  inset: 0;
  z-index: 70;
  pointer-events: none;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 16% 12px 0;
  overflow: hidden;
  border-radius: 14px;
  animation: celeIn 0.42s cubic-bezier(0.2, 0.9, 0.25, 1) both;
}
.cele-rays {
  position: absolute;
  left: 50%;
  top: 32%;
  width: 150%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  background: repeating-conic-gradient(from 0deg, rgba(245, 197, 66, 0.34) 0deg 7deg, transparent 7deg 20deg);
  mask-image: radial-gradient(circle, rgba(0, 0, 0, 0.9), transparent 62%);
  -webkit-mask-image: radial-gradient(circle, rgba(0, 0, 0, 0.9), transparent 62%);
  animation: raysSpin 14s linear infinite;
  opacity: 0.75;
}
.tone-wish .cele-rays {
  background: repeating-conic-gradient(from 0deg, rgba(236, 72, 153, 0.34) 0deg 7deg, transparent 7deg 20deg);
}
.tone-holo .cele-rays {
  background: repeating-conic-gradient(
    from 0deg,
    rgba(244, 114, 182, 0.3) 0deg 6deg,
    rgba(56, 189, 248, 0.24) 6deg 12deg,
    rgba(74, 222, 128, 0.22) 12deg 18deg,
    transparent 18deg 26deg
  );
}
.cele-body {
  position: relative;
  z-index: 2;
  text-align: center;
  padding: 12px 20px;
  border-radius: 16px;
  background: linear-gradient(160deg, rgba(7, 11, 30, 0.82), rgba(24, 18, 48, 0.78));
  border: 1px solid rgba(245, 197, 66, 0.45);
  box-shadow:
    0 12px 32px rgba(7, 11, 30, 0.4),
    inset 0 0 24px rgba(245, 197, 66, 0.12);
}
.tone-wish .cele-body {
  border-color: rgba(236, 72, 153, 0.5);
}
.tone-holo .cele-body {
  border-color: rgba(244, 114, 182, 0.5);
}
.cele-title {
  font-size: 20px;
  font-weight: 900;
  letter-spacing: 0.5px;
  background: linear-gradient(92deg, #fff7cc, #f5c542 45%, #fb923c 70%, #fef08a);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 10px rgba(245, 158, 11, 0.45));
  animation: titlePop 0.5s cubic-bezier(0.2, 0.9, 0.25, 1) both;
}
.tone-holo .cele-title {
  background: linear-gradient(92deg, #fdf2ff, #f472b6 40%, #38bdf8 70%, #fde68a);
  -webkit-background-clip: text;
  background-clip: text;
}
.cele-sub {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(254, 243, 199, 0.9);
}
.cele-chips {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  justify-content: center;
}
.cele-chip {
  font-size: 10.5px;
  font-weight: 800;
  padding: 1px 8px;
  border-radius: 999px;
  color: #fff;
  background: rgba(245, 158, 11, 0.3);
  border: 1px solid rgba(245, 197, 66, 0.45);
}

@keyframes impactFade {
  0% {
    opacity: 0;
  }
  12% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes celeIn {
  from {
    opacity: 0;
    transform: translateY(-10px) scale(0.94);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes titlePop {
  from {
    transform: scale(0.7);
  }
  70% {
    transform: scale(1.08);
  }
  to {
    transform: scale(1);
  }
}
@keyframes raysSpin {
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
}
@keyframes chipGlow {
  0%,
  100% {
    box-shadow: 0 0 0 rgba(244, 114, 182, 0);
  }
  50% {
    box-shadow: 0 0 10px rgba(244, 114, 182, 0.55);
  }
}
@keyframes wishReady {
  0%,
  100% {
    box-shadow: 0 0 0 rgba(245, 197, 66, 0);
  }
  50% {
    box-shadow: 0 0 12px rgba(245, 197, 66, 0.65);
  }
}

@media (prefers-reduced-motion: reduce) {
  .cele-rays,
  .cele-title,
  .summary-chip.holo-chip,
  .wish-track.full {
    animation: none !important;
  }
}
</style>
