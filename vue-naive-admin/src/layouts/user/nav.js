// 用户端导航单一数据源：桌面侧栏、移动抽屉与顶部标题共用，避免入口/标题遗漏
export const userNavGroups = [
  {
    title: '学习',
    items: [
      { to: '/app', label: '学习首页', icon: 'i-fe-home', exact: true, tab: '首页' },
      { to: '/app/study-today', label: '今日学习台', icon: 'i-fe-compass', tab: '学习台' },
      { to: '/app/free-paper', label: '自由组卷', icon: 'i-fe-clipboard', tab: '组卷' },
      { to: '/app/crazy', label: '疯狂刷题', icon: 'i-fe-zap' },
      { to: '/app/practice', label: '自由刷题', icon: 'i-fe-edit-2', tab: '刷题', match: ['/app/practice', '/app/crazy'] },
      { to: '/app/knowledge', label: '知识点学习', icon: 'i-fe-book-open' },
      { to: '/app/courses', label: '课程中心', icon: 'i-fe-play-circle' },
      { to: '/app/papers', label: '在线考试', icon: 'i-fe-file-text' },
    ],
  },
  {
    title: '资源',
    items: [
      { to: '/app/materials', label: '资料中心', icon: 'i-fe-folder', tab: '资料' },
      { to: '/app/material-requests', label: '资料需求', icon: 'i-fe-target' },
      { to: '/app/questions', label: '题库浏览', icon: 'i-fe-layers' },
      { to: '/app/writing', label: '作文素材', icon: 'i-fe-feather' },
    ],
  },
  {
    title: '社区',
    items: [
      { to: '/app/community', label: '问答社区', icon: 'i-fe-message-circle', exact: true },
      { to: '/app/community/messages', label: '私信', icon: 'i-fe-mail', pmBadge: true },
      { to: '/app/games', label: '学习小游戏', icon: 'i-fe-zap' },
    ],
  },
  {
    title: '我的',
    items: [
      { to: '/app/attempts', label: '我的作答', icon: 'i-fe-bar-chart-2' },
      { to: '/app/vip', label: 'VIP 中心', icon: 'i-fe-award' },
      { to: '/app/activity', label: '一周岁活动', icon: 'i-fe-gift', when: 'activityEnabled' },
      { to: '/app/uploads', label: '我的上传', icon: 'i-fe-upload' },
      { to: '/app/profile', label: '个人资料', icon: 'i-fe-user', tab: '我的' },
      { to: '/app/feedback', label: '开发者反馈', icon: 'i-fe-flag' },
      { to: '/app/about', label: '加入学境', icon: 'i-fe-users' },
      { to: '/StudyScape', label: '管理后台', icon: 'i-fe-settings', when: 'isAdmin' },
    ],
  },
]

export const mobileTabItems = userNavGroups.flatMap(group => group.items.filter(item => item.tab))

// 精确路径与路径前缀都在此维护，键按长度降序匹配
export const userRouteTitles = {
  '/app': '学习首页',
  '/app/study-today': '今日学习台',
  '/app/free-paper': '自由组卷',
  '/app/crazy': '疯狂刷题',
  '/app/practice': '自由刷题',
  '/app/knowledge': '知识点学习',
  '/app/knowledge/notes': '我的笔记',
  '/app/knowledge/wrong': '错题回顾',
  '/app/knowledge/': '知识点详情',
  '/app/courses': '课程中心',
  '/app/courses/': '课程详情',
  '/app/papers': '在线考试',
  '/app/paper/': '考试中',
  '/app/materials': '资料中心',
  '/app/material-requests': '资料需求',
  '/app/questions': '题库浏览',
  '/app/feedback': '开发者反馈',
  '/app/about': '加入学境',
  '/app/attempts': '我的作答',
  '/app/profile': '个人资料',
  '/app/vip': 'VIP 中心',
  '/app/activity': '一周岁活动',
  '/app/uploads': '我的上传',
  '/app/writing': '作文素材',
  '/app/community': '问答社区',
  '/app/community/messages': '私信',
  '/app/community/user/': '用户主页',
  '/app/community/': '帖子详情',
  '/app/games': '学习小游戏',
  '/app/games/pk': 'PK 擂台赛',
  '/app/games/chemistry-island': '化学小岛',
  '/StudyScape': '管理后台',
}

const titleKeys = Object.keys(userRouteTitles).sort((a, b) => b.length - a.length)

export function resolveUserRouteTitle(path, routeName) {
  if (routeName === 'practice-run')
    return '答题中'
  const hit = titleKeys.find(key => (key.endsWith('/') ? path.startsWith(key) : path === key))
  return userRouteTitles[hit] || '学习中心'
}

export function visibleNavGroups(platform, session) {
  return userNavGroups
    .map(group => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.when === 'activityEnabled')
          return Boolean(platform.activityEnabled)
        if (item.when === 'isAdmin')
          return Boolean(session.isAdmin)
        return true
      }),
    }))
    .filter(group => group.items.length > 0)
}
