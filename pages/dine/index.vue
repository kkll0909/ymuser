<template>
  <view class="dine-page">
    <!-- 堂食未开通 -->
    <view v-if="notEnabled" class="not-enabled-mask">
      <view class="not-enabled-card">
        <text class="not-enabled-icon">🚫</text>
        <text class="not-enabled-title">{{ t('dine.notEnabled') }}</text>
        <view class="btn btn-primary not-enabled-btn" @click="goBack">{{ t('common.back') }}</view>
      </view>
    </view>

    <!-- 桌位信息 -->
    <view class="table-header">
      <lang-switch class="table-lang" />
      <view class="table-badge">
        <text class="table-no">{{ t('dine.tableNo') }} {{ table.table_no }}</text>
        <text class="table-status-tag" :class="table.status === 0 ? 'free' : 'busy'">
          {{ table.status === 0 ? t('dine.free') : t('dine.busy') }}
        </text>
      </view>
      <view class="diner-row flex-between mt-20">
        <text>{{ t('dine.dinerCount') }}</text>
        <view class="diner-picker flex align-center">
          <view class="diner-btn" @click="eaterNum > 1 && eaterNum--">−</view>
          <text class="diner-num">{{ eaterNum }}</text>
          <view class="diner-btn" @click="eaterNum < 10 && eaterNum++">+</view>
        </view>
      </view>
      <!-- 多人协同提示 -->
      <view class="collab-bar flex align-center mt-20">
        <text>👥</text>
        <text class="ml-10">{{ t('dine.collabHint') }}</text>
        <text v-if="tableCartCount" class="ml-20 text-sm text-primary text-bold">
          {{ t('dine.tableCart') }}: {{ tableCartCount }}{{ t('dine.itemUnit') }}
        </text>
      </view>
    </view>

    <!-- 服务栏 -->
    <view class="service-bar">
      <view class="flex-between align-center">
        <text class="text-bold shop-name">{{ shop.shop_name || '河内老字号Pho' }}</text>
      </view>
      <view class="service-actions flex">
        <view class="service-btn service-btn-order" @click="showTableOrder = true">
          <text class="service-btn-icon">📋</text>
          <text class="service-btn-label">{{ t('dine.viewOrdered') }}</text>
        </view>
        <view class="service-btn service-btn-call" :class="{ disabled: callCooldown || callStatus === 'pending' }" @click="callService">
          <text class="service-btn-icon">🛎</text>
          <text class="service-btn-label">{{ callLabel }}</text>
        </view>
      </view>
    </view>

    <!-- 右下角悬浮按钮 -->
    <view class="dine-fab">
      <view class="dine-fab-item" @click="goOrders">
        <text class="dine-fab-icon">📦</text>
        <text class="dine-fab-label">{{ t('tabbar.orders') }}</text>
      </view>
      <view class="dine-fab-item" @click="goMine">
        <text class="dine-fab-icon">👤</text>
        <text class="dine-fab-label">{{ t('tabbar.mine') }}</text>
      </view>
    </view>

    <!-- 商品区：左分类右商品 -->
    <view class="product-body">
      <scroll-view class="cate-sidebar" scroll-y>
        <view
          v-for="(cate, idx) in categories"
          :key="cate.id"
          class="cate-item"
          :class="{ active: activeCate === idx }"
          @click="selectCate(idx)"
        >
          <text class="ellipsis">{{ cate.name }}</text>
        </view>
      </scroll-view>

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
            :class="{ 'product-sold-out': !product.sellable }"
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
                  <text class="text-primary text-bold text-lg" :class="{ 'text-disabled': !product.sellable }">
                    {{ formatMoney(product.price) }}
                  </text>
                  <text v-if="product.maxPrice" class="text-sm text-secondary ml-10">
                    ~ {{ formatMoney(product.maxPrice) }}
                  </text>
                </view>
                <view v-if="product.sellable" class="add-btn" :class="{ 'add-btn-disabled': !shop.is_open }" @click.stop="quickAdd(product)">
                  <text>+</text>
                </view>
                <text v-else class="sell-status-text">{{ product.sellStatusText }}</text>
              </view>
              <view class="flex align-center mt-10" style="gap: 12rpx;">
                <text v-if="product.totalStock > 0 && product.totalStock <= 20" class="stock-tag-low">{{ t('shop.stock') }}{{ product.totalStock }}</text>
                <text v-for="tag in product.dbTags" :key="tag" class="product-db-tag">{{ tag }}</text>
              </view>
            </view>
          </view>
        </view>
        <view class="text-center p-30 text-secondary text-sm">{{ t('common.noMore') }}</view>
      </scroll-view>
    </view>

    <!-- 底部购物车栏 -->
    <view class="cart-bar safe-bottom" v-if="shop.is_open">
      <view class="cart-left flex align-center" @click="showCart = true">
        <view class="cart-icon-wrap">
          <text class="cart-icon">🛒</text>
          <view v-if="cartTotalCount" class="cart-badge">{{ cartTotalCount }}</view>
        </view>
        <view class="ml-20">
          <text v-if="!cartTotalCount" class="text-hint">{{ t('shop.empty') }}</text>
          <template v-else>
            <text class="text-bold text-lg">{{ formatMoney(cartTotal + cartPackFee) }}</text>
            <text class="text-sm text-secondary ml-10">{{ cartTotalCount }}{{ t('dine.itemUnit') }}</text>
          </template>
        </view>
      </view>
      <view class="btn btn-primary" :class="{ 'btn-disabled': !cartTotalCount }" @click="showCart = true">
        {{ t('dine.submitOrder') }}
      </view>
    </view>

    <!-- 打烊提示 -->
    <view v-if="!shop.is_open" class="close-bar safe-bottom">
      <text class="text-secondary">{{ closeBarText }}</text>
    </view>

    <!-- 商品详情弹窗（同私域） -->
    <view v-if="currentProduct" class="modal-mask" @click="currentProduct = null">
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
          <view v-if="currentProduct.sellable" class="btn btn-primary" :class="{ 'btn-disabled': !shop.is_open }" @click="addToCart">{{ t('shop.addToCart') }}</view>
          <view v-else class="btn btn-disabled-modal">{{ currentProduct.sellStatusText }}</view>
        </view>
      </view>
    </view>

    <!-- 购物车弹窗 -->
    <view v-if="showCart" class="modal-mask" @click="showCart = false">
      <view class="cart-modal" @click.stop>
        <view class="flex-between mb-30">
          <text class="text-lg text-bold">{{ t('dine.yourCart') }}</text>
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
                <view class="qty-btn" :class="{ 'qty-disabled': !shop.is_open }" @click="increaseCart(idx)">+</view>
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
          <view class="btn btn-primary mt-20" :class="{ disabled: !cartTotalCount }" @click="submitOrder">
            {{ t('dine.submitOrder') }}
          </view>
        </view>
      </view>
    </view>

    <!-- 已点菜品弹窗 -->
    <view v-if="showTableOrder" class="modal-mask" @click="showTableOrder = false">
      <view class="cart-modal" @click.stop>
        <view class="flex-between mb-30">
          <text class="text-lg text-bold">{{ t('dine.tableOrderTitle') }}</text>
          <text class="text-sm text-secondary">{{ table.table_no }} · {{ eaterNum }}人</text>
        </view>
        <scroll-view class="cart-list" scroll-y>
          <view v-if="!tableOrders.length" class="text-center p-30 text-secondary">{{ t('dine.noOrderedYet') }}</view>
          <view v-for="(item, idx) in tableOrders" :key="idx" class="cart-item flex-between mb-20">
            <view class="flex-1">
              <text class="text-bold">{{ item.name }}</text>
              <view class="text-sm text-secondary mt-10">
                <text v-if="item.specName">{{ item.specName }} </text>
                <text v-if="item.addonNames">{{ item.addonNames }}</text>
              </view>
            </view>
            <view class="flex align-center">
              <text class="text-bold mr-20">x{{ item.qty }}</text>
              <text class="text-primary text-bold">{{ formatMoney(item.price * item.qty) }}</text>
            </view>
          </view>
        </scroll-view>
        <view v-if="tableOrders.length" class="flex-between align-center mt-20 pt-20" style="border-top: 1rpx solid #eee;">
          <view>
            <text class="text-bold">{{ t('common.total') }} </text>
            <text class="text-primary text-bold text-lg">{{ formatMoney(tableOrderTotal) }}</text>
          </view>
          <view v-if="!tablePaid" class="btn btn-primary" @click="goPayTable">{{ t('order.settle') }}</view>
          <text v-else class="text-sm text-success">{{ t('dine.paid') }}</text>
        </view>
      </view>
    </view>
  </view>

  <!-- 底部支付弹窗 -->
  <pay-sheet
    v-if="paySheetVisible"
    :order-id="payOrderId"
    :amount="payAmount"
    :settle="settleMode"
    @close="onPaySheetClose"
  />

  <!-- 登录/注册弹窗 -->
  <login-sheet
    v-if="loginVisible"
    @close="loginVisible = false"
    @success="onLoginSuccess"
  />
