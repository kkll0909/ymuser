<script>
import storage from './utils/storage.js'
import { i18n, $t } from './utils/i18n.js'
import { getProfile } from './api/modules/user.js'
import { reverseGeocode } from './api/modules/map.js'
import { pollMessages } from './api/modules/message.js'
import { registerDeviceIfNeeded } from './api/modules/device.js'
import { getSiteConfig } from './api/modules/site.js'

// Firebase PWA 配置
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCvjTTn638iZJLb3aH8O_LJ8FiGwMeD8Rc',
  authDomain: 'yuemei-b2d94.firebaseapp.com',
  projectId: 'yuemei-b2d94',
  storageBucket: 'yuemei-b2d94.firebasestorage.app',
  messagingSenderId: '369032008646',
  appId: '1:369032008646:web:817ad93bd5c8cfabc818c7',
  vapidKey: 'BPc3CPxzbOF0uSBGn3ri9QQjdYjEFapnphPBDjtN3R-2mfmyAGteHsZqgOGBCcJWX3eEGeHdAuRsRWeXGBhw02M',
}

// 全局未读消息数
const unreadStore = { count: 0 }

export default {
  globalData: {
    shopEntryType: 'public',
    getUnreadCount() { return unreadStore.count },
    setUnreadCount(n) {
      unreadStore.count = Math.max(0, n)
      uni.$emit('unreadChange', unreadStore.count)
    },
    addUnreadCount(n) {
      unreadStore.count = Math.max(0, unreadStore.count + n)
      uni.$emit('unreadChange', unreadStore.count)
    },
  },
  onLaunch: function() {
    // 站点公开配置（测试模式通知，按公告内容/版本记忆，每个版本只弹一次）
    getSiteConfig().then(res => {
      const notice = (res.data && res.data.test_mode_notice) || ''
      if (notice) {
        try {
          const noticeKey = 'site_test_mode_notice_shown'
          const shown = uni.getStorageSync(noticeKey) || ''
          if (shown !== notice) {
            uni.setStorageSync(noticeKey, notice)
            setTimeout(() => {
              uni.showModal({
                title: $t('common.notice'),
                content: notice,
                showCancel: false,
                confirmText: $t('common.confirm'),
              })
            }, 500)
          }
        } catch (e) {
          // 存储不可用时按原逻辑弹窗
          setTimeout(() => {
            uni.showModal({
              title: $t('common.notice'),
              content: notice,
              showCancel: false,
              confirmText: $t('common.confirm'),
            })
          }, 500)
        }
      }
    }).catch(() => {})

    const { token } = storage.getToken()
    if (token && !storage.isTokenExpired()) {
      const userInfo = storage.getUserInfo()
      if (!userInfo) {
        getProfile().then(res => {
          storage.setUserInfo(res.data)
        }).catch(() => {
          storage.clearAll()
        })
      }
    }

    // PWA Firebase 初始化
    // #ifdef H5
    if (window.firebase && window.firebase.initializeApp) {
      try { window.firebase.initializeApp(FIREBASE_CONFIG) } catch (e) {}
    }
    // #endif

    // 消息轮询（H5 8s / App 30s）
    this._startPolling()

    // 设备注册（App/PWA 才做）
    this._registerDevice()

    // App 前台收推送
    this._listenPush()

    // 获取用户定位 → 逆地址解析
    const saveLocationWithAddress = (lat, lng) => {
      storage.setLocation({ lat, lng })
      reverseGeocode(lat, lng).then(res => {
        const addr = (res.data && res.data.formatted_address) || ''
        const loc = storage.getLocation()
        if (loc) storage.setLocation({ ...loc, address: addr })
      }).catch(() => {})
    }
    // #ifdef H5
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => saveLocationWithAddress(pos.coords.latitude, pos.coords.longitude),
        () => {
          if (!storage.getLocation()) saveLocationWithAddress(10.8231, 106.6297)
        },
        { timeout: 5000, enableHighAccuracy: false }
      )
    } else {
      saveLocationWithAddress(10.8231, 106.6297)
    }
    // #endif
    // #ifndef H5
    uni.getLocation({
      type: 'wgs84',
      timeout: 5000,
      success: (res) => saveLocationWithAddress(res.latitude, res.longitude),
      fail: () => {
        if (!storage.getLocation()) saveLocationWithAddress(10.8231, 106.6297)
      },
    })
    // #endif
  },
  onShow: function() {
    if (!this._pollTimer) this._startPolling()
  },
  onHide: function() {
    this._stopPolling()
  },
  methods: {
    _startPolling() {
      this._stopPolling()
      // #ifdef H5
      const interval = 8000
      // #endif
      // #ifndef H5
      const interval = 30000
      // #endif
      let lastId = parseInt(uni.getStorageSync('msg_last_id')) || 0
      const poll = async () => {
        try {
          const res = await pollMessages({ last_id: lastId, msg_category: 'order,chat,system' })
          const data = res.data || {}
          const items = data.list || data || []
          if (Array.isArray(items) && items.length) {
            lastId = Math.max(...items.map(m => Number(m.id) || 0), lastId)
            uni.setStorageSync('msg_last_id', lastId)
            const app = getApp()
            if (app && app.globalData) {
              app.globalData.addUnreadCount(items.length)
            }
            // Toast 最新一条
            const latest = items[items.length - 1]
            const title = i18n.lang === 'vi' ? (latest.title_vi || latest.body_vi) : (latest.title_zh || latest.body_zh)
            if (title) {
              this._showNotificationToast(latest, title)
            }
          }
          if (data.unread_counts) {
            const total = Object.values(data.unread_counts).reduce((s, v) => s + (Number(v) || 0), 0)
            const app = getApp()
            if (app && app.globalData) app.globalData.setUnreadCount(total)
          }
        } catch (e) {
          // 静默失败
        }
      }
      poll()
      this._pollTimer = setInterval(poll, interval)
    },
    _stopPolling() {
      if (this._pollTimer) {
        clearInterval(this._pollTimer)
        this._pollTimer = null
      }
    },
    _showNotificationToast(msg, title) {
      uni.showToast({ title, icon: 'none', duration: 3000 })
    },
    _registerDevice() {
      registerDeviceIfNeeded()
    },
    _listenPush() {
      // #ifdef APP-PLUS
      try {
        uni.onPushMessage((msg) => {
          if (msg.type === 'receive') {
            const data = msg.data || {}
            const payload = data.payload || data
            const title = i18n.lang === 'vi'
              ? (payload.title_vi || payload.body_vi || '')
              : (payload.title_zh || payload.body_zh || '')
            if (title) {
              uni.showToast({ title, icon: 'none', duration: 3000 })
            }
          } else if (msg.type === 'click') {
            const data = msg.data || {}
            const payload = data.payload || data
            const orderId = payload.order_id || ''
            if (orderId) {
              uni.navigateTo({
                url: '/pages/order/detail?id=' + orderId + '&type=' + (payload.order_type || '1'),
              })
            } else {
              uni.switchTab({ url: '/pages/message/list' })
            }
          }
        })
      } catch (e) {}
      // #endif
    },
  }
}
</script>

