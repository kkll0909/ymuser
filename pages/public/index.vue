<template>
  <view class="public-page" v-if="pageReady">
    <!-- 定位栏 -->
    <view class="location-bar flex-between">
      <view class="flex align-center" @click="chooseLocation">
        <text class="location-icon">📍</text>
        <text class="location-text ellipsis">{{ currentLocation }}</text>
        <text class="location-arrow">▾</text>
      </view>
    </view>
    <lang-switch class="page-lang" />

    <!-- 搜索栏 -->
    <view class="search-bar" @click="goSearch">
      <view class="search-input flex align-center">
        <text class="search-icon">🔍</text>
        <text class="search-placeholder">{{ t('public.searchPlaceholder') }}</text>
      </view>
    </view>

    <!-- 金刚区分类 -->
    <view class="category-grid">
      <view
        class="category-item"
        :class="{ active: activeCate === -1 }"
        @click="activeCate = -1"
      >
        <view class="cate-icon">🔥</view>
        <text class="cate-name">{{ t('public.all') }}</text>
      </view>
      <view
        v-for="(cat, idx) in categories"
        :key="cat.id"
        class="category-item"
        :class="{ active: activeCate === idx }"
        @click="activeCate = idx"
      >
        <image v-if="cat.icon" :src="imgUrl(cat.icon)" class="cate-icon-img" mode="aspectFill" />
        <view v-else class="cate-icon">{{ cat.emoji }}</view>
        <text class="cate-name">{{ cat.title }}</text>
      </view>
    </view>

    <!-- 排序栏 -->
    <view class="sort-bar flex">
      <view
        v-for="(s, idx) in sortOptions"
        :key="idx"
        class="sort-item"
        :class="{ active: activeSort === idx }"
        @click="activeSort = idx"
      >
        <text>{{ s }}</text>
        <text v-if="idx === 1" class="sort-arrow">▲</text>
      </view>
    </view>

    <!-- 商家列表 -->
    <view v-if="loading" class="loading-state flex-center p-30">
      <text class="text-secondary">{{ t('common.loading') }}</text>
    </view>
    <view v-else-if="locating" class="loading-state flex-center p-30">
      <text class="text-secondary">{{ t('public.locating') }}</text>
    </view>
    <view v-else-if="locateFailed" class="error-state flex-center p-30" @click="retryLocation">
      <text class="text-secondary">{{ t('public.locateFailed') }}</text>
    </view>
    <view v-else-if="error" class="error-state flex-center p-30" @click="fetchShops">
      <text class="text-secondary">加载失败，点击重试</text>
    </view>
    <scroll-view v-else class="shop-list" scroll-y>
      <view
        v-for="shop in filteredShops"
        :key="shop.id"
        class="shop-card card"
        @click="enterShop(shop.id)"
      >
        <!-- 商家头部 -->
        <view class="shop-header flex">
          <view class="shop-logo-wrap">
            <image :src="shop.logo" class="shop-logo" mode="aspectFill" />
            <view v-if="!shop.isOpen" class="closed-badge">{{ t('public.closedDown') }}</view>
          </view>
          <view class="shop-info flex-1 ml-20">
            <view class="flex-between mb-4">
              <text class="shop-name text-bold text-lg">{{ shop.name }}</text>
              <text v-if="shop.distance" class="shop-distance">{{ formatDistance(shop.distance) }}</text>
            </view>
            <view v-if="shop.rating" class="flex align-center shop-rating-row">
              <star-rating :value="shop.rating" readonly :size="20" />
              <text class="shop-rating-num">{{ shop.rating.toFixed(1) }}</text>
            </view>
            <view class="flex-between text-sm text-secondary shop-meta">
              <view class="flex align-center meta-left">
                <text v-if="shop.isOpen" class="text-success">{{ t('public.open') }}</text>
                <text v-else class="text-danger">{{ t('public.closed') }}</text>
                <text class="meta-sep">|</text>
                <text>{{ t('public.minOrder') }}{{ formatMoney(shop.minAmount) }}</text>
                <text class="meta-sep">|</text>
                <text>{{ t('public.deliveryFee') }}{{ formatMoney(shop.deliveryFee) }}</text>
                <text v-if="shop.surgeFee" class="text-warning">+{{ formatMoney(shop.surgeFee) }}</text>
              </view>
              <text v-if="shop.avgTime" class="meta-time">{{ shop.avgTime }}{{ t('public.mins') }}</text>
            </view>
          </view>
        </view>

        <!-- 地址 -->
        <view v-if="shop.address" class="shop-footer mt-20 text-sm">
          <view class="flex align-center text-secondary">
            <text class="mr-10">📍</text>
            <text class="ellipsis">{{ shop.address }}</text>
          </view>
        </view>
      </view>

      <view class="text-center p-30 text-secondary text-sm">{{ t('common.noMore') }}</view>
    </scroll-view>

    <fab-buttons />

    <!-- 地址选择弹层 -->
    <view v-if="addressSheetVisible" class="address-mask" @click="addressSheetVisible = false">
      <view class="address-sheet" @click.stop>
        <view class="address-sheet-header flex-between">
          <text class="text-bold">{{ t('public.chooseAddress') }}</text>
          <text class="address-close" @click="addressSheetVisible = false">✕</text>
        </view>
        <scroll-view class="address-sheet-body" scroll-y>
          <!-- 第一行：定位地址 -->
          <view class="address-item address-item-locate" @click="useCurrentLocation">
            <text class="address-item-name">📍 {{ t('public.locateAddress') }}</text>
            <text class="address-item-label">{{ gpsLocation }}</text>
          </view>
          <!-- 用户地址列表 -->
          <view
            v-for="addr in addressList"
            :key="addr.id"
            class="address-item"
            @click="selectAddress(addr)"
          >
            <text class="address-item-name">{{ addr.name }}</text>
            <text class="address-item-label">{{ addr.label }}</text>
          </view>
          <!-- 无地址：点击跳地址管理页 -->
          <view v-if="!addressList.length" class="address-empty" @click="goAddressManage">
            {{ t('public.noAddress') }}
          </view>
        </scroll-view>
      </view>
    </view>

    <!-- 登录弹层 -->
    <login-sheet
      v-if="loginVisible"
      @close="loginVisible = false"
      @success="onLoginSuccess"
    />
  </view>
