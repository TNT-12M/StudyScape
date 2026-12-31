<template>
  <AppPage show-footer>
    <n-collapse :default-expanded-names="['profile']" display-directive="show" class="profile-collapse">
      <n-collapse-item title="个人资料" name="profile">
        <n-card :bordered="false">
          <n-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-placement="left"
            label-width="90"
            require-mark-placement="right-hanging"
            @submit.prevent="save"
          >
            <n-grid :cols="1" :y-gap="18">
              <n-gi>
                <n-form-item label="头像" path="avatar">
                  <n-space align="center" :wrap="true">
                    <n-avatar round :size="72" :src="avatarPreview" @error="onAvatarPreviewError">
                      <template v-if="!avatarPreview">
                        {{ initial }}
                      </template>
                    </n-avatar>
                    <div class="avatar-controls">
                      <n-input
                        v-model:value="avatarInput"
                        clearable
                        maxlength="512"
                        show-count
                        :placeholder="localAvatar ? '已使用上传的头像；如需改用外链，请粘贴图片 URL' : '可粘贴图片 URL，或点击「上传图片」'"
                        style="width: min(520px, 100%)"
                        @update:value="onAvatarInput"
                      />
                      <n-space align="center">
                        <n-button size="small" :loading="uploadingAvatar" @click="pickAvatarFile">
                          上传图片
                        </n-button>
                        <n-tag v-if="localAvatar" size="small" type="success">
                          已使用上传的头像
                        </n-tag>
                        <span class="avatar-tip">支持 JPG / PNG / WEBP，≤2MB，自动压缩为 256×256</span>
                      </n-space>
                      <span v-if="avatarLoadFailed" class="avatar-error">头像加载失败，请检查网络后重新上传，或保存后重试</span>
                      <input
                        id="avatar-file-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        @change="onAvatarFileChange"
                      >
                    </div>
                  </n-space>
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="用户名" path="username">
                  <n-input v-model:value="form.username" maxlength="20" show-count placeholder="中英文/数字/下划线，最多20字，每月可改 5 次" />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="性别" path="gender">
                  <n-select v-model:value="form.gender" :options="genderOptions" />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="年级" path="grade">
                  <n-select v-model:value="form.grade" clearable :options="gradeOptions" placeholder="请选择年级" />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="邮箱">
                  <n-input :value="session.user?.email || ''" disabled />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="会员状态">
                  <n-space align="center">
                    <n-tag v-if="platform.vipActive" type="warning" size="small">
                      VIP {{ platform.vipLevel }} 级
                    </n-tag>
                    <n-tag v-else size="small">
                      普通用户
                    </n-tag>
                    <span v-if="platform.vipActive && platform.user?.vip?.expires_at" class="member-tip">
                      有效期至 {{ platform.user.vip.expires_at }}
                    </span>
                  </n-space>
                </n-form-item>
              </n-gi>
            </n-grid>
            <n-space justify="end">
              <n-button attr-type="submit" type="primary" :loading="saving">
                保存资料
              </n-button>
            </n-space>
          </n-form>
        </n-card>
      </n-collapse-item>

      <n-collapse-item title="学境壁纸" name="wallpaper">
        <n-card :bordered="false">
          <n-alert type="info" :show-icon="false" style="margin-bottom: 14px;">
            壁纸会全屏铺满整个网站（用户端与管理后台），固定 cover 显示，内容区浮于其上。
          </n-alert>
          <!-- 管理员上传区（仅管理员可见按钮） -->
          <div v-if="session.isAdmin" class="wp-admin-bar">
            <span class="wp-admin-hint">管理员可上传自定义壁纸：</span>
            <n-button size="small" :loading="wpUploading" @click="pickWallpaperFile">
              上传壁纸
            </n-button>
            <n-button size="small" ghost :loading="wpRefreshing" @click="loadWallpaperList">
              刷新列表
            </n-button>
            <input
              id="wallpaper-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              @change="onWallpaperFileChange"
            >
          </div>
          <!-- 普通用户投稿（root 审核后进入公共壁纸库） -->
          <div class="wp-admin-bar">
            <span class="wp-admin-hint">你也可以投稿壁纸，审核通过后全站可选：</span>
            <n-button size="small" :loading="wpSubmitting" @click="pickUserWallpaper">
              投稿壁纸
            </n-button>
            <input
              id="user-wallpaper-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              @change="onUserWallpaperChange"
            >
            <span class="wp-admin-hint">≤ {{ platform.wallpapers?.max_size_mb || 2 }}MB，建议 1920px 宽</span>
          </div>
          <n-list v-if="wpMine.length" size="small" style="margin-bottom: 12px;">
            <n-list-item v-for="m in wpMine" :key="m.id">
              <n-space align="center" size="small">
                <n-tag size="tiny" :type="m.status === 'approved' ? 'success' : m.status === 'rejected' ? 'error' : 'warning'">
                  {{ m.status === 'approved' ? '已通过' : m.status === 'rejected' ? '已驳回' : '审核中' }}
                </n-tag>
                <span>{{ m.display_name || m.filename }}</span>
                <span v-if="m.review_note" class="wp-admin-hint">备注：{{ m.review_note }}</span>
              </n-space>
            </n-list-item>
          </n-list>
          <!-- 壁纸列表：内置 + 管理员上传的 -->
          <div class="wallpaper-grid">
            <!-- 默认深色 -->
            <div class="wallpaper-item" :class="{ active: wpDraft === '' }" @click="wpDraft = ''">
              <div class="wp-thumb wp-default">
                默认
              </div>
              <span>默认深色</span>
            </div>
            <!-- 内置壁纸 -->
            <div
              v-for="bw in wpBuiltIn" :key="`bi-${bw.id}`" class="wallpaper-item"
              :class="{ active: wpDraft === bw.filename }"
              @click="pickWallpaper(bw)"
            >
              <div class="wp-thumb">
                <img
                  v-if="bw.filename && !wpFailed[bw.filename]"
                  :src="wallpaperSrc(bw.filename)" alt="" loading="lazy" decoding="async"
                  @error="wpFailed[bw.filename] = true"
                >
                <span v-else>{{ bw.filename ? bw.filename.replace('wallpaper-', '') : '默认' }}</span>
              </div>
              <span>{{ bw.display_name }}</span>
            </div>
            <!-- 管理员上传的壁纸 -->
            <div
              v-for="uw in wpUploads" :key="`up-${uw.id}`"
              class="wallpaper-item upload-item"
              :class="{ active: wpDraft === uw.filename }"
              @click="pickWallpaper(uw)"
            >
              <div class="wp-thumb">
                <img
                  v-if="!wpFailed[uw.filename]"
                  :src="wallpaperSrc(uw.filename)" alt="" loading="lazy" decoding="async"
                  @error="wpFailed[uw.filename] = true"
                >
                <span v-else>?</span>
                <button
                  v-if="session.isAdmin"
                  class="wp-delete-btn"
                  title="删除此壁纸"
                  @click.stop="deleteWallpaper(uw)"
                >
                  ×
                </button>
              </div>
              <span :title="uw.filename">{{ uw.display_name || '上传壁纸' }}</span>
            </div>
            <!-- 其他用户投稿且已审核通过的壁纸 -->
            <div
              v-for="uw in wpApprovedUser" :key="`appr-${uw.id}`"
              class="wallpaper-item"
              :class="{ active: wpDraft === uw.filename }"
              @click="pickWallpaper(uw)"
            >
              <div class="wp-thumb">
                <img :src="wallpaperSrc(uw.filename)" alt="" loading="lazy" decoding="async">
              </div>
              <span :title="uw.filename">{{ uw.display_name || '用户投稿' }}</span>
            </div>
          </div>
          <n-space justify="end" style="margin-top: 14px;">
            <n-button type="primary" :loading="wpSaving" @click="saveWallpaper">
              保存壁纸
            </n-button>
          </n-space>
        </n-card>
      </n-collapse-item>

      <n-collapse-item title="账号与身份" name="account">
        <n-card :bordered="false">
          <n-descriptions :column="1" label-placement="left" size="small">
            <n-descriptions-item label="用户 ID">
              #{{ session.user?.id }}（系统分配、全库唯一，可用于后台查询）
            </n-descriptions-item>
            <n-descriptions-item label="VIP 状态">
              <n-space align="center" size="small">
                <n-tag v-if="platform.vipActive" type="warning" size="small">
                  VIP {{ platform.vipLevel }} 级 · 剩余 {{ platform.user?.vip?.days_left || 0 }} 天
                </n-tag>
                <n-tag v-else size="small">
                  普通用户
                </n-tag>
                <n-button size="tiny" @click="router.push('/app/vip')">
                  前往 VIP 中心
                </n-button>
              </n-space>
            </n-descriptions-item>
            <n-descriptions-item label="头像框">
              <n-space align="center" size="small">
                <span v-if="platform.user?.avatar_frame?.key">{{ platform.user.avatar_frame.name }}</span>
                <span v-else class="wp-admin-hint">未佩戴</span>
                <n-button size="tiny" @click="router.push('/app/vip')">
                  更换头像框
                </n-button>
              </n-space>
            </n-descriptions-item>
          </n-descriptions>
          <n-form label-placement="left" label-width="90" style="margin-top: 14px; max-width: 520px;">
            <n-form-item label="身份选择">
              <n-space align="center">
                <n-select
                  v-model:value="identityDraft"
                  clearable
                  :options="identityOptions"
                  placeholder="学生 / 教师 / 家长"
                  style="width: 220px"
                />
                <n-button size="small" type="primary" :loading="identitySaving" @click="saveIdentity">
                  保存
                </n-button>
              </n-space>
            </n-form-item>
            <n-form-item label="社区简介">
              <n-space vertical style="width:100%">
                <n-input v-model:value="bioDraft" type="textarea" :rows="2" maxlength="200" show-count placeholder="展示在社区个人主页，最多 200 字" />
                <n-space justify="end">
                  <n-button size="small" :loading="bioSaving" @click="saveBio">
                    保存简介
                  </n-button>
                </n-space>
              </n-space>
            </n-form-item>
          </n-form>
        </n-card>
      </n-collapse-item>

      <n-collapse-item title="免责声明" name="disclaimer">
        <n-card :bordered="false">
          <p class="disclaimer-text">
            {{ platform.disclaimerText || '本站内容仅供学习参考。' }}
          </p>
          <p class="wp-admin-hint">
            如对内容有异议，请通过「开发者反馈」联系管理员。
          </p>
        </n-card>
      </n-collapse-item>

      <n-collapse-item title="修改密码" name="password">
        <n-card :bordered="false">
          <n-form
            ref="pwdFormRef"
            :model="pwdForm"
            :rules="pwdRules"
            label-placement="left"
            label-width="100"
            require-mark-placement="right-hanging"
            @submit.prevent="changePassword"
          >
            <n-grid :cols="1" :y-gap="18">
              <n-gi>
                <n-form-item label="当前密码" path="old_password">
                  <n-input v-model:value="pwdForm.old_password" type="password" show-password-on="mousedown" placeholder="请输入当前密码" />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="新密码" path="new_password">
                  <n-input v-model:value="pwdForm.new_password" type="password" show-password-on="mousedown" placeholder="至少 8 位，含字母与数字" />
                </n-form-item>
              </n-gi>
              <n-gi>
                <n-form-item label="确认新密码" path="confirm_password">
                  <n-input v-model:value="pwdForm.confirm_password" type="password" show-password-on="mousedown" placeholder="再次输入新密码" />
                </n-form-item>
              </n-gi>
            </n-grid>
            <n-space justify="end">
              <n-button attr-type="submit" type="primary" :loading="pwdSaving">
                修改密码
              </n-button>
            </n-space>
          </n-form>
        </n-card>
      </n-collapse-item>
    </n-collapse>
  </AppPage>
