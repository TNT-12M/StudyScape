<template>
  <AppPage>
    <n-card :bordered="false">
      <template #header>
        <span>做题 PK 擂台赛</span>
      </template>
      <template #header-extra>
        <n-space>
          <n-tag size="small" type="info">
            双人同屏 · 框架版
          </n-tag>
          <n-button size="small" @click="openNew">
            新窗口打开
          </n-button>
        </n-space>
      </template>
      <iframe :src="src" class="pk-frame" title="做题 PK 擂台赛" allow="autoplay" />
      <div class="muted">
        题目在 <code>vue-naive-admin/public/games/pk-arena.html</code> 的 <code>QUESTIONS</code> 数组里填写；也可以由父页面调用 <code>window.SS_PK.setQuestions([...])</code> 注入。
      </div>
    </n-card>
  </AppPage>
</template>

<script setup>
const src = `${import.meta.env.BASE_URL}games/pk-arena.html`

function openNew() {
  window.open(src, '_blank', 'noopener')
}
</script>

<style scoped>
.pk-frame {
  width: 100%;
  height: 78vh;
  min-height: 560px;
  border: 0;
  border-radius: 12px;
  background: #0d1424;
}
.muted {
  margin-top: 10px;
  color: var(--n-text-color-3);
  font-size: 12px;
}
@media (max-width: 768px) {
  .pk-frame {
    height: calc(100vh - 220px);
    min-height: 420px;
  }
}
</style>
