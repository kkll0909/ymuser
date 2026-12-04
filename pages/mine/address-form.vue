<template>
  <view class="address-form-page">
    <view class="form-card">
      <view class="form-row flex">
        <view class="form-item flex-1">
          <text class="form-label">{{ t('mine.address.contact') }} *</text>
          <input class="form-input" v-model="form.contactName" :placeholder="t('common.pleaseInput')" />
        </view>
        <view class="form-item flex-1">
          <text class="form-label">{{ t('mine.address.phone') }} *</text>
          <input class="form-input" v-model="form.contactPhone" :placeholder="t('common.pleaseInput')" type="number" />
        </view>
      </view>

      <!-- 地图地址 -->
      <view class="form-item">
        <text class="form-label">{{ t('mine.address.mapAddress') }}</text>
        <view class="map-addr-bar flex align-center" @click="openMapPicker">
          <text class="map-icon">📍</text>
          <text v-if="form.coordinateAddress" class="map-addr-text ellipsis flex-1">{{ form.coordinateAddress }}</text>
          <text v-else class="map-addr-text map-hint flex-1">{{ locating ? t('common.loading') : t('mine.address.mapHint') }}</text>
          <text class="map-arrow">▸</text>
        </view>
      </view>

      <!-- 收货地址 -->
      <view class="form-item">
        <text class="form-desc">{{ t('mine.address.shippingAddressDesc') }}</text>
        <text class="form-label">{{ t('mine.address.shippingAddress') }} *</text>
        <input class="form-input" v-model="form.address" :placeholder="t('mine.address.detail')" />
        <text class="address-hint">{{ t('mine.address.addressHint') }}</text>
      </view>

      <!-- 上传地址图片 -->
      <view class="form-item">
        <text class="form-label">{{ t('mine.address.uploadImage') }}</text>
        <view class="upload-area">
          <view class="upload-preview-list flex">
            <view
              v-for="(img, idx) in form.images"
              :key="idx"
              class="upload-preview-wrap"
              @click="previewImage(idx)"
            >
              <image :src="imgUrl(img)" class="upload-preview" mode="aspectFill" />
              <view class="upload-delete" @click.stop="deleteImage(idx)">
                <text class="upload-delete-icon">✕</text>
              </view>
            </view>
            <view v-if="form.images.length < 2" class="upload-add-btn" @click="uploadImage">
              <text class="upload-add-icon">+</text>
            </view>
          </view>
        </view>
      </view>

      <view class="form-item flex align-center flex-between">
        <text class="form-label form-label-no-margin">{{ t('mine.address.default') }}</text>
        <switch :checked="form.isDefault" @change="form.isDefault = $event.detail.value" color="#00A651" />
      </view>
    </view>

    <view class="form-footer">
      <view class="btn btn-primary" :class="{ 'btn-disabled': saving }" @click="saveAddr">{{ saving ? t('common.loading') : t('common.save') }}</view>
    </view>

    <!-- 地图选择弹窗 -->
    <view v-if="showMapPicker" class="map-picker-mask" @click="showMapPicker = false">
      <view class="map-picker-card" @click.stop>
        <view class="map-picker-header flex-between">
          <text class="map-picker-title">{{ t('mine.address.mapSelect') }}</text>
          <text class="map-picker-close" @click="showMapPicker = false">✕</text>
        </view>
        <iframe v-if="mapPickerUrl" :src="mapPickerUrl" class="map-iframe" />
      </view>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { BASE_URL } from '@/utils/request.js'
import { addressApi, mapApi, uploadApi } from '@/api/index.js'

const BASE = BASE_URL.replace(/\/api$/, '')

