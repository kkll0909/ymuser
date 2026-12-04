<template>
  <view class="detail-page">
    <!-- 状态时间轴 -->
    <view class="status-card card">
      <view class="status-timeline">
        <view v-for="(step, idx) in timeline" :key="idx" class="timeline-step flex">
          <view class="timeline-left">
            <view class="timeline-dot" :class="{ active: step.active, done: step.done }"></view>
            <view v-if="idx < timeline.length - 1" class="timeline-line" :class="{ done: step.done }"></view>
          </view>
          <view class="timeline-content flex-1" :class="{ active: step.active }">
            <text class="timeline-title">{{ step.title }}</text>
            <text v-if="step.time" class="timeline-time text-sm text-secondary">{{ step.time }}</text>
            <text v-if="step.desc" class="timeline-desc text-sm text-secondary">{{ step.desc }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 取餐码 + 支付方式 + 自提地址 -->
    <!-- 取餐码 + 支付方式 + 自提地址 -->
    <view class="card" v-if="order.pickupCode || order.payMethod || (order.type === 2 && order.pickupAddr)">
      <view class="flex align-center" style="gap: 24rpx;">
        <view v-if="order.pickupCode" class="info-badge info-badge-pickup">
          <text class="info-badge-label">{{ t('order.pickupCode') }}</text>
          <text class="info-badge-value">{{ order.pickupCode }}</text>
        </view>
        <view v-if="order.payMethod" class="info-badge info-badge-pay">
          <text class="info-badge-label">{{ t('order.payMethod') }}</text>
          <text class="info-badge-value">{{ payLabel(order.payMethod) }}</text>
        </view>
      </view>
      <view v-if="order.type === 2 && order.pickupAddr" class="pickup-addr-row mt-20">
        <text class="pickup-addr-icon">📍</text>
        <text class="pickup-addr-text">{{ order.pickupAddr }}</text>
      </view>
    </view>

    <!-- 订单商品 -->
    <view class="card">
      <view class="flex align-center mb-20" @click="goShop">
        <image :src="order.shopLogo" class="shop-logo" mode="aspectFill" />
        <text class="text-bold ml-10">{{ order.shopName }}</text>
        <text class="shop-more">›</text>
        <text :class="['type-tag', typeTagClass(order.type)]">{{ typeText(order.type) }}</text>
      </view>
      <view v-for="(item, idx) in order.items" :key="idx" class="item-row flex mb-20">
        <image :src="item.image" class="item-img" mode="aspectFill" />
        <view class="flex-1 ml-20">
          <text class="text-bold">{{ item.name }}</text>
          <view v-if="item.spec || item.addons || item.attrs" class="text-sm text-secondary mt-10">
            <text v-if="item.spec">{{ item.spec }}</text>
            <text v-if="item.addons">{{ item.spec ? ' / ' : '' }}{{ item.addons }}</text>
            <text v-if="item.attrs">{{ (item.spec || item.addons) ? ' / ' : '' }}{{ item.attrs }}</text>
          </view>
          <text v-if="order.type === 3" :class="['text-sm mt-10 block', item.served ? 'text-success' : 'text-warning']">
            {{ item.served ? '✓ ' + t('order.itemServed') : '🔄 ' + t('order.itemCooking') }}
          </text>
        </view>
        <view class="text-right">
          <text class="text-bold">{{ formatMoney(item.price) }}</text>
          <text class="text-sm text-secondary block mt-10">x{{ item.qty }}</text>
        </view>
      </view>
    </view>

    <!-- 价格明细 -->
    <view class="card">
      <view class="price-row flex-between mb-10">
        <text class="text-secondary">{{ t('order.subtotal') }}</text>
        <text>{{ formatMoney(order.subtotal) }}</text>
      </view>
      <!-- 只有外卖显示配送费 -->
      <view v-if="order.type === 1" class="price-row flex-between mb-10">
        <text class="text-secondary">{{ t('public.deliveryFee') }}</text>
        <text :class="{ 'text-success': order.deliveryFee === 0 }">{{ order.deliveryFee === 0 ? t('public.free') : formatMoney(order.deliveryFee) }}</text>
      </view>
      <view class="price-row flex-between mb-10">
        <text class="text-secondary">{{ t('order.packFee') }}</text>
        <text>{{ formatMoney(order.packFee) }}</text>
      </view>
      <view class="divider"></view>
      <view class="flex-between">
        <text class="text-bold">{{ t('shop.total') }}</text>
        <text class="text-primary text-bold text-lg">{{ formatMoney(order.totalAmount) }}</text>
      </view>
    </view>

    <!-- 订单信息 -->
    <view class="card">
      <text class="section-title-text text-bold mb-20 block">{{ t('order.orderInfo') }}</text>
      <view class="info-row flex-between mb-10 text-sm">
        <text class="text-secondary">{{ t('order.orderNo') }}</text>
        <text>{{ order.orderNo }}</text>
      </view>
      <view class="info-row flex-between mb-10 text-sm">
        <text class="text-secondary">{{ t('order.orderTime') }}</text>
        <text>{{ order.createTime }}</text>
      </view>
      <view v-if="order.remark" class="info-row flex-between mb-10 text-sm">
        <text class="text-secondary">{{ t('order.remark') }}</text>
        <text>{{ order.remark }}</text>
      </view>

      <!-- 外卖：配送地址 -->
      <template v-if="order.type === 1">
        <view class="info-row flex-between mb-10 text-sm">
          <text class="text-secondary">{{ t('order.deliveryAddr') }}</text>
          <text class="text-right" style="max-width: 400rpx;">{{ order.address }}</text>
        </view>
        <view v-if="order.coordinateAddress" class="info-row flex-between mb-10 text-sm">
          <text class="text-secondary">{{ t('order.coordinateAddr') }}</text>
          <text class="text-right" style="max-width: 400rpx;">{{ order.coordinateAddress }}</text>
        </view>
        <view v-if="order.contactPhone" class="info-row flex-between mb-10 text-sm">
          <text class="text-secondary">{{ t('order.contactPhone') }}</text>
          <text>{{ order.contactPhone }}</text>
        </view>
      </template>

      <!-- 自提：自提地址 -->
      <template v-if="order.type === 2">
        <view class="info-row flex-between mb-10 text-sm">
          <text class="text-secondary">{{ t('order.pickupAddr') }}</text>
          <text class="text-right" style="max-width: 400rpx;">{{ order.pickupAddr }}</text>
        </view>
      </template>

      <!-- 堂食：桌号 + 就餐人数 -->
      <template v-if="order.type === 3">
        <view class="info-row flex-between mb-10 text-sm">
          <text class="text-secondary">{{ t('order.tableInfo') }}</text>
          <text>{{ order.tableNo }}（{{ t('order.eaterNum') }}: {{ order.eaterNum }}{{ isVi ? ' ' : '' }}{{ t('common.people') }}）</text>
        </view>
        <view v-if="order.payStatusText" class="info-row flex-between mb-10 text-sm">
          <text class="text-secondary">{{ t('order.payState') }}</text>
          <text :class="order.payStatus === 1 ? 'text-success' : 'text-warning'">{{ order.payStatusText }}</text>
        </view>
      </template>
    </view>

    <!-- 底部操作栏 -->
    <view class="bottom-bar safe-bottom" v-if="bottomActions.length">
      <view class="flex" style="gap: 20rpx;">
        <view
          v-for="action in bottomActions"
          :key="action.key"
          :class="['btn', action.style, bottomActions.length === 1 ? 'btn-block' : 'flex-1']"
          @click="action.handler"
        >{{ action.label }}</view>
      </view>
    </view>
  </view>

  <!-- 底部支付弹窗（外卖/自提支付 或 堂食结账） -->
  <pay-sheet
    v-if="paySheetVisible"
    :order-id="payOrderId"
    :amount="payAmount"
    :settle="settleMode"
    @close="onPaySheetClose"
  />

  <!-- 订单评价弹窗 -->
  <review-sheet
    v-if="reviewVisible"
    :order-id="order.id"
    @close="reviewVisible = false"
    @success="onReviewSuccess"
  />
</template>

<script>
import { i18n, $t, formatMoney } from '@/utils/i18n.js'
import { orderApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'
import { isOnlinePay } from '@/utils/pay.js'
import { mapOrderItem } from '@/utils/order.js'
import { formatDateTime } from '@/utils/time.js'
import PaySheet from '@/components/pay-sheet.vue'
import ReviewSheet from '@/components/review-sheet.vue'

export default {
  components: { PaySheet, ReviewSheet },
  data() {
    return {
      order: {},
      loading: true,
      paySheetVisible: false,
      payOrderId: 0,
      payAmount: 0,
      settleMode: false,
      reviewVisible: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
    isVi() { return i18n.lang === 'vi' },
    timeline() {
      const o = this.order
      const status = o.status || 0
      const t = (k) => $t(k)

      const steps = [
        { title: t('order.timelinePlaced'), time: o.createTime, done: true, active: status === 0 },
      ]

      // 堂食无需接单，下单直接进入制作
      if (o.type !== 3) {
        steps.push({ title: t('order.timelineAccepted'), time: o.acceptTime, done: status >= 1, active: status === 1, desc: status >= 1 ? t('order.timelineDescAccepted') : '' })
      }

      if (o.type === 1) {
        // 外卖：下单(0) → 接单(1) → 制作(2) → 待配送(8) → 配送(3) → 完成(4)
        const deliveryStep = { 0:0, 1:1, 2:2, 8:3, 3:4, 4:5 }[status] || 0
        steps.push({ title: t('order.timelineCooking'), time: o.cookTime, done: deliveryStep >= 2, active: deliveryStep === 2 })
        steps.push({ title: t('order.timelineReadyDelivery'), time: o.readyTime, done: deliveryStep >= 3, active: deliveryStep === 3, desc: deliveryStep >= 3 ? t('order.timelineDescReadyDelivery') : '' })
        steps.push({ title: t('order.timelineDelivering'), time: o.deliveryTime, done: deliveryStep >= 4, active: deliveryStep === 4, desc: deliveryStep >= 4 ? t('order.timelineDescDelivering') : '' })
        steps.push({ title: t('order.timelineDone'), time: o.doneTime, done: deliveryStep >= 5, active: deliveryStep === 5 })
      } else if (o.type === 2) {
        // 自提：下单(0) → 接单(1) → 制作(2) → 待取货(8) → 完成(4)
        const pickupStep = { 0:0, 1:1, 2:2, 8:3, 4:4 }[status] || 0
        steps.push({ title: t('order.timelineCooking'), time: o.cookTime, done: pickupStep >= 2, active: pickupStep === 2 })
        steps.push({ title: t('order.timelineReadyPickup'), time: o.readyTime, done: pickupStep >= 3, active: pickupStep === 3, desc: pickupStep >= 3 ? t('order.timelineDescReadyPickup') : '' })
        steps.push({ title: t('order.timelineDone'), time: o.doneTime, done: pickupStep >= 4, active: pickupStep === 4 })
      } else {
        // 堂食：下单(0) → 制作(2) → 完成(4)（无需接单）
        steps.push({ title: t('order.timelineCooking'), time: o.cookTime, done: status >= 2, active: status === 2 })
        const allServed = (o.items || []).every(item => item.served)
        const isPartialServing = status >= 4 && !allServed
        steps.push({
          title: isPartialServing ? t('order.timelineServing') : t('order.timelineDineDone'),
          time: o.doneTime,
          done: status >= 4,
          active: status === 4,
          desc: status >= 4 ? (allServed ? t('order.timelineDescServed') : t('order.timelineDescServingPartial')) : '',
        })
      }

      if (status === 5) {
        steps.forEach(s => { s.done = false; s.active = false })
        steps.push({ title: t('order.timelineCancelled'), time: o.cancelTime, done: true, active: true })
      }
      if (status === 6 || status === 7) {
        steps.push({ title: status === 6 ? t('order.timelineRefunding') : t('order.timelineRefunded'), time: o.refundTime, done: true, active: true })
      }
      return steps
    },
    bottomActions() {
      const s = this.order.status
      const type = this.order.type
      const t = (k) => $t(k)
      const actions = []

      // 堂食 + 未结账：显示「结账/买单」（用 pay_status 判断，先吃后付订单 status 走到完成但 pay_status 仍是 0）
      const canSettle = type === 3 && this.order.payStatus === 0
      if (canSettle) {
        actions.push({ key: 'settle', label: t('order.settle'), style: 'btn-primary', handler: this.settleOrder })
      }

      if (s === 0) {
        // 待接单：可取消 + 外卖/自提可支付 + 催单
        actions.push({ key: 'cancel', label: t('order.cancel'), style: 'btn-outline', handler: this.cancelOrder })
        actions.push({ key: 'urge', label: t('order.urge'), style: 'btn-outline', handler: this.urgeOrder })
        if (type !== 3 && this.order.payStatus !== 1 && (isOnlinePay(this.order.payMethod) || this.order.payMethod === 'balance')) {
          actions.push({ key: 'pay', label: t('order.pay'), style: 'btn-primary', handler: this.goPay })
        }
      } else if (s === 1) {
        // 已接单（仅外卖/自提，堂食跳过此状态）：可取消 + 催单
        actions.push({ key: 'cancel', label: t('order.cancel'), style: 'btn-outline', handler: this.cancelOrder })
        actions.push({ key: 'urge', label: t('order.urge'), style: 'btn-outline', handler: this.urgeOrder })
      } else if (s === 2) {
        // 制作中：催单
        actions.push({ key: 'urge', label: t('order.urge'), style: 'btn-outline', handler: this.urgeOrder })
      } else if (s === 3) {
        // 外卖配送中：确认收货
        if (type === 1) {
          actions.push({ key: 'receive', label: t('order.confirmReceive'), style: 'btn-primary', handler: this.confirmReceive })
        }
      } else if (s === 8) {
        // 自提待取货：确认取餐
        if (type === 2) {
          actions.push({ key: 'receive', label: t('order.confirmPickup'), style: 'btn-primary', handler: this.confirmReceive })
        }
      } else if (s === 4) {
        // 已完成：评价
        if (!this.order.reviewed) {
          actions.push({ key: 'review', label: t('order.review'), style: 'btn-primary', handler: this.goReview })
        }
      }

      // 联系商家（所有状态都显示）
      if (this.order.shopId) {
        actions.push({ key: 'contact', label: t('message.contactShop'), style: 'btn-outline', handler: this.contactShop })
      }

      // 投诉（仅订单完成后可投诉该商家或订单）
      if (this.order.shopId && s === 4) {
        actions.push({ key: 'complaint', label: t('complaint.title'), style: 'btn-outline', handler: this.goComplaint })
      }

      return actions
    },
  },
  onLoad(options) {
    const orderId = parseInt(options.id) || 0
    const orderType = parseInt(options.type) || 1

    const typeTitle = { 1: $t('order.delivery'), 2: $t('order.pickup'), 3: $t('order.dinein') }
    uni.setNavigationBarTitle({ title: $t('order.detailTitle') + ' - ' + (typeTitle[orderType] || '') })

    if (orderId) {
      this.fetchOrder(orderId)
    }
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,
    imgUrl,

    async fetchOrder(orderId) {
      this.loading = true
      try {
        const res = await orderApi.getOrderDetail(orderId)
        if (res.data) {
          this.order = this.mapOrder(res.data)
        }
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      } finally {
        this.loading = false
      }
    },
    fmtTime(val) {
      if (!val) return ''
      return formatDateTime(val)
    },

    mapOrder(apiOrder) {
      const isVi = i18n.lang === 'vi'
      const items = (apiOrder.items || []).map(item => {
        const localized = mapOrderItem(item, isVi)
        return {
          name: localized.name,
          spec: localized.spec,
          addons: localized.addons,
          attrs: localized.attrs,
          price: parseFloat(item.price_vnd || item.price) || 0,
          qty: Number(item.quantity) || Number(item.qty) || 1,
          image: this.imgUrl(item.product_logo || item.logo) || '/static/logo.png',
          served: item.served || false,
          remark: item.remark || '',
        }
      })
      const toNum = (v) => parseFloat(v) || 0
      const vnd = (main, vnd) => toNum(vnd || main)
      return {
        id: apiOrder.id,
        shopId: Number(apiOrder.shop_id) || apiOrder.shop?.id || 0,
        shopName: apiOrder.shop?.shop_name || '',
        shopLogo: apiOrder.shop?.logo || '/static/logo.png',
        type: Number(apiOrder.type) || 1,
        status: Number(apiOrder.status) || 0,
        orderNo: apiOrder.order_no || '',
        createTime: this.fmtTime(apiOrder.create_time),
        acceptTime: this.fmtTime(apiOrder.accept_time),
        cookTime: this.fmtTime(apiOrder.cook_time || apiOrder.cooking_time),
        subtotal: vnd(apiOrder.subtotal || apiOrder.total_amount, apiOrder.total_amount_vnd),
        packFee: vnd(apiOrder.pack_fee || apiOrder.packing_fee, apiOrder.pack_fee_vnd),
        totalAmount: vnd(apiOrder.actual_amount || apiOrder.total_amount, apiOrder.actual_amount_vnd || apiOrder.total_amount_vnd),
        currency: apiOrder.currency || 'VND',
        payMethod: apiOrder.pay_type || '',
        payStatus: Number(apiOrder.pay_status) || 0,
        payStatusText: apiOrder.pay_status_text || '',
        tablePayType: Number(apiOrder.table_pay_type) || 0,
        remark: apiOrder.remark || '',
        reviewed: apiOrder.reviewed || false,
        deliveryFee: apiOrder.delivery_fee_vnd != null ? toNum(apiOrder.delivery_fee_vnd) : (apiOrder.delivery_fee != null ? toNum(apiOrder.delivery_fee) : null),
        deliveryTime: this.fmtTime(apiOrder.delivering_time || apiOrder.delivery_time),
        doneTime: this.fmtTime(apiOrder.complete_time || apiOrder.done_time),
        readyTime: this.fmtTime(apiOrder.ready_time),
        cancelTime: this.fmtTime(apiOrder.cancel_time),
        refundTime: this.fmtTime(apiOrder.refund_time),
        pickupCode: apiOrder.pickup_code || apiOrder.verify_code || '',
        pickupAddr: apiOrder.type === 2 ? [apiOrder.pickup_addr || apiOrder.shop?.address, apiOrder.shop?.city, apiOrder.shop?.province].filter(Boolean).join(', ') : '',
        tableNo: apiOrder.table_no || apiOrder.table?.table_no || '',
        eaterNum: Number(apiOrder.eater_num) || 0,
        address: [apiOrder.address?.address, apiOrder.address?.city, apiOrder.address?.province].filter(Boolean).join(', ') || apiOrder.address?.detail || '',
        coordinateAddress: apiOrder.address?.coordinate_address || '',
        contactPhone: apiOrder.address?.contact_phone || '',
        items,
      }
    },

    typeText(t) {
      const map = { 1: 'order.delivery', 2: 'order.pickup', 3: 'order.dinein' }
      return this.t(map[t] || '')
    },
    typeTagClass(t) {
      if (t === 1) return 'type-delivery'
      if (t === 2) return 'type-pickup'
      if (t === 3) return 'type-dinein'
      return ''
    },
    payLabel(pt) {
      const map = { wechat: 'order.wechat', alipay: 'order.alipay', cod: 'order.cod', balance: 'order.balance', vn_bank: 'order.vnBank', ecopay: 'order.ecopay' }
      return this.t(map[pt] || pt)
    },
    goPay() {
      if (this.order.payMethod === 'balance') {
        this.payBalance()
        return
      }
      this.settleMode = false
      this.payOrderId = this.order.id
      this.payAmount = this.order.totalAmount || 0
      this.paySheetVisible = true
    },

    settleOrder() {
      this.settleMode = true
      this.payOrderId = this.order.id
      this.payAmount = this.order.totalAmount || 0
      this.paySheetVisible = true
    },

    onPaySheetClose() {
      this.paySheetVisible = false
      this.payOrderId = 0
      this.payAmount = 0
      this.settleMode = false
      // 支付/结账后刷新订单状态
      if (this.order.id) this.fetchOrder(this.order.id)
    },

    payBalance() {
      const amount = this.formatMoney(this.order.totalAmount)
      uni.showModal({
        title: this.t('order.balance'),
        content: this.t('order.balancePayConfirm') + ' ' + amount,
        confirmText: this.t('order.pay'),
        cancelText: this.t('common.cancel'),
        success: async (res) => {
          if (!res.confirm) return
          try {
            await orderApi.payOrder(this.order.id, { pay_channel: 'balance' })
            uni.showToast({ title: this.t('order.paySuccess'), icon: 'success' })
            this.order.payStatus = 1
            this.order.payMethod = 'balance'
          } catch (e) {
            uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
          }
        },
      })
    },
    contactShop() {
      if (!this.order.shopId) return
      uni.navigateTo({ url: '/pages/message/chat?peer=' + encodeURIComponent('shop:' + this.order.shopId) + '&name=' + encodeURIComponent(this.order.shopName || '') })
    },
    goComplaint() {
      if (!this.order.shopId) return
      const qs = 'shop_id=' + this.order.shopId +
        '&shop_name=' + encodeURIComponent(this.order.shopName || '') +
        '&order_id=' + this.order.id +
        '&order_no=' + encodeURIComponent(this.order.orderNo || '')
      uni.navigateTo({ url: '/pages/mine/complaint-form?' + qs })
    },
    goShop() {
      if (!this.order.shopId) return
      const app = getApp()
      const entry = (app && app.globalData && app.globalData.shopEntryType) || ''
      uni.navigateTo({ url: `/pages/shop/index?shop_id=${this.order.shopId}&entry=${entry}` })
    },
    cancelOrder() {
      uni.showModal({
        title: this.t('order.cancel'),
        content: this.t('order.cancelConfirm'),
        editable: true,
        placeholderText: this.t('order.cancelReasonPlaceholder'),
        confirmText: this.t('common.confirm'),
        cancelText: this.t('common.cancel'),
        success: (res) => {
          if (res.confirm) {
            const reason = (res.content || '').trim()
            const payload = {}
            if (reason) {
              payload.reason = reason
              if (i18n.lang === 'vi') payload.reason_vi = reason
              else payload.reason_zh = reason
            }
            orderApi.cancelOrder(this.order.id, payload).then(() => {
              uni.showToast({ title: this.t('common.success'), icon: 'success' })
              uni.navigateBack()
            }).catch(e => {
              uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
            })
          }
        },
      })
    },
    async confirmReceive() {
      uni.showModal({
        title: this.t('order.confirmReceive'),
        content: this.t('order.confirmReceiveConfirm'),
        confirmText: this.t('common.confirm'),
        cancelText: this.t('common.cancel'),
        success: async (res) => {
          if (res.confirm) {
            try {
              await orderApi.receiveOrder(this.order.id)
              uni.showToast({ title: this.t('common.success'), icon: 'success' })
              this.order.status = 4
            } catch (e) {
              uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
            }
          }
        },
      })
    },
    urgeOrder() {
      orderApi.urgeOrder(this.order.id).then(() => {
        uni.showToast({ title: this.t('common.success'), icon: 'success' })
      }).catch(e => {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      })
    },
    goReview() { this.reviewVisible = true },
    onReviewSuccess() {
      this.reviewVisible = false
      this.order.reviewed = true
    },
    async reBuy() {
      // 堂食：跳转门店页
      if (this.order.type === 3) {
        uni.navigateTo({ url: `/pages/shop/index?shop_id=${this.order.shopId}` })
        return
      }
      try {
        const res = await orderApi.reorderOrder(this.order.id)
        if (res.code === 1) {
          uni.showToast({ title: res.msg || this.t('common.success'), icon: 'success' })
          if (res.data && res.data.id) {
            uni.navigateTo({ url: `/pages/order/detail?id=${res.data.id}&type=${this.order.type}` })
          }
        }
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
    addMore() { uni.showToast({ title: this.t('dine.addMore'), icon: 'none' }) },
    callService() { uni.showToast({ title: this.t('dine.callServiceDone'), icon: 'none' }) },
  },
}
</script>

<style lang="scss" scoped>
.detail-page { background: #f5f5f5; min-height: 100vh; padding-bottom: 140rpx; }

.status-card { margin-top: 0; }
.timeline-step { padding-bottom: 0; }
.timeline-left { width: 40rpx; display: flex; flex-direction: column; align-items: center; margin-right: 20rpx; }
.timeline-dot {
  width: 20rpx; height: 20rpx; border-radius: 50%;
  background: #ddd; flex-shrink: 0; margin-top: 6rpx;
}
.timeline-dot.active { background: #00A651; box-shadow: 0 0 0 6rpx rgba(34,197,94,0.2); }
.timeline-dot.done { background: #00A651; }
.timeline-line { width: 2rpx; flex: 1; min-height: 40rpx; background: #ddd; margin: 6rpx 0; }
.timeline-line.done { background: #00A651; }
.timeline-content { padding-bottom: 24rpx; }
.timeline-title { font-size: 28rpx; display: block; }
.timeline-content.active .timeline-title { color: #00A651; font-weight: 700; }
.timeline-time { display: block; margin-top: 4rpx; }
.timeline-desc { display: block; margin-top: 4rpx; }

.section-title-text { font-size: 30rpx; }
.shop-logo { width: 48rpx; height: 48rpx; border-radius: 8rpx; }
.shop-more { margin-left: 8rpx; color: #ccc; font-size: 28rpx; }

.item-img { width: 100rpx; height: 100rpx; border-radius: 10rpx; flex-shrink: 0; }
.item-row:last-child { margin-bottom: 0; }
.block { display: block; }

.bottom-bar { padding: 20rpx 30rpx; background: #fff; position: fixed; bottom: 0; left: 0; right: 0; box-shadow: 0 -4rpx 16rpx rgba(0,0,0,0.06); }

// 订单类型标签
.type-tag {
  display: inline-flex;
  align-items: center;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
  font-size: 20rpx;
  margin-left: 12rpx;
  flex-shrink: 0;
}
.type-delivery { background: #e6f7ff; color: #1890ff; }
.type-pickup { background: #f0fdf4; color: #00A651; }
.type-dinein { background: #fff7e6; color: #fa8c16; }

.info-badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  padding: 20rpx 16rpx;
  border-radius: 12rpx;
}
.info-badge-pickup { background: #f0fdf4; }
.info-badge-pay { background: #e6f7ff; }
.info-badge-label {
  font-size: 24rpx;
  color: #888;
  margin-bottom: 8rpx;
}
.info-badge-pickup .info-badge-value {
  font-size: 36rpx;
  font-weight: 800;
  color: #00A651;
  letter-spacing: 6rpx;
}
.info-badge-pay .info-badge-value {
  font-size: 28rpx;
  font-weight: 700;
  color: #1890ff;
}
.pickup-addr-row {
  display: flex;
  align-items: flex-start;
  background: #fff7e6;
  border-radius: 10rpx;
  padding: 16rpx 20rpx;
}
.pickup-addr-icon {
  font-size: 28rpx;
  margin-right: 12rpx;
  flex-shrink: 0;
}
.pickup-addr-text {
  font-size: 26rpx;
  color: #b45309;
  line-height: 1.5;
}
</style>