</template>

<script setup>
import { communityApi } from '@/api/community'
import { phpProfileApi, phpSettingsApi } from '@/api/php-modules'
import { platformApi } from '@/api/platform'
import { usePlatformStore, usePrefsStore, useSessionStore } from '@/store'
import { passwordPolicyError } from '@/utils/password-policy'

const session = useSessionStore()
const prefs = usePrefsStore()
const platform = usePlatformStore()
const router = useRouter()
const wpDraft = ref('')
const wpSaving = ref(false)
const wpFailed = reactive({})
const wpBuiltIn = ref([])
const wpUploads = ref([])
const wpUploading = ref(false)
const wpRefreshing = ref(false)
const wpSubmitting = ref(false)

// ===== 账号与身份 =====
const identityDraft = ref('')
const identitySaving = ref(false)
const identityOptions = computed(() => (platform.identityOptions || []).map(v => ({ label: v, value: v })))
const wpMine = computed(() => platform.wallpapers?.mine || [])
const wpApprovedUser = computed(() => platform.wallpapers?.approved_user || [])

watch(() => platform.user?.identity_type, (value) => {
  identityDraft.value = value || ''
}, { immediate: true })

async function saveIdentity() {
  identitySaving.value = true
  try {
    await platformApi.saveIdentity(identityDraft.value || '')
    await platform.refresh()
    await session.refresh()
    $message.success('身份已保存')
  }
  catch (error) { $message.error(error.message || '保存失败') }
  finally { identitySaving.value = false }
}

