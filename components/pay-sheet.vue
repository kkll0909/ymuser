<template>
  <view class="pay-sheet">
    <!-- 遮罩 -->
    <view class="mask" @click="close"></view>

    <!-- 底部抽屉 -->
    <view class="sheet">
      <view class="sheet-header flex-between">
        <text class="sheet-title text-bold">{{ settle ? t('order.settle') : t('order.pay') }}</text>
        <text class="sheet-close" @click="close">✕</text>
      </view>

      <scroll-view class="sheet-body" scroll-y>
        <!-- 加载中 -->
        <view v-if="loading" class="state-wrap flex-center p-30">
          <text class="text-secondary">{{ t('common.loading') }}</text>
        </view>

        <!-- 选择支付方式（非 alipay/wechat 容器，或堂食结账） -->
        <view v-else-if="showPicker" class="picker-wrap">
          <view class="pay-amount flex-center">
            <text class="amount-label text-secondary">{{ t('pay.amount') }}</text>
            <text class="amount-value">{{ amountText }}</text>
          </view>
          <text class="picker-title text-bold">{{ t('pay.chooseChannel') }}</text>
          <view v-if="settle" class="channel-item flex-between" @click="payByChannel('balance')">
            <view class="flex align-center">
              <text class="channel-icon">💰</text>
              <text class="channel-name">{{ t('pay.balance') }}</text>
            </view>
            <text class="channel-arrow">›</text>
          </view>
          <view class="channel-item flex-between" @click="payByChannel('alipay')">
            <view class="flex align-center">
              <text class="channel-icon">💙</text>
              <text class="channel-name">{{ t('pay.alipay') }}</text>
            </view>
            <text class="channel-arrow">›</text>
          </view>
          <view class="channel-item flex-between" @click="payByChannel('vn_bank')">
            <view class="flex align-center">
              <text class="channel-icon">🏦</text>
              <text class="channel-name">{{ t('pay.vnBank') }}</text>
            </view>
            <text class="channel-arrow">›</text>
          </view>
          <view v-if="settle" class="channel-item flex-between" @click="payByChannel('wechat')">
            <view class="flex align-center">
              <text class="channel-icon">💚</text>
              <text class="channel-name">{{ t('pay.wechat') }}</text>
            </view>
            <text class="channel-arrow">›</text>
          </view>
        </view>

        <!-- 二维码展示 -->
        <view v-else-if="qrUrl" class="qr-wrap">
          <view class="qr-amount">
            <text class="amount-label">{{ t('pay.amount') }}</text>
            <text class="amount-value">{{ amountText }}</text>
          </view>
          <view class="qr-box">
            <image :src="qrUrl" class="qr-img" mode="aspectFit" :show-menu-by-longpress="true" />
          </view>
          <text class="qr-hint">{{ qrHint }}</text>
          <text v-if="countdownText" class="countdown">{{ countdownText }}</text>
        </view>
      </scroll-view>

      <!-- 底部操作 -->
      <view v-if="!loading" class="sheet-footer">
        <!-- 二维码（银行/支付宝）：保存二维码 + 我已完成支付 并排 -->
        <view v-if="qrUrl && qrType !== 'wechat'" class="footer-row">
          <view v-if="!expired" class="sheet-btn sheet-btn-solid" @click="saveQr">{{ t('pay.saveQr') }}</view>
          <view v-else class="sheet-btn sheet-btn-retry" @click="retryPay">{{ t('pay.retry') }}</view>
          <view class="sheet-btn sheet-btn-primary" @click="confirmPaid">{{ confirming ? t('pay.confirming') : t('pay.paidDone') }}</view>
        </view>
        <!-- 微信：长按识别，单个 我已完成支付 -->
        <view v-else-if="qrUrl && qrType === 'wechat'" class="sheet-btn sheet-btn-primary" @click="confirmPaid">{{ confirming ? t('pay.confirming') : t('pay.paidDone') }}</view>
        <!-- 其他：单个按钮 -->
        <view v-else class="sheet-btn sheet-btn-primary" @click="close">{{ qrUrl ? t('pay.paidDone') : t('common.cancel') }}</view>
      </view>
    </view>
  </view>
</template>

<script>
import { $t, formatMoney } from '@/utils/i18n.js'
import { orderApi } from '@/api/index.js'
import { detectContainer, openSystemBrowser, resolveJumpUrl, makeQrDataUrl } from '@/utils/pay.js'