<style lang="scss">
/* Inter 字体（越南文支持；中文字符回退系统字体） */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400 800;
  font-display: swap;
  src: url('/static/fonts/Inter-latin.woff2') format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400 800;
  font-display: swap;
  src: url('/static/fonts/Inter-vietnamese.woff2') format('woff2');
  unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;
}
page {
  background-color: #f5f5f5;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 28rpx;
  color: #333;
}

/* 弹窗/Toast 渲染在 page 之外，需单独继承字体 */
body,
uni-modal,
uni-modal .uni-modal__btn {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* uni.showModal 的外层容器 <uni-modal> 默认 z-index:999，会压在支付抽屉(9990)之下；
   必须提升外层，内层 div.uni-modal 的 z-index 才不会被外层 stacking context 限制 */
uni-modal {
  z-index: 10000 !important;
}

/* Flex 工具类 */
.flex { display: flex; }
.flex-col { flex-direction: column; }
.flex-center { align-items: center; justify-content: center; }
.flex-between { display: flex; align-items: center; justify-content: space-between; }
.flex-1 { flex: 1; }
.align-center { align-items: center; }
.justify-center { justify-content: center; }
.flex-wrap { flex-wrap: wrap; }

/* 间距 */
.p-20 { padding: 20rpx; }
.p-30 { padding: 30rpx; }
.mt-10 { margin-top: 10rpx; }
.mt-20 { margin-top: 20rpx; }
.mt-30 { margin-top: 30rpx; }
.mb-10 { margin-bottom: 10rpx; }
.mb-20 { margin-bottom: 20rpx; }
.mb-30 { margin-bottom: 30rpx; }
.mr-10 { margin-right: 10rpx; }
.mr-20 { margin-right: 20rpx; }
.ml-10 { margin-left: 10rpx; }
.ml-20 { margin-left: 20rpx; }

/* 文字 */
.text-center { text-align: center; }
.text-right { text-align: right; }
.text-primary { color: #00A651; }
.text-danger { color: #ff4d4f; }
.text-success { color: #52c41a; }
.text-warning { color: #faad14; }
.text-secondary { color: #555; }
.text-hint { color: #888; }
.text-bold { font-weight: 700; }
.text-sm { font-size: 24rpx; }
.text-lg { font-size: 32rpx; }
.text-xl { font-size: 36rpx; }
.text-xxl { font-size: 44rpx; }

/* 卡片 */
.card {
  background: #fff;
  border-radius: 16rpx;
  margin: 20rpx;
  padding: 30rpx;
}

/* 按钮 */
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 80rpx;
  border-radius: 40rpx;
  font-size: 30rpx;
  font-weight: 600;
  padding: 0 40rpx;
}
.btn-primary { background: #00A651; color: #fff; }
.btn-primary:active { background: #33CC7A; }
.btn-outline { background: #fff; color: #00A651; border: 2rpx solid #00A651; }
.btn-danger { background: #ff4d4f; color: #fff; }
.btn-sm { height: 56rpx; font-size: 24rpx; padding: 0 24rpx; }
.btn-block { width: 100%; }
.btn-disabled { background: #ccc; color: #fff; }

/* 标签 */
.tag {
  display: inline-flex;
  align-items: center;
  padding: 4rpx 16rpx;
  border-radius: 6rpx;
  font-size: 22rpx;
}
.tag-primary { background: #f0fdf4; color: #00A651; }
.tag-success { background: #e8f8e0; color: #52c41a; }
.tag-warning { background: #fff7e6; color: #faad14; }
.tag-danger { background: #fff0f0; color: #ff4d4f; }
.tag-info { background: #e6f7ff; color: #1890ff; }

/* 标题 */
.section-title {
  font-size: 30rpx;
  font-weight: 700;
  padding: 30rpx 20rpx 20rpx;
  color: #333;
}

/* 分割线 */
.divider {
  height: 1rpx;
  background: #eee;
  margin: 20rpx 0;
}

/* 安全区 */
.safe-bottom {
  padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
}

/* 一行省略 */
.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 两行省略 */
.ellipsis-2 {
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
