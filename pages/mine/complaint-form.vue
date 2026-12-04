<template>
  <view class="form-page">
    <!-- 投诉对象 -->
    <view class="card">
      <text class="field-label">{{ t('complaint.targetType') }}</text>
      <view class="type-row">
        <view
          :class="['type-option', { active: targetType === 1 }]"
          @click="setTargetType(1)"
        >
          <text>🏪 {{ t('complaint.targetShop') }}</text>
        </view>
        <view
          :class="['type-option', { active: targetType === 3 }]"
          @click="setTargetType(3)"
        >
          <text>🏢 {{ t('complaint.targetPlatform') }}</text>
        </view>
      </view>
    </view>

    <!-- 商家选择（target_type=1 时） -->
    <view v-if="targetType === 1" class="card">
      <view class="field-row" @click="openShopPicker">
        <text class="field-label">{{ t('complaint.shop') }}</text>
        <view class="field-value">
          <text :class="{ placeholder: !shopName }">{{ shopName || t('complaint.selectShop') }}</text>
          <text class="field-arrow">›</text>
        </view>
      </view>
    </view>

    <!-- 关联订单（选填） -->
    <view class="card">
      <view class="field-row" @click="openOrderPicker">
        <text class="field-label">{{ t('complaint.relatedOrder') }}</text>
        <view class="field-value">
          <text :class="{ placeholder: !orderNo }">{{ orderNo || t('complaint.selectOrder') }}</text>
          <text class="field-arrow">›</text>
        </view>
      </view>
    </view>

    <!-- 投诉内容 -->
    <view class="card">
      <text class="field-label">{{ t('complaint.content') }}</text>
      <textarea
        class="content-input"
        v-model="content"
        :placeholder="t('complaint.contentPlaceholder')"
        :maxlength="maxContent"
      />
    </view>

    <!-- 图片凭证 -->
    <view class="card">
      <text class="field-label">{{ t('complaint.images') }}</text>
      <view class="image-grid">
        <view v-for="(img, idx) in images" :key="idx" class="image-item">
          <image :src="img" class="image-thumb" mode="aspectFill" @click="previewImage(idx)" />
          <view class="image-delete" @click="deleteImage(idx)">✕</view>
        </view>
        <view v-if="images.length < maxImages" class="image-add" @click="uploadImage">
          <text class="image-add-icon">＋</text>
          <text class="image-add-text">{{ t('complaint.addImage') }}</text>
        </view>
      </view>
    </view>

    <!-- 提交 -->
    <view class="submit-bar safe-bottom">
      <view class="submit-btn" :class="{ disabled: submitting || uploadingImages > 0 }" @click="submit">
        {{ submitting ? t('complaint.submitting') : (uploadingImages > 0 ? t('complaint.imageUploading') : t('complaint.submit')) }}
      </view>
    </view>

    <!-- 商家选择弹层 -->
    <view v-if="showShopPicker" class="picker-mask" @click="showShopPicker = false">
      <view class="picker-popup" @click.stop>
        <view class="picker-header">
          <text class="picker-title">{{ t('complaint.selectShop') }}</text>
          <text class="picker-close" @click="showShopPicker = false">✕</text>
        </view>
        <scroll-view scroll-y class="picker-body">
          <view v-if="!shopList.length" class="picker-empty">{{ t('complaint.noShop') }}</view>
          <view
            v-for="shop in shopList"
            :key="shop.id"
            class="picker-item"
            :class="{ active: shop.id === shopId }"
            @click="selectShop(shop)"
          >
            <text class="picker-item-text">🏪 {{ shop.name }}</text>
            <text v-if="shop.id === shopId" class="picker-check">✓</text>
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 订单选择弹层 -->
    <view v-if="showOrderPicker" class="picker-mask" @click="showOrderPicker = false">
      <view class="picker-popup" @click.stop>
        <view class="picker-header">
          <text class="picker-title">{{ t('complaint.selectOrder') }}</text>
          <text class="picker-close" @click="showOrderPicker = false">✕</text>
        </view>
        <scroll-view scroll-y class="picker-body">
          <view class="picker-item" @click="selectOrder(null)">
            <text class="picker-item-text">{{ t('complaint.clearOrder') }}</text>
          </view>
          <view v-if="!availableOrders.length" class="picker-empty">{{ t('complaint.noOrder') }}</view>
          <view
            v-for="o in availableOrders"
            :key="o.id"
            class="picker-item"
            :class="{ active: o.id === orderId }"
            @click="selectOrder(o)"
          >
            <text class="picker-item-text">{{ o.orderNo }}</text>
            <text class="picker-item-sub">{{ o.shopName }}</text>
            <text v-if="o.id === orderId" class="picker-check">✓</text>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script>
