<template>
  <view class="recharge-page">
    <!-- 加载中 -->
    <view v-if="loading" class="state-wrap flex-center">
      <text class="text-secondary">{{ t('common.loading') }}</text>
    </view>

    <!-- 选择支付方式（非 alipay/wechat 容器） -->
    <view v-else-if="step === 'picker'" class="picker-wrap">
      <view class="pay-card">
        <view class="pay-amount flex-center">
          <text class="amount-label text-secondary">{{ t('wallet.amount') }}</text>
          <text class="amount-value">{{ formatVnd(amountVnd) }}</text>
        </view>
        <text class="picker-title text-bold">{{ t('pay.chooseChannel') }}</text>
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
        <view class="channel-cancel text-center" @click="backToAmount">{{ t('common.cancel') }}</view>
      </view>
    </view>

    <!-- 二维码展示 -->
    <view v-else-if="step === 'qr'" class="qr-wrap">
      <view class="pay-card">
        <view class="pay-amount flex-center">
          <text class="amount-label text-secondary">{{ t('wallet.amount') }}</text>
          <text class="amount-value">{{ formatVnd(amountVnd) }}</text>
        </view>
        <view class="qr-box flex-center">
          <image :src="qrUrl" class="qr-img" mode="aspectFit" :show-menu-by-longpress="true" />
        </view>
        <text class="qr-hint text-center">{{ qrHint }}</text>
        <view v-if="countdownText" class="countdown text-center text-secondary">{{ countdownText }}</view>
        <view v-if="qrType === 'bank'" class="save-btn" @click="saveQr">{{ t('pay.saveQr') }}</view>
        <view v-else-if="expired" class="retry-btn" @click="retryPay">{{ t('pay.retry') }}</view>
        <view class="channel-cancel text-center" @click="confirmPaid">{{ t('pay.paidDone') }}</view>
      </view>
    </view>

    <!-- 拉起第三方 App 后等待确认 -->
    <view v-else-if="step === 'paying'" class="paying-wrap">
      <view class="pay-card">
        <view class="pay-amount flex-center">
          <text class="amount-label text-secondary">{{ t('wallet.amount') }}</text>
          <text class="amount-value">{{ formatVnd(amountVnd) }}</text>
        </view>
        <text class="paying-hint text-center">{{ t('wallet.payHint') }}</text>
        <view class="paid-btn" @click="confirmPaid">{{ t('pay.paidDone') }}</view>
        <view class="channel-cancel text-center" @click="backToAmount">{{ t('common.cancel') }}</view>
      </view>
    </view>

    <!-- 输入金额 -->
    <view v-else class="amount-wrap">
      <view class="balance-card flex-between">
        <view>
          <text class="balance-label">{{ t('wallet.balance') }}</text>
          <text class="balance-value">{{ balanceText }}</text>
        </view>
        <text class="balance-sub">{{ balanceSubText }}</text>
      </view>

      <view class="amount-card">
        <text class="field-label">{{ t('wallet.amount') }} (VND)</text>
        <input
          class="amount-input"
          type="number"
          v-model="amountInput"
          :placeholder="t('wallet.amountPlaceholder')"
          placeholder-class="input-ph"
        />
        <view class="quick-chips">
          <view
            v-for="c in quickAmounts"
            :key="c"
            :class="['chip', Number(amountInput) === c ? 'chip-active' : '']"
            @click="amountInput = String(c)"
          >{{ formatVnd(c) }}</view>
        </view>
        <text class="range-hint">{{ minHint }} · {{ maxHint }}</text>
        <button class="btn btn-primary recharge-btn" @click="submitAmount">{{ t('wallet.rechargeNow') }}</button>
      </view>
    </view>
  </view>
</template>

<script>
import { i18n, $t, formatVnd } from '@/utils/i18n.js'
import { walletApi } from '@/api/index.js'
import { detectContainer, openSystemBrowser, resolveJumpUrl, makeQrDataUrl } from '@/utils/pay.js'

const QUICK_AMOUNTS = [100000, 200000, 500000, 1000000, 2000000]