const bioDraft = ref('')
const bioSaving = ref(false)
watch(() => platform.user?.bio, (value) => {
  bioDraft.value = value || ''
}, { immediate: true })

async function saveBio() {
  bioSaving.value = true
  try {
    await communityApi.saveBio(bioDraft.value)
    await platform.refresh()
    $message.success('简介已保存')
  }
  catch (error) { $message.error(error.message || '保存失败') }
  finally { bioSaving.value = false }
}

function pickUserWallpaper() {
  document.getElementById('user-wallpaper-input')?.click()
}
async function onUserWallpaperChange(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return
  if (!/^image\/(?:jpeg|png|webp)$/.test(file.type)) {
    $message.warning('仅支持 JPG / PNG / WEBP 格式')
    return
  }
  const maxMb = Number(platform.wallpapers?.max_size_mb || 2)
  if (file.size > maxMb * 1024 * 1024) {
    $message.warning(`图片不能超过 ${maxMb}MB`)
    return
  }
  wpSubmitting.value = true
  try {
    await platformApi.submitWallpaper(file)
    $message.success('已提交审核，通过后全站可选')
    await platform.refresh()
  }
  catch (error) { $message.error(error.message || '投稿失败') }
  finally { wpSubmitting.value = false }
}

function wallpaperSrc(name) {
  return `${import.meta.env.BASE_URL}assets/wallpapers/${name}.jpg`
}
function pickWallpaper(item) {
  if (item?.available === false) {
    $message.warning('该壁纸为活动限定，当前活动未开启')
    return
  }
  wpDraft.value = item.filename
}

