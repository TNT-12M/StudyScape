/**********************************
 * @Author: Ronnie Zhang
 * @LastEditor: Ronnie Zhang
 * @LastEditTime: 2023/12/05 21:25:00
 * @Email: zclzone@outlook.com
 * Copyright © 2023 Ronnie Zhang(大脸怪) | https://isme.top
 **********************************/

const baseTitle = import.meta.env.VITE_TITLE

export function createPageTitleGuard(router) {
  router.afterEach((to) => {
    const pageTitle = to.meta?.title
    if (pageTitle && pageTitle !== baseTitle) {
      document.title = `${pageTitle} | ${baseTitle}`
    }
    else {
      // 没有单独标题，或标题本身就是站点全名（如欢迎页）时不再重复拼接
      document.title = baseTitle
    }
  })
}
