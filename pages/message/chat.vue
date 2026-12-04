<template>
  <view class="chat-page">
    <!-- 消息列表 -->
    <scroll-view
      class="msg-list"
      scroll-y
      :scroll-with-animation="true"
      :scroll-into-view="scrollToId"
    >
      <!-- 空状态 -->
      <view v-if="!loading && !messages.length" class="empty-state">
        <text class="empty-icon">💬</text>
        <text class="empty-text">{{ t('message.noMessages') }}</text>
      </view>

      <view v-for="msg in messages" :key="msg.id" :id="'msg-' + msg.id">
        <!-- 发送的消息（自己，靠右） -->
        <view v-if="msg.from === 'self'" class="msg-row flex msg-right">
          <view class="msg-body-right">
            <text v-if="msg.name" class="msg-name">{{ msg.name }}</text>
            <text v-if="msg.sending" class="status-text">{{ t('common.loading') }}</text>
            <text v-if="msg.failed" class="retry-tag" @click="retryMsg(msg)">✕ {{ t('common.fail') }}</text>
            <view class="msg-bubble bubble-self">
              <image v-if="msg.type === 'image'" :src="msg.content" class="msg-image" mode="widthFix" @click="previewImage(msg.content)" />
              <text v-else-if="msg.type === 'location'" class="loc-text">📍 {{ t('message.sendLocation') }}</text>
              <text v-else>{{ msg.content }}</text>
            </view>
            <text class="msg-time">{{ msg.timeLabel }}</text>
          </view>
          <image :src="myAvatar" class="msg-avatar" mode="aspectFill" />
        </view>

        <!-- 收到的消息（商家/平台，靠左） -->
        <view v-else class="msg-row flex msg-left">
          <image :src="msg.avatar" class="msg-avatar" mode="aspectFill" />
          <view class="msg-body-left">
            <text v-if="msg.name" class="msg-name">{{ msg.name }}</text>
            <view class="msg-bubble bubble-other">
              <image v-if="msg.type === 'image'" :src="msg.content" class="msg-image" mode="widthFix" @click="previewImage(msg.content)" />
              <text v-else-if="msg.type === 'location'" class="loc-text">📍 {{ t('message.sendLocation') }}</text>
              <text v-else>{{ msg.content }}</text>
            </view>
            <text class="msg-time">{{ msg.timeLabel }}</text>
          </view>
        </view>
      </view>
      <view id="msg-bottom"></view>
    </scroll-view>

    <!-- 快捷短语 -->
    <view class="quick-phrases flex" v-if="showPhrases">
      <scroll-view scroll-x class="phrase-scroll">
        <view class="phrase-tag" v-for="(p, idx) in quickPhrases" :key="idx" @click="fillQuick(p)">{{ p }}</view>
      </scroll-view>
    </view>

    <!-- 输入栏 -->
    <view class="input-bar safe-bottom flex align-center">
      <view class="input-actions flex">
        <view class="action-btn" @click="showPhrases = !showPhrases">⚡</view>
      </view>
      <input
        class="msg-input flex-1"
        v-model="inputText"
        :placeholder="t('message.inputPlaceholder')"
        confirm-type="send"
        @confirm="sendMsg"
      />
      <view class="btn btn-primary btn-sm ml-10" @click="sendMsg">{{ t('message.send') }}</view>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { messageApi } from '@/api/index.js'
import storage from '@/utils/storage.js'
import { formatDateTime } from '@/utils/time.js'