// 加载完整壁纸列表（内置 + 管理员上传）
async function loadWallpaperList() {
  wpRefreshing.value = true
  try {
    const result = await phpSettingsApi.wallpaperList()
    if (result.success) {
      // 内置壁纸去掉默认（默认已经在模板里单独处理）
      wpBuiltIn.value = (result.data?.built_in || []).filter(b => b.filename)
      wpUploads.value = result.data?.uploads || []
    }
  }
  catch {
    // 静默：列表加载失败不阻塞页面
  }
  finally {
    wpRefreshing.value = false
  }
}

// 管理员上传壁纸
function pickWallpaperFile() {
  if (!session.isAdmin) {
    $message.warning('仅管理员可上传壁纸')
    return
  }
  document.getElementById('wallpaper-file-input')?.click()
}
async function onWallpaperFileChange(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return
  if (!/^image\/(?:jpeg|png|webp)$/.test(file.type)) {
    $message.warning('仅支持 JPG / PNG / WEBP 格式')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    $message.warning('图片不能超过 5MB')
    return
  }
  wpUploading.value = true
  try {
    const result = await phpSettingsApi.wallpaperUpload({ file, display_name: '' })
    if (result.success) {
      const newFilename = String(result.data?.filename || '')
      $message.success('壁纸上传成功')
      await loadWallpaperList()
      // 自动选中刚上传的壁纸并保存
      if (newFilename) {
        wpDraft.value = newFilename
        await saveWallpaper()
      }
    }
    else {
      $message.error(result.message || '上传失败')
    }
  }
  catch (error) {
    $message.error(error.message || '网络异常')
  }
  finally {
    wpUploading.value = false
  }
}

