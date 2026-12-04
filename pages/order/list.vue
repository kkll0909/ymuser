<template>
  <view class="order-page">
    <!-- Tab 切换 -->
    <view class="order-tabs">
      <view
        v-for="(tab, idx) in tabs"
        :key="idx"
        class="tab-item"
        :class="{ active: activeTab === idx }"
        @click="activeTab = idx"
      >
        <text>{{ tab }}</text>
        <view v-if="activeTab === idx" class="tab-line"></view>
      </view>
    </view>

    <!-- 订单列表 -->
    <scroll-view scroll-y class="order-list" @scrolltolower="loadMore">
      <!-- 空状态 -->
      <view v-if="!loading && !activeList.length" class="empty-state">
        <text class="empty-icon">{{ emptyIcon }}</text>
        <text class="empty-text">{{ emptyText }}</text>
      </view>

      <!-- 订单卡片 -->
      <view v-for="order in activeList" :key="order.id" class="order-card" @click="goDetail(order)">
        <!-- 头部 -->
        <view class="card-header">
          <view class="flex align-center flex-1" style="overflow:hidden;">
            <image :src="order.shopLogo" class="shop-logo" mode="aspectFill" />
            <view class="ml-10" style="overflow:hidden;">
              <view class="flex align-center">
                <text class="shop-name ellipsis">{{ order.shopName }}</text>
                <text :class="['order-type-tag', typeTagClass(order.type)]">{{ typeText(order.type) }}</text>
              </view>
              <text class="order-no">{{ order.orderNo }}</text>
            </view>
          </view>
          <text :class="['status-tag', statusTagClass(order.status)]">{{ statusText(order.status) }}</text>
        </view>

        <!-- 商品图片 + 摘要 -->
        <view class="items-row" v-if="order.itemImages.length">
          <image
            v-for="(img, i) in order.itemImages"
            :key="i"
            :src="img"
            class="item-thumb"
            mode="aspectFill"
          />
          <view v-if="order.itemCount > order.itemImages.length" class="item-thumb item-thumb-more">
            <text>+{{ order.itemCount - order.itemImages.length }}</text>
          </view>
        </view>
        <view class="items-summary ellipsis">{{ order.itemsSummary }}</view>

        <!-- 取餐码 + 支付方式 -->
        <view class="order-tags mt-14" v-if="order.pickupCode || order.payMethod">
          <text v-if="order.pickupCode" class="tag-pickup-code">{{ t('order.pickupCode') }}: {{ order.pickupCode }}</text>
          <text v-if="order.payMethod" class="tag-pay-method">{{ payLabel(order.payMethod) }}</text>
        </view>

        <!-- 额外信息 -->
        <view v-if="order.extraInfo" class="extra-info">
          <text>{{ order.extraInfo }}</text>
        </view>

        <!-- 分割线 -->
        <view class="card-divider"></view>

        <!-- 底部 -->
        <view class="card-footer">
          <text class="order-time">{{ order.orderTime }}</text>
          <view class="flex align-center" style="gap: 16rpx;">
            <text class="order-amount">{{ formatMoney(order.totalAmount) }}</text>
            <view v-if="order.shopId" class="btn btn-outline btn-sm" @click.stop="contactShop(order)">{{ t('message.contactShop') }}</view>
            <!-- 待支付 -->
            <template v-if="activeTab === 0">
              <view class="btn btn-outline btn-sm" @click.stop="cancelOrder(order)">{{ t('order.cancel') }}</view>
              <view class="btn btn-primary btn-sm" @click.stop="goPay(order)">{{ order.type === 3 ? t('order.settle') : t('order.pay') }}</view>
            </template>
            <!-- 待接单 -->
            <template v-else-if="activeTab === 1">
              <view class="btn btn-outline btn-sm" @click.stop="cancelOrder(order)">{{ t('order.cancel') }}</view>
            </template>
            <!-- 进行中 -->
            <template v-else-if="activeTab === 2">
              <view v-if="order.status === 1" class="btn btn-outline btn-sm" @click.stop="cancelOrder(order)">{{ t('order.cancel') }}</view>
              <view v-if="order.status === 3" class="btn btn-primary btn-sm" @click.stop="confirmReceive(order)">{{ t('order.confirmReceive') }}</view>
              <view v-if="order.status === 8 && order.type === 2" class="btn btn-primary btn-sm" @click.stop="confirmReceive(order)">{{ t('order.confirmPickup') }}</view>
            </template>
            <!-- 已完成 -->
            <template v-else-if="activeTab === 3">
              <view v-if="order.type === 3 && order.payStatus === 0" class="btn btn-primary btn-sm" @click.stop="goPay(order)">{{ t('order.settle') }}</view>
              <view v-if="!order.reviewed" class="btn btn-outline btn-sm" @click.stop="goReview(order)">{{ t('order.review') }}</view>
            </template>
            <!-- 退款/售后 -->
            <text v-else-if="activeTab === 4 && order.refundReason" class="refund-reason">{{ order.refundReason }}</text>
          </view>
        </view>
      </view>

      <!-- 加载更多 -->
      <view v-if="loading" class="loading-tip">{{ t('common.loading') }}</view>
      <view v-else-if="!hasMore && activeList.length" class="loading-tip">{{ t('common.noMore') }}</view>
    </scroll-view>
  </view>

  <!-- 底部支付弹窗 -->
  <pay-sheet
    v-if="paySheetVisible"
    :order-id="payOrderId"
    :amount="payAmount"
    :settle="settleMode"
    @close="onPaySheetClose"
  />

  <!-- 订单评价弹窗 -->
  <review-sheet
    v-if="reviewOrderId"
    :order-id="reviewOrderId"
    @close="reviewOrderId = 0"
    @success="onReviewSuccess"
  />
