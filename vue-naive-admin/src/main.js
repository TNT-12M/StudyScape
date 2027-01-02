/**********************************
 * @Description: 入口文件
 * @FilePath: main.js
 * @Author: Ronnie Zhang
 * @LastEditor: Ronnie Zhang
 * @LastEditTime: 2023/12/04 22:41:32
 * @Email: zclzone@outlook.com
 * Copyright © 2023 Ronnie Zhang(大脸怪) | https://isme.top
 **********************************/

import { createApp } from 'vue'
import { phpVisitApi } from './api/php-modules'
import App from './App.vue'
import { setupDirectives } from './directives'
import { setupRouter } from './router'
import { setupStore } from './store'
import { setupNaiveDiscreteApi } from './utils'
import { applyFavicon } from './utils/site-icon'
import '@/styles/reset.css'
import '@/styles/global.css'
import '@/styles/glass.css'
import 'uno.css'

async function bootstrap() {
  const app = createApp(App)
  setupStore(app)
  setupDirectives(app)
  await setupRouter(app)
  // 路由守卫会用到 $loadingBar / $message，必须在首次导航前就绪
  setupNaiveDiscreteApi()
  app.mount('#app')
  applyFavicon()
  // 访问统计不参与首屏：等首帧绘制后的空闲时段再上报，避免和登录态/首页数据抢请求
  const reportVisit = () => {
    phpVisitApi.record().catch(() => {})
  }
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(reportVisit, { timeout: 2500 })
  else
    setTimeout(reportVisit, 600)
}

bootstrap()
