<template>
  <AppPage>
    <n-card title="激活会员" :bordered="false" style="max-width: 560px; margin: 0 auto;">
      <n-alert v-if="isMember" type="success" :show-icon="false" style="margin-bottom: 16px;">
        你已经是会员用户，有效期至 {{ session.user?.member_until || '' }}，无需重复激活。
      </n-alert>
      <n-alert v-else type="info" :show-icon="false" style="margin-bottom: 16px;">
        请输入你收到的会员激活码。提交后系统会向你账号绑定的邮箱发送一封确认邮件，点击邮件内链接即可完成激活。
      </n-alert>
      <n-form v-if="!isMember" @submit.prevent="submit">
        <n-form-item label="激活码">
          <n-input
            v-model:value="code"
            type="textarea"
            placeholder="粘贴激活码（如 ABCD-EFGH-2345-6789-JKLM，字母不区分大小写）"
            :autosize="{ minRows: 3, maxRows: 6 }"
          />
        </n-form-item>
        <n-space justify="end">
          <n-button type="primary" :loading="submitting" attr-type="submit">
            提交并发送确认邮件
          </n-button>
        </n-space>
      </n-form>
      <n-alert v-if="sentEmail" type="success" :show-icon="false" style="margin-top: 16px;">
        确认邮件已发送至 <b>{{ sentEmail }}</b>，请登录邮箱查收并点击邮件内的链接完成激活。
      </n-alert>
    </n-card>
  </AppPage>
</template>

<script setup>
import { computed, ref } from 'vue'
import { phpMemberApi } from '@/api/php-modules'
import { useSessionStore } from '@/store'

const session = useSessionStore()
const code = ref('')
const submitting = ref(false)
const sentEmail = ref('')

const isMember = computed(() => !!session.user?.is_member)

async function submit() {
  const val = code.value.trim()
  if (!val) {
    $message.warning('请输入激活码')
    return
  }
  submitting.value = true
  try {
    const res = await phpMemberApi.request({ code: val })
    sentEmail.value = res.data?.email || ''
    $message.success(res.message || '确认邮件已发送')
  }
  catch (e) { $message.error(e.message || '提交失败') }
  finally { submitting.value = false }
}
</script>
