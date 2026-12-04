<template>
  <view class="checkout-page">
    <!-- 外卖：配送地址 -->
    <view v-if="orderType === 1" class="section address-section" @click="goAddress">
      <view class="section-icon">📍</view>
      <view class="flex-1">
        <view v-if="selectedAddress">
          <view class="flex-between mb-10">
            <text class="text-bold">{{ selectedAddress.contactName }}</text>
            <text class="text-secondary">{{ selectedAddress.contactPhone }}</text>
          </view>
          <text class="text-sm text-secondary">{{ fullAddress }}</text>
        </view>
        <view v-else class="flex align-center" style="height: 80rpx;">
          <text class="text-hint">{{ t('order.selectAddress') }}</text>
        </view>
      </view>
      <text class="section-arrow">›</text>
    </view>

    <!-- 自提：门店信息 -->
    <view v-else-if="orderType === 2" class="section store-section">
      <view class="section-icon">🏪</view>
      <view class="flex-1">
        <text class="text-bold">{{ shop.name }}</text>
        <view class="flex align-center mt-10">
          <text class="text-sm text-secondary">📍 {{ shop.address }}</text>
        </view>
        <view v-for="(phone, idx) in shop.phones" :key="idx" class="flex align-center mt-6">
          <text class="text-sm text-secondary">📞 {{ phone }}</text>
        </view>
      </view>
    </view>

    <!-- 堂食：桌位信息 -->
    <view v-else-if="orderType === 3" class="section dine-section">
      <view class="section-icon">🍽</view>
      <view class="flex-1">
        <text class="text-bold">{{ t('order.tableInfo') }}: {{ tableNo }}</text>
        <view class="flex-between align-center mt-20">
          <text class="text-sm text-secondary">{{ t('order.eaterNum') }}</text>
          <view class="diner-picker flex align-center">
            <view class="diner-btn" @click="eaterNum > 1 && eaterNum--">-</view>
            <text class="diner-num">{{ eaterNum }}</text>
            <view class="diner-btn" @click="eaterNum < 20 && eaterNum++">+</view>
          </view>
        </view>
      </view>
    </view>

    <!-- 购物车商品 -->
    <view class="section cart-section">
      <view class="section-title flex-between mb-20">
        <text class="text-bold">{{ t('shop.cart') }}</text>
      </view>
      <view v-if="loading" class="text-center p-30 text-secondary">{{ t('common.loading') }}</view>
      <view v-else-if="!cartItems.length" class="text-center p-30 text-secondary">{{ t('shop.empty') }}</view>
      <view v-for="(item, idx) in cartItems" :key="idx" class="cart-item">
        <view class="flex mb-10">
          <image v-if="item.image" :src="item.image" class="cart-item-img" mode="aspectFill" />
          <view class="flex-1" :class="{ 'ml-20': item.image }">
            <text class="text-bold">{{ item.name }}</text>
          </view>
          <text class="text-primary text-bold ml-20">{{ formatMoney(item.price * item.qty) }}</text>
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
        <view v-if="item.remark" class="cart-item-tag-row mb-6">
          <text class="cart-item-tag-label">{{ t('order.remark') }}:</text>
          <text class="text-secondary text-sm">{{ item.remark }}</text>
        </view>
        <view class="flex-between align-center mt-10">
          <text class="text-sm text-hint">{{ formatMoney(item.price) }}/{{ t('shop.perItem') }}</text>
          <text class="text-sm text-secondary">x{{ item.qty }}</text>
        </view>
      </view>
    </view>

    <!-- 备注 -->
    <view class="section remark-section">
      <view class="flex align-center">
        <text class="remark-label">{{ t('order.remark') }}</text>
        <input
          class="remark-input flex-1"
          v-model="remark"
          :placeholder="t('order.remarkPlaceholder')"
          placeholder-style="color:#ccc"
        />
      </view>
    </view>

    <!-- 支付方式（外卖） -->
    <view v-if="orderType === 1 && payments.length" class="section pay-section">
      <text class="text-bold mb-20" style="display:block;">{{ t('order.payMethod') }}</text>
      <view class="pay-options flex" style="flex-wrap:wrap;gap:20rpx;">
        <view
          v-for="pt in payments"
          :key="pt"
          class="pay-option"
          :class="{ 'pay-option-active': payType === pt }"
          @click="payType = pt"
        >
          <text>{{ payLabel(pt) }}</text>
        </view>
      </view>
    </view>

    <!-- 价格汇总 -->
    <view class="section price-summary">
      <view class="flex-between mb-10">
        <text class="text-secondary">{{ t('order.subtotal') }}</text>
        <text>{{ formatMoney(cartTotal) }}</text>
      </view>
      <view class="flex-between mb-10">
        <text class="text-secondary">{{ t('order.packFee') }}</text>
        <text>{{ formatMoney(packFee) }}</text>
      </view>
      <view v-if="orderType === 1" class="flex-between mb-10">
        <text class="text-secondary">{{ t('order.deliveryFee') }}</text>
        <text>{{ deliveryFee > 0 ? formatMoney(deliveryFee) : t('public.free') }}</text>
      </view>
      <view class="flex-between pt-20" style="border-top: 1rpx solid #eee;">
        <text class="text-bold">{{ t('shop.total') }}</text>
        <view class="flex align-end flex-column">
          <text class="text-primary text-bold text-xl">{{ formatMoney(finalTotal) }}</text>
          <text v-if="finalTotalOther" class="text-sm text-secondary mt-4">{{ finalTotalOther }}</text>
        </view>
      </view>
    </view>

    <!-- 底部间距 -->
    <view style="height: 140rpx;"></view>

    <!-- 底部提交栏 -->
    <view class="submit-bar safe-bottom">
      <view class="flex-1">
        <text class="text-sm text-secondary">{{ t('shop.total') }}</text>
        <text class="text-primary text-bold text-xl ml-10">{{ formatMoney(finalTotal) }}</text>
        <text v-if="finalTotalOther" class="text-xs text-secondary ml-10">{{ finalTotalOther }}</text>
      </view>
      <view
        class="btn btn-primary"
        :class="{ 'btn-disabled': !canSubmit || submitting }"
        @click="submitOrder"
      >
        {{ submitting ? t('order.submitting') : t('order.submit') }}
      </view>
    </view>

    <!-- 底部支付弹窗 -->
    <pay-sheet
      v-if="paySheetVisible"
      :order-id="payOrderId"
      :amount="finalTotal"
      :settle="settleMode"
      @close="onPaySheetClose"
    />

    <!-- 登录/注册弹窗 -->
    <login-sheet
      v-if="loginVisible"
      @close="loginVisible = false"
      @success="onLoginSuccess"
    />
  </view>
