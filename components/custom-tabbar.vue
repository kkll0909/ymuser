<template>
  <view class="tabbar">
    <view
      v-for="(tab, idx) in tabs"
      :key="idx"
      class="tabbar-item"
      @click="onTabClick(tab, idx)"
    >
      <view class="tab-icon-wrap">
        <image
          :src="currentIdx === idx ? tab.iconActive : tab.icon"
          class="tab-icon"
          mode="aspectFit"
        />
        <view v-if="tab.badge" class="tab-badge">{{ tab.badge > 99 ? '99+' : tab.badge }}</view>
        <view v-else-if="tab.dot" class="tab-dot"></view>
      </view>
      <text class="tab-text" :class="{ active: currentIdx === idx }">{{ tab.text }}</text>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'

export default {
  props: {
    current: { type: Number, default: 0 },
  },
  data() {
    return {
      currentIdx: this.current,
      unreadCount: 0,
    }
  },
  mounted() {
    const sync = () => {
      const app = getApp()
      if (app && app.globalData) {
        this.unreadCount = app.globalData.getUnreadCount()
      }
    }
    sync()
    this._unreadTimer = setInterval(sync, 5000)
    uni.$on('unreadChange', (count) => {
      this.unreadCount = count
    })
  },
  beforeUnmount() {
    clearInterval(this._unreadTimer)
    uni.$off('unreadChange')
  },
  computed: {
    lang() { return i18n.lang },
    tabs() {
      const unread = this.unreadCount
      return [
        {
          pagePath: '/pages/public/index',
          icon: '/static/tabbar/home.png',
          iconActive: '/static/tabbar/home-active.png',
          text: this.t('tabbar.home'),
          badge: 0,
          dot: false,
        },
        {
          pagePath: '/pages/order/list',
          icon: '/static/tabbar/order.png',
          iconActive: '/static/tabbar/order-active.png',
          text: this.t('tabbar.orders'),
          badge: 0,
          dot: false,
        },
        {
          pagePath: '/pages/message/list',
          icon: '/static/tabbar/msg.png',
          iconActive: '/static/tabbar/msg-active.png',
          text: this.t('tabbar.messages'),
          badge: unread,
          dot: false,
        },
        {
          pagePath: '/pages/mine/index',
          icon: '/static/tabbar/person.png',
          iconActive: '/static/tabbar/person-active.png',
          text: this.t('tabbar.mine'),
          badge: 0,
          dot: unread > 0,
        },
      ]
    },
  },
  watch: {
    current(val) { this.currentIdx = val },
    lang() {},
  },
  methods: {
    t(key) { return $t(key) },
    onTabClick(tab, idx) {
      if (this.currentIdx === idx) return
      const tabPages = ['/pages/public/index', '/pages/order/list', '/pages/message/list', '/pages/mine/index']
      if (tabPages.includes(tab.pagePath)) {
        uni.switchTab({ url: tab.pagePath })
      } else {
        uni.navigateTo({ url: tab.pagePath })
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.tabbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 999;
  display: flex;
  align-items: stretch;
  background: #fff;
  border-top: 1rpx solid #eee;
  height: 100rpx;
  padding-bottom: env(safe-area-inset-bottom);
  box-sizing: content-box;
}

.tabbar-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6rpx 0 4rpx;
}

.tab-icon-wrap {
  position: relative;
  width: 52rpx;
  height: 52rpx;
}

.tab-icon {
  width: 52rpx;
  height: 52rpx;
}

.tab-badge {
  position: absolute;
  top: -8rpx;
  right: -14rpx;
  min-width: 34rpx;
  height: 34rpx;
  background: #ff4d4f;
  color: #fff;
  font-size: 20rpx;
  border-radius: 17rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 6rpx;
  line-height: 1;
}

.tab-dot {
  position: absolute;
  top: -2rpx;
  right: -6rpx;
  width: 16rpx;
  height: 16rpx;
  background: #ff4d4f;
  border-radius: 50%;
}

.tab-text {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
  line-height: 1.2;
}

.tab-text.active {
  color: #00A651;
  font-weight: 600;
}
</style>
