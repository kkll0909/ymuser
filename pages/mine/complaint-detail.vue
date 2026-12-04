<template>
  <view class="detail-page" :class="{ 'has-reply-bar': canReply }">
    <view v-if="loading" class="state-tip">{{ t('common.loading') }}</view>

    <template v-else-if="detail">
      <!-- 状态头部 -->
      <view class="status-card">
        <view class="flex-between">
          <text :class="['status-badge', statusClass(detail.status)]">{{ detail.statusText }}</text>
          <text class="complaint-no">{{ t('complaint.complaintNo') }}：{{ detail.complaintNo }}</text>
        </view>
      </view>

      <!-- 投诉对象 -->
      <view class="card">
        <text class="label">{{ t('complaint.targetType') }}</text>
        <text class="value">{{ detail.targetText }}</text>
      </view>

      <!-- 关联订单 -->
      <view v-if="detail.orderNo" class="card">
        <text class="label">{{ t('complaint.order') }}</text>
        <text class="value">{{ detail.orderNo }}</text>
      </view>

      <!-- 投诉内容 -->
      <view class="card">
        <text class="label">{{ t('complaint.content') }}</text>
        <text class="content">{{ detail.content }}</text>
        <view v-if="detail.images.length" class="content-images">
          <image
            v-for="(img, idx) in detail.images"
            :key="idx"
            :src="img"
            class="content-img"
            mode="aspectFill"
            @click="previewImage(idx)"
          />
        </view>
        <text class="time">{{ t('complaint.time') }}：{{ detail.timeText }}</text>
      </view>

      <!-- 沟通记录（追问/回复线程） -->
      <view class="card">
        <text class="label">{{ t('complaint.replies') }}</text>
        <template v-if="replies.length">
          <view v-for="(r, idx) in replies" :key="r.id || idx" class="reply-item">
            <view class="reply-head">
              <view class="reply-meta">
                <text class="reply-sender">{{ r.sender }}</text>
                <text class="reply-time">{{ r.time }}</text>
              </view>
              <text
                v-if="r.canDelete"
                class="reply-delete"
                @click="deleteReply(r)"
              >{{ t('common.delete') }}</text>
            </view>
            <text class="reply-content">{{ r.content }}</text>
          </view>
        </template>
        <template v-else-if="detail.reply">
          <view class="reply-item">
            <view class="reply-head">
              <text class="reply-sender">{{ t('complaint.reply') }}</text>
              <text class="reply-time">{{ detail.replyTime }}</text>
            </view>
            <text class="reply-content">{{ detail.reply }}</text>
          </view>
        </template>
        <text v-else class="no-reply">{{ t('complaint.noReply') }}</text>
      </view>
      <view v-if="!canReply" class="closed-tip">{{ t('complaint.replyClosed') }}</view>
    </template>

    <!-- 追问输入栏 -->
    <view v-if="detail && canReply" class="reply-bar safe-bottom">
      <input
        v-model="replyContent"
        class="reply-input"
        :placeholder="t('complaint.replyPlaceholder')"
        :maxlength="maxContent"
        confirm-type="send"
        @confirm="sendReply"
      />
      <view class="reply-send" :class="{ disabled: replying || !replyContent.trim() }" @click="sendReply">
        {{ replying ? t('complaint.sending') : t('complaint.send') }}
      </view>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { complaintApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

const STATUS_KEYS = ['complaint.status0', 'complaint.status1', 'complaint.status2', 'complaint.status3']

export default {
  data() {
    return {
      detail: null,
      loading: true,
      id: 0,
      replies: [],
      replyContent: '',
      replying: false,
      deletingReplyId: 0,
      maxContent: 5000,
    }
  },
  computed: {
    canReply() {
      if (!this.detail) return false
      return this.detail.status === 0 || this.detail.status === 1
    },
  },
  onLoad(options) {
    uni.setNavigationBarTitle({ title: $t('complaint.detailTitle') })
    this.id = Number(options.id) || 0
    if (this.id) this.fetch()
  },
  methods: {
    t(key) { return $t(key) },
    imgUrl,

    async fetch() {
      if (!this.detail) this.loading = true
      try {
        const res = await complaintApi.getComplaintDetail(this.id)
        const c = res.data || {}
        const status = Number(c.status) || 0
        this.detail = {
          id: c.id,
          complaintNo: c.complaint_no || '',
          status,
          statusText: c.status_text || this.localStatus(status),
          targetType: Number(c.target_type) || 0,
          targetText: this.pickTargetText(c),
          orderNo: c.order_no || '',
          content: c.content || '',
          images: (Array.isArray(c.images) ? c.images : (c.images ? String(c.images).split(',') : [])).filter(Boolean).map(imgUrl),
          reply: c.reply || '',
          replyTime: this.formatTime(c.reply_time),
          timeText: this.formatTime(c.create_time || c.created_at || c.time),
        }
        this.replies = (Array.isArray(c.replies) ? c.replies : []).map(r => {
          const senderType = Number(r.sender_type) || 0
          return {
            id: Number(r.id) || 0,
            senderType,
            senderId: Number(r.sender_id) || 0,
            sender: r.sender_text || (senderType === 1 ? $t('complaint.myReply') : $t('complaint.reply')),
            content: r.content || '',
            time: this.formatTime(r.create_time),
            canDelete: senderType === 1 && !!r.id,
          }
        }).filter(r => r.content)
      } catch (e) {
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      } finally {
        this.loading = false
      }
    },

    pickTargetText(c) {
      const isVi = i18n.lang === 'vi'
      if (Number(c.target_type) === 3) return $t('complaint.targetPlatform')
      const shop = c.shop || {}
      const zh = c.shop_name || c.shop_name_zh || shop.shop_name || shop.shop_name_zh || ''
      const vi = c.shop_name_vi || shop.shop_name_vi || ''
      const name = isVi ? (vi || zh) : (zh || vi)
      return name || $t('complaint.targetShop')
    },

    localStatus(status) {
      return $t(STATUS_KEYS[status] || 'complaint.status0')
    },
    statusClass(status) {
      if (status === 0) return 'status-pending'
      if (status === 1) return 'status-processing'
      if (status === 2) return 'status-resolved'
      if (status === 3) return 'status-rejected'
      return 'status-pending'
    },
    previewImage(idx) {
      uni.previewImage({ urls: this.detail.images, current: idx })
    },

    async sendReply() {
      const content = this.replyContent.trim()
      if (!this.canReply || !content || this.replying) return
      if (Array.from(content).length > this.maxContent) {
        uni.showToast({ title: $t('complaint.contentTooLong'), icon: 'none' })
        return
      }
      this.replying = true
      try {
        await complaintApi.replyComplaint(this.id, { content })
        this.replyContent = ''
        uni.showToast({ title: $t('complaint.replySuccess'), icon: 'success' })
        await this.fetch()
      } catch (e) {
        uni.showToast({ title: e.msg || $t('complaint.replyFail'), icon: 'none' })
      } finally {
        this.replying = false
      }
    },

    deleteReply(reply) {
      if (!reply.canDelete || this.deletingReplyId) return
      uni.showModal({
        title: $t('complaint.deleteReplyConfirm'),
        content: reply.content,
        confirmText: $t('common.delete'),
        cancelText: $t('common.cancel'),
        success: async (result) => {
          if (!result.confirm) return
          this.deletingReplyId = reply.id
          try {
            await complaintApi.deleteComplaintReply(this.id, reply.id)
            uni.showToast({ title: $t('complaint.deleteReplySuccess'), icon: 'success' })
            await this.fetch()
          } catch (e) {
            uni.showToast({ title: e.msg || $t('complaint.deleteReplyFail'), icon: 'none' })
          } finally {
            this.deletingReplyId = 0
          }
        },
      })
    },

    formatTime(ts) {
      if (!ts) return ''
      let d
      if (typeof ts === 'number' || /^\d+$/.test(String(ts))) {
        d = new Date(Number(ts) * 1000)
      } else {
        d = new Date(String(ts).replace(' ', 'T'))
      }
      if (isNaN(d.getTime())) return ''
      const pad = n => (n < 10 ? '0' + n : n)
      const date = i18n.lang === 'vi'
        ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      return `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    },
  },
}
</script>

<style lang="scss" scoped>
.detail-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding: 20rpx;
}
.detail-page.has-reply-bar {
  padding-bottom: calc(140rpx + env(safe-area-inset-bottom));
}
.state-tip {
  text-align: center;
  color: #999;
  padding: 100rpx 0;
  font-size: 26rpx;
}
.card {
  background: #fff;
  border-radius: 16rpx;
  padding: 28rpx;
  margin-bottom: 20rpx;
}
.label {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-bottom: 12rpx;
}
.value {
  display: block;
  font-size: 28rpx;
  color: #333;
}
.content {
  display: block;
  font-size: 28rpx;
  color: #333;
  line-height: 1.7;
  white-space: pre-wrap;
}
.time {
  display: block;
  font-size: 22rpx;
  color: #bbb;
  margin-top: 16rpx;
}

.status-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 28rpx;
  margin-bottom: 20rpx;
}
.complaint-no {
  font-size: 22rpx;
  color: #999;
}
.status-badge {
  font-size: 24rpx;
  padding: 6rpx 20rpx;
  border-radius: 22rpx;
}
.status-pending { background: #fff7e6; color: #fa8c16; }
.status-processing { background: #e6f7ff; color: #1890ff; }
.status-resolved { background: #f0fdf4; color: #00A651; }
.status-rejected { background: #fff1f0; color: #ff4d4f; }

.content-images {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 20rpx;
}
.content-img {
  width: 200rpx;
  height: 200rpx;
  border-radius: 12rpx;
  background: #f5f5f5;
}

.reply-content {
  display: block;
  font-size: 28rpx;
  color: #333;
  line-height: 1.7;
  white-space: pre-wrap;
}
.no-reply {
  font-size: 26rpx;
  color: #bbb;
}

.reply-item {
  padding: 20rpx;
  background: #f7f7f7;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
}
.reply-item:last-child {
  margin-bottom: 0;
}
.reply-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}
.reply-meta {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.reply-sender {
  font-size: 24rpx;
  color: #00A651;
  font-weight: 600;
}
.reply-time {
  font-size: 22rpx;
  color: #bbb;
}
.reply-delete {
  font-size: 24rpx;
  color: #999;
  padding: 8rpx 0 8rpx 20rpx;
}
.closed-tip {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx 28rpx;
  text-align: center;
  font-size: 26rpx;
  color: #999;
}

// 追问输入栏
.reply-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 16rpx 24rpx;
  background: #fff;
  box-shadow: 0 -4rpx 16rpx rgba(0, 0, 0, 0.06);
}
.reply-input {
  flex: 1;
  height: 72rpx;
  background: #f5f5f5;
  border-radius: 36rpx;
  padding: 0 28rpx;
  font-size: 28rpx;
}
.reply-send {
  flex-shrink: 0;
  height: 72rpx;
  line-height: 72rpx;
  padding: 0 36rpx;
  background: #00A651;
  color: #fff;
  border-radius: 36rpx;
  font-size: 28rpx;
  font-weight: 600;
}
.reply-send:active { background: #33CC7A; }
.reply-send.disabled {
  background: #ccc;
}
</style>