import { $t } from '@/utils/i18n.js'
import { complaintApi, orderApi, uploadApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

const MAX_CONTENT = 5000
const MAX_IMAGES = 9

export default {
  data() {
    return {
      targetType: 1,
      shopId: 0,
      shopName: '',
      orderId: 0,
      orderNo: '',
      shopList: [],
      orderList: [],
      content: '',
      images: [],
      uploadingImages: 0,
      submitting: false,
      showShopPicker: false,
      showOrderPicker: false,
      maxContent: MAX_CONTENT,
      maxImages: MAX_IMAGES,
    }
  },
  computed: {
    availableOrders() {
      if (this.targetType !== 1 || !this.shopId) return this.orderList
      return this.orderList.filter(o => o.shopId === this.shopId)
    },
  },
  onLoad(options) {
    uni.setNavigationBarTitle({ title: $t('complaint.submitTitle') })
    // 从订单详情进入：预填商家 + 关联订单
    if (options) {
      if (options.shop_id) {
        this.targetType = 1
        this.shopId = Number(options.shop_id) || 0
        this.shopName = decodeURIComponent(options.shop_name || '') || ''
      }
      if (options.order_id) {
        this.orderId = Number(options.order_id) || 0
        this.orderNo = decodeURIComponent(options.order_no || '') || ''
      }
    }
    this.loadRecent()
  },
  methods: {
    t(key) { return $t(key) },
    imgUrl,

    // 拉取最近订单，用于商家/订单选择
    async loadRecent() {
      try {
        const res = await orderApi.getOrderList({ page: 1, per_page: 20 })
        const list = res.data?.data || res.data || []
        const orders = (Array.isArray(list) ? list : [])

        // 最近订单（供关联选择）
        this.orderList = orders.map(o => {
          const shop = o.shop || {}
          return {
            id: Number(o.id) || 0,
            orderNo: o.order_no || '',
            shopName: shop.name || shop.shop_name || shop.shop_name_zh || '',
            shopId: Number(o.shop_id || shop.id) || 0,
          }
        }).filter(o => o.id)

        // 去重得到最近商家（供投诉对象选择）
        const shopMap = {}
        orders.forEach(o => {
          const sid = Number(o.shop_id) || 0
          const shop = o.shop || {}
          const name = shop.name || shop.shop_name || shop.shop_name_zh || ''
          if (sid && name && !shopMap[sid]) shopMap[sid] = { id: sid, name }
        })
        this.shopList = Object.values(shopMap)

        // 若已预填 shop_id 但缺名称，从列表补全
        if (this.shopId && !this.shopName) {
          const found = this.shopList.find(s => s.id === this.shopId)
          if (found) this.shopName = found.name
        }
        if (this.targetType === 1 && this.orderId) {
          const order = this.orderList.find(o => o.id === this.orderId)
          if (order && order.shopId) {
            if (!this.shopId) {
              this.shopId = order.shopId
              this.shopName = order.shopName
            } else if (this.shopId !== order.shopId) {
              this.clearOrder()
            }
          }
        }
      } catch (e) {
        // 拉取失败则商家/订单选择为空，不影响提交
      }
    },

    openShopPicker() {
      this.showShopPicker = true
    },
    setTargetType(type) {
      this.targetType = type
      if (type !== 1 || !this.orderId) return
      const order = this.orderList.find(o => o.id === this.orderId)
      if (order && order.shopId) {
        this.shopId = order.shopId
        this.shopName = order.shopName
      } else {
        this.clearOrder()
      }
    },
    selectShop(shop) {
      this.shopId = shop.id
      this.shopName = shop.name
      const order = this.orderList.find(o => o.id === this.orderId)
      if (order && order.shopId !== shop.id) this.clearOrder()
      this.showShopPicker = false
    },

    openOrderPicker() {
      this.showOrderPicker = true
    },
    selectOrder(o) {
      if (!o) {
        this.clearOrder()
      } else {
        if (this.targetType === 1) {
          if (this.shopId && o.shopId !== this.shopId) {
            uni.showToast({ title: $t('complaint.orderShopMismatch'), icon: 'none' })
            return
          }
          if (!this.shopId && o.shopId) {
            this.shopId = o.shopId
            this.shopName = o.shopName
          }
        }
        this.orderId = o.id
        this.orderNo = o.orderNo
      }
      this.showOrderPicker = false
    },
    clearOrder() {
      this.orderId = 0
      this.orderNo = ''
    },

    uploadImage() {
      if (this.uploadingImages > 0) return
      const remain = MAX_IMAGES - this.images.length
      if (remain <= 0) return
      uni.chooseImage({
        count: remain,
        sizeType: ['compressed'],
        success: (res) => {
          const files = res.tempFilePaths || (res.tempFiles || []).map(f => f.path)
          if (!files.length) return
          let failed = false
          this.uploadingImages += files.length
          Promise.all(files.map(file => {
            return uploadApi.uploadFile(file).then(apiRes => {
              const url = (apiRes.data && apiRes.data.url) || apiRes.url || ''
              const isHttp = /^https?:\/\//i.test(url)
              const isRelative = url.startsWith('/') && !url.startsWith('//')
              if ((!isHttp && !isRelative) || url.length > 500) throw new Error('invalid_image_url')
              if (this.images.length < MAX_IMAGES) this.images.push(url)
            }).catch(() => {
              failed = true
            })
          })).then(() => {
            if (failed) uni.showToast({ title: $t('complaint.imageUploadFail'), icon: 'none' })
          }).finally(() => {
            this.uploadingImages = Math.max(0, this.uploadingImages - files.length)
          })
        },
      })
    },
    deleteImage(idx) {
      this.images.splice(idx, 1)
    },
    previewImage(idx) {
      uni.previewImage({ urls: this.images.map(img => this.imgUrl(img)), current: idx })
    },

    async submit() {
      if (this.submitting) return
      if (this.targetType === 1 && !this.shopId) {
        uni.showToast({ title: $t('complaint.shopRequired'), icon: 'none' })
        return
      }
      const content = this.content.trim()
      if (!content) {
        uni.showToast({ title: $t('complaint.contentRequired'), icon: 'none' })
        return
      }
      if (Array.from(content).length > MAX_CONTENT) {
        uni.showToast({ title: $t('complaint.contentTooLong'), icon: 'none' })
        return
      }
      if (this.uploadingImages > 0) {
        uni.showToast({ title: $t('complaint.imageUploading'), icon: 'none' })
        return
      }
      if (this.targetType === 1 && this.orderId) {
        const order = this.orderList.find(o => o.id === this.orderId)
        if (order && order.shopId !== this.shopId) {
          uni.showToast({ title: $t('complaint.orderShopMismatch'), icon: 'none' })
          return
        }
      }
      this.submitting = true
      const data = {
        target_type: this.targetType,
        content,
      }
      if (this.targetType === 1) data.target_id = this.shopId
      if (this.orderId) data.order_id = this.orderId
      if (this.images.length) data.images = this.images.join(',')

      try {
        await complaintApi.submitComplaint(data)
        uni.showToast({ title: $t('complaint.submitSuccess'), icon: 'success' })
        setTimeout(() => {
          uni.navigateBack()
        }, 600)
      } catch (e) {
        uni.showToast({ title: e.msg || $t('complaint.submitFail'), icon: 'none' })
      } finally {
        this.submitting = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.form-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding: 20rpx;
  padding-bottom: calc(160rpx + env(safe-area-inset-bottom));
}
.card {
  background: #fff;
  border-radius: 16rpx;
  padding: 28rpx;
  margin-bottom: 20rpx;
}
.field-label {
  display: block;
  font-size: 26rpx;
  color: #999;
  margin-bottom: 20rpx;
}
.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.field-row .field-label {
  margin-bottom: 0;
  color: #333;
  font-size: 28rpx;
}
.field-value {
  display: flex;
  align-items: center;
  color: #333;
  font-size: 28rpx;
  max-width: 480rpx;
}
.field-value .placeholder {
  color: #bbb;
}
.field-arrow {
  color: #ccc;
  font-size: 32rpx;
  margin-left: 8rpx;
}

// 投诉对象类型
.type-row {
  display: flex;
  gap: 20rpx;
}
.type-option {
  flex: 1;
  text-align: center;
  padding: 24rpx 0;
  border: 2rpx solid #eee;
  border-radius: 12rpx;
  font-size: 28rpx;
  color: #666;
}
.type-option.active {
  border-color: #00A651;
  background: #f0fdf4;
  color: #00A651;
  font-weight: 600;
}

// 投诉内容
.content-input {
  width: 100%;
  height: 240rpx;
  background: #f5f5f5;
  border-radius: 12rpx;
  padding: 24rpx;
  font-size: 28rpx;
  box-sizing: border-box;
}

// 图片
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
}
.image-item {
  position: relative;
}
.image-thumb {
  width: 200rpx;
  height: 200rpx;
  border-radius: 12rpx;
  background: #f5f5f5;
}
.image-delete {
  position: absolute;
  top: -12rpx;
  right: -12rpx;
  width: 40rpx;
  height: 40rpx;
  line-height: 40rpx;
  text-align: center;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  border-radius: 50%;
  font-size: 24rpx;
}
.image-add {
  width: 200rpx;
  height: 200rpx;
  border: 2rpx dashed #ccc;
  border-radius: 12rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #999;
}
.image-add-icon {
  font-size: 48rpx;
  line-height: 1;
}
.image-add-text {
  font-size: 22rpx;
  margin-top: 8rpx;
}

// 提交
.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx 30rpx;
  background: #fff;
  box-shadow: 0 -4rpx 16rpx rgba(0, 0, 0, 0.06);
}
.submit-btn {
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

// 弹层
.picker-mask {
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
.picker-popup {
  width: 100%;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  overflow: hidden;
}
.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
}
.picker-title {
  font-size: 32rpx;
  font-weight: 600;
}
.picker-close {
  color: #999;
  font-size: 36rpx;
  padding: 10rpx;
}
.picker-body {
  max-height: 60vh;
  padding: 10rpx 0 calc(20rpx + env(safe-area-inset-bottom));
}
.picker-empty {
  text-align: center;
  color: #999;
  padding: 60rpx 0;
  font-size: 26rpx;
}
.picker-item {
  display: flex;
  align-items: center;
  padding: 28rpx 30rpx;
  border-bottom: 1rpx solid #f5f5f5;
}
.picker-item.active {
  background: #f0fdf4;
}
.picker-item-text {
  flex: 1;
  font-size: 28rpx;
  color: #333;
}
.picker-item-sub {
  font-size: 24rpx;
  color: #999;
  margin-right: 16rpx;
}
.picker-check {
  color: #00A651;
  font-weight: 700;
  font-size: 28rpx;
}
</style>
