// 用户端导航单一数据源：桌面侧栏、移动抽屉与顶部标题共用，避免入口/标题遗漏
export const userNavGroups = [
  {
    title: '学习',
    items: [
      { to: '/app', label: '学习首页', icon: '🏠', exact: true },
      { to: '/app/study-today', label: '今日学习台', icon: '🧭' },
      { to: '/app/practice', label: '在线刷题', icon: '✏️' },
      { to: '/app/free-paper', label: '自由组卷', icon: '📋' },
      { to: '/app/crazy', label: '疯狂刷题', icon: '⚡' },
      { to: '/app/knowledge', label: '知识点学习', icon: '🧠' },
      { to: '/app/courses', label: '课程中心', icon: '🎓' },
      { to: '/app/papers', label: '在线考试', icon: '📝' },
      { to: '/app/books/organic-chemistry', label: '有机化学立体书', icon: '📖' },
    ],
  },
  {
    title: '资源',
    items: [
      { to: '/app/materials', label: '资料中心', icon: '📁' },
      { to: '/app/material-requests', label: '资料需求', icon: '🎯' },
      { to: '/app/questions', label: '题库浏览', icon: '📚' },
      { to: '/app/writing', label: '作文素材', icon: '✍️' },
    ],
  },
  {
    title: '社区',
    items: [
      { to: '/app/community', label: '问答社区', icon: '💬', exact: true },
      { to: '/app/community/messages', label: '私信', icon: '✉️', pmBadge: true },
      { to: '/app/games', label: '学习小游戏', icon: '🎮' },
    ],
  },
  {
    title: '我的',
    items: [
      { to: '/app/attempts', label: '我的作答', icon: '📊' },
      { to: '/app/vip', label: 'VIP 中心', icon: '✨' },
      { to: '/app/activity', label: '一周岁活动', icon: '🎂', when: 'activityEnabled' },
      { to: '/app/uploads', label: '我的上传', icon: '📤' },
      { to: '/app/profile', label: '个人资料', icon: '👤' },
      { to: '/app/feedback', label: '开发者反馈', icon: '💡' },
      { to: '/app/about', label: '加入学境', icon: '🤝' },
      { to: '/StudyScape', label: '管理后台', icon: '⚙️', when: 'isAdmin' },
    ],
  },
]

export const mobileTabItems = [
  { to: '/app', label: '首页', icon: 'home', exact: true },
  { to: '/app/study-today', label: '学习台', icon: 'compass' },
  { to: '/app/practice', label: '刷题', icon: 'edit' },
  { to: '/app/papers', label: '考试', icon: 'paper' },
  { to: '/app/materials', label: '资料', icon: 'folder' },
  { to: '/app/profile', label: '我的', icon: 'user' },
]

// 精确路径与路径前缀都在此维护，键按长度降序匹配
export const userRouteTitles = {
  '/app': '学习首页',
  '/app/study-today': '今日学习台',
  '/app/practice': '在线刷题',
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
  '/app/ai': 'AI 答疑',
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
  '/app/books/organic-chemistry': '有机化学立体书',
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
