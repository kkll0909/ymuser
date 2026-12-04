<template>
  <view class="mine-page">
    <!-- 用户头部 -->
    <view class="mine-header">
      <!-- 装饰圆 -->
      <view class="header-decor decor-1"></view>
      <view class="header-decor decor-2"></view>

      <lang-switch class="header-lang" />

      <view class="header-content">
        <!-- 用户信息 -->
        <view class="flex align-center">
          <view class="avatar-wrap" @click="goProfile">
            <image :src="user.avatar || '/static/logo.png'" class="user-avatar" mode="aspectFill" />
            <view class="avatar-badge">📷</view>
          </view>
          <view class="ml-20" v-if="user.isLogin">
            <text class="user-name text-bold text-lg">{{ user.nickname }}</text>
            <text class="user-email text-sm mt-10">{{ user.email }}</text>
          </view>
          <view class="ml-20" v-else @click="openLogin">
            <text class="user-name text-bold text-lg">{{ t('mine.login') }}</text>
            <text class="user-email text-sm mt-10">{{ t('mine.loginHint') }}</text>
          </view>
        </view>

        <!-- 统计数据 -->
        <view class="stats-row flex">
          <view class="stat-item" @click="goPage('/pages/order/list')">
            <text class="stat-num">{{ user.orderCount }}</text>
            <text class="stat-label">{{ t('mine.orders') }}</text>
          </view>
          <view class="stat-divider"></view>
          <view class="stat-item" @click="goReviews">
            <text class="stat-num">{{ user.reviewCount }}</text>
            <text class="stat-label">{{ t('mine.reviews') }}</text>
          </view>
          <view class="stat-divider"></view>
          <view class="stat-item" @click="goPage('/pages/mine/address')">
            <text class="stat-num">{{ user.addressCount }}</text>
            <text class="stat-label">{{ t('mine.addresses') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 钱包卡片 -->
    <view class="wallet-card" @click="goWallet">
      <view class="wallet-inner flex-between">
        <view class="flex align-center">
          <view class="wallet-icon-wrap">
            <text class="wallet-icon">💰</text>
          </view>
          <view class="ml-20">
            <text class="wallet-label text-sm">{{ t('mine.balance') }}</text>
            <view class="flex align-center mt-6">
              <text class="wallet-amount">{{ walletText }}</text>
            </view>
          </view>
        </view>
        <view class="flex align-center">
          <text class="wallet-action text-sm">{{ t('mine.viewWallet') }}</text>
          <text class="wallet-arrow">></text>
        </view>
      </view>
    </view>

    <!-- 菜单组1：订单与服务 -->
    <view class="menu-section">
      <view class="menu-group">
        <text class="section-label">{{ t('mine.sectionOrders') }}</text>
        <view class="menu-item flex-between" @click="goPage('/pages/order/list')">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-orange"><text class="menu-icon-text">📦</text></view>
            <text class="menu-text">{{ t('mine.orders') }}</text>
          </view>
          <text class="menu-arrow">></text>
        </view>
        <view class="menu-item flex-between" @click="goPage('/pages/mine/address')">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-blue"><text class="menu-icon-text">📍</text></view>
            <text class="menu-text">{{ t('mine.addresses') }}</text>
          </view>
          <text class="menu-arrow">></text>
        </view>
        <view class="menu-item flex-between" @click="goReviews">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-yellow"><text class="menu-icon-text">⭐</text></view>
            <text class="menu-text">{{ t('mine.reviews') }}</text>
          </view>
          <text class="menu-arrow">></text>
        </view>
      </view>
    </view>

    <!-- 菜单组2：消息与服务 -->
    <view class="menu-section">
      <view class="menu-group">
        <text class="section-label">{{ t('mine.sectionService') }}</text>
        <view class="menu-item flex-between" @click="goPage('/pages/message/list')">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-green"><text class="menu-icon-text">💬</text></view>
            <text class="menu-text">{{ t('mine.messages') }}</text>
          </view>
          <view class="flex align-center">
            <text v-if="unreadCount" class="unread-badge mr-10">{{ unreadCount }}</text>
            <text class="menu-arrow">></text>
          </view>
        </view>
        <view class="menu-item flex-between" @click="contactService">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-teal"><text class="menu-icon-text">🎧</text></view>
            <text class="menu-text">{{ t('mine.service') }}</text>
          </view>
          <text class="menu-arrow">></text>
        </view>
        <view class="menu-item flex-between" @click="goComplaints">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-cyan"><text class="menu-icon-text">📝</text></view>
            <text class="menu-text">{{ t('mine.complaints') }}</text>
          </view>
          <text class="menu-arrow">></text>
        </view>
      </view>
    </view>

    <!-- 菜单组3：设置 -->
    <view class="menu-section">
      <view class="menu-group">
        <text class="section-label">{{ t('mine.sectionSettings') }}</text>
        <view class="menu-item flex-between" @click="switchLang">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-purple"><text class="menu-icon-text">🌐</text></view>
            <text class="menu-text">{{ t('mine.language') }}</text>
          </view>
          <view class="flex align-center">
            <text class="menu-value text-sm mr-10">{{ lang === 'zh' ? t('mine.langZh') : t('mine.langVi') }}</text>
            <text class="menu-arrow">></text>
          </view>
        </view>
        <view v-if="showNotifyBtn" class="menu-item flex-between" @click="enableNotify">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-orange"><text class="menu-icon-text">🔔</text></view>
            <text class="menu-text">{{ t('mine.notify') }}</text>
          </view>
          <view class="flex align-center">
            <text class="menu-value text-sm mr-10">{{ notifyEnabled ? t('mine.notifyOn') : t('mine.notifyOff') }}</text>
            <text class="menu-arrow">></text>
          </view>
        </view>
        <view class="menu-item flex-between" @click="goAgreements">
          <view class="flex align-center">
            <view class="menu-icon-bg bg-gray"><text class="menu-icon-text">📄</text></view>
            <text class="menu-text">{{ t('mine.termsPolicy') }}</text>
          </view>
          <text class="menu-arrow">></text>
        </view>
        <view class="menu-item flex-between" @click="goDeleteAccount">
          <view class="flex align-center">
            <view class="menu-icon-bg" :class="isDeleting ? 'bg-green' : 'bg-red'">
              <text class="menu-icon-text">{{ isDeleting ? '↩️' : '🗑️' }}</text>
            </view>
            <text class="menu-text" :class="{ 'delete-text': !isDeleting, 'undo-text': isDeleting }">
              {{ isDeleting ? t('mine.undoDelete') : t('mine.deleteAccount') }}
            </text>
          </view>
          <text class="menu-arrow">></text>
        </view>
      </view>
    </view>

    <!-- 退出登录 -->
    <view class="logout-section" v-if="user.isLogin">
      <view class="logout-btn" @click="logout">{{ t('mine.logout') }}</view>
    </view>

    <!-- 底部安全区 -->
    <view class="bottom-safe"></view>

    <!-- 登录/注册弹窗 -->
    <login-sheet
      v-if="loginVisible"
      @close="loginVisible = false"
      @success="onLoginSuccess"
    />
  </view>
</template>

<script>
import { i18n, $t, formatMoney, formatVnd } from '@/utils/i18n.js'
import LangSwitch from '@/components/lang-switch.vue'
import LoginSheet from '@/components/login-sheet.vue'
import storage from '@/utils/storage.js'
import { userApi, walletApi } from '@/api/index.js'
import { requestNotificationPermission, unregisterDeviceIfNeeded } from '@/api/modules/device.js'

export default {
  components: { LangSwitch, LoginSheet },
  data() {
    return {
      notifyEnabled: false,
      showNotifyBtn: false,
      user: {
        isLogin: false,
        nickname: '',
        email: '',
        avatar: '',
        phone: '',
        balance: 0,
        orderCount: 0,
        reviewCount: 0,
        addressCount: 0,
        deleteRequestedAt: 0,
        deletedAt: 0,
      },
      wallet: { balance: 0, balance_vnd: 0 },
      unreadCount: 0,
      loginVisible: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
    isVi() { return i18n.lang === 'vi' },
    isDeleting() {
      return this.user.deleteRequestedAt > 0 && this.user.deletedAt === 0
    },
    walletText() {
      return formatVnd(this.wallet.balance_vnd)
    },
  },
  watch: {
    lang() {
      uni.setNavigationBarTitle({ title: $t('mine.title') })
      this.loadUser()
    },
  },
  created() {
    uni.$on('unreadChange', (count) => {
      this.unreadCount = count
    })
  },
  onShow() {
    uni.setNavigationBarTitle({ title: $t('mine.title') })
    this.loadUser()
    this.fetchWallet()
    // 同步未读消息数
    const app = getApp()
    if (app && app.globalData) {
      this.unreadCount = app.globalData.getUnreadCount()
    }
    // 检查 PWA 通知权限状态
    // #ifdef H5
    this.showNotifyBtn = 'Notification' in window
    this.notifyEnabled = window.Notification && window.Notification.permission === 'granted'
    // #endif
  },
  beforeUnmount() {
    uni.$off('unreadChange')
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,

    loadUser() {
      const token = storage.getToken().token
      if (token && !storage.isTokenExpired()) {
        const cached = storage.getUserInfo()
        if (cached) {
          this.user = {
            isLogin: true,
            nickname: cached.nickname || '',
            email: cached.email || '',
            avatar: cached.avatar || '/static/logo.png',
            phone: cached.phone || '',
            balance: cached.balance || 0,
            orderCount: cached.order_count || 0,
            reviewCount: cached.review_count || 0,
            addressCount: cached.address_count || 0,
            deleteRequestedAt: cached.delete_requested_at || 0,
            deletedAt: cached.deleted_at || 0,
          }
        }
        // Refresh profile in background
        userApi.getProfile().then(res => {
          if (res.code === 1) {
            const d = res.data
            const info = {
              id: d.id,
              email: d.email || '',
              nickname: d.nickname || '',
              avatar: d.avatar || '/static/logo.png',
              phone: d.phone || '',
              balance: d.balance || 0,
              order_count: d.order_count || 0,
              review_count: d.review_count || 0,
              address_count: d.address_count || 0,
              delete_requested_at: d.delete_requested_at || 0,
              deleted_at: d.deleted_at || 0,
            }
            storage.setUserInfo(info)
            this.user = {
              isLogin: true,
              nickname: info.nickname,
              email: info.email,
              avatar: info.avatar,
              phone: info.phone,
              balance: info.balance || 0,
              orderCount: info.order_count || 0,
              reviewCount: info.review_count || 0,
              addressCount: info.address_count || 0,
              deleteRequestedAt: info.delete_requested_at || 0,
              deletedAt: info.deleted_at || 0,
            }
          }
        }).catch(() => {})
      }
    },

    fetchWallet() {
      walletApi.getWallet().then(res => {
        if (res.code === 1 && res.data) {
          this.wallet = {
            balance: Number(res.data.balance) || 0,
            balance_vnd: Number(res.data.balance_vnd) || 0,
          }
        }
      }).catch(() => {})
    },

    switchLang() {
      const next = i18n.lang === 'zh' ? 'vi' : 'zh'
      i18n.switchTo(next)
    },
    goPage(url) { uni.navigateTo({ url }) },
    goProfile() { uni.showToast({ title: this.t('mine.profile'), icon: 'none' }) },
    goWallet() { uni.navigateTo({ url: '/pages/mine/wallet' }) },
    goReviews() { uni.navigateTo({ url: '/pages/mine/reviews' }) },
    async enableNotify() {
      if (this.notifyEnabled) return
      try {
        const perm = await requestNotificationPermission()
        this.notifyEnabled = perm === 'granted'
        if (perm === 'granted') {
          uni.showToast({ title: this.t('mine.notifyOn'), icon: 'success' })
        } else {
          uni.showToast({ title: this.t('mine.notifyDenied'), icon: 'none' })
        }
      } catch (e) {
        uni.showToast({ title: this.t('common.fail'), icon: 'none' })
      }
    },
    goAgreements() {
      uni.navigateTo({ url: '/pages/mine/agreements' })
    },
    goDeleteAccount() {
      const { token } = storage.getToken()
      if (!token) {
        this.loginVisible = true
        return
      }
      uni.navigateTo({ url: '/pages/mine/delete-account' })
    },
    contactService() {
      uni.navigateTo({ url: '/pages/message/chat?peer=platform&name=' + encodeURIComponent(this.t('mine.serviceName')) })
    },

    goComplaints() {
      const { token } = storage.getToken()
      if (!token) {
        this.loginVisible = true
        return
      }
      uni.navigateTo({ url: '/pages/mine/complaints' })
    },

    openLogin() {
      this.loginVisible = true
    },

    onLoginSuccess() {
      this.loginVisible = false
      this.loadUser()
    },

    logout() {
      uni.showModal({
        title: this.t('common.confirm'),
        content: this.t('mine.logoutConfirm'),
        confirmText: this.t('common.confirm'),
        cancelText: this.t('common.cancel'),
        success: (res) => {
          if (res.confirm) {
            unregisterDeviceIfNeeded()
            storage.clearAll()
            this.user = {
              isLogin: false, nickname: '', email: '', avatar: '', phone: '',
              balance: 0, orderCount: 0, reviewCount: 0, addressCount: 0,
              deleteRequestedAt: 0, deletedAt: 0,
            }
            uni.showToast({ title: this.t('common.success'), icon: 'success' })
          }
        },
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.mine-page {
  background: #f5f5f5;
  min-height: 100vh;
}

// ========== 头部 ==========
.mine-header {
  position: relative;
  padding: 60rpx 30rpx 30rpx;
  padding-top: calc(60rpx + var(--status-bar-height));
  background: linear-gradient(160deg, #00A651 0%, #008A42 60%, #007036 100%);
  border-radius: 0 0 40rpx 40rpx;
  overflow: hidden;
}

// 装饰圆形光晕
.header-decor {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}
.decor-1 {
  width: 300rpx;
  height: 300rpx;
  top: -80rpx;
  right: -60rpx;
}
.decor-2 {
  width: 180rpx;
  height: 180rpx;
  bottom: 20rpx;
  left: -40rpx;
}

.header-lang {
  position: absolute;
  top: calc(20rpx + var(--status-bar-height));
  right: 30rpx;
  z-index: 2;
}

.header-content {
  position: relative;
  z-index: 1;
}

// 头像
.avatar-wrap {
  position: relative;
  flex-shrink: 0;
}
.user-avatar {
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  border: 4rpx solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.15);
}
.avatar-badge {
  position: absolute;
  bottom: -6rpx;
  right: -6rpx;
  width: 40rpx;
  height: 40rpx;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  box-shadow: 0 4rpx 10rpx rgba(0, 0, 0, 0.12);
}

.user-name {
  color: #fff;
  display: block;
}
.user-email {
  color: rgba(255, 255, 255, 0.75);
  display: block;
}

// 统计行
.stats-row {
  margin-top: 40rpx;
  background: rgba(255, 255, 255, 0.15);
  border-radius: 16rpx;
  padding: 20rpx 0;
  backdrop-filter: blur(4rpx);
}
.stat-item {
  flex: 1;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stat-num {
  font-size: 36rpx;
  font-weight: 800;
  color: #fff;
}
.stat-label {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.7);
  margin-top: 6rpx;
}
.stat-divider {
  width: 2rpx;
  height: 40rpx;
  background: rgba(255, 255, 255, 0.2);
}

// ========== 钱包卡片 ==========
.wallet-card {
  margin: -20rpx 20rpx 0;
  position: relative;
  z-index: 2;
  border-radius: 16rpx;
  background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
  border: 2rpx solid rgba(34, 197, 94, 0.15);
  box-shadow: 0 4rpx 20rpx rgba(34, 197, 94, 0.08);
}
.wallet-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 30rpx;
}
.wallet-icon-wrap {
  width: 72rpx;
  height: 72rpx;
  background: #fff;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.06);
}
.wallet-icon {
  font-size: 36rpx;
}
.wallet-label {
  color: #999;
}
.wallet-amount {
  font-size: 40rpx;
  font-weight: 800;
  color: #00A651;
}
.wallet-unit {
  color: #999;
  font-size: 24rpx;
}
.wallet-action {
  color: #00A651;
  font-weight: 600;
}
.wallet-arrow {
  color: #ccc;
  font-size: 28rpx;
  margin-left: 8rpx;
}

// ========== 菜单区域 ==========
.menu-section {
  margin-top: 24rpx;
  padding: 0 20rpx;
}
.menu-group {
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
}
.section-label {
  display: block;
  padding: 24rpx 30rpx 8rpx;
  font-size: 24rpx;
  color: #999;
}
.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 30rpx;
  border-bottom: 1rpx solid #f5f5f5;
}
.menu-item:last-child {
  border-bottom: none;
}
.menu-item:active {
  background: #f8f8f8;
}

// 菜单图标圆形背景
.menu-icon-bg {
  width: 68rpx;
  height: 68rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  flex-shrink: 0;
}
.menu-icon-text {
  font-size: 32rpx;
  line-height: 1;
}
.bg-orange { background: #fff7e6; }
.bg-blue { background: #e6f7ff; }
.bg-yellow { background: #fffbe6; }
.bg-green { background: #f0fdf4; }
.bg-teal { background: #e6fffa; }
.bg-cyan { background: #e0f7fa; }
.bg-purple { background: #f9f0ff; }
.bg-gray { background: #f5f5f5; }
.bg-red { background: #fff1f0; }
.bg-orange { background: #fff7e6; }

.menu-text {
  font-size: 28rpx;
  color: #333;
}
.delete-text {
  color: #ff4d4f;
}
.undo-text {
  color: #00A651;
}
.menu-value {
  color: #999;
}
.menu-arrow {
  color: #ccc;
  font-size: 26rpx;
  flex-shrink: 0;
}

// 未读 badge
.unread-badge {
  min-width: 36rpx;
  height: 36rpx;
  background: #ff4d4f;
  color: #fff;
  font-size: 20rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 8rpx;
  font-weight: 600;
}

// ========== 退出登录 ==========
.logout-section {
  padding: 40rpx 50rpx 0;
}
.logout-btn {
  text-align: center;
  padding: 24rpx 0;
  font-size: 28rpx;
  color: #999;
  border-radius: 44rpx;
  background: #fff;
  border: 1rpx solid #eee;
}
.logout-btn:active {
  background: #f8f8f8;
  color: #ff4d4f;
}

// ========== 底部安全区 ==========
.bottom-safe {
  height: calc(40rpx + env(safe-area-inset-bottom));
}
</style>