</template>

<script>
import { i18n, $t, formatMoney } from '@/utils/i18n.js'
import LangSwitch from '@/components/lang-switch.vue'
import PaySheet from '@/components/pay-sheet.vue'
import LoginSheet from '@/components/login-sheet.vue'
import { tableApi, shopApi, orderApi, cartApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'
import { mapOrderItem } from '@/utils/order.js'
import storage from '@/utils/storage.js'

export default {
  components: { LangSwitch, PaySheet, LoginSheet },
  data() {
    return {
      tableId: 0,
      eaterNum: 1,
      paySheetVisible: false,
      payOrderId: 0,
      payAmount: 0,
      settleMode: false,
      activeCate: 0,
      scrollToCate: '',
      cateOffsets: [],
      programmaticScrolling: false,
      tablePaid: false,
      callStatus: 'none',
      callCooldown: false,
      callCheckTimer: null,
      showTableOrder: false,
      tableOrders: [],
      currentProduct: null,
      selectedSpec: 0,
      selectedAddons: [],
      selectedAttrs: {},
      productQty: 1,
      showCart: false,
      cartItems: [],
      cartData: { items: [], total_amount: 0, total_quantity: 0 },
      cartPackFee: 0,
      table: { id: 0, table_no: '', status: 0, pay_type: 2, shop_id: 0 },
      currentOrderId: 0,
      shop: { id: 0, shop_name: '', is_open: 1, timeMode: 0, openTime: '', closeTime: '', openHoursText: '' },
      categories: [],
      loading: true,
      error: false,
      notEnabled: false,
      loginVisible: false,
      pendingAction: null,
    }
  },
  computed: {
    lang() { return i18n.lang },
    cartTotal() {
      return this.cartData.total_amount || this.cartItems.reduce((sum, item) => sum + item.price * item.qty, 0)
    },
    cartTotalCount() {
      return this.cartData.total_quantity || this.cartItems.reduce((sum, item) => sum + item.qty, 0)
    },
    callLabel() {
      if (this.callStatus === 'pending') return this.t('dine.callPending')
      if (this.callCooldown) return this.t('dine.called')
      return this.t('dine.callService')
    },
    tableCartCount() { return this.tableOrders.reduce((s, i) => s + i.qty, 0) },
    tableOrderTotal() { return this.tableOrders.reduce((s, i) => s + i.price * i.qty, 0) },
    specGroupLabel() {
      if (!this.currentProduct || !this.currentProduct.specs?.length) return ''
      const names = [...new Set(this.currentProduct.specs.map(s => s.groupName).filter(Boolean))]
      return names.length === 1 ? names[0] : ''
    },
    selectedPrice() {
      if (!this.currentProduct) return 0
      let p = 0
      const spec = this.currentProduct.specs?.find(s => s.id === this.selectedSpec)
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
    this.tableId = parseInt(options.table_id) || 1
    // 堂食为私域入口，记录为空（私域）
    const app = getApp()
    if (app && app.globalData) app.globalData.shopEntryType = ''
    this.fetchData()
    this.fetchCart()
    this.checkCallStatus()
  },
  onUnload() {
    this._stopCallCheck()
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,
    imgUrl,

    selectCate(idx) {
      this.activeCate = idx
      const cate = this.categories[idx]
      if (!cate) return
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

    goBack() {
      uni.navigateBack({
        fail: () => uni.switchTab({ url: '/pages/public/index' }),
      })
    },

    mapTableOrderItem(item) {
      const isVi = i18n.lang === 'vi'
      const localized = mapOrderItem(item, isVi)
      return {
        name: localized.name,
        specName: localized.spec,
        addonNames: localized.addons,
        qty: Number(item.quantity) || Number(item.qty) || 1,
        price: parseFloat(item.price_vnd || item.price) || 0,
      }
    },

    async loadTableOrderItems(orderId) {
      try {
        const res = await orderApi.getOrderDetail(orderId)
        const items = (res && res.data && res.data.items) || []
        this.tableOrders = (Array.isArray(items) ? items : []).map(i => this.mapTableOrderItem(i))
      } catch (e) {
        this.tableOrders = []
      }
    },

    async fetchData() {
      this.loading = true
      this.error = false
      this.notEnabled = false
      try {
        const tableRes = await tableApi.getTable(this.tableId)
        const tableData = (tableRes.data && tableRes.data.table) ? tableRes.data.table : (tableRes.data || {})
        this.table = {
          id: tableData.id || this.tableId,
          table_no: tableData.table_no || '',
          status: tableData.status || 0,
          pay_type: tableData.pay_type || 2,
          shop_id: tableData.shop_id || 0,
          menu_mode: tableData.menu_mode || 1,
        }
        // 桌位当前订单（先吃后付结算用）
        const curOrder = tableRes.data && tableRes.data.current_order
        this.currentOrderId = curOrder ? (typeof curOrder === 'object' ? curOrder.id : curOrder) : 0
        // 本桌已点（共享桌当前订单明细）
        if (curOrder && typeof curOrder === 'object' && Array.isArray(curOrder.items)) {
          this.tableOrders = curOrder.items.map(i => this.mapTableOrderItem(i))
        } else if (this.currentOrderId) {
          this.loadTableOrderItems(this.currentOrderId)
        } else {
          this.tableOrders = []
        }
        // Use shop from table response if available
        const tableShop = tableRes.data && tableRes.data.shop ? tableRes.data.shop : null
        const shopId = tableShop ? tableShop.id : (this.table.shop_id || 2)

        // Use getShopHome for richer data: specs include goods_spec_rel.id
        const homeRes = await shopApi.getShopHome(shopId, { type: 2, limit: 100 })
        const data = homeRes.data || {}

        // Shop info
        const apiShop = data.shop || {}
        this.shop = {
          id: shopId,
          shop_name: apiShop.shop_name || '',
          logo: this.imgUrl(apiShop.logo) || '',
          is_open: apiShop.is_open == null ? (apiShop.is_enabled !== 0) : (apiShop.is_open === 1 || apiShop.is_open === true),
          timeMode: apiShop.time_mode == null ? (apiShop.open_time ? 1 : 0) : Number(apiShop.time_mode),
          openTime: apiShop.open_time || '',
          closeTime: apiShop.close_time || '',
          openHoursText: apiShop.open_hours_text || '',
        }

        // Categories & Products
        const cats = Array.isArray(data.categories) ? data.categories : []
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
        const msg = (e && e.msg) || ''
        if (/未开通|暂不可用|not available|unavailable|không khả dụng/i.test(msg)) {
          this.notEnabled = true
        } else {
          this.error = true
        }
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
          price: parseFloat(s.price_vnd || s.price || 0),
          stock: Number(s.stock) || 0,
        }
      })
      const addons = (apiProduct.addons || []).map((a, idx) => ({
        id: a.id || a.addon_id || `a${idx}`,
        name: a.addon_name || '',
        price: parseFloat(a.addon?.price_vnd || a.addon_price || a.addon?.price || a.price || 0),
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

    async fetchCart() {
      try {
        const res = await cartApi.getCart(3, this.shop.id, this.table.id)
        const data = res.data || {}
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
            price: Number(item.unit_price) || 0,
            qty: Number(item.quantity) || 1,
            remark: item.remark || '',
            specs,
            addons,
            attrs,
          }
        })
      } catch (e) {
        // cart may be empty
      }
    },
    extractCartSpecs(item) {
      const list = []
      if (item.spec_name && typeof item.spec_name === 'string') {
        let parts = item.spec_name.split(/\)\s*[;,]\s*/)
        parts = parts.map((p, i) => i < parts.length - 1 ? p + ')' : p)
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
    async quickAdd(product) {
      if (!this.requireLogin(() => this.quickAdd(product))) return
      if (!this.shop.is_open) {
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
      try {
        await cartApi.addToCart({
          type: 3,
          shop_id: this.shop.id,
          table_id: this.table.id,
          product_id: product.id,
          spec_rel_ids: specRelIds,
          addon_rel_ids: [],
          attr_value_ids: [],
          quantity: 1,
        })
        await this.fetchCart()
        uni.showToast({ title: this.t('shop.addToCart'), icon: 'success', duration: 800 })
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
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
        if (product.attrs && product.attrs.length) {
          product.attrs.forEach(a => {
            if (a.values?.length) this.$set(this.selectedAttrs, a.id, a.values[0].id)
          })
        }
        return
      }
      try {
        const res = await shopApi.getProductDetail(this.shop.id, product.id)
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
    async addToCart() {
      if (!this.requireLogin(() => this.addToCart())) return
      if (!this.shop.is_open) {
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
          type: 3,
          shop_id: this.shop.id,
          table_id: this.table.id,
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
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    async increaseCart(idx) {
      if (!this.shop.is_open) {
        uni.showToast({ title: this.t('public.closedDown'), icon: 'none' })
        return
      }
      const item = this.cartItems[idx]
      try {
        await cartApi.updateCartItem(item.id, { quantity: item.qty + 1 })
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
        await cartApi.clearCart(3, this.shop.id, this.table.id)
        this.cartItems = []
        this.cartData = { items: [], total_amount: 0, total_quantity: 0 }
        this.cartPackFee = 0
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    async callService() {
      if (!this.table.id) return
      if (this.callStatus === 'pending') {
        uni.showToast({ title: this.t('dine.callPending'), icon: 'none' })
        return
      }
      try {
        await tableApi.callWaiter(this.table.id)
        this.callStatus = 'pending'
        this.callCooldown = true
        uni.showToast({ title: this.t('dine.callServiceDone'), icon: 'success' })
        // 3 分钟后恢复按钮
        setTimeout(() => { this.callCooldown = false }, 180000)
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    _startCallCheck() {
      this._stopCallCheck()
      this.callCheckTimer = setInterval(() => {
        this.checkCallStatus()
      }, 10000)
    },
    _stopCallCheck() {
      if (this.callCheckTimer) {
        clearInterval(this.callCheckTimer)
        this.callCheckTimer = null
      }
    },
    async checkCallStatus() {
      if (!this.table.id) return
      try {
        const res = await tableApi.getCallStatus(this.table.id)
        const data = res.data || {}
        const oldStatus = this.callStatus
        this.callStatus = data.status || 'none'
        if (this.callStatus !== 'pending') {
          this.callCooldown = false
          this._stopCallCheck()
        } else if (this.callStatus === 'pending' && !this.callCheckTimer) {
          this._startCallCheck()
        }
        if (oldStatus === 'pending' && this.callStatus === 'responded') {
          uni.showToast({ title: this.t('dine.callResponded'), icon: 'success' })
        }
      } catch (e) {}
    },
    goOrders() { uni.navigateTo({ url: '/pages/order/list?shop_id=' + this.shop.id + '&type=3' }) },
    goMine() { uni.navigateTo({ url: '/pages/mine/index' }) },
    submitOrder() {
      if (!this.requireLogin(() => this.submitOrder())) return
      if (!this.cartTotalCount) return
      this.showCart = false
      uni.navigateTo({
        url: `/pages/order/checkout?type=3&shop_id=${this.shop.id}&table_id=${this.table.id}&table_no=${this.table.table_no}&eater_num=${this.eaterNum}`,
      })
    },
    goPayTable() {
      if (this.currentOrderId) {
        this.showTableOrder = false
        this.settleMode = true
        this.payOrderId = this.currentOrderId
        this.payAmount = this.tableOrderTotal || 0
        this.paySheetVisible = true
      } else {
        uni.showToast({ title: this.t('dine.noOrderedYet'), icon: 'none' })
      }
    },

    onPaySheetClose() {
      this.paySheetVisible = false
      this.payOrderId = 0
      this.payAmount = 0
      this.settleMode = false
      this.fetchData()
    },
  },
}
</script>

<style lang="scss" scoped>
.dine-page { background: #f5f5f5; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }

/* 桌位头部 */
.table-header {
  background: linear-gradient(135deg, #00A651, #33CC7A);
  padding: 30rpx;
  padding-top: calc(30rpx + var(--status-bar-height));
  color: #fff;
}
.table-lang { position: absolute; top: calc(20rpx + var(--status-bar-height)); right: 30rpx; z-index: 2; }
.table-badge { display: flex; align-items: center; gap: 16rpx; }
.table-no { font-size: 40rpx; font-weight: 800; }
.table-status-tag {
  padding: 4rpx 20rpx;
  border-radius: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
}
.table-status-tag.free { background: rgba(255,255,255,0.3); color: #fff; }
.table-status-tag.busy { background: rgba(255,77,79,0.3); color: #fff; }

.diner-row { color: rgba(255,255,255,0.9); }
.diner-picker { display: flex; align-items: center; gap: 0; }
.diner-btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  background: rgba(255,255,255,0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  color: #fff;
}
.diner-num { width: 80rpx; text-align: center; font-size: 32rpx; font-weight: 700; }

.collab-bar {
  background: rgba(255,255,255,0.15);
  border-radius: 10rpx;
  padding: 16rpx 20rpx;
  color: rgba(255,255,255,0.9);
}

/* 服务栏 */
.service-bar {
  background: #fff;
  padding: 24rpx 30rpx 20rpx;
  border-bottom: 1rpx solid #eee;
}
.shop-name {
  font-size: 28rpx;
}
.service-actions {
  margin-top: 20rpx;
  gap: 20rpx;
}
.service-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 20rpx 0;
  border-radius: 16rpx;
  font-size: 26rpx;
  font-weight: 600;
  transition: all 0.2s;
}
.service-btn-order {
  background: #f5f5f5;
  color: #333;
}
.service-btn-call {
  background: linear-gradient(135deg, #FF6B35, #FF8C5A);
  color: #fff;
  box-shadow: 0 4rpx 16rpx rgba(255,107,53,0.3);
}
.service-btn-call.disabled {
  opacity: 0.5;
  pointer-events: none;
}
.service-btn-icon {
  font-size: 32rpx;
  line-height: 1;
}
.service-btn-label {
  font-size: 26rpx;
}

/* 右下角悬浮按钮 */
.dine-fab {
  position: fixed;
  right: 24rpx;
  bottom: 200rpx;
  z-index: 160;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.dine-fab-item {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: rgba(255,255,255,0.95);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 20rpx rgba(0,0,0,0.1);
  backdrop-filter: blur(10px);
}
.dine-fab-icon {
  font-size: 30rpx;
  line-height: 1;
}
.dine-fab-label {
  font-size: 18rpx;
  color: #666;
  margin-top: 2rpx;
}

/* 商品区 */
.product-body { display: flex; flex: 1; overflow: hidden; }
.cate-sidebar { width: 180rpx; background: #f8f8f8; }
.cate-item {
  padding: 28rpx 20rpx;
  font-size: 26rpx;
  color: #666;
  position: relative;
}
.cate-item.active { background: #fff; color: #00A651; font-weight: 700; }
.cate-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 6rpx;
  height: 32rpx;
  background: #00A651;
  border-radius: 0 3rpx 3rpx 0;
}

.product-list { flex: 1; background: #fff; padding: 0 20rpx 120rpx; }
.cate-title { font-size: 28rpx; font-weight: 700; color: #333; padding: 20rpx 0; }
.product-card { display: flex; padding: 20rpx 0; border-bottom: 1rpx solid #f5f5f5; }
.product-card:last-child { border-bottom: none; }
.product-img { width: 160rpx; height: 160rpx; border-radius: 12rpx; flex-shrink: 0; }
.product-info { min-width: 0; display: flex; flex-direction: column; }
.product-name { max-width: 100%; }
.product-tags { flex-wrap: wrap; gap: 8rpx; }
.product-tag {
  padding: 2rpx 10rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  color: #00A651;
  background: #f0fdf4;
  border: 1rpx solid rgba(0,166,81,0.15);
  flex-shrink: 0;
}
.product-desc { max-width: 100%; }
.product-db-tag {
  padding: 2rpx 8rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  color: #999;
  background: #f5f5f5;
  flex-shrink: 0;
}

/* 可售状态 */
.product-sold-out { opacity: 0.5; }
.text-disabled { color: #bbb !important; }
.sell-status-text {
  font-size: 22rpx;
  color: #ff4d4f;
  padding: 6rpx 16rpx;
  background: #fff1f0;
  border-radius: 6rpx;
}
.stock-tag-low {
  padding: 2rpx 8rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  color: #fa8c16;
  background: #fff7e6;
  flex-shrink: 0;
}

.add-btn {
  width: 48rpx;
  height: 48rpx;
  background: #00A651;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.add-btn text { color: #fff; font-size: 32rpx; line-height: 1; }
.add-btn-disabled { background: #e0e0e0; }
.add-btn-disabled text { color: #b8b8b8; }

/* 底部购物车栏 */
.cart-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #fff;
  display: flex;
  align-items: center;
  padding: 16rpx 30rpx;
  box-shadow: 0 -4rpx 16rpx rgba(0,0,0,0.06);
  z-index: 150;
}
.close-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #f8f8f8;
  text-align: center;
  padding: 24rpx;
  color: #666;
  font-size: 28rpx;
  z-index: 150;
}
.cart-left { flex: 1; }
.cart-icon-wrap { position: relative; }
.cart-icon { font-size: 44rpx; }
.cart-badge {
  position: absolute;
  top: -8rpx;
  right: -8rpx;
  min-width: 32rpx;
  height: 32rpx;
  background: #ff4d4f;
  color: #fff;
  font-size: 20rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}
.text-hint { color: #888; font-size: 26rpx; }

/* 弹窗 */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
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
.modal-header { padding: 30rpx; border-bottom: 1rpx solid #eee; position: relative; flex-shrink: 0; }
.modal-img { width: 160rpx; height: 160rpx; border-radius: 12rpx; flex-shrink: 0; }
.modal-close { position: absolute; top: 20rpx; right: 20rpx; font-size: 36rpx; color: #999; padding: 10rpx; }
.modal-body { flex: 1; padding: 20rpx 30rpx; max-height: 400rpx; min-height: 0; }
.option-group { margin-bottom: 24rpx; }
.option-label { font-size: 26rpx; color: #666; margin-bottom: 12rpx; display: block; }
.option-list { gap: 16rpx; }
.option-tag {
  padding: 12rpx 24rpx;
  background: #f5f5f5;
  border-radius: 8rpx;
  font-size: 26rpx;
  color: #666;
  border: 2rpx solid transparent;
}
.option-tag.active { background: #f0fdf4; color: #00A651; border-color: #00A651; }
.modal-footer { padding: 20rpx 30rpx; border-top: 1rpx solid #eee; flex-shrink: 0; }

.quantity-ctrl { gap: 0; }
.qty-btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  border: 2rpx solid #ddd;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  color: #666;
}
.qty-disabled { border-color: #d5d5d5; color: #d5d5d5; }
.qty-num { width: 80rpx; text-align: center; font-size: 30rpx; font-weight: 700; }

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
  padding: 30rpx;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
}
.cart-list { flex: 1; max-height: 500rpx; }

.cart-item-tag-row { padding-left: 0; }
.cart-item-tag-label {
  font-size: 24rpx;
  color: #999;
  margin-right: 8rpx;
  flex-shrink: 0;
}
.cart-price-extra { color: #faad14; font-size: 22rpx; margin-left: 2rpx; }
.cart-total { /* total section */ }
.text-hint { color: #999; font-size: 24rpx; }

/* 堂食未开通 */
.not-enabled-mask {
  position: fixed; left: 0; top: 0; right: 0; bottom: 0;
  background: #f5f5f5;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
}
.not-enabled-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.not-enabled-icon { font-size: 120rpx; margin-bottom: 30rpx; }
.not-enabled-title { font-size: 32rpx; color: #333; margin-bottom: 50rpx; }
.not-enabled-btn { width: 320rpx; text-align: center; }
</style>