// 管理员删除壁纸
async function deleteWallpaper(wallpaper) {
  if (!session.isAdmin) {
    $message.warning('仅管理员可删除壁纸')
    return
  }
  try {
    await new Promise((resolve, reject) => {
      $dialog.warning({
        title: '确认删除壁纸',
        content: `确定要删除壁纸「${wallpaper.display_name || wallpaper.filename}」吗？删除后不可恢复。`,
        positiveText: '删除',
        negativeText: '取消',
        onPositiveClick: () => resolve(),
        onNegativeClick: () => reject(new Error('cancel')),
        onClose: () => reject(new Error('cancel')),
      })
    })
  }
  catch { return }
  try {
    const result = await phpSettingsApi.wallpaperDelete(wallpaper.id)
    if (result.success) {
      $message.success('壁纸已删除')
      // 如果当前选中的是这张，清空
      if (wpDraft.value === wallpaper.filename)
        wpDraft.value = ''
      await loadWallpaperList()
    }
    else {
      $message.error(result.message || '删除失败')
    }
  }
  catch (error) {
    $message.error(error.message || '网络异常')
  }
}

async function saveWallpaper() {
  wpSaving.value = true
  try {
    await prefs.save(wpDraft.value)
    $message.success('壁纸已保存')
  }
  catch (error) { $message.error(error.message || '壁纸保存失败') }
  finally { wpSaving.value = false }
}
watch(() => prefs.wallpaper, (value) => {
  wpDraft.value = value || ''
}, { immediate: true })

onMounted(() => {
  loadWallpaperList()
  platform.load()
})
const formRef = ref(null)
const saving = ref(false)
const form = reactive({
  username: '',
  avatar: '',
  gender: 'secret',
  grade: null,
})

// ===== 修改密码 =====
const pwdFormRef = ref(null)
const pwdSaving = ref(false)
const pwdForm = reactive({
  old_password: '',
  new_password: '',
  confirm_password: '',
})

const pwdRules = {
  old_password: {
    required: true,
    message: '请输入当前密码',
    trigger: 'blur',
  },
  new_password: {
    validator: (_, value) => {
      if (!value)
        return new Error('请输入新密码')
      const pwdError = passwordPolicyError(value, session.user?.username, session.user?.email)
      if (pwdError)
        return new Error(pwdError)
      if (value === pwdForm.old_password)
        return new Error('新密码不能与旧密码相同')
      return true
    },
    trigger: 'blur',
  },
  confirm_password: {
    validator: (_, value) => {
      if (!value)
        return new Error('请再次输入新密码')
      if (value !== pwdForm.new_password)
        return new Error('两次输入的密码不一致')
      return true
    },
    trigger: 'blur',
  },
}

async function changePassword() {
  try {
    await pwdFormRef.value?.validate()
    pwdSaving.value = true
    await phpProfileApi.changePassword({
      old_password: pwdForm.old_password,
      new_password: pwdForm.new_password,
      confirm_password: pwdForm.confirm_password,
    })
    $message.success('密码修改成功，请使用新密码重新登录')
    // 密码修改后强制退出登录，使用新密码重新登录
    await session.logout()
    await router.replace('/login')
  }
  catch (error) {
    if (error?.errors)
      return
    $message.error(error.message || '密码修改失败')
    pwdSaving.value = false
  }
}

const genderOptions = [
  { label: '保密', value: 'secret' },
  { label: '男', value: 'male' },
  { label: '女', value: 'female' },
]
const gradeOptions = [
  { label: '七年级', value: 'grade7' },
  { label: '八年级', value: 'grade8' },
  { label: '九年级', value: 'grade9' },
  { label: '高一', value: 'high1' },
  { label: '高二', value: 'high2' },
  { label: '高三', value: 'high3' },
]

