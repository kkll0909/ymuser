<template>
  <view class="reviews-page">
    <view v-if="loading" class="state-tip">{{ t('common.loading') }}</view>
    <view v-else-if="!list.length" class="state-tip">{{ t('review.empty') }}</view>
    <view v-else class="review-list">
      <view v-for="item in list" :key="item.id" class="review-card">
        <!-- 店铺名 + 时间 -->
        <view class="review-top">
          <text v-if="item.shopName" class="shop-name ellipsis">🏪 {{ item.shopName }}</text>
          <text v-else class="shop-name ellipsis">#{{ item.orderNo || item.orderId }}</text>
          <text class="review-time">{{ item.timeText }}</text>
        </view>

        <!-- 商品名 -->
        <text v-if="item.productName" class="product-name">🍜 {{ item.productName }}</text>

        <!-- 星级 + 匿名标识 -->
        <view class="rating-row">
          <star-rating :value="item.rating" readonly :size="28" />
          <text class="rating-num">{{ item.rating.toFixed(1) }}</text>
          <text v-if="item.isAnonymous" class="anonymous-badge">{{ t('review.anonymous') }}</text>
        </view>

        <!-- 订单号 -->
        <text v-if="item.shopName && item.orderNo" class="order-no">{{ t('review.orderNo') }}：{{ item.orderNo }}</text>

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

        <!-- 追加回复 -->
        <view class="reply-btn" @click="openReply(item)">{{ t('review.replyBtn') }}</view>
      </view>

      <view v-if="!hasMore" class="state-tip">{{ t('common.noMore') }}</view>
    </view>

    <!-- 追加回复弹层 -->
    <view v-if="replyTarget" class="reply-mask" @click="closeReply">
      <view class="reply-popup" @click.stop>
        <view class="reply-popup-header">
          <text class="reply-popup-title">{{ t('review.replyBtn') }}</text>
          <text class="reply-popup-close" @click="closeReply">✕</text>
        </view>
        <textarea
          class="reply-input"
          v-model="replyContent"
          :placeholder="t('review.replyPlaceholder')"
          :maxlength="500"
        />
        <view class="reply-popup-actions">
          <view class="reply-cancel" @click="closeReply">{{ t('common.cancel') }}</view>
          <view class="reply-submit" :class="{ disabled: replyLoading }" @click="submitReply">
            {{ replyLoading ? t('common.loading') : t('review.replyBtn') }}
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { $t, i18n } from '@/utils/i18n.js'
import StarRating from '@/components/star-rating.vue'
import { reviewApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

export default {
  components: { StarRating },
  data() {
    return {
      list: [],
      loading: true,
      page: 1,
      hasMore: true,
      replyTarget: null,
      replyContent: '',
      replyLoading: false,
    }
  },
  onLoad() {
    uni.setNavigationBarTitle({ title: $t('mine.reviews') })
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
        const res = await reviewApi.getMyReviews({ page: this.page, limit: 20 })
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

        const isVi = i18n.lang === 'vi'
        const mapped = arr.map(r => ({
          id: r.id,
          orderId: r.order_id,
          orderNo: r.order_no || '',
          shopName: this.pickShopName(r, isVi),
          productName: r.product_name || r.product_name_zh || r.product_name_vi || '',
          rating: Number(r.rating) || 0,
          content: r.content || '',
          images: (Array.isArray(r.images) ? r.images : []).map(imgUrl),
          isAnonymous: Number(r.is_anonymous) === 1,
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

    // 店名双语：优先顶层 shop_name_zh/vi，其次嵌套 shop.shop_name_zh/vi，再退回单字段 shop_name
    pickShopName(r, isVi) {
      const s = r.shop || {}
      const zh = r.shop_name_zh || s.shop_name_zh || s.name_zh || r.shop_name || ''
      const vi = r.shop_name_vi || s.shop_name_vi || s.name_vi || r.shop_name || ''
      return isVi ? (vi || zh) : (zh || vi)
    },

    mapReplies(replies) {
      if (!Array.isArray(replies) || !replies.length) return []
      return replies.map(rp => ({
        content: rp.content || '',
        time: this.formatTime(rp.create_time),
        // sender_type：2=商家，1=用户（本人）
        isMine: Number(rp.sender_type) === 1,
        senderLabel: Number(rp.sender_type) === 2 ? $t('review.replyLabel') : $t('review.myReply'),
      }))
    },

    loadMore() {
      if (!this.hasMore || this.loading) return
      this.page += 1
      this.fetch()
    },

    openReply(item) {
      this.replyTarget = item
      this.replyContent = ''
    },

    closeReply() {
      this.replyTarget = null
      this.replyContent = ''
    },

    async submitReply() {
      const content = this.replyContent.trim()
      if (!content) {
        uni.showToast({ title: $t('review.replyPlaceholder'), icon: 'none' })
        return
      }
      this.replyLoading = true
      try {
        await reviewApi.replyReview(this.replyTarget.id, content)
        uni.showToast({ title: $t('common.success'), icon: 'success' })
        this.replyLoading = false
        this.closeReply()
        this.page = 1
        this.fetch()
      } catch (e) {
        this.replyLoading = false
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      }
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
.review-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}
.shop-name {
  flex: 1;
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  margin-right: 16rpx;
}
.review-time {
  flex-shrink: 0;
  font-size: 24rpx;
  color: #999;
}
.product-name {
  display: block;
  font-size: 26rpx;
  color: #666;
  margin-bottom: 8rpx;
}
.rating-row {
  display: flex;
  align-items: center;
  margin-bottom: 8rpx;
}
.rating-num {
  margin-left: 10rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: #faad14;
}
.anonymous-badge {
  margin-left: 14rpx;
  padding: 2rpx 12rpx;
  font-size: 20rpx;
  color: #999;
  background: #f0f0f0;
  border-radius: 8rpx;
}
.order-no {
  display: block;
  font-size: 24rpx;
  color: #999;
  margin-bottom: 8rpx;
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
.reply-thread {
  margin-top: 16rpx;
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
.reply-btn {
  margin-top: 20rpx;
  align-self: flex-start;
  padding: 10rpx 28rpx;
  font-size: 24rpx;
  color: #00A651;
  border: 1rpx solid #00A651;
  border-radius: 28rpx;
}
.reply-btn:active { background: #f0fdf4; }

/* 追加回复弹层 */
.reply-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 9999;
  display: flex;
  align-items: flex-end;
}
.reply-popup {
  width: 100%;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  padding: 30rpx 30rpx calc(30rpx + env(safe-area-inset-bottom));
}
.reply-popup-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}
.reply-popup-title { font-size: 30rpx; font-weight: 600; }
.reply-popup-close { color: #999; font-size: 36rpx; padding: 10rpx; }
.reply-input {
  width: 100%;
  height: 200rpx;
  background: #f5f5f5;
  border-radius: 12rpx;
  padding: 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
  margin-bottom: 24rpx;
}
.reply-popup-actions {
  display: flex;
  gap: 20rpx;
}
.reply-cancel {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  text-align: center;
  background: #f5f5f5;
  color: #666;
  border-radius: 40rpx;
  font-size: 28rpx;
}
.reply-submit {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  text-align: center;
  background: #00A651;
  color: #fff;
  border-radius: 40rpx;
  font-size: 28rpx;
  font-weight: 600;
}
.reply-submit.disabled { background: #ccc; }
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
