import { defineStore } from 'pinia'
import { platformApi } from '@/api/platform'

// 平台运营状态：VIP / 积分 / 限额 / 站点配置。登录后加载一次，写操作后 refresh。
export const usePlatformStore = defineStore('platform', {
  state: () => ({
    config: null,
    user: null,
    quota: null,
    wallpapers: null,
    consentData: null,
    consentPending: false,
    consentChecked: false,
    consentLoading: null,
    loaded: false,
    loading: null,
  }),
  getters: {
    vipActive: state => Boolean(state.user?.vip?.active),
    vipLevel: state => Number(state.user?.vip_level || 0),
    points: state => Number(state.user?.points || 0),
    frameStyle: state => String(state.user?.avatar_frame?.css_style || ''),
    identity: state => String(state.user?.identity_type || ''),
    identityOptions: state => state.user?.identity_options || state.config?.identity_options || [],
    quotaEnabled: state => Boolean(state.config?.quota_enabled),
    disclaimerText: state => String(state.config?.disclaimer_text || ''),
    introText: state => String(state.config?.intro_text || ''),
    activity: state => state.config?.activity || null,
    activityEnabled: state => Boolean(state.config?.activity_enabled),
    wallpaperMaskOpacity: state => Number(state.config?.wallpaper?.mask_opacity ?? 0.18),
  },
  actions: {
    async load(force = false) {
      if (this.loaded && !force)
        return this
      if (this.loading)
        return this.loading
      this.loading = platformApi.bootstrap()
        .then((res) => {
          this.config = res.data?.config || null
          this.user = res.data?.user || null
          this.quota = res.data?.quota || null
          this.wallpapers = res.data?.wallpapers || null
          this.loaded = true
          return this
        })
        .finally(() => { this.loading = null })
      return this.loading
    },
    async refresh() {
      this.loaded = false
      return this.load(true)
    },
    // 免责声明状态：全局只请求一次，弹窗与引导共用
    async ensureConsent(force = false) {
      if (this.consentChecked && !force)
        return this.consentData
      if (this.consentLoading)
        return this.consentLoading
      this.consentLoading = platformApi.consentStatus()
        .then((res) => {
          this.consentData = res.data || null
          this.consentPending = !this.consentData?.agreed
          this.consentChecked = true
          return this.consentData
        })
        .catch(() => {
          this.consentChecked = true
          return null
        })
        .finally(() => { this.consentLoading = null })
      return this.consentLoading
    },
  },
})
