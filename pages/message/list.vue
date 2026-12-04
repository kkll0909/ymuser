<template>
  <view class="msg-page">
    <!-- Tab 切换 -->
    <view class="msg-tabs">
      <view
        v-for="(tab, idx) in tabs"
        :key="idx"
        class="tab-item"
        :class="{ active: activeTab === idx }"
        @click="switchTab(idx)"
      >
        <text>{{ tab.label }}</text>
        <view v-if="activeTab === idx" class="tab-line"></view>
      </view>
    </view>

    <!-- 会话列表（商家消息 Tab） -->
    <scroll-view v-if="activeTab === chatTabIndex" scroll-y class="msg-list" @scrolltolower="loadMoreConv">
      <view v-if="!convLoading && !conversations.length" class="empty-state">
        <text class="empty-icon">💬</text>
        <text class="empty-text">{{ t('message.noMessages') }}</text>
      </view>

      <view
        v-for="conv in conversations"
        :key="conv.peer"
        class="conv-item"
        @click="openConversation(conv)"
      >
        <view class="conv-avatar-wrap">
          <image :src="conv.avatar" class="conv-avatar" mode="aspectFill" />
          <view v-if="conv.unread > 0" class="conv-badge">{{ conv.unread > 99 ? '99+' : conv.unread }}</view>
        </view>
        <view class="conv-main flex-1">
          <view class="flex-between">
            <text class="conv-name text-bold">{{ conv.name }}</text>
            <text class="conv-time text-xs text-hint">{{ conv.time }}</text>
          </view>
          <text class="conv-last text-sm text-secondary ellipsis">{{ conv.last_message }}</text>
        </view>
      </view>

      <view v-if="convLoading" class="loading-tip">{{ t('common.loading') }}</view>
    </scroll-view>

    <!-- 消息列表（订单通知 / 系统通知 Tab） -->
    <scroll-view v-else scroll-y class="msg-list" @scrolltolower="loadMore">
      <view v-if="!loading && !list.length" class="empty-state">
        <text class="empty-icon">📭</text>
        <text class="empty-text">{{ t('message.noMessages') }}</text>
      </view>

      <view
        v-for="msg in list"
        :key="msg.id"
        class="msg-card"
        :class="{ 'msg-unread': !msg.isRead }"
        @click="onMsgClick(msg)"
      >
        <view class="msg-card-header flex-between mb-10">
          <view class="flex align-center">
            <text class="msg-cat-tag" :class="'cat-' + msg.category">{{ catLabel(msg.category) }}</text>
            <text class="text-bold ml-10 text-sm">{{ msg.title }}</text>
          </view>
          <text class="text-xs text-hint">{{ msg.time }}</text>
        </view>
        <text class="text-sm text-secondary msg-body">{{ msg.body }}</text>
      </view>

      <view v-if="loading" class="loading-tip">{{ t('common.loading') }}</view>
      <view v-else-if="!hasMore && list.length" class="loading-tip">{{ t('common.noMore') }}</view>
    </scroll-view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { messageApi } from '@/api/index.js'
import { formatDateTime } from '@/utils/time.js'

