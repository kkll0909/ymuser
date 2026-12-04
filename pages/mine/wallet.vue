<template>
  <view class="wallet-page">
    <!-- 余额卡片 -->
    <view class="wallet-card">
      <view class="wallet-bg"></view>
      <view class="wallet-content">
        <text class="wallet-label">{{ t('wallet.balance') }}</text>
        <text class="wallet-balance">{{ balanceText }}</text>
        <text class="wallet-sub">{{ balanceSubText }}</text>
        <view class="wallet-actions">
          <view class="action-btn action-recharge" @click="goRecharge">{{ t('wallet.recharge') }}</view>
          <view class="action-btn action-logs" @click="goLogs">{{ t('wallet.logs') }}</view>
        </view>
      </view>
    </view>

    <!-- 累计统计 -->
    <view class="stats-row">
      <view class="stat-card">
        <text class="stat-val">{{ formatVnd(wallet.total_recharge_vnd) }}</text>
        <text class="stat-lbl">{{ t('wallet.totalRecharge') }}</text>
      </view>
      <view class="stat-card">
        <text class="stat-val">{{ formatVnd(wallet.total_consume_vnd) }}</text>
        <text class="stat-lbl">{{ t('wallet.totalConsume') }}</text>
      </view>
      <view class="stat-card">
        <text class="stat-val">{{ formatVnd(wallet.total_refund_vnd) }}</text>
        <text class="stat-lbl">{{ t('wallet.totalRefund') }}</text>
      </view>
    </view>

    <!-- 最近明细 -->
    <view class="logs-card">
      <view class="logs-header flex-between">
        <text class="section-title">{{ t('wallet.logs') }}</text>
        <text class="text-primary text-sm" @click="goLogs">{{ t('wallet.viewAll') }} ›</text>
      </view>
      <view v-for="log in recentLogs" :key="log.id" class="log-row">
        <view class="log-left">
          <text :class="['log-tag', 'log-' + log.type]">{{ typeLabel(log.type) }}</text>
          <view>
            <text class="log-desc">{{ logDesc(log) }}</text>
            <text class="log-time">{{ fmtTime(log.create_time) }}</text>
          </view>
        </view>
        <text :class="['log-amount', Number(log.amount_vnd) > 0 ? 'plus' : 'minus']">
          {{ Number(log.amount_vnd) > 0 ? '+' : '' }}{{ formatVnd(Math.abs(Number(log.amount_vnd))) }}
        </text>
      </view>
      <view class="text-center text-hint" style="padding: 30rpx" v-if="recentLogs.length === 0">
        {{ t('wallet.empty') }}
      </view>
    </view>
  </view>
</template>

<script>
import { i18n, $t, formatVnd } from '@/utils/i18n.js'
import { walletApi } from '@/api/index.js'
import { formatDateTime } from '@/utils/time.js'

export default {
  data() {
    return {
      wallet: {
        balance: 0,
        balance_vnd: 0,
        total_recharge_vnd: 0,
        total_consume_vnd: 0,
        total_refund_vnd: 0,
      },
      recentLogs: [],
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
  },
  onShow() {
    uni.setNavigationBarTitle({ title: $t('wallet.title') })
    this.fetchData()
  },
  methods: {
    t(key) { return $t(key) },
    formatVnd,

    typeLabel(type) {
      return $t('wallet.type_' + type) || type
    },

    logDesc(log) {
      if (log.type === 'adjust' && log.remark) return log.remark
      return this.typeLabel(log.type)
    },

    fmtTime(val) {
      if (!val) return ''
      return formatDateTime(val)
    },

    async fetchData() {
      try {
        const res = await walletApi.getWallet()
        if (res.code === 1 && res.data) this.wallet = Object.assign({}, this.wallet, res.data)
      } catch (e) { /* 静默 */ }
      try {
        const res = await walletApi.getWalletLogs({ page: 1, limit: 10 })
        const list = res && res.code === 1 && res.data ? res.data.list : []
        this.recentLogs = Array.isArray(list) ? list : []
      } catch (e) { /* 静默 */ }
    },

    goRecharge() {
      uni.navigateTo({ url: '/pages/mine/wallet-recharge' })
    },
    goLogs() {
      uni.navigateTo({ url: '/pages/mine/wallet-logs' })
    },
  },
}
</script>

<style lang="scss" scoped>
.wallet-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: 40rpx;
}

// ========== 余额卡片 ==========
.wallet-card {
  margin: 20rpx;
  border-radius: 24rpx;
  overflow: hidden;
  position: relative;
}
.wallet-bg {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: linear-gradient(135deg, #00A651 0%, #008A42 55%, #007036 100%);
}
.wallet-content {
  position: relative;
  padding: 48rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.wallet-label {
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.7);
}
.wallet-balance {
  font-size: 64rpx;
  font-weight: 800;
  color: #fff;
  margin-top: 16rpx;
}
.wallet-sub {
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 8rpx;
}
.wallet-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 36rpx;
}
.action-btn {
  padding: 20rpx 56rpx;
  border-radius: 44rpx;
  font-size: 28rpx;
  font-weight: 600;
}
.action-recharge {
  background: #fff;
  color: #00A651;
}
.action-logs {
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  border: 1rpx solid rgba(255, 255, 255, 0.4);
}

// ========== 累计统计 ==========
.stats-row {
  display: flex;
  padding: 0 20rpx;
  gap: 12rpx;
  margin-top: -4rpx;
}
.stat-card {
  flex: 1;
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  text-align: center;
}
.stat-val {
  font-size: 26rpx;
  font-weight: 700;
  color: #333;
  display: block;
}
.stat-lbl {
  font-size: 22rpx;
  color: #999;
  margin-top: 6rpx;
  display: block;
}

// ========== 明细 ==========
.logs-card {
  margin: 24rpx 20rpx 0;
  background: #fff;
  border-radius: 16rpx;
  padding: 0 30rpx;
}
.logs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}
.section-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #333;
}
.text-primary { color: #00A651; }
.text-sm { font-size: 24rpx; }
.log-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f5f5f5;
}
.log-row:last-child { border: none; }
.log-left {
  display: flex;
  align-items: center;
  gap: 16rpx;
  min-width: 0;
}
.log-tag {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-weight: 600;
  flex-shrink: 0;
}
.log-recharge { background: #e8f8e0; color: #52c41a; }
.log-consume { background: #fff0f0; color: #ff4d4f; }
.log-refund { background: #e6f7ff; color: #1890ff; }
.log-adjust { background: #fff7e6; color: #fa8c16; }
.log-desc {
  font-size: 26rpx;
  color: #333;
  display: block;
}
.log-time {
  font-size: 22rpx;
  color: #ccc;
  display: block;
  margin-top: 4rpx;
}
.log-amount {
  font-size: 28rpx;
  font-weight: 700;
  flex-shrink: 0;
}
.log-amount.plus { color: #52c41a; }
.log-amount.minus { color: #333; }
.text-center { text-align: center; }
.text-hint { color: #ccc; font-size: 24rpx; }
</style>