export default {
  name: 'PaySheet',
  props: {
    orderId: { type: Number, default: 0 },
    amount: { type: [Number, String], default: 0 },
    // 堂食结账模式：始终显示支付方式选择（含现金/余额/微信），不自动按容器发起支付
    settle: { type: Boolean, default: false },
  },
  emits: ['close'],
  data() {
    return {
      container: 'browser',
      loading: true,
      showPicker: false,
      qrUrl: '',
      qrType: '',
      qrContent: '',
      amountText: '',
      countdownText: '',
      countdownTimer: null,
      expired: false,
      pendingPayload: null,
      confirming: false,
      pollTimer: null,
      pollCount: 0,
    }
  },
  computed: {
    qrHint() {
      return this.qrType === 'wechat' ? $t('pay.scanWechatHint') : $t('pay.scanBankHint')
    },
  },
  mounted() {
    this.container = detectContainer()
    if (this.amount) {
      this.amountText = this.formatAmount(this.amount)
    }
    if (!this.orderId) {
      uni.showToast({ title: $t('order.submitFail'), icon: 'none' })
      setTimeout(() => this.close(), 800)
      return
    }
    this.start()
  },
  beforeUnmount() {
    this.clearTimer()
    this.clearPoll()
  },
  methods: {
    t(key) { return $t(key) },

    clearTimer() {
      if (this.countdownTimer) {
        clearInterval(this.countdownTimer)
        this.countdownTimer = null
      }
    },

    clearPoll() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer)
        this.pollTimer = null
      }
    },

    confirmPaid() {
      if (this.confirming) return
      this.confirming = true
      this.pollCount = 0
      this.checkOrderPaid(true)
      this.pollTimer = setInterval(() => this.checkOrderPaid(false), 3000)
    },

    async checkOrderPaid(manual) {
      try {
        const res = await orderApi.getOrderDetail(this.orderId)
        const d = res && res.data
        if (d && Number(d.pay_status) === 1) {
          this.confirming = false
          this.clearPoll()
          this.close()
          return
        }
        this.pollCount++
        if (this.pollCount >= 10) {
          this.confirming = false
          this.clearPoll()
          uni.showToast({ title: $t('pay.confirmTimeout'), icon: 'none' })
          this.close()
        } else if (manual) {
          uni.showToast({ title: $t('pay.confirming'), icon: 'none' })
        }
      } catch (e) {
        if (manual) uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      }
    },

    close() {
      this.clearTimer()
      this.clearPoll()
      this.$emit('close')
    },

    async start() {
      this.loading = true
      const c = this.container
      if (!this.settle && c === 'alipay') {
        await this.doPay({ container: 'alipay' })
      } else if (!this.settle && c === 'wechat') {
        await this.doPay({ container: 'wechat' })
      } else {
        this.showPicker = true
        this.loading = false
      }
    },

    payByChannel(channel) {
      // 余额扣除真实资金，二次确认
      if (channel === 'balance') {
        const amount = this.formatAmount(this.amount)
        uni.showModal({
          title: $t('order.balance'),
          content: $t('order.balancePayConfirm') + ' ' + amount,
          confirmText: $t('order.pay'),
          cancelText: $t('common.cancel'),
          success: (res) => {
            if (res.confirm) this.doPayChannel(channel)
          },
        })
        return
      }
      this.doPayChannel(channel)
    },

    doPayChannel(channel) {
      this.showPicker = false
      this.loading = true
      const payloads = {
        balance: { pay_channel: 'balance' },
        alipay: this.container === 'alipay' ? { container: 'alipay' } : { pay_channel: 'alipay' },
        vn_bank: { pay_channel: 'vn_bank' },
        wechat: { container: 'wechat' },
      }
      this.doPay(payloads[channel] || { pay_channel: channel })
    },

    async doPay(payload) {
      this.pendingPayload = payload
      this.loading = true
      try {
        const res = await orderApi.payOrder(this.orderId, payload)
        if (res.code === 1 && res.data) {
          this.handleAction(res.data)
        } else {
          this.fail(res.msg)
        }
      } catch (e) {
        this.fail(e.msg)
      }
    },

    handleAction(data) {
      this.loading = false
      const action = data.action
      if (!action) {
        // 同步结账（现金/余额）：data = { order_id, status, pay_status }
        uni.showToast({ title: $t('order.paySuccess'), icon: 'success' })
        setTimeout(() => this.close(), 600)
        return
      }
      if (action === 'redirect') {
        // 支付宝内直接跳转
        // #ifdef H5
        window.location.href = data.payment_url
        // #endif
        // #ifdef APP-PLUS
        if (data.payment_url) openSystemBrowser(data.payment_url)
        // #endif
      } else if (action === 'open_app') {
        openSystemBrowser(resolveJumpUrl(data.jump_url))
      } else if (action === 'show_qr') {
        this.qrType = data.qr_type || ''
        this.qrContent = data.qr_content || data.payment_url || ''
        // ECOPAY 金额统一是越南盾
        if (data.amount != null) {
          this.amountText = this.formatVnd(data.amount)
        }
        if (this.qrContent) {
          this.qrUrl = makeQrDataUrl(this.qrContent, 8, 4)
        }
        this.startCountdown(data.expired_time)
      } else {
        this.fail('unknown_action')
      }
    },

    startCountdown(seconds) {
      this.clearTimer()
      let remain = Math.max(0, parseInt(seconds) || 0)
      if (remain <= 0) {
        this.expired = true
        return
      }
      this.expired = false
      const tick = () => {
        const m = Math.floor(remain / 60)
        const s = remain % 60
        this.countdownText = $t('pay.expireIn') + ' ' + m + ':' + String(s).padStart(2, '0')
        if (remain <= 0) {
          this.clearTimer()
          this.expired = true
          this.countdownText = ''
        }
        remain--
      }
      tick()
      this.countdownTimer = setInterval(tick, 1000)
    },

    formatAmount(amount) {
      return formatMoney(Number(amount) || 0)
    },

    formatVnd(amount) {
      const v = Number(amount) || 0
      const k = v / 1000
      return '₫' + (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)) + 'K'
    },

    saveQr() {
      // #ifdef H5
      const a = document.createElement('a')
      a.href = this.qrUrl
      a.download = 'payment_qr.png'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      // #endif
      // #ifdef APP-PLUS
      uni.showToast({ title: $t('pay.longPressSave'), icon: 'none' })
      // #endif
    },

    retryPay() {
      if (this.pendingPayload) {
        this.doPay(this.pendingPayload)
      }
    },

    fail(msg) {
      this.loading = false
      uni.showToast({ title: msg || $t('common.fail'), icon: 'none' })
      setTimeout(() => this.close(), 1200)
    },
  },
}
</script>