export default {
  data() {
    const userInfo = storage.getUserInfo() || {}
    return {
      peer: '',            // shop:12 或 platform
      peerType: 0,         // 2=商家 3=平台客服
      peerId: 0,           // shop_id（商家时）
      contactName: '',
      contactAvatar: '/static/logo.png',
      myAvatar: userInfo.avatar || '/static/logo.png',
      inputText: '',
      showPhrases: false,
      scrollToId: '',
      messages: [],
      quickPhrases: [],
      msgMap: new Map(),   // 按 id 去重
      lastId: 0,           // 增量轮询的 last_id
      pollTimer: null,
      sending: false,
      loading: true,
    }
  },
  computed: {
    lang() { return i18n.lang },
  },
  watch: {
    lang() {
      this.updateQuickPhrases()
    },
  },
  onLoad(options) {
    // peer 优先，兼容旧参数 shop_id / type=service
    this.peer = options.peer || ''
    if (!this.peer) {
      if (options.shop_id) this.peer = 'shop:' + options.shop_id
      else if (options.type === 'service') this.peer = 'platform'
    }
    this.parsePeer(options)
    uni.setNavigationBarTitle({ title: this.contactName })
    this.updateQuickPhrases()
    this.loadHistory()
  },
  onUnload() {
    this.stopPolling()
  },
  methods: {
    t(key) { return $t(key) },

    parsePeer(options) {
      if (this.peer === 'platform') {
        this.peerType = 3
        this.peerId = 0
        this.contactName = $t('message.serviceContact')
      } else if (this.peer.indexOf('shop:') === 0) {
        this.peerType = 2
        this.peerId = parseInt(this.peer.split(':')[1]) || 0
        this.contactName = decodeURIComponent(options.name || options.shop_name || '') || $t('message.shopContact')
      } else {
        this.contactName = $t('message.shopContact')
      }
    },

    updateQuickPhrases() {
      this.quickPhrases = this.peerType === 3 ? $t('message.serviceQuickPhrases') : $t('message.shopQuickPhrases')
    },

    // 拉历史（倒序，reverse 正序）
    async loadHistory() {
      this.loading = true
      try {
        const res = await messageApi.getConversationMessages(this.peer, { page: 1, limit: 20 })
        const data = res.data || {}
        const list = (Array.isArray(data.list) ? data.list : (Array.isArray(data) ? data : []))
        // 历史是倒序，reverse 成正序
        const ordered = list.slice().reverse()
        this.msgMap.clear()
        this.messages = []
        this.lastId = 0
        for (const m of ordered) {
          const item = this.mapMessage(m)
          this.msgMap.set(item.id, item)
          this.messages.push(item)
          this.lastId = Math.max(this.lastId, Number(m.id) || 0)
        }
        this.scrollToBottom()
        // 标记已读
        if (this.lastId) this.markRead()
      } catch (e) {
        this.messages = []
      } finally {
        this.loading = false
        this.startPolling()
      }
    },

    mapMessage(m) {
      const self = Number(m.sender_type) === 1
      return {
        id: m.id,
        from: self ? 'self' : 'other',
        type: m.type || 'text',
        content: m.content || '',
        name: m.sender_name || '',
        avatar: self ? this.myAvatar : (m.sender_avatar || this.contactAvatar),
        createTime: this.toTimestamp(m.create_time || m.created_at),
        timeLabel: this.fmtTime(this.toTimestamp(m.create_time || m.created_at)),
        sending: false,
        failed: false,
      }
    },

    // 把后端时间统一转成秒级时间戳（兼容字符串日期 / 秒级 / 毫秒）
    toTimestamp(val) {
      if (!val) return 0
      let n = val
      if (typeof val === 'string') {
        // 纯数字字符串 → 数字
        if (/^\d+$/.test(val)) n = Number(val)
        else {
          // 日期字符串 "2026-08-25 18:25:49"
          const t = new Date(val).getTime()
          return isNaN(t) ? 0 : Math.floor(t / 1000)
        }
      }
      const num = Number(n)
      if (isNaN(num)) return 0
      // 秒级(10位)直接返回，毫秒(13位)转秒
      return String(Math.floor(num)).length >= 13 ? Math.floor(num / 1000) : Math.floor(num)
    },

    fmtTime(val) {
      if (!val) return ''
      return formatDateTime(val)
    },

    // 增量轮询
    startPolling() {
      this.stopPolling()
      this.pollTimer = setInterval(() => this.pollIncrement(), 3000)
    },

    stopPolling() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer)
        this.pollTimer = null
      }
    },

    async pollIncrement() {
      try {
        const res = await messageApi.pollMessages({ last_id: this.lastId, peer: this.peer })
        const data = res.data || {}
        const list = Array.isArray(data.list) ? data.list : []
        if (list.length) {
          for (const m of list) {
            const id = Number(m.id) || 0
            if (!this.msgMap.has(id)) {
              const item = this.mapMessage(m)
              this.msgMap.set(id, item)
              this.messages.push(item)
            }
            this.lastId = Math.max(this.lastId, id)
          }
          this.scrollToBottom()
        }
      } catch (e) {
        // 静默失败
      }
    },

    markRead() {
      messageApi.markReadByPeer(this.peer).catch(() => {})
    },

    scrollToBottom() {
      this.scrollToId = ''
      this.$nextTick(() => { this.scrollToId = 'msg-bottom' })
    },

    async sendMsg() {
      const text = this.inputText.trim()
      if (!text || this.sending) return
      this.inputText = ''
      // 本地临时气泡
      const tempId = 'temp-' + Date.now()
      const tempMsg = { id: tempId, from: 'self', type: 'text', content: text, avatar: '', createTime: 0, sending: true, failed: false, timeLabel: '' }
      this.messages.push(tempMsg)
      this.scrollToBottom()
      this.sending = true
      try {
        const payload = { content: text, type: 'text', receiver_type: this.peerType }
        if (this.peerType === 2) payload.shop_id = this.peerId
        const res = await messageApi.sendMessage(payload)
        const real = res.data || {}
        const realId = real.id
        const idx = this.messages.findIndex(m => m.id === tempId)
        if (idx >= 0) {
          const item = { id: realId, from: 'self', type: 'text', content: text, avatar: '', createTime: this.toTimestamp(real.create_time), sending: false, failed: false, timeLabel: this.fmtTime(this.toTimestamp(real.create_time)) }
          this.messages.splice(idx, 1, item)
          this.msgMap.set(Number(realId), item)
          if (realId) this.lastId = Math.max(this.lastId, Number(realId))
        }
      } catch (e) {
        const idx = this.messages.findIndex(m => m.id === tempId)
        if (idx >= 0) this.messages[idx].failed = true
      } finally {
        this.sending = false
      }
    },

    retryMsg(msg) {
      msg.failed = false
      msg.sending = true
      this.inputText = msg.content
      this.sendMsg()
    },

    fillQuick(phrase) {
      this.inputText = phrase
      this.showPhrases = false
    },

    previewImage(url) {
      if (url) uni.previewImage({ urls: [url] })
    },
  },
}
</script>