</template>

<script>
import { i18n, $t, formatMoney } from '@/utils/i18n.js'
import { cartApi, orderApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'
import { isOnlinePay } from '@/utils/pay.js'
import storage from '@/utils/storage.js'
import PaySheet from '@/components/pay-sheet.vue'
import LoginSheet from '@/components/login-sheet.vue'

export default {
  components: { PaySheet, LoginSheet },
  data() {
    return {
      orderType: 1,
      shopId: 0,
      tableId: 0,
      tableNo: '',
      eaterNum: 1,
      shop: { name: '', address: '', phones: [] },
      cartItems: [],
      packFee: 0,
      deliveryFee: 0,
      finalTotal: 0,
      finalTotalCny: 0,
      finalTotalVnd: 0,
      selectedAddress: null,
      payments: [],
      payType: '',
      remark: '',
      submitting: false,
      loading: true,
      paySheetVisible: false,
      payOrderId: 0,
      settleMode: false,
      loginVisible: false,
      pendingSubmit: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
    isVi() { return i18n.lang === 'vi' },
    cartTotal() {
      return this.cartItems.reduce((sum, item) => sum + item.price * item.qty, 0)
    },
    fullAddress() {
      const a = this.selectedAddress
      if (!a) return ''
      return [a.address, a.city, a.province].filter(Boolean).join(', ')
    },
    finalTotalOther() {
      // 双语统一只显示越南盾，不再展示另一币种
      return ''
    },
    canSubmit() {
      if (!this.cartItems.length) return false
      if (this.orderType === 1 && !this.selectedAddress) return false
      return true
    },
  },
  onLoad(options) {
    this.orderType = parseInt(options.type) || 1
    this.shopId = parseInt(options.shop_id) || 0
    if (this.orderType === 3) {
      this.tableId = parseInt(options.table_id) || 0
      this.tableNo = options.table_no || ''
      this.eaterNum = parseInt(options.eater_num) || 1
    }
  },
  onShow() {
    // 结算页导航标题随语言切换（S2-6：原 pages.json 固定为中文「确认订单」）
    uni.setNavigationBarTitle({ title: this.t('order.checkoutTitle') })
    // 先检查是否有地址页返回的选中地址（需要在 fetchData 之前）
    const app = getApp()
    if (app && app.selectedAddress) {
      this.selectedAddress = app.selectedAddress
      app.selectedAddress = null
    }
    this.fetchData()
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,
    imgUrl,

    async fetchData() {
      this.loading = true
      await this.fetchConfirm()
      this.loading = false
    },

    async fetchConfirm() {
      try {
        const addrId = this.selectedAddress ? this.selectedAddress.id : 0
        const tableId = this.orderType === 3 ? this.tableId : 0
        const res = await cartApi.confirm(this.orderType, this.shopId, addrId, tableId)
        const data = res.data || {}
        const isVi = i18n.lang === 'vi'

        // 地址（API 返回默认地址或传入的地址）
        if (data.address) {
          this.selectedAddress = {
            id: data.address.id,
            contactName: data.address.contact_name || '',
            contactPhone: data.address.contact_phone || '',
            province: data.address.province || '',
            city: data.address.city || '',
            address: data.address.address || '',
            lat: data.address.lat || '',
            lng: data.address.lng || '',
          }
        }

        // 金额：total.cny / total.vnd 含 amount、pack_fee、delivery_fee、grand_total
        const total = data.total || {}
        const curTotal = total.vnd || {}
        this.packFee = Number(curTotal.pack_fee) || 0
        this.deliveryFee = Number(curTotal.delivery_fee) || 0
        this.finalTotal = Number(curTotal.grand_total) || 0
        this.finalTotalCny = Number((total.cny || {}).grand_total) || 0
        this.finalTotalVnd = Number((total.vnd || {}).grand_total) || 0

        const delivery = data.delivery || {}

        const apiShop = data.shop || {}

        // 超距离检测
        const maxRange = delivery.breakdown?.range || (apiShop.delivery_config || {}).delivery_range || 0
        const distance = delivery.distance
        if (maxRange && distance != null && distance > maxRange) {
          this.showOutOfRangeModal()
        }

        this.payments = apiShop.payments || []
        if (!this.payType || !this.payments.includes(this.payType)) {
          this.payType = this.payments.length ? this.payments[0] : ''
        }

        this.shop = {
          name: apiShop.shop_name || '',
          address: [apiShop.address, apiShop.city, apiShop.province].filter(Boolean).join(', '),
          phones: apiShop.phones || [],
        }

        this.cartItems = (data.items || []).map(item => {
          return {
            id: item.id,
            productId: item.product_id,
            name: item.product_name || '',
            image: this.imgUrl(item.product_logo) || '',
            price: Number(item.unit_price_vnd || item.unit_price_cny) || 0,
            qty: Number(item.quantity) || 1,
            remark: item.remark || '',
            specs: this.extractCartSpecs(item),
            addons: this.extractCartAddons(item),
            attrs: this.extractCartAttrs(item),
          }
        })
      } catch (e) {
        // code:0 时 request 拦截器会 reject，超距错误在此处理
        if (e && (e.msg || '').includes('超出') || (e.msg || '').includes('配送范围') || (e.msg || '').includes('out of range') || (e.msg || '').includes('ngoài phạm vi')) {
          this.showOutOfRangeModal()
        } else {
          uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
        }
        this.cartItems = []
      }
    },

    showOutOfRangeModal() {
      this.selectedAddress = null
      this.deliveryFee = 0
      this.packFee = 0
      this.finalTotal = 0
      uni.showModal({
        title: '',
        content: this.t('order.outOfRange'),
        showCancel: false,
        confirmText: this.t('order.reselectAddress'),
        success: () => {
          uni.navigateTo({ url: '/pages/mine/address?select=1' })
        },
      })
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
          const group = v.group_name || v.attr_name || (v.attr && v.attr.title) || ''
          const val = v.title || v.value_name || ''
          if (group && val) list.push({ name: group + ': ' + val })
          else if (val) list.push({ name: val })
        })
      }
      return list
    },

    goAddress() {
      uni.navigateTo({ url: '/pages/mine/address?select=1' })
    },

    payLabel(pt) {
      const map = { wechat: 'order.wechat', alipay: 'order.alipay', cod: 'order.cod', balance: 'order.balance', vn_bank: 'order.vnBank', ecopay: 'order.ecopay' }
      return this.t(map[pt] || pt)
    },

    submitOrder() {
      if (!this.canSubmit || this.submitting) return
      // 未登录：弹登录窗，登录成功后继续下单
      const { token } = storage.getToken()
      if (!token) {
        this.pendingSubmit = true
        this.loginVisible = true
        return
      }
      this.doSubmit()
    },

    async doSubmit() {
      if (!this.canSubmit || this.submitting) return
      this.submitting = true
      try {
        const payload = {
          type: this.orderType,
          shop_id: this.shopId,
          source: 2,
          currency: i18n.lang === 'vi' ? 'VND' : 'CNY',
        }
        if (this.remark) {
          if (i18n.lang === 'vi') {
            payload.remark_vi = this.remark
          } else {
            payload.remark_zh = this.remark
          }
        }
        if (this.orderType === 1) {
          if (this.selectedAddress) payload.address_id = this.selectedAddress.id
          if (this.payType) payload.pay_type = this.payType
        } else if (this.orderType === 2) {
          // S1-1：自提订单显式传 pay_type=cod，避免后端 realOrderWhere 过滤掉
          payload.pay_type = 'cod'
        } else if (this.orderType === 3) {
          if (this.tableId) payload.table_id = this.tableId
          payload.eater_num = this.eaterNum
        }
        const res = await cartApi.checkout(payload)
        const orderId = res.data?.id
        if (orderId) {
          if (this.orderType === 1 && this.payType === 'balance') {
            // 余额支付：确认后立即扣款
            this.payBalance(orderId)
          } else if (this.orderType === 1 && isOnlinePay(this.payType)) {
            // 线上支付（ECOPAY）：下单后底部弹出支付窗口
            this.payOrderId = orderId
            this.paySheetVisible = true
          } else if (this.orderType === 3 && Number(res.data?.table_pay_type) === 2) {
            // 堂食 先付后吃：立即引导支付（弹出支付方式选择）
            this.settleMode = true
            this.payOrderId = orderId
            this.paySheetVisible = true
          } else if (this.orderType === 3) {
            // 堂食 先吃后付：不引导支付
            uni.showToast({ title: this.t('order.payLaterHint'), icon: 'none' })
            uni.redirectTo({ url: `/pages/order/detail?id=${orderId}&type=${this.orderType}` })
          } else {
            // 货到付款等：直接跳订单详情
            uni.redirectTo({ url: `/pages/order/detail?id=${orderId}&type=${this.orderType}` })
          }
        } else {
          uni.showToast({ title: this.t('order.submitFail'), icon: 'none' })
        }
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      } finally {
        this.submitting = false
      }
    },

    payBalance(orderId) {
      const amount = this.formatMoney(this.finalTotal)
      uni.showModal({
        title: this.t('order.balance'),
        content: this.t('order.balancePayConfirm') + ' ' + amount,
        confirmText: this.t('order.pay'),
        cancelText: this.t('common.cancel'),
        success: async (res) => {
          if (!res.confirm) {
            // 用户取消：仍跳订单详情（订单未支付，可在详情补付）
            uni.redirectTo({ url: `/pages/order/detail?id=${orderId}&type=${this.orderType}` })
            return
          }
          try {
            const payRes = await orderApi.payOrder(orderId, { pay_channel: 'balance' })
            if (payRes.data && payRes.data.paid) {
              uni.showToast({ title: this.t('order.paySuccess'), icon: 'success' })
            } else {
              uni.showToast({ title: payRes.msg || this.t('common.fail'), icon: 'none' })
            }
          } catch (e) {
            uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
          }
          uni.redirectTo({ url: `/pages/order/detail?id=${orderId}&type=${this.orderType}` })
        },
      })
    },

    onPaySheetClose() {
      const orderId = this.payOrderId
      this.paySheetVisible = false
      this.payOrderId = 0
      this.settleMode = false
      // 支付窗口关闭后，跳转到订单详情
      uni.redirectTo({ url: `/pages/order/detail?id=${orderId}&type=${this.orderType}` })
    },

    onLoginSuccess() {
      this.loginVisible = false
      if (this.pendingSubmit) {
        this.pendingSubmit = false
        this.doSubmit()
      }
    },
  },
}
</script>

