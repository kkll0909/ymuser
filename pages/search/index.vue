<template>
  <view class="search-page">
    <!-- 搜索输入栏 -->
    <view class="search-header">
      <view class="search-input-box">
        <text class="search-icon">🔍</text>
        <input
          class="search-input"
          v-model="keyword"
          :placeholder="t('public.searchPlaceholder')"
          placeholder-style="color:#aaa"
          confirm-type="search"
          :focus="true"
          @confirm="onSearch"
        />
        <text v-if="keyword" class="search-clear" @click="clearKeyword">✕</text>
      </view>
      <text class="search-btn" @click="onSearch">{{ t('common.search') }}</text>
    </view>

    <!-- 门店结果 -->
    <scroll-view scroll-y class="result-list">
      <view v-if="!loading && searched && !shops.length" class="empty-state">
        <text class="empty-icon">🔍</text>
        <text class="empty-text">{{ t('search.empty') }}</text>
      </view>

      <view
        v-for="shop in shops"
        :key="shop.id"
        class="shop-card"
        @click="enterShop(shop.id)"
      >
        <image :src="shop.logo" class="shop-logo" mode="aspectFill" />
        <view class="shop-main">
          <view class="flex-between">
            <text class="shop-name ellipsis">{{ shop.name }}</text>
            <text v-if="shop.distance" class="shop-distance">{{ shop.distance }}</text>
          </view>
          <view v-if="shop.address" class="shop-addr ellipsis">📍 {{ shop.address }}</view>
          <view v-if="!shop.isOpen" class="shop-closed">{{ t('public.closedDown') }}</view>
        </view>
      </view>

      <view v-if="loading" class="loading-tip">{{ t('common.loading') }}</view>
    </scroll-view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { shopApi } from '@/api/index.js'
import storage from '@/utils/storage.js'
import { imgUrl } from '@/utils/request.js'

export default {
  data() {
    return {
      keyword: '',
      shops: [],
      loading: false,
      searched: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
  },
  watch: {
    lang() {
      uni.setNavigationBarTitle({ title: $t('common.search') })
    },
  },
  onLoad() {
    uni.setNavigationBarTitle({ title: $t('common.search') })
  },
  methods: {
    t(key) { return $t(key) },
    imgUrl,

    clearKeyword() {
      this.keyword = ''
      this.searched = false
      this.shops = []
    },

    async onSearch() {
      const kw = this.keyword.trim()
      if (!kw) {
        uni.showToast({ title: $t('common.pleaseInput'), icon: 'none' })
        return
      }
      this.searched = true
      this.loading = true
      this.shops = []
      try {
        const loc = storage.getLocation() || { lat: 10.8231, lng: 106.6297 }
        const res = await shopApi.getShopList({
          keyword: kw,
          lat: loc.lat,
          lng: loc.lng,
          page: 1,
          limit: 50,
        })
        const list = res.data && res.data.data ? res.data.data : (res.data || [])
        this.shops = (Array.isArray(list) ? list : []).map(s => this.mapShop(s))
      } catch (e) {
        this.shops = []
      } finally {
        this.loading = false
      }
    },

    mapShop(apiShop) {
      const isOpen = apiShop.is_open == null
        ? (apiShop.is_enabled !== 0 && apiShop.status !== 0)
        : (apiShop.is_open === 1 || apiShop.is_open === true)
      return {
        id: parseInt(apiShop.id) || 0,
        name: apiShop.shop_name || '',
        logo: this.imgUrl(apiShop.logo) || '/static/logo.png',
        address: apiShop.map_address || [apiShop.address, apiShop.district, apiShop.city].filter(Boolean).join(', '),
        distance: this.formatDistance(Number(apiShop.distance) || 0),
        isOpen,
      }
    },

    formatDistance(m) {
      const meters = Number(m) || 0
      if (!meters) return ''
      if (meters < 1000) return Math.round(meters) + 'm'
      return (meters / 1000).toFixed(1) + 'km'
    },

    enterShop(id) {
      if (!id) return
      uni.navigateTo({ url: `/pages/shop/index?shop_id=${id}&entry=public` })
    },
  },
}
</script>

<style lang="scss" scoped>
.search-page {
  height: 100vh;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.search-header {
  display: flex;
  align-items: center;
  padding: 16rpx 24rpx;
  background: #fff;
  gap: 20rpx;
}

.search-input-box {
  flex: 1;
  display: flex;
  align-items: center;
  height: 72rpx;
  background: #f2f3f5;
  border-radius: 36rpx;
  padding: 0 24rpx;
}
.search-icon { margin-right: 12rpx; font-size: 28rpx; }
.search-input { flex: 1; font-size: 28rpx; height: 72rpx; }
.search-clear { color: #bbb; font-size: 32rpx; padding: 10rpx; }
.search-btn { color: #00A651; font-size: 28rpx; font-weight: 600; }

.result-list {
  flex: 1;
  height: 0;
  padding: 16rpx 0;
}

.shop-card {
  display: flex;
  align-items: center;
  background: #fff;
  margin: 0 20rpx 12rpx;
  padding: 24rpx;
  border-radius: 12rpx;
}
.shop-logo { width: 88rpx; height: 88rpx; border-radius: 12rpx; flex-shrink: 0; background: #f5f5f5; }
.shop-main { flex: 1; min-width: 0; margin-left: 20rpx; }
.shop-name { font-size: 30rpx; font-weight: 600; color: #222; max-width: 440rpx; }
.shop-distance { font-size: 22rpx; color: #aaa; flex-shrink: 0; margin-left: 12rpx; }
.shop-addr { font-size: 24rpx; color: #999; margin-top: 8rpx; }
.shop-closed { font-size: 22rpx; color: #ff4d4f; margin-top: 8rpx; }

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 200rpx;
}
.empty-icon { font-size: 80rpx; margin-bottom: 20rpx; }
.empty-text { font-size: 28rpx; color: #aaa; }
.loading-tip { text-align: center; padding: 30rpx; font-size: 24rpx; color: #bbb; }
</style>