<style lang="scss" scoped>
.pay-sheet {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 9990;
}
.mask {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
}
.sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  overflow: hidden;
  animation: sheet-up 0.25s ease;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
}
@keyframes sheet-up {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
.sheet-header {
  padding: 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}
.sheet-title { font-size: 32rpx; }
.sheet-close { color: #999; font-size: 36rpx; padding: 10rpx; }
.sheet-body {
  flex: 1;
  min-height: 0;
  padding: 30rpx;
}
.state-wrap { padding: 60rpx 0; }
.pay-amount {
  flex-direction: column;
  padding-bottom: 24rpx;
  border-bottom: 1rpx solid #f0f0f0;
  margin-bottom: 24rpx;
}
.amount-label { font-size: 24rpx; }
.amount-value {
  font-size: 48rpx;
  font-weight: 800;
  color: #00A651;
  margin-top: 8rpx;
}
.picker-title { font-size: 28rpx; margin-bottom: 16rpx; }
.channel-item {
  padding: 26rpx 10rpx;
  border-bottom: 1rpx solid #f5f5f5;
}
.channel-item:active { background: #fafafa; }
.channel-icon { font-size: 40rpx; margin-right: 20rpx; }
.channel-name { font-size: 30rpx; }
.channel-arrow { color: #ccc; font-size: 36rpx; }
.qr-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 10rpx;
}
.qr-amount {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-bottom: 28rpx;
  margin-bottom: 28rpx;
  border-bottom: 1rpx solid #f0f0f0;
  width: 100%;
}
.qr-box {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20rpx;
  background: #fafafa;
  border-radius: 12rpx;
}
.qr-img {
  width: 380rpx;
  height: 380rpx;
}
.qr-hint {
  display: block;
  margin-top: 28rpx;
  font-size: 26rpx;
  color: #555;
  text-align: center;
  line-height: 1.5;
}
.countdown {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #999;
  text-align: center;
}
.sheet-footer {
  padding: 20rpx 30rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}
.footer-row {
  display: flex;
  gap: 20rpx;
}
.footer-row .sheet-btn {
  flex: 1;
}
.sheet-btn {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 600;
  padding: 0;
}
.sheet-btn-solid {
  background: #00A651;
  color: #fff;
}
.sheet-btn-solid:active { background: #33CC7A; }
.sheet-btn-retry {
  background: #ff9800;
  color: #fff;
}
.sheet-btn-primary {
  background: #fff;
  color: #00A651;
  border: 2rpx solid #00A651;
}
</style>
