<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card title="课程中心" :bordered="false">
        <template #header-extra>
          <n-button size="small" secondary :loading="loading" @click="load">
            刷新
          </n-button>
        </template>
        <n-space wrap align="center" style="margin-bottom:16px">
          <n-select v-model:value="filters.education_level" clearable :options="levelOptions" placeholder="全部学段" style="width:130px" @update:value="search" />
          <n-select v-model:value="filters.subject" clearable filterable :options="subjectOptions" placeholder="全部学科" style="width:150px" @update:value="search" />
          <n-input v-model:value="filters.keyword" clearable placeholder="搜索课程" style="width:240px" @keyup.enter="search" />
          <n-button type="primary" @click="search">
            搜索
          </n-button>
          <n-tag v-if="vipActive" type="warning" size="small">
            ✨ VIP 已生效
          </n-tag>
        </n-space>

        <n-alert v-if="error" type="error" closable style="margin-bottom:12px" @close="error = ''">
          {{ error }}
          <n-button size="tiny" style="margin-left:8px" @click="load">
            重试
          </n-button>
        </n-alert>

        <n-spin :show="loading">
          <n-skeleton v-if="loading && !courses.length" text :repeat="6" style="margin-bottom:16px" />
          <n-grid :cols="isMobile ? 1 : 3" :x-gap="16" :y-gap="16">
            <n-gi v-for="course in courses" :key="course.id">
              <RouterLink class="course-link" :to="{ name: 'AppCourseDetail', params: { id: course.id } }">
                <n-card size="small" hoverable class="course-card">
                  <div class="cover" :class="{ 'cover--image': !!course.cover }">
                    <img v-if="course.cover" :src="course.cover" alt="" loading="lazy" decoding="async" @error="course.cover = ''">
                    <div v-else class="cover-fallback">
                      <span class="cover-theme">{{ course.theme || course.subject || '学境课程' }}</span>
                      <span class="cover-title">{{ course.title.slice(0, 2) }}</span>
                    </div>
                    <div class="cover-tags">
                      <n-tag v-if="course.access.access_level === 'vip'" type="warning" size="tiny">
                        💎 VIP
                      </n-tag>
                      <n-tag v-else size="tiny">
                        免费
                      </n-tag>
                    </div>
                  </div>
                  <div class="course-title">
                    {{ course.title }}
                  </div>
                  <div class="course-summary">
                    {{ course.summary || '暂无简介' }}
                  </div>
                  <n-space size="small" wrap style="margin-top:8px">
                    <n-tag size="tiny" type="info">
                      {{ course.subject || '综合' }}
                    </n-tag>
                    <n-tag size="tiny">
                      {{ course.education_level === 'senior' ? '高中' : '初中' }}
                    </n-tag>
                    <n-tag v-for="tag in course.tags.slice(0, 2)" :key="tag" size="tiny" type="success">
                      {{ tag }}
                    </n-tag>
                  </n-space>
                  <div class="course-progress">
                    <n-progress
                      type="line" :percentage="course.progress_percent" :show-indicator="false"
                      :status="course.progress_percent >= 100 ? 'success' : 'default'"
                    />
                    <span class="muted">{{ course.lesson_completed }}/{{ course.lesson_total }} 课时</span>
                  </div>
                </n-card>
              </RouterLink>
            </n-gi>
          </n-grid>
          <n-empty v-if="!loading && !courses.length" description="暂无课程" style="padding:60px 0" />
        </n-spin>
        <n-pagination
          v-if="total > pageSize"
          v-model:page="page" style="margin-top:20px;justify-content:center"
          :item-count="total" :page-size="pageSize" @update:page="load"
        />
      </n-card>

      <n-card v-if="myLearning.length" title="继续学习" :bordered="false">
        <n-list>
          <n-list-item v-for="item in myLearning" :key="item.id">
            <n-thing :title="item.title" :description="`已学 ${item.done}/${item.touched} 课时 · 最近 ${item.last_at || ''}`" />
            <template #suffix>
              <n-button size="small" @click="openCourse(item)">
                继续
              </n-button>
            </template>
          </n-list-item>
        </n-list>
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { courseApi } from '@/api/courses'
import { useIsMobile } from '@/composables/useIsMobile'

const router = useRouter()
const { isMobile } = useIsMobile()
const loading = ref(false)
const error = ref('')
const courses = ref([])
const myLearning = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 12
const vipActive = ref(false)
const filters = reactive({ education_level: '', subject: '', keyword: '' })
const levelOptions = [{ label: '初中', value: 'junior' }, { label: '高中', value: 'senior' }]
let listRequestId = 0

const subjectOptions = ['语文', '数学', '英语', '物理', '化学', '生物', '道德与法治', '历史', '地理']
  .map(s => ({ label: s, value: s }))

function search() {
  page.value = 1
  load()
}

async function load() {
  const requestId = ++listRequestId
  loading.value = true
  error.value = ''
  try {
    const [res, mine] = await Promise.all([
      courseApi.list({ ...filters, page: page.value, page_size: pageSize }),
      courseApi.myLearning().catch(() => null),
    ])
    if (requestId !== listRequestId)
      return
    courses.value = res.data?.courses || []
    total.value = Number(res.data?.total || 0)
    vipActive.value = Boolean(res.data?.vip_active)
    myLearning.value = mine?.data?.courses || []
  }
  catch (e) {
    if (requestId === listRequestId) {
      error.value = e.message || '课程加载失败'
      $message.error(error.value)
    }
  }
  finally {
    if (requestId === listRequestId)
      loading.value = false
  }
}

function openCourse(course) {
  router.push({ name: 'AppCourseDetail', params: { id: course.id } })
}

onMounted(load)
</script>

<style scoped>
.course-link {
  display: block;
  height: 100%;
  color: inherit;
  text-decoration: none;
  border-radius: var(--n-border-radius, 8px);
}
.course-link:focus-visible {
  outline-offset: 3px;
}
.course-card {
  cursor: pointer;
  height: 100%;
}
.cover {
  position: relative;
  height: 132px;
  border-radius: 8px;
  overflow: hidden;
  background: linear-gradient(135deg, #2b3a55, #172033);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}
.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.cover-fallback {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cover-theme {
  font-size: 12px;
  opacity: 0.75;
}
.cover-title {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 4px;
}
.cover-tags {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
}
.course-title {
  margin-top: 10px;
  font-size: 16px;
  font-weight: 700;
}
.course-summary {
  margin-top: 6px;
  min-height: 38px;
  color: var(--app-text-3);
  font-size: 12.5px;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.course-progress {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.muted {
  color: var(--app-text-3);
  font-size: 12px;
}
</style>