export default {
  data() {
    return {
      activeTab: 0,
      chatTabIndex: 1, // 「商家消息」在 tabs 里的下标
      tabs: [
        { label: $t('message.orderNotify'), key: 'order' },
        { label: $t('message.shopMsg'), key: 'chat' },
        { label: $t('message.systemNotify'), key: 'system' },
      ],
      // 消息列表（订单/系统）
      list: [],
      loading: true,
      page: 1,
      total: 0,
      hasMore: false,
      // 会话列表（商家消息）
      conversations: [],
      convLoading: false,
      convPage: 1,
      convTotal: 0,
      convHasMore: false,
      convTimer: null,
    }
  },
  computed: {
    lang() { return i18n.lang },
  },
  watch: {
    lang() {
      this.tabs = [
        { label: $t('message.orderNotify'), key: 'order' },
        { label: $t('message.shopMsg'), key: 'chat' },
        { label: $t('message.systemNotify'), key: 'system' },
      ]
    },
  },
  onShow() {
    uni.setNavigationBarTitle({ title: $t('message.title') })
    this.refresh()
    this.startConvPolling()
    // 清除未读 badge
    const app = getApp()
    if (app && app.globalData) app.globalData.setUnreadCount(0)
  },
  onHide() {
    this.stopConvPolling()
  },
  onUnload() {
    this.stopConvPolling()
  },
  methods: {
    t(key) { return $t(key) },

    refresh() {
      if (this.activeTab === this.chatTabIndex) {
        this.convPage = 1
        this.conversations = []
        this.fetchConversations()
      } else {
        this.page = 1
        this.list = []
        this.fetchMessages()
      }
    },

    switchTab(idx) {
      this.activeTab = idx
      this.refresh()
    },

    // ===== 会话列表 =====
    async fetchConversations() {
      this.convLoading = true
      try {
        const res = await messageApi.getConversations()
        const data = res.data || {}
        const items = (data.list || []).map(m => this.mapConversation(m))
        if (this.convPage === 1) {
          this.conversations = items
        } else {
          this.conversations = this.conversations.concat(items)
        }
        this.convTotal = data.total || 0
        this.convHasMore = this.conversations.length < this.convTotal
      } catch (e) {
        // keep empty
      } finally {
        this.convLoading = false
      }
    },

    loadMoreConv() {
      if (this.convLoading || !this.convHasMore) return
      this.convPage++
      this.fetchConversations()
    },

    mapConversation(m) {
      const time = m.last_time || ''
      const timeStr = formatDateTime(time)
      return {
        peer: m.peer,
        peer_type: m.peer_type,
        peer_id: m.peer_id,
        // peer_name 后端若返回原始 i18n key（如 msg_platform_service），前端兜底双语化
        name: this.localizePeerName(m.peer_name, m.peer_type),
        avatar: m.peer_avatar || '/static/logo.png',
        last_message: m.last_message || '',
        unread: Number(m.unread) || 0,
        total: Number(m.total) || 0,
        time: timeStr,
      }
    },

    localizePeerName(name, peerType) {
      const keyMap = {
        msg_platform_service: 'message.serviceContact',
      }
      if (name && keyMap[name]) return this.t(keyMap[name])
      if (name) return name
      return peerType === 3 ? this.t('message.serviceContact') : this.t('message.shopContact')
    },

    openConversation(conv) {
      uni.navigateTo({ url: '/pages/message/chat?peer=' + encodeURIComponent(conv.peer) })
    },

    startConvPolling() {
      this.stopConvPolling()
      this.convTimer = setInterval(() => {
        if (this.activeTab === this.chatTabIndex) this.fetchConversations()
      }, 4000)
    },

    stopConvPolling() {
      if (this.convTimer) {
        clearInterval(this.convTimer)
        this.convTimer = null
      }
    },

    // ===== 消息列表（订单/系统）=====
    async fetchMessages() {
      this.loading = true
      try {
        const cat = this.tabs[this.activeTab].key
        const res = await messageApi.getMessages({
          msg_category: cat,
          page: this.page,
          limit: 20,
        })
        const data = res.data || {}
        const items = (data.list || data.data || []).map(m => this.mapMessage(m))
        if (this.page === 1) {
          this.list = items
        } else {
          this.list = this.list.concat(items)
        }
        this.total = data.total || 0
        this.hasMore = this.list.length < this.total
      } catch (e) {
        // keep empty
      } finally {
        this.loading = false
      }
    },

    loadMore() {
      if (this.loading || !this.hasMore) return
      this.page++
      this.fetchMessages()
    },

    mapMessage(m) {
      const isVi = i18n.lang === 'vi'
      const time = m.create_time || m.created_at || ''
      const timeStr = formatDateTime(time)
      return {
        id: m.id,
        category: m.msg_category || m.category || 'order',
        subType: m.sub_type || '',
        title: isVi ? (m.title_vi || m.body_vi || m.title || '') : (m.title_zh || m.body_zh || m.title || ''),
        body: isVi ? (m.body_vi || m.body || m.content || '') : (m.body_zh || m.body || m.content || ''),
        time: timeStr,
        isRead: m.is_read === 1 || m.is_read === true,
        orderId: m.order_id || '',
        orderType: m.order_type || '',
        shopId: m.shop_id || '',
        extra: m.extra || {},
      }
    },

    catLabel(cat) {
      const map = {
        order: $t('message.orderNotify'),
        chat: $t('message.shopMsg'),
        waiter: $t('message.waiterNotify'),
        system: $t('message.systemNotify'),
      }
      return map[cat] || cat
    },

    async onMsgClick(msg) {
      // 标记已读
      if (!msg.isRead) {
        try {
          await messageApi.markRead([msg.id])
          msg.isRead = true
          const app = getApp()
          if (app && app.globalData) app.globalData.addUnreadCount(-1)
        } catch (e) {}
      }
      // Deep link 跳转
      if (msg.orderId) {
        uni.navigateTo({ url: '/pages/order/detail?id=' + msg.orderId + '&type=' + (msg.orderType || '1') })
      } else if (msg.category === 'chat' && msg.shopId) {
        uni.navigateTo({ url: '/pages/message/chat?peer=' + encodeURIComponent('shop:' + msg.shopId) })
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.msg-page {
  height: 100vh;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.msg-tabs {
  display: flex;
  background: #fff;
}
.tab-item {
  flex: 1;
  text-align: center;
  padding: 24rpx 0;
  font-size: 28rpx;
  color: #666;
  position: relative;
}
.tab-item.active {
  color: #00A651;
  font-weight: 700;
}
.tab-line {
  position: absolute;
  bottom: 4rpx;
  left: 50%;
  transform: translateX(-50%);
  width: 40rpx;
  height: 4rpx;
  background: #00A651;
  border-radius: 2rpx;
}

.msg-list {
  flex: 1;
  height: 0;
  padding: 16rpx 0;
}

/* 会话列表 */
.conv-item {
  display: flex;
  align-items: center;
  background: #fff;
  margin: 0 20rpx 12rpx;
  padding: 24rpx;
  border-radius: 12rpx;
}
.conv-item:active { background: #f8f8f8; }
.conv-avatar-wrap { position: relative; flex-shrink: 0; }
.conv-avatar { width: 88rpx; height: 88rpx; border-radius: 50%; }
.conv-badge {
  position: absolute;
  top: -8rpx;
  right: -8rpx;
  min-width: 32rpx;
  height: 32rpx;
  line-height: 32rpx;
  text-align: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 20rpx;
  border-radius: 16rpx;
  padding: 0 6rpx;
}
.conv-main { margin-left: 20rpx; min-width: 0; }
.conv-name { font-size: 28rpx; }
.conv-time { flex-shrink: 0; }
.conv-last {
  display: block;
  margin-top: 8rpx;
  color: #999;
  font-size: 24rpx;
}

/* 消息卡片 */
.msg-card {
  background: #fff;
  margin: 0 20rpx 12rpx;
  padding: 24rpx;
  border-radius: 12rpx;
}
.msg-card:active { background: #f8f8f8; }
.msg-unread {
  border-left: 6rpx solid #00A651;
}

.msg-cat-tag {
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 4rpx;
  flex-shrink: 0;
}
.cat-order { background: #e6f7ff; color: #1890ff; }
.cat-chat { background: #f0fdf4; color: #00A651; }
.cat-waiter { background: #fff7e6; color: #fa8c16; }
.cat-system { background: #f5f5f5; color: #888; }

.msg-body {
  display: block;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.5;
  margin-top: 6rpx;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 200rpx;
}
.empty-icon { font-size: 80rpx; margin-bottom: 20rpx; }
.empty-text { font-size: 28rpx; color: #aaa; }

.loading-tip {
  text-align: center;
  padding: 30rpx;
  font-size: 24rpx;
  color: #bbb;
}
</style>
