<template>
  <AppPage>
    <n-space vertical size="large">
      <n-card title="今日素材" :bordered="false">
        <template #header-extra>
          <n-button size="small" secondary :loading="loading" @click="loadToday">
            换一批
          </n-button>
        </template>
        <n-alert type="info" :show-icon="false" style="margin-bottom:14px">
          每日精选中文 / 英文素材各一则，可用于摘抄与写作练习。素材均为公开资料。
        </n-alert>
        <n-spin :show="loading">
          <n-grid :cols="isMobile ? 1 : 2" :x-gap="16" :y-gap="16">
            <n-gi v-for="lang in ['zh', 'en']" :key="lang">
              <n-card size="small" :title="lang === 'zh' ? '中文素材' : 'English Quote'">
                <template v-if="items[lang]">
                  <p class="quote-content">
                    {{ items[lang].content }}
                  </p>
                  <n-collapse>
                    <n-collapse-item title="查看译文" name="translation">
                      <p class="quote-translation">
                        {{ items[lang].translation || '暂无译文' }}
                      </p>
                    </n-collapse-item>
                  </n-collapse>
                  <div class="quote-author">
                    —— {{ items[lang].author || '佚名' }}
                  </div>
                </template>
                <n-empty v-else description="今日暂无素材" />
              </n-card>
            </n-gi>
          </n-grid>
        </n-spin>
        <div class="muted" style="margin-top:12px">
          当前模式：{{ mode === 'manual' ? '人工精选库' : '接口模式' }}（由管理员在后台切换）
        </div>
      </n-card>

      <!-- 素材库：历史上发布过的全部素材 -->
      <n-card title="素材库" :bordered="false">
        <template #header-extra>
          <n-button size="small" secondary :loading="libraryLoading" @click="loadLibrary">
            刷新
          </n-button>
        </template>
        <n-space wrap align="center" style="margin-bottom:14px">
          <n-select v-model:value="filters.lang" clearable :options="langOptions" placeholder="全部语言" style="width:130px" @update:value="searchLibrary" />
          <n-input v-model:value="filters.keyword" clearable placeholder="搜索素材 / 译文 / 出处" style="width:260px" @keyup.enter="searchLibrary" />
          <n-button type="primary" @click="searchLibrary">
            搜索
          </n-button>
          <span class="muted">共 {{ libraryTotal }} 条</span>
        </n-space>
        <n-spin :show="libraryLoading">
          <n-list v-if="library.length" bordered>
            <n-list-item v-for="item in library" :key="item.id">
              <n-thing>
                <template #header>
                  <n-space align="center" size="small">
                    <n-tag size="tiny" :type="item.lang === 'en' ? 'info' : 'success'">
                      {{ item.lang === 'en' ? 'EN' : '中文' }}
                    </n-tag>
                    <span class="muted">{{ item.created_at }}</span>
                  </n-space>
                </template>
                <div class="quote-content">
                  {{ item.content }}
                </div>
                <n-collapse v-if="item.translation">
                  <n-collapse-item title="译文" name="t">
                    <p class="quote-translation">
                      {{ item.translation }}
                    </p>
                  </n-collapse-item>
                </n-collapse>
                <div v-if="item.author" class="quote-author">
                  —— {{ item.author }}
                </div>
              </n-thing>
            </n-list-item>
          </n-list>
          <n-empty v-else-if="!libraryLoading" description="暂无素材" style="padding:40px 0" />
        </n-spin>
        <n-pagination
          v-if="libraryTotal > pageSize"
          v-model:page="page" style="margin-top:16px;justify-content:center"
          :item-count="libraryTotal" :page-size="pageSize" @update:page="loadLibrary"
        />
      </n-card>
    </n-space>
  </AppPage>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { phpWritingMaterialApi } from '@/api/php-modules'
import { useIsMobile } from '@/composables/useIsMobile'

const { isMobile } = useIsMobile()
const loading = ref(false)
const mode = ref('api')
const items = reactive({ zh: null, en: null })

const library = ref([])
const libraryLoading = ref(false)
const libraryTotal = ref(0)
const page = ref(1)
const pageSize = 20
const filters = reactive({ lang: null, keyword: '' })
const langOptions = [{ label: '中文', value: 'zh' }, { label: 'English', value: 'en' }]

async function loadToday() {
  loading.value = true
  try {
    const res = await phpWritingMaterialApi.public()
    mode.value = res.data?.mode || 'api'
    items.zh = res.data?.zh || null
    items.en = res.data?.en || null
  }
  catch (e) { $message.error(e.message || '素材加载失败') }
  finally { loading.value = false }
}

async function loadLibrary() {
  libraryLoading.value = true
  try {
    const res = await phpWritingMaterialApi.list({
      lang: filters.lang || '',
      keyword: filters.keyword.trim(),
      page: page.value,
      page_size: pageSize,
    })
    library.value = res.data?.items || []
    libraryTotal.value = Number(res.data?.total || 0)
  }
  catch (e) { $message.error(e.message || '素材库加载失败') }
  finally { libraryLoading.value = false }
}

function searchLibrary() {
  page.value = 1
  loadLibrary()
}

onMounted(() => {
  loadToday()
  loadLibrary()
})
</script>

<style scoped>
.quote-content {
  font-size: 15px;
  line-height: 1.9;
  margin: 0 0 10px;
  white-space: pre-wrap;
}
.quote-translation {
  color: var(--n-text-color-2);
  line-height: 1.8;
  margin: 0;
  white-space: pre-wrap;
}
.quote-author {
  margin-top: 12px;
  text-align: right;
  color: var(--n-text-color-3);
  font-size: 13px;
}
.muted {
  color: var(--n-text-color-3);
  font-size: 12px;
}
</style>
