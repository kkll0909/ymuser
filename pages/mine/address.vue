<template>
  <view class="address-page">
    <view v-if="loading" class="loading-state flex-center">
      <text class="text-secondary">{{ t('common.loading') }}</text>
    </view>

    <view v-else-if="!addresses.length" class="empty-state">
      <text class="empty-icon">📍</text>
      <text class="empty-text">{{ t('mine.address.noAddress') }}</text>
    </view>

    <view v-else class="address-list">
      <view v-for="addr in addresses" :key="addr.id" class="address-card" :class="{ selectable: selectMode }" @click="selectMode && selectAddress(addr)">
        <view class="addr-main">
          <view class="addr-info">
            <view class="addr-contact-row flex align-center">
              <text class="addr-name">{{ addr.contactName }}</text>
              <text v-if="addr.isDefault" class="default-badge">{{ t('mine.address.defaultTag') }}</text>
            </view>
            <text class="addr-phone">{{ addr.contactPhone }}</text>
          </view>
        </view>

        <view class="addr-body">
          <view v-if="addr.coordinateAddress" class="addr-map-line">
            <text class="map-dot">📍</text>
            <text class="addr-map-text ellipsis">{{ addr.coordinateAddress }}</text>
          </view>
          <view class="addr-detail-line">
            <text class="addr-detail-label">{{ t('mine.address.shippingAddress') }}：</text>
            <text class="addr-detail-text">{{ addr.address }}</text>
          </view>
        </view>

        <view v-if="addr.images && addr.images.length" class="addr-images flex" style="gap: 12rpx;">
          <image
            v-for="(img, idx) in addr.images.slice(0, 2)"
            :key="idx"
            :src="imgUrl(img)"
            class="addr-image"
            mode="aspectFill"
            @click.stop="previewImage(addr, idx)"
          />
        </view>

        <view class="addr-actions flex">
          <text v-if="!addr.isDefault" class="action-link" @click.stop="setDefault(addr)">{{ t('mine.address.setDefaultAddr') }}</text>
          <text v-else class="action-placeholder"></text>
          <view class="flex action-right">
            <text class="action-link" @click.stop="editAddr(addr)">{{ t('common.edit') }}</text>
            <text class="action-link action-danger" @click.stop="deleteAddr(addr)">{{ t('common.delete') }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="!loading && addresses.length" class="bottom-bar">
      <view class="btn btn-primary" @click="addAddr">{{ t('mine.address.add') }}</view>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { BASE_URL } from '@/utils/request.js'
import { addressApi } from '@/api/index.js'

const BASE = BASE_URL.replace(/\/api$/, '')

export default {
  data() {
    return {
      addresses: [],
      loading: true,
      selectMode: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
  },
  onLoad(options) {
    this.selectMode = options.select === '1'
  },
  onShow() {
    uni.setNavigationBarTitle({ title: $t('mine.address.title') })
    this.fetchAddresses()
  },
  methods: {
    t(key) { return $t(key) },

    imgUrl(path) {
      if (!path) return ''
      if (path.startsWith('http')) return path
      return BASE + path
    },

    async fetchAddresses() {
      this.loading = true
      try {
        const res = await addressApi.getList()
        const list = res.data || []
        this.addresses = (Array.isArray(list) ? list : []).map(a => this.mapAddress(a))
      } catch (e) {
        // keep empty list
      } finally {
        this.loading = false
      }
    },

    selectAddress(addr) {
      if (!this.selectMode) return
      getApp().selectedAddress = addr
      uni.navigateBack()
    },

    mapAddress(apiAddr) {
      return {
        id: apiAddr.id,
        contactName: apiAddr.contact_name || apiAddr.name || '',
        contactPhone: apiAddr.contact_phone || apiAddr.phone || '',
        province: apiAddr.province || '',
        city: apiAddr.city || '',
        district: apiAddr.district || '',
        address: apiAddr.address || apiAddr.detail || '',
        tag: apiAddr.tag || '',
        isDefault: apiAddr.is_default === 1 || apiAddr.is_default === '1',
        remark: apiAddr.remark || '',
        lat: apiAddr.lat || '',
        lng: apiAddr.lng || '',
        coordinateAddress: apiAddr.coordinate_address || '',
        images: apiAddr.images || [],
      }
    },

    addAddr() {
      uni.navigateTo({ url: '/pages/mine/address-form' })
    },

    editAddr(addr) {
      uni.navigateTo({ url: '/pages/mine/address-form?id=' + addr.id })
    },

    previewImage(addr, idx) {
      const urls = addr.images.map(img => this.imgUrl(img))
      uni.previewImage({ urls, current: idx })
    },

    setDefault(addr) {
      addressApi.update(addr.id, { is_default: 1 }).then(() => {
        this.fetchAddresses()
      }).catch(e => {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      })
    },

    deleteAddr(addr) {
      uni.showModal({
        title: this.t('common.confirm'),
        content: this.t('mine.address.deleteConfirm'),
        confirmText: this.t('common.confirm'),
        cancelText: this.t('common.cancel'),
        success: (res) => {
          if (res.confirm) {
            addressApi.remove(addr.id).then(() => {
              this.fetchAddresses()
              uni.showToast({ title: this.t('common.success'), icon: 'success' })
            }).catch(e => {
              uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
            })
          }
        },
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.address-page {
  background: #f5f5f5;
  min-height: 100vh;
  padding-bottom: calc(140rpx + env(safe-area-inset-bottom));
}

.loading-state { padding: 200rpx 0; text-align: center; }

.empty-state {
  padding: 200rpx 0; text-align: center;
}
.empty-icon { font-size: 120rpx; display: block; margin-bottom: 24rpx; }
.empty-text { font-size: 28rpx; color: #999; }

.address-list { padding: 20rpx 0; }

.address-card {
  margin: 0 20rpx 20rpx;
  padding: 30rpx;
  background: #fff;
  border-radius: 16rpx;
  transition: transform 0.15s;
}
.address-card:active { transform: scale(0.98); }

.addr-main {
  display: flex; align-items: flex-start; justify-content: space-between;
  margin-bottom: 20rpx;
}
.addr-info { flex: 1; min-width: 0; }
.addr-contact-row { gap: 16rpx; margin-bottom: 6rpx; }
.addr-name { font-size: 30rpx; font-weight: 700; color: #333; }
.addr-phone { font-size: 26rpx; color: #888; }
.default-badge {
  font-size: 20rpx; color: #00A651; background: #f0fdf4;
  padding: 2rpx 12rpx; border-radius: 4rpx;
  flex-shrink: 0;
}

.addr-body {
  margin-bottom: 20rpx;
}
.addr-map-line {
  display: flex; align-items: center; margin-bottom: 8rpx;
}
.map-dot { font-size: 22rpx; margin-right: 8rpx; flex-shrink: 0; }
.addr-map-text { font-size: 24rpx; color: #888; }
.addr-detail-line { display: flex; align-items: baseline; }
.addr-detail-label { font-size: 24rpx; color: #999; flex-shrink: 0; margin-right: 4rpx; }
.addr-detail-text { font-size: 28rpx; color: #555; line-height: 1.5; }

.addr-images {
  margin-bottom: 20rpx; flex-wrap: wrap;
}
.addr-image {
  width: 120rpx; height: 120rpx; border-radius: 8rpx; background: #f5f5f5;
}

.addr-actions {
  padding-top: 16rpx;
  border-top: 1rpx solid #f0f0f0;
  justify-content: space-between; align-items: center;
  font-size: 26rpx;
}
.action-right { gap: 40rpx; }
.action-link { color: #999; }
.action-link:active { color: #555; }
.action-danger { color: #ff4d4f; }
.action-danger:active { color: #d9363e; }
.action-placeholder { flex: 0; }

.bottom-bar {
  position: fixed; left: 0; right: 0; bottom: 0;
  background: #fff; padding: 20rpx 50rpx calc(20rpx + env(safe-area-inset-bottom));
  box-shadow: 0 -2rpx 16rpx rgba(0,0,0,0.06);
  z-index: 10;
  display: flex;
}
.bottom-bar .btn {
  flex: 1; height: 92rpx; border-radius: 46rpx; font-size: 32rpx;
  letter-spacing: 2rpx;
}
</style>
