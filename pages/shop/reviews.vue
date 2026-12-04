<template>
  <view class="reviews-page">
    <view v-if="loading" class="state-tip">{{ t('common.loading') }}</view>
    <view v-else-if="!list.length" class="state-tip">{{ t('review.empty') }}</view>
    <view v-else class="review-list">
      <view v-for="item in list" :key="item.id" class="review-card">
        <!-- 用户信息 -->
        <view class="user-row">
          <image :src="item.avatar || '/static/logo.png'" class="user-avatar" mode="aspectFill" />
          <view class="flex-1 ml-10">
            <view class="flex align-center">
              <text class="user-name ellipsis">{{ item.nickname || t('review.anonymous') }}</text>
              <text v-if="item.isAnonymous" class="anonymous-badge">{{ t('review.anonymous') }}</text>
            </view>
            <view class="flex align-center mt-4">
              <star-rating :value="item.rating" readonly :size="24" />
              <text class="rating-num">{{ item.rating.toFixed(1) }}</text>
            </view>
          </view>
          <text class="review-time">{{ item.timeText }}</text>
        </view>

        <!-- 评价内容 -->
        <text v-if="item.content" class="review-content">{{ item.content }}</text>

        <!-- 评价图片 -->
        <view v-if="item.images.length" class="review-images">
          <image
            v-for="(img, idx) in item.images"
            :key="idx"
            :src="img"
            class="review-img"
            mode="aspectFill"
            @click="previewImage(item.images, idx)"
          />
        </view>

        <!-- 商家回复（单条） -->
        <view v-if="item.reply" class="review-reply">
          <text class="reply-sender">{{ t('review.replyLabel') }}</text>
          <text class="reply-content">{{ item.reply }}</text>
        </view>

        <!-- 回复线程 -->
        <view v-if="item.replies.length" class="reply-thread">
          <view v-for="(rp, idx) in item.replies" :key="idx" class="reply-item" :class="{ mine: rp.isMine }">
            <view class="reply-head">
              <text class="reply-sender">{{ rp.senderLabel }}</text>
              <text v-if="rp.time" class="reply-time">{{ rp.time }}</text>
            </view>
            <text class="reply-content">{{ rp.content }}</text>
          </view>
        </view>
      </view>

      <view v-if="!hasMore" class="state-tip">{{ t('common.noMore') }}</view>
    </view>
  </view>
</template>

<script>
import { $t, i18n } from '@/utils/i18n.js'
import StarRating from '@/components/star-rating.vue'
import { shopApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

export default {
  components: { StarRating },
  data() {
    return {
      shopId: 0,
      list: [],
      loading: true,
      page: 1,
      hasMore: true,
    }
  },
  onLoad(options) {
    this.shopId = parseInt(options.shop_id) || 0
    uni.setNavigationBarTitle({ title: $t('shop.reviewsTitle') })
    this.fetch()
  },
  onReachBottom() {
    this.loadMore()
  },
  methods: {
    t(key) { return $t(key) },
    imgUrl,

    async fetch() {
      this.loading = true
      try {
        const res = await shopApi.getShopReviews(this.shopId, { page: this.page, limit: 20 })
        // 兼容多种列表返回：data 数组 / data.data / data.list / 顶层 list
        const d = res.data
        let arr = []
        let total = 0
        if (Array.isArray(d)) {
          arr = d
          total = Number(res.total) || 0
        } else if (d && typeof d === 'object') {
          arr = Array.isArray(d.data) ? d.data : (Array.isArray(d.list) ? d.list : [])
          total = Number(d.total) || 0
        } else if (Array.isArray(res.list)) {
          arr = res.list
          total = Number(res.total) || 0
        }

        const mapped = arr.map(r => ({
          id: r.id,
          rating: Number(r.rating) || 0,
          content: r.content || '',
          images: (Array.isArray(r.images) ? r.images : []).map(imgUrl),
          isAnonymous: Number(r.is_anonymous) === 1,
          nickname: (r.user && r.user.nickname) || '',
          avatar: imgUrl((r.user && r.user.avatar) || ''),
          reply: r.reply || '',
          replies: this.mapReplies(r.replies),
          timeText: this.formatTime(r.create_time),
        }))
        this.list = this.page === 1 ? mapped : this.list.concat(mapped)
        this.hasMore = total ? this.list.length < total : arr.length >= 20
      } catch (e) {
        // 拉取失败保持现有列表
      } finally {
        this.loading = false
      }
    },

    mapReplies(replies) {
      if (!Array.isArray(replies) || !replies.length) return []
      return replies.map(rp => ({
        content: rp.content || '',
        time: this.formatTime(rp.create_time),
        // sender_type：2=商家，1=用户
        isMine: Number(rp.sender_type) === 1,
        senderLabel: Number(rp.sender_type) === 2 ? $t('review.replyLabel') : $t('review.userReply'),
      }))
    },

    loadMore() {
      if (!this.hasMore || this.loading) return
      this.page += 1
      this.fetch()
    },

    formatTime(ts) {
      if (!ts) return ''
      // 兼容 unix 时间戳（数字）与字符串日期 "YYYY-MM-DD HH:mm:ss"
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

    previewImage(urls, current) {
      uni.previewImage({ urls, current })
    },
  },
}
</script>

<style lang="scss" scoped>
.reviews-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding: 20rpx;
}
.state-tip {
  text-align: center;
  color: #999;
  padding: 80rpx 0;
  font-size: 26rpx;
}
.review-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}
.review-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
}
.user-row {
  display: flex;
  align-items: center;
  margin-bottom: 12rpx;
}
.user-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  flex-shrink: 0;
  background: #f5f5f5;
}
.user-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  max-width: 300rpx;
}
.anonymous-badge {
  margin-left: 10rpx;
  padding: 2rpx 12rpx;
  font-size: 20rpx;
  color: #999;
  background: #f0f0f0;
  border-radius: 8rpx;
  flex-shrink: 0;
}
.rating-num {
  margin-left: 8rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: #faad14;
}
.review-time {
  flex-shrink: 0;
  font-size: 22rpx;
  color: #999;
  margin-left: 12rpx;
}
.review-content {
  display: block;
  font-size: 28rpx;
  color: #333;
  line-height: 1.6;
}
.review-images {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}
.review-img {
  width: 200rpx;
  height: 200rpx;
  border-radius: 12rpx;
  background: #f5f5f5;
}
.review-reply {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  background: #f7f7f7;
  border-radius: 12rpx;
}
.reply-thread {
  margin-top: 12rpx;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.reply-item {
  padding: 16rpx 20rpx;
  background: #f7f7f7;
  border-radius: 12rpx;
}
.reply-item.mine {
  background: #f0fdf4;
}
.reply-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6rpx;
}
.reply-sender {
  font-size: 24rpx;
  font-weight: 600;
  color: #00A651;
}
.reply-time {
  font-size: 22rpx;
  color: #bbb;
}
.reply-content {
  display: block;
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