</template>

<script>
import { i18n, $t, formatMoney } from '@/utils/i18n.js'
import FabButtons from '@/components/fab-buttons.vue'
import LangSwitch from '@/components/lang-switch.vue'
import LoginSheet from '@/components/login-sheet.vue'
import StarRating from '@/components/star-rating.vue'
import storage from '@/utils/storage.js'
import { shopApi, mapApi, addressApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

export default {
  components: { FabButtons, LangSwitch, LoginSheet, StarRating },
  data() {
    return {
      pageReady: false,
      currentLocation: '',
      activeCate: -1,
      activeSort: 0,
      shops: [],
      loading: true,
      error: false,
      categories: [],
      cateLoading: false,
      locating: false,
      locateFailed: false,
      gpsLocation: '',
      addressList: [],
      addressSheetVisible: false,
      loginVisible: false,
      pendingOpenAddress: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
    sortOptions() {
      return [$t('public.sortDefault'), $t('public.sortDistance'), $t('public.sortPrice')]
    },
    filteredShops() {
      let list = [...this.shops]
      if (this.activeSort === 1) {
        list.sort((a, b) => a.distance - b.distance)
      } else if (this.activeSort === 2) {
        list.sort((a, b) => a.minAmount - b.minAmount)
      }
      return list
    },
  },
  watch: {
    lang() {
      uni.setNavigationBarTitle({ title: $t('public.title') })
      this.fetchCategories()
      this.fetchShops()
    },
    activeCate() {
      this.fetchShops()
    },
  },
  onLoad(options) {
    // 非公域入口时不渲染，避免进私域时闪烁
    // #ifdef H5
    const hash = window.location.hash.replace('#/', '')
    if (hash && !hash.startsWith('pages/public') && !options._from_relaunch) {
      uni.reLaunch({ url: '/' + hash + '&_from_relaunch=1' })
      return
    }
    // #endif
    uni.setNavigationBarTitle({ title: $t('public.title') })
    this.pageReady = true
    this.updateLocation()
    this.fetchCategories()
  },
  onShow() {
    if (this.pageReady) this.updateLocation()
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,

    updateLocation(forceGps = false) {
      const cached = storage.getLocation()
      const gps = storage.getGpsLocation()
      if (gps) {
        this.gpsLocation = gps.address || `${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)}`
      }
      if (!forceGps && cached && cached.lat && cached.lng) {
        this.currentLocation = cached.address || `${cached.lat.toFixed(4)}, ${cached.lng.toFixed(4)}`
        this.locating = false
        this.locateFailed = false
        this.fetchShops()
        return
      }
      this.locating = true
      this.locateFailed = false
      this.loading = false
      // #ifdef H5
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => this.updateFromCoords(pos.coords.latitude, pos.coords.longitude),
          () => {
            this.locating = false
            this.locateFailed = true
            this.currentLocation = this.t('public.chooseLocation')
          },
          { timeout: 5000, enableHighAccuracy: false }
        )
      } else {
        this.locating = false
        this.locateFailed = true
        this.currentLocation = this.t('public.chooseLocation')
      }
      // #endif
      // #ifndef H5
      uni.getLocation({
        type: 'wgs84',
        timeout: 5000,
        success: (res) => this.updateFromCoords(res.latitude, res.longitude),
        fail: () => {
          this.locating = false
          this.locateFailed = true
          this.currentLocation = this.t('public.chooseLocation')
        },
      })
      // #endif
    },

    updateFromCoords(lat, lng) {
      storage.setLocation({ lat, lng })
      storage.setGpsLocation({ lat, lng })
      const coordText = `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      this.currentLocation = coordText
      this.gpsLocation = coordText
      this.locating = false
      this.locateFailed = false
      this.fetchShops()
      mapApi.reverseGeocode(lat, lng).then(res => {
        if (res.data && res.data.formatted_address) {
          this.currentLocation = res.data.formatted_address
          this.gpsLocation = res.data.formatted_address
          const loc = storage.getLocation()
          if (loc) storage.setLocation({ ...loc, address: res.data.formatted_address })
          storage.setGpsLocation({ lat, lng, address: res.data.formatted_address })
        }
      }).catch(() => {})
    },

    imgUrl,

    async fetchCategories() {
      this.cateLoading = true
      try {
        const res = await shopApi.getShopCategories()
        const list = Array.isArray(res.data) ? res.data : (res.data && res.data.data || [])
        const filtered = (Array.isArray(list) ? list : [])
          .filter(cat => cat.status !== 0)
          .sort((a, b) => (a.sort || 0) - (b.sort || 0))
        this.categories = filtered.map((cat, idx) => ({
          id: Number(cat.id) || 0,
          title: cat.title || '',
          icon: cat.image || cat.icon || '',
          emoji: ['🍜', '🍢', '🌴', '🏪', '🍔', '🧋', '🍰', '🍲'][idx] || '🍽️',
          sort: cat.sort || 0,
        }))
      } catch (e) {
        // keep fallback categories on error
        if (!this.categories.length) {
          const fallbackKeys = ['chinese', 'snack', 'local', 'market', 'fastFood', 'drinks', 'dessert', 'hotpot']
          const fallbackEmoji = ['🍜', '🍢', '🌴', '🏪', '🍔', '🧋', '🍰', '🍲']
          this.categories = fallbackKeys.map((key, i) => ({
            id: -(i + 1),
            title: $t('public.' + key),
            icon: '',
            emoji: fallbackEmoji[i],
            sort: i,
          }))
        }
      } finally {
        this.cateLoading = false
      }
    },

    async fetchShops() {
      const loc = storage.getLocation()
      if (!loc || !loc.lat || !loc.lng) {
        this.locating = true
        this.loading = false
        this.error = false
        return
      }
      this.loading = true
      this.error = false
      try {
        const params = { page: 1, per_page: 50, lat: loc.lat, lng: loc.lng }
        if (this.activeCate >= 0 && this.categories[this.activeCate]) {
          params.cate_id = this.categories[this.activeCate].id
        }
        const res = await shopApi.getShopList(params)
        const list = res.data && res.data.data ? res.data.data : (res.data || [])
        this.shops = (Array.isArray(list) ? list : []).map(this.mapShop)
      } catch (e) {
        this.error = true
      } finally {
        this.loading = false
      }
    },

    mapShop(apiShop) {
      const isVi = i18n.lang === 'vi'
      const dc = apiShop.delivery_config || {}
      const ds = apiShop.delivery_strategy || dc.strategy || {}
      const isOpen = apiShop.is_open == null
        ? (apiShop.is_enabled !== 0 && apiShop.status !== 0)
        : (apiShop.is_open === 1 || apiShop.is_open === true)

      const deliveryFee = Number(ds.init_fee_vnd || ds.init_fee || dc.delivery_fee || 0)

      const minAmount = Number(apiShop.min_amount_vnd || apiShop.min_amount || dc.min_amount) || 0

      return {
        id: parseInt(apiShop.id) || 0,
        name: apiShop.shop_name || '',
        logo: this.imgUrl(apiShop.logo) || '/static/logo.png',
        banner: this.imgUrl(apiShop.banner) || '',
        minAmount,
        deliveryFee,
        surgeFee: this.calcSurgeFee(ds.surge_rules || [], isVi),
        avgTime: Number(dc.estimate_time || apiShop.estimate_time) || 0,
        distance: Number(apiShop.distance) || 0,
        rating: Number(apiShop.rating || apiShop.avg_rating || (apiShop.review && apiShop.review.avg_rating)) || 0,
        reviewCount: Number(apiShop.review_count || apiShop.review_total || (apiShop.review && apiShop.review.total)) || 0,
        isOpen,
        address: apiShop.map_address || [apiShop.address, apiShop.district, apiShop.city].filter(Boolean).join(', '),
        announcement: apiShop.announcement || '',
        payments: apiShop.payments || [],
        phones: apiShop.phones || [],
        deliveryConfig: Object.keys(dc).length ? {
          minAmount: Number(dc.min_amount) || 0,
          packFee: Number(dc.pack_fee) || 0,
          deliveryFee: Number(dc.delivery_fee) || 0,
          deliveryRange: Number(dc.delivery_range) || 0,
          estimateTime: Number(dc.estimate_time) || 0,
        } : null,
      }
    },

    calcSurgeFee(rules, isVi) {
      if (!rules || !rules.length) return 0
      const now = new Date()
      const hh = now.getHours()
      const mm = now.getMinutes()
      const cur = hh * 60 + mm
      for (const r of rules) {
        const [sh, sm] = (r.start || '00:00').split(':').map(Number)
        const [eh, em] = (r.end || '00:00').split(':').map(Number)
        const start = sh * 60 + sm
        const end = eh * 60 + em
        const inRange = end > start
          ? (cur >= start && cur < end)
          : (cur >= start || cur < end)
        if (inRange) {
          return Number(r.extra_fee_vnd || r.extra_fee) || 0
        }
      }
      return 0
    },

    retryLocation() {
      this.locating = false
      this.locateFailed = false
      this.updateLocation()
    },

    formatDistance(m) {
      const meters = Number(m) || 0
      if (!meters) return ''
      if (meters < 1000) return Math.round(meters) + 'm'
      return (meters / 1000).toFixed(1) + 'km'
    },

    chooseLocation() {
      const { token } = storage.getToken()
      if (!token) {
        this.pendingOpenAddress = true
        this.loginVisible = true
        return
      }
      this.openAddressSheet()
    },

    async openAddressSheet() {
      this.addressSheetVisible = true
      this.addressList = []
      try {
        const res = await addressApi.getList()
        const list = Array.isArray(res.data) ? res.data : (res.data && res.data.data || [])
        this.addressList = (Array.isArray(list) ? list : []).map(a => ({
          id: a.id,
          lat: Number(a.lat) || 0,
          lng: Number(a.lng) || 0,
          name: a.contact_name || '',
          label: [a.address, a.city, a.province].filter(Boolean).join(', ') || a.coordinate_address || '',
        }))
      } catch (e) {
        this.addressList = []
      }
    },

    selectAddress(addr) {
      if (!addr || !addr.lat || !addr.lng) {
        uni.showToast({ title: this.t('public.noCoord'), icon: 'none' })
        return
      }
      storage.setLocation({ lat: addr.lat, lng: addr.lng, address: addr.label })
      this.currentLocation = addr.label || `${addr.lat}, ${addr.lng}`
      this.addressSheetVisible = false
      this.locating = false
      this.locateFailed = false
      this.fetchShops()
    },

    useCurrentLocation() {
      this.addressSheetVisible = false
      const gps = storage.getGpsLocation()
      if (gps && gps.lat && gps.lng) {
        // 用已有 GPS 直接切回（不重新定位，瞬时生效）
        const address = gps.address || `${gps.lat}, ${gps.lng}`
        storage.setLocation({ lat: gps.lat, lng: gps.lng, address })
        this.currentLocation = address
        this.gpsLocation = address
        this.locating = false
        this.locateFailed = false
        this.fetchShops()
      } else {
        // 从未成功定位过：强制重新 GPS
        this.updateLocation(true)
      }
    },

    goAddressManage() {
      this.addressSheetVisible = false
      uni.navigateTo({ url: '/pages/mine/address' })
    },

    goSearch() {
      uni.navigateTo({ url: '/pages/search/index' })
    },

    onLoginSuccess() {
      this.loginVisible = false
      if (this.pendingOpenAddress) {
        this.pendingOpenAddress = false
        this.openAddressSheet()
      }
    },
    enterShop(id) {
      uni.navigateTo({ url: `/pages/shop/index?shop_id=${id}&entry=public` })
    },
  },
}
</script>

<style lang="scss" scoped>
.public-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: 20rpx;
}

/* 定位栏 */
.location-bar {
  padding: 20rpx 30rpx;
  background: linear-gradient(135deg, #00A651, #33CC7A);
  color: #fff;
}
.location-icon { margin-right: 10rpx; font-size: 28rpx; }
.location-text { max-width: 400rpx; font-size: 28rpx; font-weight: 600; }
.location-arrow { margin-left: 8rpx; font-size: 24rpx; opacity: 0.8; }

.page-lang { position: absolute; top: calc(20rpx + var(--status-bar-height)); right: 30rpx; z-index: 2; }

/* 搜索栏 */
.search-bar { padding: 20rpx 30rpx; background: #fff; }
.search-input {
  height: 72rpx;
  background: #f5f5f5;
  border-radius: 36rpx;
  padding: 0 24rpx;
}
.search-icon { margin-right: 10rpx; font-size: 28rpx; }
.search-placeholder { color: #999; font-size: 26rpx; }

/* 金刚区 */
.category-grid {
  display: flex;
  flex-wrap: wrap;
  background: #fff;
  padding: 20rpx 20rpx 10rpx;
  margin-bottom: 20rpx;
}
.category-item {
  width: 25%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16rpx 0;
}
.cate-icon {
  width: 80rpx;
  height: 80rpx;
  background: #fff7e6;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  margin-bottom: 10rpx;
}
.category-item.active .cate-icon { background: #f0fdf4; }
.category-item.active .cate-icon-img { border: 2rpx solid #00A651; }
.cate-icon-img {
  width: 80rpx;
  height: 80rpx;
  border-radius: 20rpx;
  margin-bottom: 10rpx;
}
.cate-name { font-size: 24rpx; color: #333; }

/* 排序栏 */
.sort-bar {
  background: #fff;
  padding: 0 30rpx;
  height: 80rpx;
  border-bottom: 1rpx solid #eee;
  position: sticky;
  top: 0;
  z-index: 10;
}
.sort-item {
  flex: 1;
  text-align: center;
  font-size: 26rpx;
  color: #666;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sort-item.active { color: #00A651; font-weight: 700; }
.sort-arrow { font-size: 18rpx; margin-left: 4rpx; }

/* 商家列表 */
.shop-list { padding-bottom: 30rpx; }
.shop-card { margin: 20rpx; }
.shop-logo-wrap { position: relative; flex-shrink: 0; }
.shop-logo {
  width: 120rpx;
  height: 120rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
}
.closed-badge {
  position: absolute;
  top: 0; left: 0;
  padding: 4rpx 12rpx;
  background: rgba(0,0,0,0.6);
  color: #fff;
  font-size: 20rpx;
  border-radius: 10rpx 0 10rpx 0;
  line-height: 1.4;
}
.shop-info { min-width: 0; }
.shop-name { max-width: 320rpx; }
.shop-rating { color: #faad14; }
.shop-rating-row { margin-bottom: 10rpx; }
.shop-rating-num { margin-left: 8rpx; font-size: 22rpx; font-weight: 600; color: #faad14; }

/* 配送元数据 */
.shop-meta { flex-wrap: wrap; gap: 6rpx; }
.meta-left { flex-wrap: wrap; gap: 2rpx; }
.meta-sep { margin: 0 6rpx; color: #ddd; }
.meta-time { flex-shrink: 0; }
.shop-distance { flex-shrink: 0; color: #00A651; font-size: 24rpx; font-weight: 600; margin-left: 12rpx; }

.shop-footer {
  padding-top: 20rpx;
  border-top: 1rpx solid #f5f5f5;
}

/* 地址选择弹层 */
.address-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  z-index: 999;
}
.address-sheet {
  position: absolute; left: 0; right: 0; bottom: 0;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
}
.address-sheet-header {
  padding: 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}
.address-close { color: #999; font-size: 36rpx; padding: 10rpx; }
.address-sheet-body { flex: 1; min-height: 0; padding: 0 30rpx; }
.address-item {
  padding: 26rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}
.address-item-name { font-size: 28rpx; color: #333; font-weight: 600; display: block; }
.address-item-label { font-size: 24rpx; color: #999; margin-top: 6rpx; display: block; }
.address-item-locate { background: #f7fdf9; border-radius: 12rpx; padding: 22rpx 20rpx; }
.address-empty {
  text-align: center;
  padding: 40rpx 0;
  color: #00A651;
  font-size: 26rpx;
}
</style>