export default {
  data() {
    return {
      loading: true,
      step: 'amount', // amount | picker | qr | paying
      container: 'browser',
      amountInput: '',
      amountVnd: 0,
      config: { min_vnd: 10000, max_vnd: 50000000 },
      wallet: { balance: 0, balance_vnd: 0 },
      // 支付状态
      qrUrl: '',
      qrType: '',
      qrContent: '',
      countdownText: '',
      countdownTimer: null,
      expired: false,
      pendingPayload: null,
      rechargeNo: '',
      rechargeId: 0,
      pollTimer: null,
    }
  },
  computed: {
    isVi() { return i18n.lang === 'vi' },
    balanceText() {
      return formatVnd(this.wallet.balance_vnd)
    },
    balanceSubText() {
      return ''
    },
    quickAmounts() {
      const min = Number(this.config.min_vnd) || 0
      const max = Number(this.config.max_vnd) || 0
      return QUICK_AMOUNTS.filter(c => c >= min && (max <= 0 || c <= max))
    },
    minHint() {
      return $t('wallet.minHint').replace('{amount}', formatVnd(this.config.min_vnd))
    },
    maxHint() {
      return $t('wallet.maxHint').replace('{amount}', formatVnd(this.config.max_vnd))
    },
    qrHint() {
      return this.qrType === 'wechat' ? $t('pay.scanWechatHint') : $t('pay.scanBankHint')
    },
  },
  onLoad() {
    uni.setNavigationBarTitle({ title: $t('wallet.recharge') })
    this.container = detectContainer()
    this.init()
  },
  onUnload() {
    this.clearTimer()
    this.clearPoll()
  },
  methods: {
    t(key) { return $t(key) },
    formatVnd,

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

    async init() {
      this.loading = true
      try {
        const res = await walletApi.getWalletConfig()
        if (res.code === 1 && res.data) this.config = Object.assign({}, this.config, res.data)
      } catch (e) { /* 静默 */ }
      try {
        const res = await walletApi.getWallet()
        if (res.code === 1 && res.data) this.wallet = Object.assign({}, this.wallet, res.data)
      } catch (e) { /* 静默 */ }
      this.loading = false
    },

    submitAmount() {
      const v = Math.floor(Number(this.amountInput) || 0)
      if (v <= 0) {
        uni.showToast({ title: $t('wallet.invalidAmount'), icon: 'none' })
        return
      }
      const min = Number(this.config.min_vnd) || 0
      const max = Number(this.config.max_vnd) || 0
      if (v < min || (max > 0 && v > max)) {
        uni.showToast({ title: $t('wallet.outOfRange'), icon: 'none' })
        return
      }
      this.amountVnd = v
      this.start()
    },

    async start() {
      const c = this.container
      if (c === 'alipay') {
        await this.doRecharge({ container: 'alipay' })
      } else if (c === 'wechat') {
        await this.doRecharge({ container: 'wechat' })
      } else {
        this.step = 'picker'
      }
    },

    payByChannel(channel) {
      this.step = ''
      this.doRecharge({ pay_channel: channel })
    },

    async doRecharge(payload) {
      this.pendingPayload = payload
      this.loading = true
      const data = Object.assign({ amount_vnd: this.amountVnd }, payload)
      try {
        const res = await walletApi.recharge(data)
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
      this.rechargeNo = data.recharge_no || ''
      this.rechargeId = Number(data.id) || 0
      if (data.amount != null) this.amountVnd = Number(data.amount)
      const action = data.action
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
        this.step = 'paying'
        this.startPoll()
      } else if (action === 'show_qr') {
        this.qrType = data.qr_type || ''
        this.qrContent = data.qr_content || data.payment_url || ''
        if (this.qrContent) this.qrUrl = makeQrDataUrl(this.qrContent, 8, 4)
        this.step = 'qr'
        this.startCountdown(data.expired_time)
        this.startPoll()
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

    startPoll() {
      this.clearPoll()
      if (!this.rechargeNo) return
      this.pollTimer = setInterval(() => this.checkStatus(false), 3000)
    },

    // 手动/轮询查询充值状态（优先按 id 轮询 /wallet/recharge/:id，兼容无 id 时按 recharge_no 匹配）
    async checkStatus(manual) {
      try {
        const rec = await this.fetchRecharge()
        if (!rec) return
        if (rec.status === 1) {
          this.onRechargeSuccess()
        } else if (rec.status === 2) {
          this.clearPoll()
          uni.showToast({ title: $t('wallet.rechargeClosed'), icon: 'none' })
        } else if (rec.status === 3) {
          this.clearPoll()
          uni.showToast({ title: $t('wallet.rechargeFailed'), icon: 'none' })
        } else if (manual) {
          uni.showToast({ title: $t('wallet.rechargePending'), icon: 'none' })
        }
      } catch (e) {
        if (manual) uni.showToast({ title: $t('common.fail'), icon: 'none' })
      }
    },

    async fetchRecharge() {
      if (this.rechargeId) {
        const res = await walletApi.getRechargeDetail(this.rechargeId)
        return (res && res.code === 1 && res.data) ? res.data : null
      }
      const res = await walletApi.getRecharges({ page: 1, limit: 10 })
      const list = (res && res.code === 1 && res.data && res.data.list) || []
      return list.find(r => r.recharge_no === this.rechargeNo) || null
    },

    confirmPaid() {
      this.checkStatus(true)
    },

    onRechargeSuccess() {
      this.clearPoll()
      uni.showToast({ title: $t('wallet.rechargeSuccess'), icon: 'success' })
      setTimeout(() => this.goBack(), 900)
    },

    saveQr() {
      // #ifdef H5
      const a = document.createElement('a')
      a.href = this.qrUrl
      a.download = 'recharge_qr.png'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      // #endif
      // #ifdef APP-PLUS
      uni.showToast({ title: $t('pay.longPressSave'), icon: 'none' })
      // #endif
    },

    retryPay() {
      if (this.pendingPayload) this.doRecharge(this.pendingPayload)
    },

    backToAmount() {
      this.clearPoll()
      this.step = 'amount'
      this.qrUrl = ''
      this.qrContent = ''
      this.rechargeNo = ''
      this.rechargeId = 0
    },

    fail(msg) {
      this.loading = false
      uni.showToast({ title: msg || $t('common.fail'), icon: 'none' })
      setTimeout(() => this.backToAmount(), 1200)
    },

    goBack() {
      uni.navigateBack({ delta: 1, fail: () => uni.switchTab({ url: '/pages/mine/index' }) })
    },
  },
}
</script>

<style lang="scss" scoped>
.recharge-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding: 30rpx;
}
.state-wrap { padding-top: 200rpx; }

// ========== 余额卡片 ==========
.balance-card {
  background: linear-gradient(135deg, #00A651 0%, #007036 100%);
  border-radius: 20rpx;
  padding: 36rpx 32rpx;
  align-items: center;
}
.balance-label {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.7);
  display: block;
}
.balance-value {
  font-size: 44rpx;
  font-weight: 800;
  color: #fff;
  display: block;
  margin-top: 8rpx;
}
.balance-sub {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.65);
}

