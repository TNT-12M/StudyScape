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
import { purgeLegacyAuthStorage } from './utils/legacy-auth-storage'
import { applyFavicon } from './utils/site-icon'
import '@/styles/reset.css'
import '@/styles/global.css'
import '@/styles/glass.css'
import 'uno.css'

async function bootstrap() {
  // 升级前版本曾把 Bearer 令牌写入浏览器存储；启动时立即清掉遗留令牌。
  purgeLegacyAuthStorage()
  const app = createApp(App)
  setupStore(app)
  setupDirectives(app)
  await setupRouter(app)
  // 路由守卫会用到 $loadingBar / $message，必须在首次导航前就绪
  setupNaiveDiscreteApi()
  app.mount('#app')
  applyFavicon()
  phpVisitApi.record().catch(() => {})
}

bootstrap()
