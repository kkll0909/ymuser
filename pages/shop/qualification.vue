<template>
  <view class="qual-page">
    <view v-if="loading" class="state-tip">{{ t('common.loading') }}</view>
    <view v-else-if="!verified" class="state-tip">{{ t('shop.notVerified') }}</view>
    <view v-else class="qual-content">
      <view class="qual-item"><text class="qual-label">{{ t('shop.ownerType') }}</text><text class="qual-value">{{ ownerTypeLabel() }}</text></view>
      <view v-if="qual.ownerName" class="qual-item"><text class="qual-label">{{ t('shop.ownerName') }}</text><text class="qual-value">{{ qual.ownerName }}</text></view>
      <view v-if="qual.idCardNo" class="qual-item"><text class="qual-label">{{ t('shop.idCardNo') }}</text><text class="qual-value">{{ qual.idCardNo }}</text></view>
      <view v-if="qual.contactPhone" class="qual-item"><text class="qual-label">{{ t('mine.address.phone') }}</text><text class="qual-value">{{ qual.contactPhone }}</text></view>
      <view v-if="qual.taxCode" class="qual-item"><text class="qual-label">{{ t('shop.taxCode') }}</text><text class="qual-value">{{ qual.taxCode }}</text></view>

      <view v-if="qual.businessLicense" class="qual-img-item">
        <text class="qual-label">{{ t('shop.businessLicense') }}</text>
        <image :src="qual.businessLicense" class="qual-img" mode="aspectFill" @click="previewImage([qual.businessLicense], 0)" />
      </view>
      <view v-if="qual.foodSafetyCert" class="qual-img-item">
        <text class="qual-label">{{ t('shop.foodSafetyCert') }}</text>
        <image :src="qual.foodSafetyCert" class="qual-img" mode="aspectFill" @click="previewImage([qual.foodSafetyCert], 0)" />
      </view>
      <view v-if="qual.storePhotos.length" class="qual-img-item">
        <text class="qual-label">{{ t('shop.storePhotos') }}</text>
        <view class="qual-photos">
          <image
            v-for="(img, idx) in qual.storePhotos"
            :key="idx"
            :src="img"
            class="qual-img"
            mode="aspectFill"
            @click="previewImage(qual.storePhotos, idx)"
          />
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { $t, i18n } from '@/utils/i18n.js'
import { shopApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

export default {
  data() {
    return {
      shopId: 0,
      loading: true,
      verified: false,
      qual: {},
    }
  },
  onLoad(options) {
    this.shopId = parseInt(options.shop_id) || 0
    uni.setNavigationBarTitle({ title: $t('shop.qualificationTitle') })
    this.fetch()
  },
  methods: {
    t(key) { return $t(key) },

    // 主体类型按语言显示（后端 owner_type_text 恒为中文）
    ownerTypeLabel() {
      const lang = i18n.lang
      const map = { 1: 'shop.ownerType1', 2: 'shop.ownerType2', 3: 'shop.ownerType3' }
      const key = map[this.qual.ownerType]
      if (key) {
        const item = $t(key)
        return item === key ? (this.qual.ownerTypeText || '') : item
      }
      return this.qual.ownerTypeText || ''
    },

    async fetch() {
      this.loading = true
      try {
        const res = await shopApi.getShopQualification(this.shopId)
        const data = res.data || {}
        this.verified = !!data.verified
        if (data.verified) {
          this.qual = {
            ownerType: Number(data.owner_type) || 0,
            ownerTypeText: data.owner_type_text || '',
            ownerName: data.owner_name || '',
            idCardNo: data.id_card_no || '',
            contactPhone: data.contact_phone || '',
            taxCode: data.tax_code || '',
            businessLicense: imgUrl(data.business_license),
            foodSafetyCert: imgUrl(data.food_safety_cert),
            storePhotos: (Array.isArray(data.store_photos) ? data.store_photos : []).map(imgUrl).filter(Boolean),
          }
        }
      } catch (e) {
        this.verified = false
      } finally {
        this.loading = false
      }
    },

    previewImage(urls, current) {
      uni.previewImage({ urls, current })
    },
  },
}
</script>

<style lang="scss" scoped>
.qual-page {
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
.qual-content {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
}
.qual-item {
  display: flex;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}
.qual-item:first-child { padding-top: 0; }
.qual-label { font-size: 26rpx; color: #999; flex-shrink: 0; margin-right: 20rpx; }
.qual-value { font-size: 26rpx; color: #333; text-align: right; word-break: break-all; }
.qual-img-item { margin-top: 24rpx; }
.qual-img-item .qual-label { display: block; margin-bottom: 12rpx; font-size: 26rpx; color: #999; }
.qual-img {
  width: 200rpx;
  height: 200rpx;
  border-radius: 12rpx;
  background: #f5f5f5;
}
.qual-photos { display: flex; flex-wrap: wrap; gap: 12rpx; }
</style>
