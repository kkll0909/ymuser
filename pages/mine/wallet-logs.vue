<template>
  <view class="logs-page">
    <!-- 类型筛选 -->
    <view class="filter-bar">
      <view
        v-for="f in filters"
        :key="f.key"
        :class="['filter-item', activeType === f.key ? 'filter-active' : '']"
        @click="selectType(f.key)"
      >{{ t(f.label) }}</view>
    </view>

    <!-- 流水列表 -->
    <view class="logs-list">
      <view v-for="log in logs" :key="log.id" class="log-row">
        <view class="log-left">
          <text :class="['log-tag', 'log-' + log.type]">{{ typeLabel(log.type) }}</text>
          <view class="log-info">
            <text class="log-desc">{{ logDesc(log) }}</text>
            <text class="log-time">{{ fmtTime(log.create_time) }}</text>
          </view>
        </view>
        <view class="log-right">
          <text :class="['log-amount', Number(log.amount_vnd) > 0 ? 'plus' : 'minus']">
            {{ Number(log.amount_vnd) > 0 ? '+' : '-' }}{{ formatVnd(Math.abs(Number(log.amount_vnd))) }}
          </text>
          <text class="log-balance">{{ t('wallet.balance') }} {{ formatVnd(log.balance_after_vnd) }}</text>
        </view>
      </view>

      <view v-if="logs.length === 0 && !loading" class="empty text-center text-hint">
        {{ t('wallet.empty') }}
      </view>
      <view v-if="loading" class="load-tip text-center text-hint">{{ t('common.loading') }}</view>
      <view v-else-if="!hasMore && logs.length > 0" class="load-tip text-center text-hint">
        {{ t('common.noMore') }}
      </view>
    </view>
  </view>
</template>

<script>
import { $t, formatVnd } from '@/utils/i18n.js'
import { walletApi } from '@/api/index.js'
import { formatDateTime } from '@/utils/time.js'

export default {
  data() {
    return {
      filters: [
        { key: '', label: 'wallet.all' },
        { key: 'recharge', label: 'wallet.type_recharge' },
        { key: 'consume', label: 'wallet.type_consume' },
        { key: 'refund', label: 'wallet.type_refund' },
        { key: 'adjust', label: 'wallet.type_adjust' },
      ],
      activeType: '',
      logs: [],
      page: 1,
      limit: 20,
      total: 0,
      hasMore: true,
      loading: false,
    }
  },
  onLoad() {
    this.loadList(true)
  },
  onShow() {
    uni.setNavigationBarTitle({ title: $t('wallet.logs') })
  },
  onReachBottom() {
    this.loadList(false)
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

    selectType(key) {
      if (this.activeType === key) return
      this.activeType = key
      this.loadList(true)
    },

    async loadList(reset) {
      if (this.loading) return
      if (!reset && !this.hasMore) return
      if (reset) {
        this.page = 1
        this.logs = []
        this.hasMore = true
      }
      this.loading = true
      const params = { page: this.page, limit: this.limit }
      if (this.activeType) params.type = this.activeType
      try {
        const res = await walletApi.getWalletLogs(params)
        const data = (res && res.code === 1 && res.data) || {}
        const list = Array.isArray(data.list) ? data.list : []
        this.logs = reset ? list : this.logs.concat(list)
        this.total = Number(data.total) || 0
        this.hasMore = this.logs.length < this.total
        this.page += 1
      } catch (e) {
        this.hasMore = false
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.logs-page {
  min-height: 100vh;
  background: #f5f5f5;
}

.filter-bar {
  display: flex;
  background: #fff;
  padding: 16rpx 20rpx;
  gap: 12rpx;
  position: sticky;
  top: 0;
  z-index: 10;
}
.filter-item {
  padding: 12rpx 28rpx;
  border-radius: 30rpx;
  font-size: 26rpx;
  color: #666;
  background: #f5f5f5;
  white-space: nowrap;
}
.filter-active {
  background: #00A651;
  color: #fff;
  font-weight: 600;
}

.logs-list {
  margin-top: 20rpx;
  background: #fff;
  padding: 0 30rpx;
}
.log-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 0;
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
.log-info { min-width: 0; }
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
.log-right {
  text-align: right;
  flex-shrink: 0;
}
.log-amount {
  font-size: 28rpx;
  font-weight: 700;
  display: block;
}
.log-amount.plus { color: #52c41a; }
.log-amount.minus { color: #333; }
.log-balance {
  font-size: 22rpx;
  color: #bbb;
  display: block;
  margin-top: 4rpx;
}
.empty { padding: 120rpx 0; font-size: 26rpx; }
.load-tip { padding: 30rpx 0; font-size: 24rpx; }
.text-center { text-align: center; }
.text-hint { color: #ccc; }
</style>
