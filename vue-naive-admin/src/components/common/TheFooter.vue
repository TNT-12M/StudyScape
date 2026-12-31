<!--------------------------------
 - @Description: 底部
 - @Author: Ronnie Zhang
 - @LastEditor: TNT-12M
 - @LastEditTime: 2026/10/05
 --------------------------------->

<template>
  <footer class="footer-wrap">
    <div class="footer-content">
      <div class="copyright">
        <span>© {{ year }} 学境・StudyScape · 开发者：TNT-12M</span>
        <span class="module-copyright">知识点学习与真人讲解模块 版权所有 © 2026 侯世勃（houshibo0101）</span>
        <span class="module-copyright">除上述模块外，其余内容 © 2026 TNT-12M 版权所有</span>
        <span class="module-copyright">本项目由深圳市增利电子科技有限公司赞助开发</span>
      </div>
      <a
        class="github-link"
        href="https://github.com/TNT-12M/StudyScape"
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub 仓库"
      >
        <i class="i-mdi:github github-icon" />
        <span>GitHub</span>
      </a>
    </div>
  </footer>
</template>

<script setup>
const year = new Date().getFullYear()
</script>

<style scoped>
.footer-wrap {
  padding: 16px 24px;
  color: rgba(150, 150, 150, 0.8);
  font-size: 13px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  background: transparent;
}
.footer-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
}
.copyright {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
}
.dot {
  opacity: 0.5;
}
.module-copyright {
  color: rgba(120, 120, 120, 0.95);
}
.github-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: inherit;
  text-decoration: none;
  padding: 4px 10px;
  border-radius: 6px;
  transition: all 0.2s ease;
}
.github-link:hover {
  color: #333;
  background: rgba(0, 0, 0, 0.06);
}
.github-icon {
  font-size: 18px;
  line-height: 1;
}
@media (max-width: 640px) {
  .footer-wrap {
    padding: 12px 16px;
    font-size: 12px;
  }
  .footer-content {
    justify-content: center;
  }
  .github-link {
    min-height: 32px;
    padding: 6px 12px;
  }
}
@media (pointer: coarse) {
  .github-link {
    min-height: 32px;
    padding: 6px 12px;
  }
}
</style>