</template>

<script>
import { i18n, $t, formatMoney } from '@/utils/i18n.js'
import { orderApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'
import { mapOrderItem } from '@/utils/order.js'
import { formatDateTime } from '@/utils/time.js'
import PaySheet from '@/components/pay-sheet.vue'
import ReviewSheet from '@/components/review-sheet.vue'

const EMPTY_ICONS = ['💳', '⏳', '📋', '✅', '💰']
const EMPTY_KEYS = ['order.noWaitPay', 'order.noUnpaid', 'order.noPending', 'order.noCompleted', 'order.noRefund']

// 最多显示的商品缩略图数量
const MAX_THUMBS = 4

export default {
  components: { PaySheet, ReviewSheet },
  data() {
    return {
      activeTab: 0,
      paySheetVisible: false,
      payOrderId: 0,
      payAmount: 0,
      settleMode: false,
      reviewOrderId: 0,
      tabs: [$t('order.waitPay'), $t('order.unpaid'), $t('order.pending'), $t('order.completed'), $t('order.refundTab')],
      shopId: 0,
      entryType: 0,
      allOrders: [],
      loading: true,
      page: 1,
      total: 0,
      hasMore: false,
    }
  },
  computed: {
    lang() { return i18n.lang },
    filteredOrders() {
      let list = this.allOrders
      if (this.entryType === 3) {
        list = list.filter(o => o.type === 3)
      } else if (this.entryType === 1 || this.entryType === 2) {
        list = list.filter(o => o.type === this.entryType)
      } else {
        // S1-2：从「Đơn hàng」入口进入时展示全部订单类型（含堂食 type=3）
        list = list
      }
      if (this.shopId) {
        list = list.filter(o => o.shopId === this.shopId)
      }
      return list
    },
    activeList() {
      const map = {
        0: this.filteredOrders.filter(o => o.payStatus === 0 && o.payMethod !== 'cod' && ![4, 5, 6, 7].includes(o.status)),
        1: this.filteredOrders.filter(o => o.status === 0 && (o.payStatus === 1 || o.payMethod === 'cod')),
        2: this.filteredOrders.filter(o => [1, 2, 3, 8].includes(o.status)),
        3: this.filteredOrders.filter(o => o.status === 4),
        4: this.filteredOrders.filter(o => [5, 6, 7].includes(o.status)),
      }
      return map[this.activeTab] || []
    },
    emptyIcon() { return EMPTY_ICONS[this.activeTab] || '' },
    emptyText() { return this.t(EMPTY_KEYS[this.activeTab] || '') },
  },
  watch: {
    lang() { this.updateTabs() },
  },
  onLoad(options) {
    if (options) {
      this.shopId = parseInt(options.shop_id) || 0
      this.entryType = parseInt(options.type) || 0
    }
  },
  onShow() {
    if (this.entryType === 3) {
      uni.setNavigationBarTitle({ title: $t('order.title') + ' - ' + $t('order.dinein') })
    } else if (this.shopId) {
      uni.setNavigationBarTitle({ title: $t('order.title') + ' - ' + $t('order.shopOrders') })
    } else {
      uni.setNavigationBarTitle({ title: $t('order.title') })
    }
    this.updateTabs()
    this.page = 1
    this.allOrders = []
    this.fetchOrders()
  },
  methods: {
    t(key) { return $t(key) },
    formatMoney,
    imgUrl,

    updateTabs() {
      this.tabs = [this.t('order.waitPay'), this.t('order.unpaid'), this.t('order.pending'), this.t('order.completed'), this.t('order.refundTab')]
    },

    async fetchOrders() {
      this.loading = true
      try {
        const params = { page: this.page, per_page: 20 }
        if (this.shopId) params.shop_id = this.shopId
        if (this.entryType === 3) params.type = 3
        const res = await orderApi.getOrderList(params)
        const list = res.data?.data || res.data || []
        const orders = (Array.isArray(list) ? list : []).map(o => this.mapOrder(o))
        if (this.page === 1) {
          this.allOrders = orders
        } else {
          this.allOrders = this.allOrders.concat(orders)
        }
        this.total = res.data?.total || 0
        this.hasMore = this.allOrders.length < this.total
      } catch (e) {
        // keep empty
      } finally {
        this.loading = false
      }
    },

    loadMore() {
      if (this.loading || !this.hasMore) return
      this.page++
      this.fetchOrders()
    },

    mapOrder(apiOrder) {
      const isVi = i18n.lang === 'vi'
      const items = apiOrder.items || []
      const images = []
      const names = []
      items.forEach(item => {
        const img = this.imgUrl(item.product_logo || item.image || item.logo) || ''
        if (img) images.push(img)
        const name = mapOrderItem(item, isVi).name || item.product_name || item.title || item.name || ''
        if (name) names.push(name + (item.quantity > 1 ? ' x' + item.quantity : ''))
      })

      // 额外信息
      let extraInfo = ''
      const addr = apiOrder.address?.detail || apiOrder.address || ''
      const tableNo = apiOrder.table_no || apiOrder.table?.table_no || ''
      const pickupAddr = [apiOrder.pickup_addr || apiOrder.shop?.address, apiOrder.shop?.city, apiOrder.shop?.province].filter(Boolean).join(', ') || ''
      if (apiOrder.type === 1 && addr) extraInfo = '📍 ' + addr
      else if (apiOrder.type === 3 && tableNo) extraInfo = this.t('order.tableInfo') + ': ' + tableNo + ' | ' + this.t('order.eaterNum') + ': ' + (apiOrder.eater_num || 0)
      else if (apiOrder.type === 2 && pickupAddr) extraInfo = '📍 ' + pickupAddr

      // 时间格式化
      const time = apiOrder.created_at || apiOrder.order_time || ''
      const orderTime = formatDateTime(time)

      return {
        id: apiOrder.id,
        orderNo: apiOrder.order_no || '',
        shopId: Number(apiOrder.shop_id) || 0,
        shopName: apiOrder.shop?.shop_name || '',
        shopLogo: apiOrder.shop?.logo || '/static/logo.png',
        type: Number(apiOrder.type) || 1,
        status: Number(apiOrder.status) || 0,
        itemImages: images.slice(0, MAX_THUMBS),
        itemsSummary: names.join(', ') || apiOrder.items_summary || '',
        itemCount: items.reduce((sum, i) => sum + (i.quantity || 1), 0) || items.length,
        totalAmount: parseFloat(apiOrder.actual_amount_vnd || apiOrder.total_amount_vnd || apiOrder.actual_amount || apiOrder.total_amount) || 0,
        currency: apiOrder.currency || 'VND',
        extraInfo,
        pickupCode: apiOrder.pickup_code || apiOrder.verify_code || '',
        payMethod: apiOrder.pay_type || '',
        payStatus: Number(apiOrder.pay_status) || 0,
        orderTime,
        refundReason: apiOrder.refund_reason || '',
        reviewed: apiOrder.reviewed || false,
      }
    },

    statusText(s) {
      const map = { 0: 'order.status0', 1: 'order.status1', 2: 'order.status2', 3: 'order.status3', 4: 'order.status4', 5: 'order.status5', 6: 'order.status6', 7: 'order.status7', 8: 'order.status8' }
      return this.t(map[s] || 'order.status0')
    },
    statusTagClass(s) {
      if (s === 0) return 'tag-warning'
      if ((s >= 1 && s <= 3) || s === 8) return 'tag-info'
      if (s === 4) return 'tag-success'
      if (s === 5) return 'tag-default'
      if (s === 6 || s === 7) return 'tag-danger'
      return 'tag-default'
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

    goDetail(order) { uni.navigateTo({ url: `/pages/order/detail?id=${order.id}&type=${order.type}` }) },
    contactShop(order) {
      if (!order.shopId) return
      uni.navigateTo({ url: '/pages/message/chat?peer=' + encodeURIComponent('shop:' + order.shopId) + '&name=' + encodeURIComponent(order.shopName || '') })
    },
    goPay(order) {
      // 堂食：结账（余额/支付宝/越南银行/微信），走 settle 模式，与详情页一致
      if (order.type === 3) {
        this.settleMode = true
        this.payOrderId = order.id
        this.payAmount = order.totalAmount || 0
        this.paySheetVisible = true
        return
      }
      this.settleMode = false
      if (order.payMethod === 'balance') {
        this.payBalance(order)
        return
      }
      this.payOrderId = order.id
      this.payAmount = order.totalAmount || 0
      this.paySheetVisible = true
    },

    payBalance(order) {
      const amount = this.formatMoney(order.totalAmount)
      uni.showModal({
        title: this.t('order.balance'),
        content: this.t('order.balancePayConfirm') + ' ' + amount,
        confirmText: this.t('order.pay'),
        cancelText: this.t('common.cancel'),
        success: async (res) => {
          if (!res.confirm) return
          try {
            await orderApi.payOrder(order.id, { pay_channel: 'balance' })
            uni.showToast({ title: this.t('order.paySuccess'), icon: 'success' })
            this.fetchOrders()
          } catch (e) {
            uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
          }
        },
      })
    },

    onPaySheetClose() {
      this.paySheetVisible = false
      this.payOrderId = 0
      this.payAmount = 0
      this.settleMode = false
      // 支付完成后刷新订单状态
      this.fetchOrders()
    },
    cancelOrder(order) {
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
            orderApi.cancelOrder(order.id, payload).then(() => {
              uni.showToast({ title: this.t('common.success'), icon: 'success' })
              this.fetchOrders()
            }).catch(e => {
              uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
            })
          }
        },
      })
    },
    confirmReceive(order) {
      uni.showModal({
        title: this.t('order.confirmReceive'),
        content: this.t('order.confirmReceiveConfirm'),
        confirmText: this.t('common.confirm'),
        cancelText: this.t('common.cancel'),
        success: async (res) => {
          if (res.confirm) {
            try {
              await orderApi.receiveOrder(order.id)
              order.status = 4
              order.reviewed = false
              uni.showToast({ title: this.t('common.success'), icon: 'success' })
            } catch (e) {
              uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
            }
          }
        },
      })
    },
    payLabel(pt) {
      const map = { wechat: 'order.wechat', alipay: 'order.alipay', cod: 'order.cod', balance: 'order.balance', vn_bank: 'order.vnBank', ecopay: 'order.ecopay' }
      return this.t(map[pt] || pt)
    },
    goReview(order) {
      this.reviewOrderId = order.id
    },
    onReviewSuccess(orderId) {
      this.reviewOrderId = 0
      const order = this.allOrders.find(o => Number(o.id) === Number(orderId))
      if (order) order.reviewed = true
    },
    async reBuy(order) {
      // 堂食：跳转门店页
      if (order.type === 3) {
        uni.navigateTo({ url: `/pages/shop/index?shop_id=${order.shopId}` })
        return
      }
      try {
        const res = await orderApi.reorderOrder(order.id)
        if (res.code === 1) {
          uni.showToast({ title: res.msg || this.t('common.success'), icon: 'success' })
          if (res.data && res.data.id) {
            uni.navigateTo({ url: `/pages/order/detail?id=${res.data.id}&type=${order.type}` })
          }
        }
      } catch (e) {
        uni.showToast({ title: e.msg || this.t('common.fail'), icon: 'none' })
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.order-page {
  height: 100vh;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

// === Tabs ===
.order-tabs {
  display: flex;
  background: #fff;
}
.tab-item {
  flex: 1;
  text-align: center;
  padding: 24rpx 0;
  font-size: 28rpx;
  color: #666;
  position: relative;
}
.tab-item.active {
  color: #00A651;
  font-weight: 700;
}
.tab-line {
  position: absolute;
  bottom: 4rpx;
  left: 50%;
  transform: translateX(-50%);
  width: 40rpx;
  height: 4rpx;
  background: #00A651;
  border-radius: 2rpx;
}

// === List ===
.order-list {
  flex: 1;
  height: 0;
  padding: 16rpx 0;
}

// === Card ===
.order-card {
  background: #fff;
  border-radius: 16rpx;
  margin: 0 20rpx 20rpx;
  padding: 24rpx;
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.shop-logo {
  width: 44rpx;
  height: 44rpx;
  border-radius: 8rpx;
  flex-shrink: 0;
  background: #f0f0f0;
}
.shop-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #222;
  max-width: 280rpx;
}
.order-no {
  font-size: 22rpx;
  color: #aaa;
  margin-top: 2rpx;
}
.order-type-tag {
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 4rpx;
  margin-left: 10rpx;
  flex-shrink: 0;
}
.order-type-tag.type-delivery { background: #fff0e6; color: #fa8c16; }
.order-type-tag.type-pickup   { background: #e6f7ff; color: #1890ff; }
.order-type-tag.type-dinein   { background: #f0fdf4; color: #00A651; }

.status-tag {
  font-size: 24rpx;
  flex-shrink: 0;
}
.status-tag.tag-warning { color: #faad14; }
.status-tag.tag-info    { color: #1890ff; }
.status-tag.tag-success { color: #52c41a; }
.status-tag.tag-default { color: #999; }
.status-tag.tag-danger  { color: #ff4d4f; }

// === 商品缩略图 ===
.items-row {
  display: flex;
  margin-top: 18rpx;
  gap: 10rpx;
}
.item-thumb {
  width: 80rpx;
  height: 80rpx;
  border-radius: 8rpx;
  background: #f5f5f5;
  flex-shrink: 0;
}
.item-thumb-more {
  background: #eee;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  color: #999;
}

// === 商品摘要 ===
.items-summary {
  font-size: 24rpx;
  color: #888;
  margin-top: 14rpx;
  line-height: 1.5;
}

// === 取餐码 + 支付方式 ===
.order-tags {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-wrap: wrap;
}
.tag-pickup-code {
  font-size: 26rpx;
  font-weight: 700;
  color: #00A651;
  background: #f0fdf4;
  padding: 6rpx 16rpx;
  border-radius: 8rpx;
}
.tag-pay-method {
  font-size: 24rpx;
  color: #1890ff;
  background: #e6f7ff;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
}

// === 额外信息 ===
.extra-info {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #888;
  background: #f9f9f9;
  padding: 8rpx 14rpx;
  border-radius: 8rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

// === 分割线 ===
.card-divider {
  height: 1rpx;
  background: #f0f0f0;
  margin: 18rpx 0 14rpx;
}

// === 底部 ===
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.order-time {
  font-size: 22rpx;
  color: #bbb;
  flex-shrink: 0;
}
.order-amount {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
}

// === 退款原因 ===
.refund-reason {
  font-size: 24rpx;
  color: #ff4d4f;
}

// === 空状态 ===
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-top: 200rpx;
}
.empty-icon {
  font-size: 80rpx;
  margin-bottom: 24rpx;
}
.empty-text {
  font-size: 28rpx;
  color: #aaa;
}

// === 加载提示 ===
.loading-tip {
  text-align: center;
  padding: 30rpx;
  font-size: 24rpx;
  color: #bbb;
}
</style>
