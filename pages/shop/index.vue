<template>
  <view class="shop-page">
    <!-- 店铺头部 -->
    <view class="shop-header">
      <view class="shop-cover">
        <image :src="shop.cover || '/static/logo.png'" class="cover-img" mode="widthFix" />
        <view class="cover-mask"></view>
        <view class="shop-back" @click="goBackHome" v-if="entryType === 'public'">
          <text>←</text>
        </view>
        <lang-switch class="shop-lang" />
      </view>
      <view class="shop-info">
        <image :src="shop.logo || '/static/logo.png'" class="shop-logo" mode="aspectFill" />
        <view class="flex-1 ml-20">
          <view class="flex align-center">
            <text class="shop-name text-bold text-xl">{{ shop.name }}</text>
            <text v-if="shop.verified" class="verified-badge">{{ t('shop.verified') }}</text>
          </view>
          <view class="flex align-center mt-10">
            <view class="flex align-center rating-entry" @click="goReviews">
              <star-rating v-if="shop.rating" :value="shop.rating" readonly :size="24" />
              <text class="rating-num">{{ shop.rating ? shop.rating.toFixed(1) : '' }}</text>
            </view>
            <text class="text-sm text-secondary ml-10">{{ t('public.monthlySales') }}{{ shop.monthlySales }} | {{ shop.avgTime }}{{ t('public.mins') }}</text>
          </view>
        </view>
      </view>
      <!-- 店铺信息卡片 -->
      <view class="shop-info-card">
        <!-- 营业状态 + 电话 -->
        <view class="info-header flex-between">
          <view class="flex align-center">
            <text class="status-dot" :class="shop.isOpen ? 'dot-open' : 'dot-closed'"></text>
            <text :class="shop.isOpen ? 'text-success' : 'text-danger'">{{ shop.isOpen ? t('public.open') : t('public.closed') }}</text>
            <text v-if="shop.openHoursText" class="text-secondary ml-10 text-sm">{{ shop.openHoursText }}</text>
          </view>
          <view v-if="shop.phones.length" class="phone-entry" @click.stop="showPhones = !showPhones">
            <text class="text-sm text-secondary">{{ t('shop.contact') }}</text>
            <text class="expand-arrow ml-6" :class="{ expanded: showPhones }">▾</text>
            <!-- 浮层 -->
            <view v-if="showPhones" class="phone-popup" @click.stop>
              <view v-for="(phone, idx) in shop.phones" :key="idx" class="phone-popup-item" @click.stop="callPhone(phone)">
                <text class="popup-call-icon">📞</text>
                <text class="popup-phone-num">{{ phone }}</text>
              </view>
              <view class="phone-popup-item" @click.stop="contactShop">
                <text class="popup-call-icon">💬</text>
                <text class="popup-phone-num">{{ t('message.shopContact') }}</text>
              </view>
            </view>
          </view>
        </view>
        <view v-if="showPhones" class="popup-mask" @click="showPhones = false"></view>

        <view v-if="shop.announcement" class="announce-bar flex align-center">
          <text class="announce-icon">📢</text>
          <text class="announce-text ellipsis">{{ shop.announcement }}</text>
        </view>

        <view class="info-body">
          <view class="info-row flex align-center">
            <text class="info-icon">🛒</text>
            <text class="mr-20">{{ formatMoney(shop.minAmount) }}</text>
            <text class="info-icon">🛵</text>
            <text :class="{ 'text-success': shop.deliveryFee === 0 }">{{ shop.deliveryFee === 0 ? t('public.free') : formatMoney(shop.deliveryFee) }}</text>
            <text v-if="shop.surgeFee" class="text-warning text-sm ml-10">+{{ formatMoney(shop.surgeFee) }}</text>
          </view>
          <view v-if="shop.address" class="info-row flex align-center">
            <text class="info-icon">📍</text>
            <text class="text-secondary text-sm">{{ shop.address }}</text>
          </view>
          <view v-if="shop.verified" class="info-row flex align-center" @click="goQualification">
            <text class="info-icon">🛡️</text>
            <text class="text-secondary text-sm flex-1">{{ t('shop.viewQualification') }}</text>
            <text class="qual-arrow">›</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 店内商品搜索 -->
    <view class="product-search-bar">
      <view class="product-search-input flex align-center">
        <text class="product-search-icon">🔍</text>
        <input
          class="product-search-field"
          v-model="productKeyword"
          :placeholder="t('shop.searchProduct')"
          placeholder-style="color:#aaa"
          confirm-type="search"
        />
        <text v-if="productKeyword" class="product-search-clear" @click="productKeyword = ''">✕</text>
      </view>
    </view>

    <!-- 商品区：左分类右商品 -->
    <view v-if="loading" class="loading-state flex-center p-30">
      <text class="text-secondary">{{ t('common.loading') }}</text>
    </view>
    <view v-else-if="error" class="error-state flex-center p-30" @click="fetchData">
      <text class="text-secondary">加载失败，点击重试</text>
    </view>
    <view v-else-if="productKeyword" class="search-result-list">
      <view v-if="!filteredProducts.length" class="search-empty">
        <text class="search-empty-icon">🔍</text>
        <text class="search-empty-text">{{ t('search.empty') }}</text>
      </view>
      <view
        v-for="product in filteredProducts"
        :key="'s-' + product.id"
        class="product-card"
        @click="openProduct(product)"
      >
        <image :src="product.image || '/static/logo.png'" class="product-img" mode="aspectFill" />
        <view class="product-info flex-1 ml-20">
          <text class="product-name text-bold ellipsis-2">{{ product.name }}</text>
          <view v-if="product.tags.length" class="product-tags flex mt-10">
            <text v-for="tag in product.tags" :key="tag" class="product-tag">{{ tag }}</text>
          </view>
          <text v-if="product.desc" class="product-desc text-sm text-secondary ellipsis mt-10">{{ product.desc }}</text>
          <view class="flex align-center mt-10">
            <text class="text-primary text-bold text-lg">{{ formatMoney(product.price) }}</text>
            <text v-if="product.maxPrice" class="text-sm text-secondary ml-10">~ {{ formatMoney(product.maxPrice) }}</text>
          </view>
        </view>
      </view>
    </view>
    <view v-else class="product-body" :style="{ height: bodyHeight + 'px' }">
      <!-- 左侧分类 -->
      <scroll-view class="cate-sidebar" scroll-y>
        <view
          v-for="(cate, idx) in categories"
          :key="cate.id"
          class="cate-item"
          :class="{ active: activeCate === idx }"
          @click="selectCate(idx)"
        >
          <text class="ellipsis">{{ cate.name }}</text>
          <view v-if="cate.count" class="cate-count">{{ cartCateCount(cate.id) }}</view>
        </view>
      </scroll-view>

      <!-- 右侧商品列表 -->
      <scroll-view
        class="product-list"
        scroll-y
        scroll-with-animation
        :scroll-into-view="scrollToCate"
        @scroll="onProductScroll"
      >
        <view v-for="cate in categories" :key="cate.id" :id="'cate-' + cate.id" class="cate-anchor">
          <view class="cate-title">{{ cate.name }}</view>
          <view
            v-for="product in cate.products"
            :key="product.id"
            class="product-card"
            @click="openProduct(product)"
          >
            <image :src="product.image || '/static/logo.png'" class="product-img" mode="aspectFill" />
            <view class="product-info flex-1 ml-20">
              <text class="product-name text-bold ellipsis-2">{{ product.name }}</text>
              <view v-if="product.tags.length" class="product-tags flex mt-10">
                <text v-for="tag in product.tags" :key="tag" class="product-tag">{{ tag }}</text>
              </view>
              <text v-if="product.desc" class="product-desc text-sm text-secondary ellipsis mt-10">{{ product.desc }}</text>
              <view class="flex-between align-center mt-10">
                <view>
                  <text class="text-primary text-bold text-lg">
                    {{ formatMoney(product.price) }}
                  </text>
                  <text v-if="product.maxPrice" class="text-sm text-secondary ml-10">
                    ~ {{ formatMoney(product.maxPrice) }}
                  </text>
                </view>
                <view v-if="getCartQty(product.id) > 0" class="stepper flex align-center" @click.stop>
                  <view class="stepper-btn" @click.stop="quickRemove(product)">−</view>
                  <text class="stepper-num">{{ getCartQty(product.id) }}</text>
                  <view class="stepper-btn" :class="{ 'stepper-disabled': !shop.isOpen }" @click.stop="quickAdd(product)">+</view>
                </view>
                <view v-else class="add-btn" :class="{ 'add-btn-disabled': !shop.isOpen }" @click.stop="quickAdd(product)">
                  <text>+</text>
                </view>
              </view>
              <view v-if="product.dbTags.length" class="flex mt-10" style="gap: 12rpx;">
                <text v-for="tag in product.dbTags" :key="tag" class="product-db-tag">{{ tag }}</text>
              </view>
            </view>
          </view>
        </view>
        <view class="text-center p-30 text-secondary text-sm">{{ t('common.noMore') }}</view>
      </scroll-view>
    </view>

    <!-- 底部购物车栏 -->
    <view class="cart-bar safe-bottom" v-if="shop.isOpen">
      <view class="cart-left flex align-center" @click="showCart = true">
        <view class="cart-icon-wrap">
          <text class="cart-icon">🛒</text>
          <view v-if="cartTotalCount" class="cart-badge">{{ cartTotalCount }}</view>
        </view>
        <view class="ml-20">
          <text v-if="!cartTotalCount" class="text-hint">{{ t('shop.empty') }}</text>
          <template v-else>
            <text class="text-bold">{{ formatMoney(cartFinalTotal) }}</text>
            <text v-if="shop.minAmount > cartTotal" class="text-sm text-danger ml-10">
              {{ t('shop.minHint').replace('{amount}', formatMoney(shop.minAmount - cartTotal)) }}
            </text>
          </template>
        </view>
      </view>
      <view
        class="btn btn-primary"
        :class="{ 'btn-disabled': cartTotal < shop.minAmount || !cartTotalCount }"
        @click="goCheckout"
      >
        {{ t('shop.checkout') }}
      </view>
    </view>

    <!-- 打烊提示 -->
    <view v-if="!shop.isOpen" class="close-bar safe-bottom">
      <text class="text-secondary">{{ closeBarText }}</text>
    </view>

    <fab-buttons v-if="entryType !== 'public'" />

    <!-- 商品详情弹窗 -->
    <view v-if="currentProduct" class="modal-mask" style="z-index: 2010" @click="currentProduct = null">
      <view class="product-modal" @click.stop>
        <view class="modal-header flex">
          <image :src="currentProduct.image || '/static/logo.png'" class="modal-img" mode="aspectFill" />
          <view class="flex-1 ml-20">
            <text class="text-lg text-bold">{{ currentProduct.name }}</text>
            <text class="text-primary text-bold text-xl mt-20">
              {{ formatMoney(selectedPrice) }}
            </text>
          </view>
          <text class="modal-close" @click="currentProduct = null">✕</text>
        </view>

        <!-- 规格 -->
        <scroll-view class="modal-body" scroll-y>
          <view v-if="currentProduct.specs && currentProduct.specs.some(s => !s.isDefault)" class="option-group">
            <text class="option-label">{{ specGroupLabel || t('shop.spec') }} <text class="text-danger">*</text></text>
            <view class="option-list flex flex-wrap">
              <view
                v-for="spec in currentProduct.specs.filter(s => !s.isDefault)"
                :key="spec.id"
                class="option-tag"
                :class="{ active: selectedSpec === spec.id }"
                @click="selectedSpec = spec.id"
              >
                {{ spec.name }}
                <text v-if="spec.price" class="text-sm ml-10">+{{ formatMoney(spec.price) }}</text>
              </view>
            </view>
          </view>

          <!-- 加料 -->
          <view v-if="currentProduct.addons && currentProduct.addons.length" class="option-group">
            <text class="option-label">{{ t('shop.addon') }}</text>
            <view class="option-list flex flex-wrap">
              <view
                v-for="addon in currentProduct.addons"
                :key="addon.id"
                class="option-tag"
                :class="{ active: selectedAddons.includes(addon.id) }"
                @click="toggleAddon(addon.id)"
              >
                {{ addon.name }}
                <text class="text-sm ml-10">+{{ formatMoney(addon.price) }}</text>
              </view>
            </view>
          </view>

          <!-- 属性 -->
          <view v-for="attr in currentProduct.attrs" :key="attr.id" class="option-group">
            <text class="option-label">{{ attr.title }} <text class="text-danger">*</text></text>
            <view class="option-list flex flex-wrap">
              <view
                v-for="val in attr.values"
                :key="val.id"
                class="option-tag"
                :class="{ active: selectedAttrs[attr.id] === val.id }"
                @click="$set(selectedAttrs, attr.id, val.id)"
              >
                {{ val.title }}
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="modal-footer flex-between">
          <view class="quantity-ctrl flex align-center">
            <view class="qty-btn" @click="productQty > 1 && productQty--">−</view>
            <text class="qty-num">{{ productQty }}</text>
            <view class="qty-btn" @click="productQty++">+</view>
          </view>
          <view v-if="currentProduct.sellable" class="btn btn-primary" :class="{ 'btn-disabled': !shop.isOpen }" @click="addToCart">{{ t('shop.addToCart') }}</view>
          <view v-else class="btn-disabled-modal">{{ currentProduct.sellStatusText }}</view>
        </view>
      </view>
    </view>

    <!-- 购物车弹窗 -->
    <view v-if="showCart" class="modal-mask" @click="showCart = false">
      <view class="cart-modal" @click.stop>
        <view class="flex-between mb-30">
          <text class="text-lg text-bold">{{ t('shop.cart') }}</text>
          <text class="text-sm text-secondary" @click="clearCart">{{ t('shop.clear') }}</text>
        </view>
        <scroll-view class="cart-list" scroll-y>
          <view v-if="!cartItems.length" class="text-center p-30 text-secondary">{{ t('shop.empty') }}</view>
          <view v-for="(item, idx) in cartItems" :key="idx" class="cart-item mb-20">
            <view class="flex-between mb-10">
              <text class="text-bold">{{ item.name }}</text>
              <text class="text-primary text-bold">{{ formatMoney(item.price * item.qty) }}</text>
            </view>
            <view v-if="item.specs.length" class="cart-item-tag-row mb-6">
              <text class="cart-item-tag-label">{{ t('shop.spec') }}:</text>
              <text
                v-for="(s, si) in item.specs"
                :key="'s'+si"
                class="text-secondary text-sm"
              >{{ s.name }}<text v-if="s.price" class="cart-price-extra">(+{{ formatMoney(s.price) }})</text><text v-if="si < item.specs.length - 1">, </text></text>
            </view>
            <view v-if="item.addons.length" class="cart-item-tag-row mb-6">
              <text class="cart-item-tag-label">{{ t('shop.addon') }}:</text>
              <text
                v-for="(a, ai) in item.addons"
                :key="'a'+ai"
                class="text-secondary text-sm"
              >{{ a.name }}<text v-if="a.price" class="cart-price-extra">(+{{ formatMoney(a.price) }})</text><text v-if="ai < item.addons.length - 1">, </text></text>
            </view>
            <view v-if="item.attrs.length" class="cart-item-tag-row mb-6">
              <text class="cart-item-tag-label">{{ t('shop.attr') }}:</text>
              <text
                v-for="(at, ai) in item.attrs"
                :key="'at'+ai"
                class="text-secondary text-sm"
              >{{ at.name }}<text v-if="ai < item.attrs.length - 1">, </text></text>
            </view>
            <view class="flex-between align-center mt-16">
              <text class="text-sm text-hint">{{ formatMoney(item.price) }}/{{ t('shop.perItem') }}</text>
              <view class="quantity-ctrl flex align-center">
                <view class="qty-btn" @click="decreaseCart(idx)">−</view>
                <text class="qty-num">{{ item.qty }}</text>
                <view class="qty-btn" @click="increaseCart(idx)">+</view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="cart-total mt-20 pt-20" style="border-top: 1rpx solid #eee;">
          <view class="flex-between mb-10 text-sm">
            <text class="text-secondary">{{ t('shop.subtotal') }}</text>
            <text>{{ formatMoney(cartTotal) }}</text>
          </view>
          <view class="flex-between mb-10 text-sm" v-if="cartPackFee > 0">
            <text class="text-secondary">{{ t('shop.packFee') }}</text>
            <text>{{ formatMoney(cartPackFee) }}</text>
          </view>
          <view class="flex-between mt-16 pt-10" style="border-top: 1rpx dashed #eee;">
            <text class="text-bold">{{ t('shop.total') }}</text>
            <text class="text-primary text-bold text-lg">{{ formatMoney(cartTotal + cartPackFee) }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>

  <!-- 登录/注册弹窗 -->
  <login-sheet
    v-if="loginVisible"
    @close="loginVisible = false"
    @success="onLoginSuccess"
  />
</template>

<script>
import { i18n, $t, formatMoney } from '@/utils/i18n.js'
import FabButtons from '@/components/fab-buttons.vue'
import LangSwitch from '@/components/lang-switch.vue'
import LoginSheet from '@/components/login-sheet.vue'
import StarRating from '@/components/star-rating.vue'
import { shopApi, cartApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'
import storage from '@/utils/storage.js'

export default {
  components: { FabButtons, LangSwitch, LoginSheet, StarRating },
  data() {
    return {
      shopId: 0,
      entryType: '',
      activeCate: 0,
      currentProduct: null,
      selectedSpec: 0,
      selectedAddons: [],
      selectedAttrs: {},
      productQty: 1,
      showPhones: false,
      showCart: false,
      cartItems: [],
      cartData: { items: [], total_amount: 0, total_quantity: 0 },
      cartPackFee: 0,
      orderType: 1,
      productKeyword: '',
      bodyHeight: 600,
      scrollToCate: '',
      cateOffsets: [],
      programmaticScrolling: false,
      shop: { id: 0, name: '', logo: '', cover: '', rating: 0, monthlySales: 0, avgTime: 0, minAmount: 0, isOpen: true, timeMode: 0, reviewCount: 0, announcement: '', phones: [], payments: [], openTime: '', closeTime: '', openHoursText: '', address: '', verified: false, ownerTypeText: '' },
      categories: [],
      loading: true,
      error: false,
      loginVisible: false,
      pendingAction: null,
    }
  },
  computed: {
    lang() { return i18n.lang },
    filteredProducts() {
      const kw = (this.productKeyword || '').trim().toLowerCase()
      if (!kw) return []
      const all = (this.categories || []).flatMap(c => c.products || [])
      return all.filter(p => {
        const name = (p.name || '').toLowerCase()
        const desc = (p.desc || '').toLowerCase()
        return name.includes(kw) || desc.includes(kw)
      })
    },
    cartTotal() {
      if (this.cartItems.length) {
        return this.cartItems.reduce((sum, item) => sum + item.price * item.qty, 0)
      }
      return 0
    },
    cartFinalTotal() {
      return this.cartTotal + (this.cartPackFee || this.shop.packFee || 0)
    },
    cartTotalCount() {
      return this.cartData.total_quantity || this.cartItems.reduce((sum, item) => sum + item.qty, 0)
    },
    specGroupLabel() {
      if (!this.currentProduct || !this.currentProduct.specs?.length) return ''
      const names = [...new Set(this.currentProduct.specs.map(s => s.groupName).filter(Boolean))]
      return names.length === 1 ? names[0] : ''
    },
    selectedPrice() {
      if (!this.currentProduct) return 0
      let p = 0
      let spec = this.currentProduct.specs?.find(s => s.id === this.selectedSpec)
      if (!spec) {
        // 单默认规格时 selectedSpec 为 0，取默认规格价格兜底
        spec = (this.currentProduct.specs || []).find(s => s.isDefault) || (this.currentProduct.specs || [])[0]
      }
      if (spec && spec.price) p = spec.price
      this.selectedAddons.forEach(id => {
        const addon = this.currentProduct.addons?.find(a => a.id === id)
        if (addon) p += addon.price
      })
      return p
    },
    closeBarText() {
      const closed = this.t('public.closedDown')
      const hours = this.shop.openHoursText
        || (this.shop.timeMode === 1 && this.shop.openTime && this.shop.closeTime
          ? `${this.shop.openTime} ~ ${this.shop.closeTime}`
          : this.t('public.openAllDay'))
      return `${closed} · ${hours}`
    },
  },
  watch: {
    async lang() {
      await this.fetchData()
      this.fetchCart()
    },
  },
  onLoad(options) {
    this.shopId = parseInt(options.shop_id) || 1
    this.entryType = options.entry || ''
    this.orderType = parseInt(options.type) || 1
    // 记录当前门店入口（公域/私域），订单详情跳门店时沿用
    const app = getApp()
    if (app && app.globalData) app.globalData.shopEntryType = this.entryType
    try {
      const sys = uni.getSystemInfoSync()
      this.bodyHeight = sys.windowHeight - 300
    } catch (e) {}
    this.fetchData()
    this.fetchCart()
  },
  onShow() {
    // S3-2：H5 同页 hash 参数变化不会重新触发 onLoad，这里检测参数变化并刷新
    const opts = this.currentPageOptions()
    if (!opts) return
    const shopId = parseInt(opts.shop_id) || 1
    const entryType = opts.entry || ''
    const orderType = parseInt(opts.type) || 1
    const changed = shopId !== this.shopId || entryType !== this.entryType || orderType !== this.orderType
    if (!changed) return
    this.shopId = shopId
    this.entryType = entryType
    this.orderType = orderType
    const app = getApp()
    if (app && app.globalData) app.globalData.shopEntryType = this.entryType
    this.fetchData()
    this.fetchCart()
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,
    imgUrl,

    currentPageOptions() {
      try {
        const pages = getCurrentPages()
        const page = pages[pages.length - 1]
        if (page && page.options && Object.keys(page.options).length) {
          return page.options
        }
      } catch (e) {}
      // #ifdef H5
      try {
        const hash = window.location.hash || ''
        const qIndex = hash.indexOf('?')
        if (qIndex >= 0) {
          const qs = hash.slice(qIndex + 1)
          const opts = {}
          qs.split('&').forEach(pair => {
            const eq = pair.indexOf('=')
            if (eq > 0) {
              opts[decodeURIComponent(pair.slice(0, eq))] = decodeURIComponent(pair.slice(eq + 1))
            } else if (pair) {
              opts[pair] = ''
            }
          })
          return opts
        }
      } catch (e) {}
      // #endif
      return null
    },

    requireLogin(cb) {
      if (!storage.getToken().token) {
        this.pendingAction = cb
        this.loginVisible = true
        return false
      }
      return true
    },

    onLoginSuccess() {
      this.loginVisible = false
      const cb = this.pendingAction
      this.pendingAction = null
      if (cb) cb()
    },

    async fetchQualification() {
      try {
        const res = await shopApi.getShopQualification(this.shopId)
        const data = res.data || {}
        if (data.verified) {
          this.shop.verified = true
          this.shop.ownerTypeText = data.owner_type_text || ''
        }
      } catch (e) {
        // 资质接口失败不影响主流程
      }
    },

    goQualification() {
      uni.navigateTo({ url: `/pages/shop/qualification?shop_id=${this.shopId}` })
    },

    async fetchData() {
      this.loading = true
      this.error = false
      try {
        const res = await shopApi.getShopHome(this.shopId, { type: this.orderType === 3 ? 2 : 1, limit: 100 })
        const data = res.data || {}

        // Shop info
        const apiShop = data.shop || {}
        const dc = apiShop.delivery_config || {}
        const ds = apiShop.delivery_strategy || dc.strategy || {}
        const isVi = i18n.lang === 'vi'

        const deliveryFee = Number(ds.init_fee_vnd || ds.init_fee || dc.delivery_fee || apiShop.delivery_fee || 0)
        const surgeFee = this.calcSurgeFee(ds.surge_rules || [], isVi)

        const minAmount = Number(apiShop.min_amount_vnd || apiShop.min_amount || dc.min_amount) || 0

        this.shop = {
          id: this.shopId,
          name: apiShop.shop_name || '',
          logo: this.imgUrl(apiShop.logo) || '/static/logo.png',
          cover: this.imgUrl(apiShop.banner) || '',
          rating: Number(data.review?.avg_rating) || 0,
          monthlySales: 0,
          avgTime: Number(dc.estimate_time || apiShop.estimate_time) || 0,
          minAmount,
          deliveryFee,
          surgeFee,
          packFee: Number(dc.pack_fee || apiShop.pack_fee) || 0,
          isOpen: apiShop.is_open == null ? (apiShop.is_enabled !== 0) : (apiShop.is_open === 1 || apiShop.is_open === true),
          timeMode: apiShop.time_mode == null ? (apiShop.open_time ? 1 : 0) : Number(apiShop.time_mode),
          openTime: apiShop.open_time || '',
          closeTime: apiShop.close_time || '',
          openHoursText: apiShop.open_hours_text || '',
          reviewCount: Number(data.review?.total) || 0,
          announcement: apiShop.announcement || '',
          address: [apiShop.address, apiShop.city, apiShop.province].filter(Boolean).join(', '),
          payments: apiShop.payments || [],
          phones: apiShop.phones || [],
        }
        // 店铺资质（脱敏，非阻塞）
        this.fetchQualification()

        // Categories
        const cats = Array.isArray(data.categories) ? data.categories : []
        // Products
        const prods = Array.isArray(data.products) ? data.products : []

        const mappedProds = prods.map(p => this.mapProduct(p))
        this.categories = cats.map(cat => ({
          id: Number(cat.id),
          name: cat.title || cat.name || '',
          count: 0,
          products: mappedProds.filter(p => Number(p.cate_id) === Number(cat.id)),
        }))
        this.$nextTick(() => this.measureCateOffsets())
      } catch (e) {
        this.error = true
      } finally {
        this.loading = false
      }
    },

    mapProduct(apiProduct) {
      const isVi = i18n.lang === 'vi'
      const specs = (apiProduct.specs || []).map((s, idx) => {
        const groupName = s.spec_name || s.spec?.title || ''
        const name = s.value || groupName || ''
        return {
          id: s.id || s.spec_id || `s${idx}`,
          specId: s.spec_id,
          name,
          groupName,
          isDefault: !s.spec_id || s.spec_id === '0',
          price: this.convertPrice(isVi, s.price_vnd, s.price),
          stock: Number(s.stock) || 0,
        }
      })
      const addons = (apiProduct.addons || []).map((a, idx) => ({
        id: a.id || a.addon_id || `a${idx}`,
        name: a.addon_name || '',
        price: this.convertPrice(isVi, a.addon?.price_vnd, a.addon_price || a.addon?.price || a.price),
      }))
      const specPrices = specs.map(s => s.price).filter(p => p > 0)
      const totalStock = specs.reduce((sum, s) => sum + (Number(s.stock) || 0), 0)
      const metaTags = []
      if (specs.length > 1) metaTags.push($t('shop.multiSpec'))
      if (addons.length > 0) metaTags.push($t('shop.hasAddon'))
      const dbTags = (apiProduct.tags || []).slice(0, 3).map(t => t.tag_name || t.tag?.title || '')
      const attrs = (apiProduct.attrs || []).filter(Boolean).map(a => ({
        id: a.id,
        title: a.title || a.attr?.title || '',
        values: (a.values || []).map(v => ({
          id: v.id,
          title: v.title || '',
        })),
      }))
      return {
        id: apiProduct.id,
        cate_id: apiProduct.cate_id,
        name: apiProduct.title || '',
        desc: apiProduct.describe || '',
        price: specs.length > 0 ? specs[0].price : 0,
        minPrice: specPrices.length > 0 ? Math.min(...specPrices) : 0,
        maxPrice: specPrices.length > 1 ? Math.max(...specPrices) : 0,
        image: this.imgUrl(apiProduct.logo) || '/static/logo.png',
        specs,
        addons,
        attrs,
        tags: metaTags,
        dbTags,
        sellable: apiProduct.sellable !== false,
        sellStatus: apiProduct.sell_status || 0,
        sellStatusText: apiProduct.sell_status_text || '',
        totalStock,
      }
    },

    async quickAdd(product) {
      if (!this.requireLogin(() => this.quickAdd(product))) return
      if (!this.shop.isOpen) {
        uni.showToast({ title: this.t('public.closedDown'), icon: 'none' })
        return
      }
      if (!product.sellable) {
        uni.showToast({ title: product.sellStatusText || this.t('common.unavailable'), icon: 'none' })
        return
      }
      // 默认规格（如「默认规格」）不是可选规格，不触发规格选择
      const realSpecs = (product.specs || []).filter(s => !s.isDefault)
      const hasMultiSpec = realSpecs.length > 1
      const hasAddons = (product.addons || []).length > 0
      // 多规格或加料 → 弹窗让用户选择
      if (hasMultiSpec || hasAddons) {
        this.openProductModal(product)
        return
      }
      // 属性不在列表接口里，先拉取再判断是否有可选属性
      await this.fetchProductAttrs(product)
      const hasAttrs = (product.attrs || []).some(a => (a.values || []).length > 0)
      if (hasAttrs) {
        this.openProductModal(product)
        return
      }
      // 无多规格、无加料、无属性 → 直接加入购物车
      const specRelIds = realSpecs.length === 1
        ? [realSpecs[0].id]
        : (product.specs?.length === 1 ? [product.specs[0].id] : [])
      cartApi.addToCart({
        type: this.orderType,
        shop_id: this.shopId,
        product_id: product.id,
        spec_rel_ids: specRelIds,
        addon_rel_ids: [],
        attr_value_ids: [],
        quantity: 1,
      }).then(() => {
        this.fetchCart()
        uni.showToast({ title: this.t('shop.addToCart'), icon: 'success', duration: 800 })
      }).catch(e => {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      })
    },
    openProduct(product) {
      this.openProductModal(product)
    },
    openProductModal(product) {
      this.currentProduct = product
      const realSpecs = (product.specs || []).filter(s => !s.isDefault)
      this.selectedSpec = realSpecs.length > 0 ? realSpecs[0].id : 0
      this.selectedAddons = []
      this.selectedAttrs = {}
      this.productQty = 1
      this.fetchProductAttrs(product)
    },
    async fetchProductAttrs(product) {
      if (product._attrsChecked) {
        if (product.attrs?.length) {
          product.attrs.forEach(a => {
            if (a.values?.length) this.$set(this.selectedAttrs, a.id, a.values[0].id)
          })
        }
        return
      }
      try {
        const res = await shopApi.getProductDetail(this.shopId, product.id)
        const detail = res.data || res
        const apiAttrs = detail.attrs || []
        if (apiAttrs.length) {
          const mapped = apiAttrs.map(a => ({
            id: a.id,
            title: a.title || '',
            values: (a.values || []).map(v => ({ id: v.id, title: v.title || '' })),
          }))
          this.$set(product, 'attrs', mapped)
          mapped.forEach(a => {
            if (a.values?.length) this.$set(this.selectedAttrs, a.id, a.values[0].id)
          })
        }
      } catch (e) { /* ignore */ }
      this.$set(product, '_attrsChecked', true)
    },
    toggleAddon(id) {
      const idx = this.selectedAddons.indexOf(id)
      if (idx > -1) this.selectedAddons.splice(idx, 1)
      else this.selectedAddons.push(id)
    },
    async fetchCart() {
      try {
        const res = await cartApi.getCart(this.orderType, this.shopId)
        const data = res.data || {}
        const isVi = i18n.lang === 'vi'
        this.cartData = data
        this.cartPackFee = Number(data.total_pack_fee) || 0
        this.cartItems = (data.items || []).map(item => {
          const specs = this.extractCartSpecs(item)
          const addons = this.extractCartAddons(item)
          const attrs = this.extractCartAttrs(item)
          return {
            id: item.id,
            productId: item.product_id,
            name: item.product_name || '',
            image: this.imgUrl(item.product_logo) || '',
            specRelIds: item.spec_rel_ids || [],
            addonRelIds: item.addon_rel_ids || [],
            attrValueIds: item.attr_value_ids || [],
            price: this.calcCartItemPrice(item, isVi),
            qty: Number(item.quantity) || 1,
            remark: item.remark || '',
            specs,
            addons,
            attrs,
            specsText: specs.map(s => s.price ? s.name + '(+' + formatMoney(s.price) + ')' : s.name).join(', '),
            addonsText: addons.map(a => a.price ? a.name + '(+' + formatMoney(a.price) + ')' : a.name).join(', '),
            attrsText: attrs.map(a => a.name).join(', '),
            detailText: [
              ...specs.map(s => s.name),
              ...addons.map(a => a.name),
              ...attrs.map(a => a.name)
            ].join(' / '),
          }
        })
      } catch (e) {
        // cart may be empty or auth required
      }
    },
    extractCartSpecs(item) {
      const list = []
      if (item.spec_name && typeof item.spec_name === 'string') {
        // Split by ");" or ")," boundaries between specs, or by ";" / "," otherwise
        let parts = item.spec_name.split(/\)\s*[;,]\s*/)
        // Add back closing paren that was removed during split
        parts = parts.map((p, i) => i < parts.length - 1 ? p + ')' : p)
        // If no ");" or ")," separator found, try plain ";" split
        if (parts.length === 1 && item.spec_name.includes(';')) {
          parts = item.spec_name.split(';')
        }
        parts.forEach(part => {
          const trimmed = part.trim()
          if (!trimmed) return
          const match = trimmed.match(/^(.+?)\(?\+\s*([\d,]+)\)?$/)
          if (match) {
            const name = match[1].trim()
            const price = parseInt(match[2].replace(/[,，\s]/g, '')) || 0
            if (name) list.push({ name, price })
          } else if (trimmed) {
            list.push({ name: trimmed, price: 0 })
          }
        })
      }
      if (!list.length && item.specs && Array.isArray(item.specs)) {
        item.specs.forEach(s => {
          const name = s.title || s.name || s.value || s.spec_name || ''
          if (name && !list.find(l => l.name === name)) {
            list.push({ name, price: parseFloat(s.price || s.spec_price || 0) || 0 })
          }
        })
      }
      if (!list.length && item.spec_rel && Array.isArray(item.spec_rel)) {
        item.spec_rel.forEach(s => {
          const name = s.title || s.name || s.spec_name || ''
          if (name && !list.find(l => l.name === name)) {
            list.push({ name, price: parseFloat(s.price || s.spec_price || 0) || 0 })
          }
        })
      }
      return list
    },
    extractCartAddons(item) {
      const list = []
      // Parse "加牛肉(+20,000); 加蛋(+5,000)" format
      if (item.addon_name) {
        item.addon_name.split(/[;；]/).forEach(part => {
          const trimmed = part.trim()
          if (!trimmed) return
          const match = trimmed.match(/^(.+?)\(?\+\s*([\d,]+)\)?$/)
          if (match) {
            list.push({ name: match[1].trim(), price: parseInt(match[2].replace(/[,，\s]/g, '')) || 0 })
          } else {
            list.push({ name: trimmed, price: 0 })
          }
        })
      }
      if (item.addons && Array.isArray(item.addons)) {
        item.addons.forEach(a => {
          const name = a.title || a.name || a.addon_name || ''
          if (name) {
            const exist = list.find(l => l.name === name)
            if (exist) exist.price = parseFloat(a.price || a.addon_price || 0) || exist.price
            else list.push({ name, price: parseFloat(a.price || a.addon_price || 0) || 0 })
          }
        })
      }
      if (item.addon_rel && Array.isArray(item.addon_rel)) {
        item.addon_rel.forEach(a => {
          const name = a.title || a.name || a.addon_name || ''
          if (name && !list.find(l => l.name === name)) {
            list.push({ name, price: parseFloat(a.price || a.addon_price || 0) || 0 })
          }
        })
      }
      return list
    },
    extractCartAttrs(item) {
      const list = []
      // Parse "甜度:少糖; 温度:常温" format (API returns semicolon-separated)
      if (item.attr_name) {
        item.attr_name.split(/[;；]/).forEach(part => {
          const trimmed = part.trim()
          if (!trimmed) return
          list.push({ name: trimmed })
        })
      }
      if (item.attrs && Array.isArray(item.attrs)) {
        item.attrs.forEach(a => {
          if (a.title && a.value) list.push({ name: a.title + ': ' + a.value })
          else if (a.title || a.name) list.push({ name: a.title || a.name })
        })
      }
      if (item.attr_values && Array.isArray(item.attr_values)) {
        item.attr_values.forEach(v => {
          const group = v.group_name || v.attr_name || v.attr?.title || ''
          const val = v.title || v.value_name || ''
          if (group && val) list.push({ name: group + ': ' + val })
          else if (val) list.push({ name: val })
        })
      }
      return list
    },
    convertPrice(isVi, vndValue, cnyValue) {
      // 优先取 *_vnd（越南盾）；旧数据可能只有 price（CNY 列），兜底取 CNY 值
      const vnd = parseFloat(vndValue)
      if (vnd > 0) return vnd
      const cny = parseFloat(cnyValue)
      return cny > 0 ? cny : 0
    },
    calcCartItemPrice(item, isVi) {
      // 越南盾金额为后端返回的固定值，直接取 unit_price_vnd，不换算
      if (item.unit_price_vnd) return Number(item.unit_price_vnd)
      return Number(item.unit_price) || 0
    },
    async addToCart() {
      if (!this.requireLogin(() => this.addToCart())) return
      if (!this.shop.isOpen) {
        uni.showToast({ title: this.t('public.closedDown'), icon: 'none' })
        return
      }
      const product = this.currentProduct
      if (!product) return
      if (!product.sellable) {
        uni.showToast({ title: product.sellStatusText || this.t('common.unavailable'), icon: 'none' })
        return
      }
      const realSpecs = (product.specs || []).filter(s => !s.isDefault)
      let spec = realSpecs.find(s => s.id === this.selectedSpec)
      if (!spec && realSpecs.length === 1) spec = realSpecs[0]
      if (!spec && product.specs?.length === 1) spec = product.specs[0]
      try {
        await cartApi.addToCart({
          type: this.orderType,
          shop_id: this.shopId,
          product_id: product.id,
          spec_rel_ids: spec ? [spec.id] : [],
          addon_rel_ids: [...this.selectedAddons],
          attr_value_ids: Object.values(this.selectedAttrs),
          quantity: this.productQty,
          remark: '',
        })
        await this.fetchCart()
        this.currentProduct = null
        uni.showToast({ title: this.t('shop.addToCart'), icon: 'success', duration: 800 })
      } catch (e) {
        // Handle cross-shop conflict
        if (e.code === 0 && e.data && e.data.conflict_shop_id) {
          const conflictShopId = e.data.conflict_shop_id
          uni.showModal({
            title: this.t('common.confirm'),
            content: (e.msg || '') + '\n' + this.t('shop.clearCartFirst'),
            confirmText: this.t('common.confirm'),
            cancelText: this.t('common.cancel'),
            success: (modalRes) => {
              if (modalRes.confirm) {
                cartApi.clearCart(this.orderType, conflictShopId).then(() => {
                  this.addToCart()
                }).catch(() => {})
              }
            },
          })
          this.currentProduct = null
          return
        }
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    async increaseCart(idx) {
      const item = this.cartItems[idx]
      const newQty = item.qty + 1
      try {
        await cartApi.updateCartItem(item.id, { quantity: newQty })
        await this.fetchCart()
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    async decreaseCart(idx) {
      const item = this.cartItems[idx]
      try {
        if (item.qty > 1) {
          await cartApi.updateCartItem(item.id, { quantity: item.qty - 1 })
        } else {
          await cartApi.removeCartItem(item.id)
        }
        await this.fetchCart()
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    async clearCart() {
      try {
        await cartApi.clearCart(this.orderType, this.shopId)
        this.cartItems = []
        this.cartData = { items: [], total_amount: 0, total_quantity: 0 }
        this.cartPackFee = 0
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    getCartQty(productId) {
      return this.cartItems
        .filter(item => item.productId === productId)
        .reduce((sum, item) => sum + item.qty, 0)
    },
    async quickRemove(product) {
      const items = this.cartItems.filter(item => item.productId === product.id)
      if (!items.length) return
      const target = items[0]
      try {
        if (target.qty > 1) {
          await cartApi.updateCartItem(target.id, { quantity: target.qty - 1 })
        } else {
          await cartApi.removeCartItem(target.id)
        }
        await this.fetchCart()
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    cartCateCount(cateId) {
      return 0
    },
    selectCate(idx) {
      this.activeCate = idx
      const cate = this.categories[idx]
      if (!cate) return
      // 先清空再赋值，保证重复点击同一分类也能重新触发 scroll-into-view
      this.programmaticScrolling = true
      this.scrollToCate = ''
      this.$nextTick(() => {
        this.scrollToCate = 'cate-' + cate.id
        setTimeout(() => { this.programmaticScrolling = false }, 500)
      })
    },
    measureCateOffsets() {
      uni.createSelectorQuery()
        .select('.product-list').boundingClientRect()
        .selectAll('.cate-anchor').boundingClientRect()
        .exec((res) => {
          if (!res || !res[0] || !res[1] || !res[1].length) return
          const listTop = res[0].top
          this.cateOffsets = res[1].map(a => a.top - listTop)
        })
    },
    onProductScroll(e) {
      if (this.programmaticScrolling) return
      const top = (e && e.detail && e.detail.scrollTop) || 0
      if (!this.cateOffsets.length) return
      let active = 0
      for (let i = 0; i < this.cateOffsets.length; i++) {
        if (top >= this.cateOffsets[i] - 20) active = i
      }
      this.activeCate = active
    },
    callPhone(phone) {
      uni.makePhoneCall({ phoneNumber: phone })
    },
    contactShop() {
      this.showPhones = false
      uni.navigateTo({ url: '/pages/message/chat?peer=' + encodeURIComponent('shop:' + this.shopId) + '&name=' + encodeURIComponent(this.shop.name || '') })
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
    goBackHome() {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        uni.navigateBack()
      } else {
        uni.reLaunch({ url: '/pages/public/index' })
      }
    },
    goCheckout() {
      if (!this.requireLogin(() => this.goCheckout())) return
      if (this.cartTotal < this.shop.minAmount || !this.cartTotalCount) return
      uni.navigateTo({ url: `/pages/order/checkout?shop_id=${this.shopId}&type=${this.orderType}` })
    },
    goReviews() {
      uni.navigateTo({ url: `/pages/shop/reviews?shop_id=${this.shopId}` })
    },
  },
}
</script>

<style lang="scss" scoped>
// ===== 颜色变量 =====
$green: #00A651;
$green-light: #f0fdf4;
$red: #ff4d4f;
$yellow: #faad14;
$yellow-light: #fff7e6;
$text-primary: #1a1a1a;
$text-secondary: #666;
$text-hint: #999;
$text-placeholder: #bbb;
$border: #f0f0f0;
$bg-page: #f5f5f5;
$bg-sidebar: #f8f8f8;
$radius-sm: 8rpx;
$radius-md: 12rpx;
$radius-lg: 16rpx;
$shadow-card: 0 2rpx 16rpx rgba(0,0,0,0.05);
$shadow-bar: 0 -4rpx 20rpx rgba(0,0,0,0.06);

.shop-page { background: $bg-page; min-height: 100vh; }

// ===== 店内商品搜索 =====
.product-search-bar {
  padding: 16rpx 24rpx;
  background: #fff;
  border-top: 1rpx solid $border;
}
.product-search-input {
  height: 72rpx;
  background: #f2f3f5;
  border-radius: 36rpx;
  padding: 0 24rpx;
}
.product-search-icon { margin-right: 12rpx; font-size: 28rpx; }
.product-search-field { flex: 1; font-size: 28rpx; height: 72rpx; }
.product-search-clear { color: $text-placeholder; font-size: 32rpx; padding: 10rpx; }
.search-result-list {
  background: #fff;
  padding: 8rpx 30rpx 30rpx;
  min-height: 300rpx;
}
.search-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 120rpx;
}
.search-empty-icon { font-size: 72rpx; margin-bottom: 20rpx; }
.search-empty-text { font-size: 28rpx; color: $text-hint; }

// ===== 店铺头部 =====
.shop-cover { position: relative; padding-top: var(--status-bar-height); }
.cover-img { width: 100%; display: block; }
.cover-mask {
  position: absolute; bottom: 0; left: 0; right: 0; height: 140rpx;
  background: linear-gradient(transparent, rgba(0,0,0,0.45));
}
.shop-back {
  position: absolute; top: calc(20rpx + var(--status-bar-height)); left: 20rpx;
  width: 56rpx; height: 56rpx; border-radius: 50%;
  background: rgba(0,0,0,0.35); color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 32rpx; z-index: 2;
}
.shop-lang { position: absolute; top: calc(20rpx + var(--status-bar-height)); right: 20rpx; z-index: 2; }
.shop-info { display: flex; align-items: center; padding: 0 30rpx 20rpx; margin-top: -44rpx; position: relative; z-index: 1; }
.shop-logo { width: 120rpx; height: 120rpx; border-radius: $radius-lg; border: 4rpx solid #fff; flex-shrink: 0; box-shadow: 0 4rpx 12rpx rgba(0,0,0,0.1); }
.shop-name { color: #fff; text-shadow: 0 2rpx 8rpx rgba(0,0,0,0.35); font-size: 36rpx; }
.rating-num { color: #faad14; font-size: 24rpx; font-weight: 600; margin-left: 8rpx; }
.rating-entry { flex-shrink: 0; }
.verified-badge { margin-left: 12rpx; padding: 2rpx 10rpx; font-size: 20rpx; color: #00A651; background: #fff; border-radius: 8rpx; font-weight: 600; flex-shrink: 0; }

// ===== 店铺信息卡片 =====
.shop-info-card {
  margin: 0 30rpx 20rpx;
  background: #fff;
  border-radius: $radius-lg;
  box-shadow: $shadow-card;
}
.info-header {
  padding: 20rpx 24rpx 0;
  font-size: 26rpx;
}
.status-dot {
  width: 12rpx; height: 12rpx;
  border-radius: 50%;
  margin-right: 10rpx;
  flex-shrink: 0;
}
.dot-open { background: $green; }
.dot-closed { background: $red; }

.announce-bar {
  margin: 14rpx 24rpx;
  padding: 12rpx 16rpx;
  background: $yellow-light;
  border-radius: $radius-sm;
}
.announce-icon { margin-right: 8rpx; font-size: 22rpx; }
.announce-text { color: $yellow; font-size: 24rpx; }

.info-body { padding: 0 24rpx; }
.info-row {
  padding: 16rpx 0;
  font-size: 26rpx;
  color: $text-primary;
}
.info-row + .info-row { border-top: 1rpx solid $border; }
.info-icon { width: 44rpx; font-size: 28rpx; flex-shrink: 0; }

.phone-entry {
  position: relative;
  display: flex;
  align-items: center;
  color: $text-secondary;
}
.expand-arrow {
  font-size: 22rpx;
  color: $text-placeholder;
  transition: transform 0.2s;
  line-height: 1;
}
.expand-arrow.expanded { transform: rotate(180deg); }

.phone-popup {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 12rpx;
  background: #fff;
  border-radius: $radius-md;
  box-shadow: 0 8rpx 32rpx rgba(0,0,0,0.15);
  padding: 8rpx;
  min-width: 260rpx;
  z-index: 100;
}
.phone-popup-item {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 14rpx 20rpx;
  border-radius: $radius-sm;
  font-size: 28rpx;
}
.phone-popup-item:active { background: $bg-sidebar; }
.popup-phone-num { font-weight: 600; color: $text-primary; }
.popup-call-icon { font-size: 28rpx; flex-shrink: 0; }

.popup-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  z-index: 99;
}

// ===== 商品区 =====
.product-body { display: flex; }
.cate-sidebar { width: 180rpx; background: $bg-sidebar; }
.cate-item {
  padding: 28rpx 16rpx;
  font-size: 26rpx;
  color: $text-secondary;
  position: relative;
  text-align: center;
  transition: all 0.2s;
}
.cate-item.active {
  background: #fff;
  color: $green;
  font-weight: 700;
}
.cate-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 5rpx;
  height: 28rpx;
  background: $green;
  border-radius: 0 3rpx 3rpx 0;
}
.cate-count {
  position: absolute;
  top: 16rpx;
  right: 8rpx;
  min-width: 30rpx;
  height: 30rpx;
  background: $red;
  color: #fff;
  font-size: 20rpx;
  border-radius: 15rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 6rpx;
  font-weight: 600;
}

.product-list { flex: 1; background: #fff; padding: 0 24rpx; }
.cate-title {
  font-size: 26rpx;
  font-weight: 700;
  color: $text-primary;
  padding: 24rpx 0 16rpx;
}
.product-card {
  display: flex;
  padding: 20rpx 0;
  border-bottom: 1rpx solid $border;
}
.product-card:last-child { border-bottom: none; }
.product-img { width: 160rpx; height: 160rpx; border-radius: $radius-md; flex-shrink: 0; }
.product-info { min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
.product-name {
  max-width: 100%;
  font-size: 28rpx;
  font-weight: 600;
  color: $text-primary;
  line-height: 1.35;
}
.product-tags { flex-wrap: wrap; gap: 6rpx; }
.product-tag {
  padding: 2rpx 10rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  color: $green;
  background: $green-light;
  border: 1rpx solid rgba(0,166,81,0.12);
  flex-shrink: 0;
}
.product-desc {
  max-width: 100%;
  color: $text-hint;
  font-size: 24rpx;
}
.product-db-tag {
  padding: 2rpx 8rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  color: $text-hint;
  background: $bg-sidebar;
  flex-shrink: 0;
}

.add-btn {
  width: 44rpx; height: 44rpx;
  background: $green;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2rpx 8rpx rgba(0,166,81,0.3);
  transition: transform 0.15s;
}
.add-btn:active { transform: scale(0.92); }
.add-btn text { color: #fff; font-size: 36rpx; line-height: 1; font-weight: 300; }
.add-btn-disabled { background: #e0e0e0; box-shadow: none; }
.add-btn-disabled:active { transform: none; }
.add-btn-disabled text { color: #b8b8b8; }

.stepper { gap: 0; }
.stepper-btn {
  width: 44rpx; height: 44rpx;
  border-radius: 50%;
  border: 2rpx solid $green;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  color: $green;
  font-weight: 600;
  transition: all 0.15s;
}
.stepper-btn:active { background: $green-light; }
.stepper-disabled { border-color: #d5d5d5; color: #d5d5d5; }
.stepper-num {
  min-width: 48rpx;
  text-align: center;
  font-size: 28rpx;
  font-weight: 700;
  color: $text-primary;
}

// ===== 购物车栏 =====
.cart-bar {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  background: #fff;
  display: flex;
  align-items: center;
  padding: 14rpx 30rpx;
  box-shadow: $shadow-bar;
  z-index: 2001;
}
.cart-left { flex: 1; }
.cart-icon-wrap { position: relative; }
.cart-icon {
  font-size: 44rpx;
  transition: transform 0.15s;
}
.cart-left:active .cart-icon { transform: scale(0.9); }
.cart-badge {
  position: absolute;
  top: -8rpx; right: -10rpx;
  min-width: 32rpx; height: 32rpx;
  background: $red;
  color: #fff;
  font-size: 20rpx;
  font-weight: 600;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 6rpx;
  box-shadow: 0 2rpx 6rpx rgba(255,77,79,0.3);
}

.close-bar {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  background: $bg-sidebar;
  text-align: center;
  padding: 24rpx;
  color: $text-secondary;
  font-size: 28rpx;
}

// ===== 弹窗 =====
.modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5);
  z-index: 2000;
  display: flex;
  align-items: flex-end;
}
.product-modal {
  width: 100%;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.modal-header {
  padding: 30rpx;
  border-bottom: 1rpx solid $border;
  position: relative;
  flex-shrink: 0;
}
.modal-img { width: 160rpx; height: 160rpx; border-radius: $radius-md; flex-shrink: 0; }
.modal-close {
  position: absolute; top: 16rpx; right: 16rpx;
  font-size: 32rpx; color: $text-hint; padding: 10rpx;
  width: 48rpx; height: 48rpx;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
}
.modal-close:active { background: $bg-sidebar; }
.modal-body { flex: 1; padding: 20rpx 30rpx; max-height: 400rpx; min-height: 0; }
.option-group { margin-bottom: 24rpx; }
.option-label {
  font-size: 26rpx;
  color: $text-secondary;
  margin-bottom: 12rpx;
  display: block;
}
.option-list { gap: 14rpx; }
.option-tag {
  padding: 10rpx 22rpx;
  background: $bg-sidebar;
  border-radius: $radius-sm;
  font-size: 26rpx;
  color: $text-secondary;
  border: 2rpx solid transparent;
  transition: all 0.15s;
}
.option-tag.active {
  background: $green-light;
  color: $green;
  border-color: $green;
}
.modal-footer {
  padding: 20rpx 30rpx;
  border-top: 1rpx solid $border;
  flex-shrink: 0;
}

.quantity-ctrl { gap: 0; }
.qty-btn {
  width: 52rpx; height: 52rpx;
  border-radius: 50%;
  border: 2rpx solid #ddd;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  color: $text-secondary;
  transition: all 0.15s;
}
.qty-btn:active { border-color: $green; color: $green; }
.qty-num { width: 72rpx; text-align: center; font-size: 30rpx; font-weight: 700; color: $text-primary; }

.btn-disabled-modal {
  padding: 16rpx 40rpx;
  border-radius: 40rpx;
  font-size: 28rpx;
  font-weight: 600;
  background: #f0f0f0;
  color: #999;
}

.cart-modal {
  width: 100%;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  padding: 30rpx 30rpx calc(30rpx + 120rpx + env(safe-area-inset-bottom));
  max-height: 70vh;
  display: flex;
  flex-direction: column;
}
.cart-list { flex: 1; max-height: 500rpx; }

.cart-item-tag-row { padding-left: 0; }
.cart-item-tag-label {
  font-size: 24rpx;
  color: $text-hint;
  margin-right: 8rpx;
  flex-shrink: 0;
}
.cart-price-extra { color: $yellow; font-size: 22rpx; margin-left: 2rpx; }

/* 门店资质 */
.qual-arrow { color: #ccc; font-size: 28rpx; }

</style>