// 根据年级推导学段
function gradeToLevel(grade) {
  if (!grade)
    return null
  if (['grade7', 'grade8', 'grade9'].includes(grade))
    return 'junior'
  if (['high1', 'high2', 'high3'].includes(grade))
    return 'senior'
  return null
}
function gradeLabel(grade) {
  const g = gradeOptions.find(o => o.value === grade)
  return g?.label || grade
}

function isImageUrl(value) {
  const url = String(value || '').trim()
  if (!url)
    return true
  if (url.length > 512 || /[<>"]/.test(url) || Array.from(url).some(ch => ch.charCodeAt(0) <= 0x20 || ch.charCodeAt(0) === 0x7F))
    return false
  // 站内上传的头像（固定接口格式）
  if (/^\/api\.php\?action=avatar_image&uid=\d+&v=\d+$/.test(url))
    return true
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol)
      && Boolean(parsed.hostname)
      && !parsed.username
      && !parsed.password
      && /\.(?:jpe?g|png|gif|webp|avif)$/i.test(parsed.pathname)
  }
  catch {
    return false
  }
}

const avatarInput = ref('')
const localAvatar = ref('')

const rules = {
  username: {
    validator: (_, value) => {
      const text = String(value || '').trim()
      if (text === '')
        return new Error('用户名不能为空')
      if ([...text].length < 2)
        return new Error('用户名至少 2 个字符')
      if ([...text].length > 20)
        return new Error('用户名最多 20 个字符')
      if (!/^[\u4e00-\u9fa5\w]+$/.test(text))
        return new Error('用户名只能包含中文、英文、数字、下划线')
      return true
    },
    trigger: ['blur', 'input'],
  },
  avatar: {
    validator: () => isImageUrl(avatarInput.value) || new Error('请输入有效的 http/https 图片链接'),
    trigger: ['blur', 'change'],
  },
}

const displayName = computed(() => form.username.trim() || session.user?.username || '用户')
const initial = computed(() => displayName.value.slice(0, 1).toUpperCase())
const avatarPreview = ref('')
const avatarLoadFailed = ref(false)
const uploadingAvatar = ref(false)

function onAvatarPreviewError() {
  avatarPreview.value = ''
  avatarLoadFailed.value = true
}

function isInternalAvatar(value) {
  return /^\/api\.php\?action=avatar_image&(?:f=[0-9a-f]{32}|uid=\d+&v=\d+)$/.test(String(value || ''))
}
function applyAvatar(value) {
  const url = String(value || '').trim()
  form.avatar = url
  const isLocal = isInternalAvatar(url)
  localAvatar.value = isLocal ? url : ''
  avatarInput.value = isLocal ? '' : url
  avatarPreview.value = url
  avatarLoadFailed.value = false
  if (!url)
    avatarPreview.value = ''
}
function onAvatarInput(value) {
  const url = String(value || '').trim()
  form.avatar = url || localAvatar.value
  avatarPreview.value = form.avatar
  avatarLoadFailed.value = false
}
function pickAvatarFile() {
  document.getElementById('avatar-file-input')?.click()
}
async function onAvatarFileChange(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return
  if (!/^image\/(?:jpeg|png|webp)$/.test(file.type)) {
    $message.warning('仅支持 JPG / PNG / WEBP 格式的头像')
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    $message.warning('头像图片不能超过 2MB，请压缩后重试')
    return
  }
  uploadingAvatar.value = true
  try {
    const result = await phpProfileApi.uploadAvatar({ file })
    const avatarUrl = String(result.data?.avatar || '')
    applyAvatar(avatarUrl)
    // 上传已直接写库，立即同步到会话，顶部头像无需再点保存即可生效
    if (avatarUrl && session.user)
      session.setUser({ ...session.user, avatar: avatarUrl })
    $message.success('头像已更新')
  }
  catch (error) {
    $message.error(error.message || '头像上传失败')
  }
  finally {
    uploadingAvatar.value = false
  }
}
watch(() => session.user, (user) => {
  if (!user)
    return
  Object.assign(form, {
    username: user.username || '',
    gender: user.gender || 'secret',
    grade: user.grade || null,
  })
  applyAvatar(user.avatar || '')
}, { immediate: true })

