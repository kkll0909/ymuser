<template>
  <view class="fab-container">
    <view class="fab-item fab-order" @click="goPage('/pages/order/list')">
      <text class="fab-icon">📦</text>
      <text class="fab-label">{{ t('tabbar.orders') }}</text>
    </view>
    <view class="fab-item fab-mine" @click="goPage('/pages/mine/index')">
      <view v-if="unreadCount" class="fab-badge"></view>
      <text class="fab-icon">👤</text>
      <text class="fab-label">{{ t('tabbar.mine') }}</text>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'

export default {
  data() {
    return {
      unreadCount: 0,
    }
  },
  mounted() {
    const app = getApp()
    if (app && app.globalData) {
      this.unreadCount = app.globalData.getUnreadCount()
    }
    this._timer = setInterval(() => {
      const app = getApp()
      if (app && app.globalData) {
        this.unreadCount = app.globalData.getUnreadCount()
      }
    }, 5000)
    uni.$on('unreadChange', (count) => {
      this.unreadCount = count
    })
  },
  beforeUnmount() {
    clearInterval(this._timer)
    uni.$off('unreadChange')
  },
  computed: {
    lang() { return i18n.lang },
  },
  methods: {
    t(key) { return $t(key) },
    goPage(url) {
      uni.navigateTo({ url })
    },
  },
}
</script>

<style lang="scss" scoped>
.fab-container {
  position: fixed;
  right: 30rpx;
  bottom: 200rpx;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.fab-item {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 24rpx rgba(0,0,0,0.15);
  position: relative;
}

.fab-badge {
  position: absolute;
  top: 4rpx;
  right: 8rpx;
  width: 18rpx;
  height: 18rpx;
  background: #ff4d4f;
  border-radius: 50%;
  border: 2rpx solid #fff;
  z-index: 1;
}

.fab-order {
  background: linear-gradient(135deg, #00A651, #33CC7A);
}

.fab-mine {
  background: linear-gradient(135deg, #33CC7A, #99E6C2);
}

.fab-icon {
  font-size: 36rpx;
  line-height: 1;
}

.fab-label {
  font-size: 18rpx;
  color: #fff;
  margin-top: 2rpx;
  font-weight: 500;
}
</style>
