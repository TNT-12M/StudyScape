<template>
  <AppPage show-footer>
    <div class="notes-page">
      <n-card :bordered="false" class="notes-head">
        <div class="notes-head-row">
          <div>
            <h2 class="notes-title">
              我的笔记
            </h2>
            <p class="notes-desc">
              收藏、划线和个人笔记都在这里；可以一键导出 Markdown。
            </p>
          </div>
          <n-space align="center">
            <n-button secondary :loading="loading" @click="load">
              刷新
            </n-button>
            <n-button type="primary" :loading="exporting" @click="exportAll">
              导出 Markdown
            </n-button>
          </n-space>
        </div>
      </n-card>

      <n-alert v-if="error" type="error" :title="error" closable @close="error = ''" />

      <n-tabs v-model:value="tab" type="line" animated>
        <n-tab-pane name="notes" :tab="`笔记与划线（${notes.length}）`">
          <n-spin :show="loading">
            <div v-if="notes.length" class="notes-list">
              <n-card v-for="note in notes" :key="note.id" :bordered="false" class="note-card">
                <div class="note-card-head">
                  <div class="note-title" @click="openKnowledge(note)">
                    {{ note.title }}
                  </div>
                  <n-space align="center" :size="8">
                    <n-tag size="small" :bordered="false" :type="note.note_type === 'highlight' ? 'warning' : 'info'">
                      {{ note.note_type === 'highlight' ? '划线' : '笔记' }}
                    </n-tag>
                    <n-button text size="tiny" @click="removeNote(note)">
                      删除
                    </n-button>
                  </n-space>
                </div>
                <div class="muted">
                  {{ note.subject }} · {{ note.level_label }} · {{ formatDate(note.updated_at) }}
                </div>
                <blockquote v-if="note.quote" class="note-quote">
                  {{ note.quote }}
                </blockquote>
                <div v-if="note.content" class="note-content">
                  {{ note.content }}
                </div>
              </n-card>
            </div>
            <n-empty v-else-if="!loading" description="还没有笔记，去知识点详情里划线或记笔记吧" class="empty-state" />
          </n-spin>
        </n-tab-pane>

        <n-tab-pane name="bookmarks" :tab="`收藏（${bookmarks.length}）`">
          <n-spin :show="loading">
            <div v-if="bookmarks.length" class="notes-list">
              <n-card v-for="bookmark in bookmarks" :key="bookmark.id" :bordered="false" class="note-card">
                <div class="note-card-head">
                  <div class="note-title" @click="openKnowledge(bookmark)">
                    {{ bookmark.title }}
                  </div>
                  <n-button text size="tiny" @click="removeBookmark(bookmark)">
                    取消收藏
                  </n-button>
                </div>
                <div class="muted">
                  {{ bookmark.subject }} · {{ bookmark.level_label }} · 收藏于 {{ formatDate(bookmark.created_at) }}
                </div>
              </n-card>
            </div>
            <n-empty v-else-if="!loading" description="还没有收藏知识点" class="empty-state" />
          </n-spin>
        </n-tab-pane>
      </n-tabs>
    </div>
  </AppPage>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { phpKnowledgeApi } from '@/api/php-modules'
import { formatDate } from '@/views/user/components/question-utils'

const router = useRouter()
const tab = ref('notes')
const loading = ref(false)
const exporting = ref(false)
const error = ref('')
const notes = ref([])
const bookmarks = ref([])

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [noteResult, bookmarkResult] = await Promise.all([
      phpKnowledgeApi.noteList(),
      phpKnowledgeApi.bookmarkList(),
    ])
    notes.value = noteResult.data?.items || []
    bookmarks.value = bookmarkResult.data?.items || []
  }
  catch (err) {
    error.value = err.message || '笔记加载失败'
  }
  finally {
    loading.value = false
  }
}

function openKnowledge(item) {
  router.push(`/app/knowledge/${item.knowledge_point_id}`)
}

async function removeNote(note) {
  try {
    await phpKnowledgeApi.noteDelete(note.id)
    notes.value = notes.value.filter(item => item.id !== note.id)
    window.$message?.success('已删除')
  }
  catch (err) {
    window.$message?.error(err.message || '删除失败')
  }
}

async function removeBookmark(bookmark) {
  try {
    await phpKnowledgeApi.bookmarkToggle(bookmark.knowledge_point_id)
    bookmarks.value = bookmarks.value.filter(item => item.id !== bookmark.id)
    window.$message?.success('已取消收藏')
  }
  catch (err) {
    window.$message?.error(err.message || '操作失败')
  }
}

function downloadMarkdown(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'StudyScape-notes.md'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function exportAll() {
  exporting.value = true
  try {
    const result = await phpKnowledgeApi.exportNotes()
    downloadMarkdown(result.data?.filename, result.data?.markdown || '')
    window.$message?.success('已导出 Markdown')
  }
  catch (err) {
    window.$message?.error(err.message || '导出失败')
  }
  finally {
    exporting.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.notes-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.notes-head {
  border: 1px solid var(--n-divider-color);
}
.notes-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.notes-title {
  margin: 0;
  font-size: 22px;
}
.notes-desc {
  margin: 8px 0 0;
  color: var(--n-text-color-3);
  font-size: 13px;
}
.notes-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.note-card {
  border: 1px solid var(--n-divider-color);
}
.note-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.note-title {
  font-weight: 600;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.note-title:hover {
  text-decoration: underline;
}
.note-quote {
  margin: 10px 0 0;
  padding-left: 10px;
  border-left: 3px solid var(--n-warning-color);
  color: var(--n-text-color-2);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
}
.note-content {
  margin-top: 6px;
  color: var(--n-text-color-2);
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
}
.muted {
  margin-top: 4px;
  color: var(--n-text-color-3);
  font-size: 12px;
}
.empty-state {
  padding: 50px 0;
}
</style>