async function save() {
  try {
    // 输入框为空时沿用已上传的站内头像
    form.avatar = avatarInput.value.trim() || localAvatar.value
    await formRef.value?.validate()
    const oldGrade = session.user?.grade || null
    const newGrade = form.grade || null
    const gradeChanged = oldGrade !== newGrade

    // 年级变化时弹确认框
    if (gradeChanged && newGrade) {
      const level = gradeToLevel(newGrade)
      const levelText = level === 'junior' ? '初中' : level === 'senior' ? '高中' : ''
      try {
        await new Promise((resolve, reject) => {
          $dialog.warning({
            title: '确认设置年级',
            content: `设置为${gradeLabel(newGrade)}后，系统将优先为您展示${levelText}阶段的题库和资料，确定继续吗？`,
            positiveText: '确认设置',
            negativeText: '再想想',
            onPositiveClick: () => resolve(),
            onNegativeClick: () => reject(new Error('cancel')),
            onClose: () => reject(new Error('cancel')),
          })
        })
      }
      catch (e) {
        if (e.message === 'cancel')
          return
      }
    }

    saving.value = true
    await session.updateProfile({
      username: form.username.trim(),
      nickname: '', // 不再改昵称，留空让后端保持原值
      avatar: form.avatar.trim(),
      gender: form.gender,
      grade: form.grade || '',
    })
    Object.assign(form, {
      username: session.user?.username || '',
      avatar: session.user?.avatar || '',
      gender: session.user?.gender || 'secret',
      grade: session.user?.grade || null,
    })
    $message.success(gradeChanged ? '年级已设置，内容已按学段过滤' : '资料已保存')
  }
  catch (error) {
    if (error?.errors)
      return
    $message.error(error.message || '资料保存失败')
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
:deep(.n-form-item-label) {
  align-self: flex-start;
}
.wallpaper-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.avatar-controls {
  flex: 1;
  min-width: 260px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.avatar-tip {
  font-size: 12px;
  color: var(--app-text-3);
}
.member-tip {
  font-size: 12px;
  color: var(--app-text-3);
}
.avatar-error {
  font-size: 12px;
  color: rgb(var(--primary-color, 49, 108, 114));
}
.wallpaper-item {
  width: 84px;
  cursor: pointer;
  text-align: center;
  font-size: 12px;
  color: var(--app-text-2);
}
.wp-thumb {
  width: 84px;
  height: 120px;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid transparent;
  background: #172033;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 6px;
  transition: border-color 0.15s;
}
.wp-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.wp-thumb span {
  color: #9eabc1;
  font-size: 18px;
}
.wp-default {
  background: linear-gradient(160deg, #24334d, #172033);
  color: #9eabc1;
}
.wallpaper-item.active .wp-thumb {
  border-color: #316c72;
}
.wallpaper-item.active span {
  color: #316c72;
  font-weight: 600;
}
.wp-admin-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: var(--app-fill-soft);
  border-radius: 6px;
}
.wp-admin-hint {
  font-size: 12px;
  color: var(--app-text-3);
}
.wp-thumb {
  position: relative;
}
.wp-delete-btn {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  background: rgba(224, 63, 63, 0.85);
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.15s;
  padding: 0;
}
.wp-thumb:hover .wp-delete-btn {
  opacity: 1;
}
.wp-delete-btn:hover {
  background: rgba(224, 63, 63, 1);
}
.wallpaper-item.upload-item .wp-thumb {
  box-shadow: inset 0 0 0 1px rgba(49, 108, 114, 0.35);
}
/* 320px 小屏：头像外链输入框可收缩换行，不再被卡片裁切 */
@media (max-width: 767px) {
  .avatar-controls {
    min-width: 0;
    width: 100%;
    flex: 1 1 100%;
  }
  .avatar-controls :deep(.n-input) {
    width: 100% !important;
  }
  .avatar-tip {
    flex-basis: 100%;
    line-height: 1.5;
  }
}
/* 触屏没有 hover：壁纸删除按钮常显并放大，保证可点 */
@media (pointer: coarse) {
  .wp-delete-btn {
    opacity: 1;
    width: 28px;
    height: 28px;
    top: -4px;
    right: -4px;
    font-size: 16px;
  }
}
</style>