// ========== 金额输入 ==========
.amount-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 32rpx;
  margin-top: 24rpx;
}
.field-label {
  font-size: 26rpx;
  color: #666;
}
.amount-input {
  margin-top: 16rpx;
  height: 100rpx;
  font-size: 44rpx;
  font-weight: 700;
  border-bottom: 2rpx solid #f0f0f0;
}
.input-ph { color: #ccc; font-size: 30rpx; font-weight: 400; }
.quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 24rpx;
}
.chip {
  padding: 14rpx 26rpx;
  background: #f5f5f5;
  border-radius: 10rpx;
  font-size: 26rpx;
  color: #333;
  border: 2rpx solid transparent;
}
.chip-active {
  background: #f0fdf4;
  border-color: #00A651;
  color: #00A651;
  font-weight: 600;
}
.range-hint {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: #bbb;
}
.recharge-btn {
  margin-top: 30rpx;
  background: #00A651;
  color: #fff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 600;
}

// ========== 支付卡片（复用 pay 页风格） ==========
.picker-wrap, .qr-wrap, .paying-wrap { padding-top: 40rpx; }
.pay-card {
  background: #fff;
  border-radius: 20rpx;
  padding: 40rpx;
}
.pay-amount {
  flex-direction: column;
  padding-bottom: 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
  margin-bottom: 30rpx;
}
.amount-label { font-size: 24rpx; }
.amount-value {
  font-size: 56rpx;
  font-weight: 800;
  color: #00A651;
  margin-top: 10rpx;
}
.picker-title { font-size: 30rpx; margin-bottom: 20rpx; }
.channel-item {
  padding: 30rpx 10rpx;
  border-bottom: 1rpx solid #f5f5f5;
}
.channel-item:active { background: #fafafa; }
.channel-icon { font-size: 40rpx; margin-right: 20rpx; }
.channel-name { font-size: 30rpx; }
.channel-arrow { color: #ccc; font-size: 36rpx; }
.channel-cancel {
  margin-top: 30rpx;
  color: #999;
  font-size: 28rpx;
  padding: 20rpx;
}
.qr-box {
  padding: 20rpx;
  background: #fafafa;
  border-radius: 12rpx;
}
.qr-img { width: 440rpx; height: 440rpx; }
.qr-hint {
  display: block;
  margin-top: 24rpx;
  font-size: 28rpx;
  color: #333;
}
.countdown {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
}
.save-btn, .retry-btn, .paid-btn {
  margin-top: 30rpx;
  background: #00A651;
  color: #fff;
  text-align: center;
  border-radius: 40rpx;
  padding: 22rpx 0;
  font-size: 30rpx;
  font-weight: 600;
}
.retry-btn { background: #ff9800; }
.paying-hint {
  display: block;
  font-size: 28rpx;
  color: #333;
  margin-top: 20rpx;
}
.text-secondary { color: #999; }
.text-bold { font-weight: 700; }
.text-center { text-align: center; }
</style>