<style lang="scss" scoped>
$green: #00A651;
$text-primary: #1a1a1a;
$text-secondary: #666;
$text-hint: #999;
$border: #eee;
$shadow-bar: 0 -2rpx 16rpx rgba(0,0,0,0.06);

.checkout-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: 20rpx;
}

.section {
  background: #fff;
  margin-bottom: 16rpx;
  padding: 28rpx 30rpx;
}

.section-icon {
  font-size: 36rpx;
  margin-right: 20rpx;
}

.section-arrow {
  font-size: 36rpx;
  color: #ccc;
  margin-left: 16rpx;
}

.address-section {
  display: flex;
  align-items: center;
}

.store-section {
  display: flex;
}

.dine-section {
  display: flex;
  align-items: flex-start;
}
.diner-picker { gap: 0; }
.diner-btn {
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
.diner-num {
  width: 80rpx;
  text-align: center;
  font-size: 32rpx;
  font-weight: 700;
}

.cart-item {
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f0f0f0;
}
.cart-item:last-child { border-bottom: none; }
.cart-item-img {
  width: 100rpx; height: 100rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
}
.cart-item-tag-row {
  display: flex;
  flex-wrap: wrap;
  line-height: 1.6;
}
.cart-item-tag-label {
  font-size: 24rpx;
  color: $text-hint;
  margin-right: 8rpx;
  flex-shrink: 0;
}
.cart-price-extra { color: #ff9800; }

.remark-section {
  display: flex;
  align-items: center;
}
.remark-label {
  font-size: 28rpx;
  color: $text-primary;
  margin-right: 20rpx;
  flex-shrink: 0;
}
.remark-input {
  font-size: 28rpx;
  height: 60rpx;
}

.pay-option {
  padding: 14rpx 28rpx;
  border-radius: 12rpx;
  border: 2rpx solid #e0e0e0;
  font-size: 26rpx;
  color: #666;
  transition: all 0.2s;
}
.pay-option-active {
  border-color: $green;
  color: $green;
  background: #f0fdf4;
}

.price-summary {
  font-size: 28rpx;
}

.submit-bar {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  background: #fff;
  display: flex;
  align-items: center;
  padding: 14rpx 30rpx;
  box-shadow: $shadow-bar;
  z-index: 100;
}

.btn-disabled {
  opacity: 0.5;
}
</style>
