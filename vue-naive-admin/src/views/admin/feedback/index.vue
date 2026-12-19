<template>
  <AppPage>
    <n-tabs v-model:value="tab" type="line" animated @update:value="syncTab">
      <n-tab-pane v-if="session.isRoot" name="feedback" tab="开发者反馈">
        <FeedbackInbox />
      </n-tab-pane>
      <n-tab-pane v-if="canMaterial" name="material" tab="资料需求">
        <MaterialRequestInbox />
      </n-tab-pane>
    </n-tabs>
  </AppPage>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '@/store'
import FeedbackInbox from './components/FeedbackInbox.vue'
import MaterialRequestInbox from './components/MaterialRequestInbox.vue'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const canMaterial = computed(() => session.isRoot || session.can('material_manage'))
const tab = ref(route.query.tab === 'material' && canMaterial.value
  ? 'material'
  : (session.isRoot ? 'feedback' : 'material'))

function syncTab(value) {
  router.replace({ query: { ...route.query, tab: value } })
}
</script>