export default {
  data() {
    return {
      editingId: 0,
      locating: false,
      saving: false,
      showMapPicker: false,
      mapPickerUrl: '',
      form: {
        contactName: '', contactPhone: '', province: '', city: '', district: '',
        address: '', isDefault: false,
        coordinateAddress: '', lat: '', lng: '', images: [],
      },
    }
  },
  computed: {
    lang() { return i18n.lang },
  },
  onLoad(options) {
    const id = options.id ? parseInt(options.id) : 0
    if (id) {
      this.editingId = id
      uni.setNavigationBarTitle({ title: $t('mine.address.edit') })
      this.loadAddress(id)
    } else {
      uni.setNavigationBarTitle({ title: $t('mine.address.add') })
      this.$nextTick(() => {
        this.getLocation()
      })
    }
    // #ifdef H5
    window.addEventListener('message', this.onMapMessage)
    // #endif
  },
  onUnload() {
    // #ifdef H5
    window.removeEventListener('message', this.onMapMessage)
    // #endif
  },
  methods: {
    t(key) { return $t(key) },

    imgUrl(path) {
      if (!path) return ''
      if (path.startsWith('http')) return path
      return BASE + path
    },

    async loadAddress(id) {
      try {
        const res = await addressApi.getList()
        const list = res.data || []
        const apiAddr = (Array.isArray(list) ? list : []).find(a => String(a.id) === String(id))
        if (apiAddr) {
          Object.assign(this.form, {
            contactName: apiAddr.contact_name || '',
            contactPhone: apiAddr.contact_phone || '',
            province: apiAddr.province || '',
            city: apiAddr.city || '',
            district: apiAddr.district || '',
            address: apiAddr.address || '',
            isDefault: apiAddr.is_default == 1,
            coordinateAddress: apiAddr.coordinate_address || '',
            lat: apiAddr.lat || '',
            lng: apiAddr.lng || '',
            images: apiAddr.images || [],
          })
        }
      } catch (e) {
        uni.showToast({ title: this.t('common.fail'), icon: 'none' })
      }
    },

    getLocation() {
      this.locating = true
      const onGotCoords = async (lat, lng) => {
        this.form.lat = lat
        this.form.lng = lng
        this.form.coordinateAddress = `${lat}, ${lng}`
        try {
          const res = await mapApi.reverseGeocode(lat, lng, 'wgs84')
          if (res.data) {
            const d = res.data
            if (d.formatted_address) this.form.coordinateAddress = d.formatted_address
            if (d.province) this.form.province = d.province
            if (d.city) this.form.city = d.city
            if (d.district) this.form.district = d.district
            if (d.street && !this.form.address) this.form.address = d.street
          }
        } catch (e) {}
        this.locating = false
      }
      // #ifdef H5
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => onGotCoords(pos.coords.latitude, pos.coords.longitude),
          (err) => {
            this.locating = false
            if (err.code === 1) {
              uni.showToast({ title: this.t('mine.address.gpsDisabled'), icon: 'none' })
            }
          },
          { timeout: 5000, enableHighAccuracy: false }
        )
      } else {
        this.locating = false
        uni.showToast({ title: this.t('mine.address.gpsDisabled'), icon: 'none' })
      }
      // #endif
      // #ifndef H5
      uni.getLocation({
        type: 'wgs84',
        timeout: 5000,
        success: (res) => onGotCoords(res.latitude, res.longitude),
        fail: (err) => {
          this.locating = false
          if (err.errMsg && err.errMsg.indexOf('auth deny') > -1) {
            uni.showToast({ title: this.t('mine.address.gpsDisabled'), icon: 'none' })
          }
        },
      })
      // #endif
    },

    openMapPicker() {
      const lang = i18n.lang === 'vi' ? 'vi' : 'zh'
      const lat = this.form.lat || 10.8231
      const lng = this.form.lng || 106.6297
      this.mapPickerUrl = `${BASE}/map-picker?lat=${lat}&lng=${lng}&lang=${lang}`
      this.showMapPicker = true
    },

    onMapMessage(e) {
      if (!e.data || typeof e.data !== 'object') return
      const { lat, lng, formatted_address, province, city, district, address } = e.data
      if (!lat || !lng) return
      this.form.lat = lat
      this.form.lng = lng
      this.form.coordinateAddress = formatted_address || `${lat}, ${lng}`
      if (province) this.form.province = province
      if (city) this.form.city = city
      if (district) this.form.district = district
      if (address && !this.form.address) {
        this.form.address = address
      }
      this.showMapPicker = false
    },

    uploadImage() {
      uni.chooseImage({
        count: 2 - this.form.images.length,
        sizeType: ['compressed'],
        success: (res) => {
          const files = res.tempFilePaths || res.tempFiles.map(f => f.path)
          files.forEach(file => {
            uploadApi.uploadFile(file).then(apiRes => {
              const url = (apiRes.data && apiRes.data.url) || apiRes.url || file
              this.form.images.push(url)
            }).catch(() => {
              this.form.images.push(file)
            })
          })
        },
      })
    },

    deleteImage(idx) {
      this.form.images.splice(idx, 1)
    },

    previewImage(idx) {
      const urls = this.form.images.map(img => this.imgUrl(img))
      uni.previewImage({
        urls,
        current: idx,
      })
    },

    async saveAddr() {
      if (this.saving) return
      if (!this.form.contactName || !this.form.contactPhone || !this.form.address) {
        uni.showToast({ title: this.t('mine.address.requiredFields'), icon: 'none' })
        return
      }
      this.saving = true
      const data = {
        contact_name: this.form.contactName,
        contact_phone: this.form.contactPhone,
        province: this.form.province,
        city: this.form.city,
        district: this.form.district,
        address: this.form.address,
        is_default: this.form.isDefault ? 1 : 0,
        lat: this.form.lat || '',
        lng: this.form.lng || '',
        coord_type: 'wgs84',
        coordinate_address: this.form.coordinateAddress || '',
        images: this.form.images || [],
      }
      try {
        if (this.editingId) {
          await addressApi.update(this.editingId, data)
        } else {
          await addressApi.create(data)
        }
        uni.showToast({ title: this.t('common.success'), icon: 'success' })
        setTimeout(() => uni.navigateBack(), 800)
      } catch (e) {
        this.saving = false
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.address-form-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: calc(160rpx + env(safe-area-inset-bottom));
}

.form-card {
  margin: 20rpx;
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
}

.form-row { gap: 20rpx; }
.form-item { margin-bottom: 24rpx; }
.form-item:last-child { margin-bottom: 0; }
.form-label { font-size: 28rpx; color: #333; margin-bottom: 10rpx; display: block; font-weight: 500; }
.form-label-no-margin { margin-bottom: 0; }
.form-desc { font-size: 24rpx; color: #999; display: block; margin-bottom: 16rpx; line-height: 1.5; }
.form-input {
  height: 88rpx; background: #f8f8f8; border-radius: 12rpx;
  padding: 0 24rpx; font-size: 30rpx; width: 100%; box-sizing: border-box;
  border: 2rpx solid transparent; transition: border-color 0.2s;
}
.form-input:focus { border-color: #00A651; background: #fff; }

.map-addr-bar {
  height: 88rpx;
  background: #f8f8f8;
  border-radius: 12rpx;
  padding: 0 24rpx;
  border: 2rpx solid transparent;
}
.map-icon { font-size: 28rpx; margin-right: 12rpx; flex-shrink: 0; }
.map-addr-text { font-size: 28rpx; color: #333; }
.map-hint { color: #bbb; }
.map-arrow { font-size: 24rpx; color: #bbb; margin-left: 8rpx; flex-shrink: 0; }

.address-hint { font-size: 22rpx; color: #00A651; margin-top: 10rpx; display: block; }

.upload-area {
  background: #f8f8f8;
  border-radius: 12rpx;
  padding: 20rpx;
  min-height: 140rpx;
}
.upload-preview-list { gap: 16rpx; flex-wrap: wrap; }
.upload-preview-wrap {
  position: relative;
}
.upload-preview {
  width: 140rpx; height: 140rpx;
  border-radius: 10rpx;
}
.upload-delete {
  position: absolute; top: -10rpx; right: -10rpx;
  width: 36rpx; height: 36rpx;
  background: #ff4d4f; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
}
.upload-delete-icon { font-size: 20rpx; color: #fff; }
.upload-add-btn {
  width: 140rpx; height: 140rpx;
  background: #e8e8e8;
  border-radius: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.upload-add-icon { font-size: 56rpx; color: #999; }

.form-footer {
  position: fixed; left: 0; right: 0; bottom: 0;
  background: #fff; padding: 20rpx 50rpx calc(20rpx + env(safe-area-inset-bottom));
  box-shadow: 0 -2rpx 16rpx rgba(0,0,0,0.06);
  z-index: 10;
  display: flex;
}
.form-footer .btn {
  flex: 1; height: 92rpx; border-radius: 46rpx; font-size: 32rpx;
  letter-spacing: 2rpx;
}

// 地图选择弹窗
.map-picker-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 500;
  display: flex; align-items: flex-end;
}
.map-picker-card {
  width: 100%; height: 85vh;
  background: #fff; border-radius: 24rpx 24rpx 0 0;
  display: flex; flex-direction: column;
  overflow: hidden;
}
.map-picker-header {
  padding: 30rpx;
  flex-shrink: 0;
}
.map-picker-title { font-size: 30rpx; font-weight: 700; }
.map-picker-close { font-size: 36rpx; color: #999; padding: 0 10rpx; }
.map-iframe {
  flex: 1;
  width: 100%;
  border: none;
}
</style>