<style lang="scss" scoped>
.chat-page { display: flex; flex-direction: column; height: 100vh; background: #f5f5f5; }

.msg-list { flex: 1; height: 0; min-height: 0; padding: 20rpx 24rpx; box-sizing: border-box; }

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 200rpx;
}
.empty-icon { font-size: 80rpx; margin-bottom: 20rpx; }
.empty-text { font-size: 28rpx; color: #aaa; }

.msg-time { font-size: 20rpx; color: #bbb; margin-top: 6rpx; }

.msg-row { width: 100%; margin-bottom: 24rpx; align-items: flex-start; box-sizing: border-box; }
.msg-left { justify-content: flex-start; }
.msg-right { justify-content: flex-end; }
.msg-avatar { width: 72rpx; height: 72rpx; border-radius: 50%; flex-shrink: 0; }
.msg-left .msg-avatar { margin-right: 16rpx; }
.msg-right .msg-avatar { margin-left: 16rpx; }

.msg-body-right { display: flex; flex-direction: column; align-items: flex-end; max-width: calc(100% - 88rpx); }
.msg-body-left { display: flex; flex-direction: column; align-items: flex-start; max-width: calc(100% - 88rpx); }
.msg-name { font-size: 22rpx; color: #999; margin-bottom: 6rpx; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.status-text { font-size: 20rpx; color: #999; margin-bottom: 4rpx; }
.retry-tag { font-size: 22rpx; color: #ff4d4f; margin-bottom: 4rpx; }

.msg-bubble {
  max-width: 100%;
  padding: 18rpx 24rpx;
  border-radius: 16rpx;
  font-size: 28rpx;
  line-height: 1.6;
  word-break: break-word;
  overflow-wrap: break-word;
}
.bubble-other { background: #fff; border-top-left-radius: 4rpx; }
.bubble-self { background: #00A651; color: #fff; border-top-right-radius: 4rpx; }

.msg-image {
  width: 100%;
  max-width: 360rpx;
  border-radius: 8rpx;
  display: block;
}
.loc-text { font-size: 28rpx; }

.quick-phrases { background: #fff; padding: 16rpx 20rpx; border-top: 1rpx solid #eee; }
.phrase-scroll { white-space: nowrap; display: flex; gap: 16rpx; }
.phrase-tag {
  display: inline-block;
  padding: 10rpx 24rpx;
  background: #f0fdf4;
  color: #00A651;
  border-radius: 24rpx;
  font-size: 24rpx;
  white-space: nowrap;
  flex-shrink: 0;
}
.phrase-tag:active { background: #dcfce7; }

.input-bar { background: #fff; padding: 16rpx 20rpx; border-top: 1rpx solid #eee; }
.input-actions { gap: 8rpx; margin-right: 10rpx; }
.action-btn {
  width: 56rpx; height: 56rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 32rpx;
}
.msg-input {
  height: 64rpx;
  background: #f5f5f5;
  border-radius: 32rpx;
  padding: 0 24rpx;
  font-size: 26rpx;
}
</style>
