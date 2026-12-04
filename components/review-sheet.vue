<template>
  <view class="review-sheet">
    <view class="mask" @click="close"></view>

    <view class="sheet">
      <view class="sheet-header flex-between">
        <text class="sheet-title text-bold">{{ t('review.title') }}</text>
        <text class="sheet-close" @click="close">✕</text>
      </view>

      <view class="sheet-body">
        <!-- 星级评分 -->
        <view class="rating-row">
          <star-rating :value="rating" :size="60" @change="onRatingChange" />
          <text class="rating-text">{{ rating > 0 ? rating.toFixed(1) : '' }}</text>
        </view>

        <!-- 评价内容 -->
        <textarea
          class="content-input"
          v-model="content"
          :placeholder="t('review.contentPlaceholder')"
          :maxlength="500"
        />

        <!-- 匿名评价 -->
        <view class="anonymous-row">
          <text class="anonymous-label">{{ t('review.anonymous') }}</text>
          <switch :checked="isAnonymous" color="#00A651" @change="onAnonymousChange" />
        </view>

        <!-- 提交 -->
        <view class="submit-btn" :class="{ disabled: submitting }" @click="submit">
          {{ submitting ? t('common.loading') : t('review.submit') }}
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { $t } from '@/utils/i18n.js'
import StarRating from '@/components/star-rating.vue'
import { reviewApi } from '@/api/index.js'

export default {
  name: 'ReviewSheet',
  components: { StarRating },
  props: {
    orderId: { type: [Number, String], required: true },
  },
  emits: ['close', 'success'],
  data() {
    return {
      rating: 0,
      content: '',
      isAnonymous: false,
      submitting: false,
    }
  },
  methods: {
    t(key) { return $t(key) },

    close() {
      this.$emit('close')
    },

    onRatingChange(v) {
      this.rating = v
    },

    onAnonymousChange(e) {
      this.isAnonymous = e.detail.value
    },

    async submit() {
      if (!this.rating) {
        uni.showToast({ title: $t('review.ratingRequired'), icon: 'none' })
        return
      }
      this.submitting = true
      try {
        await reviewApi.createOrderReview({
          order_id: Number(this.orderId),
          rating: this.rating,
          content: this.content.trim(),
          is_anonymous: this.isAnonymous ? 1 : 0,
        })
        uni.showToast({ title: $t('review.submitSuccess'), icon: 'success' })
        this.$emit('success', this.orderId)
      } catch (e) {
        uni.showToast({ title: e.msg || $t('review.submitFail'), icon: 'none' })
      } finally {
        this.submitting = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.review-sheet {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
}
.mask {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
}
.sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  overflow: hidden;
  animation: sheet-up 0.25s ease;
}
@keyframes sheet-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.sheet-header {
  padding: 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
}
.sheet-title { font-size: 32rpx; }
.sheet-close { color: #999; font-size: 36rpx; padding: 10rpx; }
.sheet-body {
  padding: 40rpx 30rpx calc(30rpx + env(safe-area-inset-bottom));
}
.rating-row {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 30rpx;
}
.rating-text {
  margin-left: 20rpx;
  font-size: 34rpx;
  font-weight: 600;
  color: #faad14;
  min-width: 70rpx;
}
.content-input {
  width: 100%;
  height: 200rpx;
  background: #f5f5f5;
  border-radius: 12rpx;
  padding: 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
  margin-bottom: 24rpx;
}
.anonymous-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 30rpx;
}
.anonymous-label {
  font-size: 26rpx;
  color: #666;
}
.submit-btn {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  background: #00A651;
  color: #fff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 600;
}
.submit-btn:active { background: #33CC7A; }
.submit-btn.disabled { background: #ccc; }
</style>
