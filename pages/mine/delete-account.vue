<template>
  <view class="delete-page">
    <!-- 删除要求 -->
    <view class="card">
      <text class="card-title">{{ t('mine.accountDelete.requireTitle') }}</text>
      <view class="require-item" v-for="(req, idx) in requirements" :key="idx">
        <text class="require-dot">•</text>
        <text class="require-text">{{ req }}</text>
      </view>
    </view>

    <!-- 已注销 -->
    <view v-if="isDeleted" class="card pending-card">
      <text class="pending-title">{{ t('mine.accountDelete.deleted') }}</text>
    </view>

    <!-- 已进入冻结期 -->
    <view v-else-if="isPending" class="card pending-card">
      <text class="pending-title">{{ t('mine.accountDelete.pendingTitle') }}</text>
      <text class="pending-desc">{{ graceText }}</text>
      <view class="cancel-btn" @click="cancelDelete">{{ t('mine.accountDelete.cancelDelete') }}</view>
    </view>

    <!-- 未申请：密码验证 + 删除按钮 -->
    <view v-else class="card">
      <input
        class="password-input"
        v-model="password"
        :placeholder="t('mine.accountDelete.passwordPlaceholder')"
        type="password"
      />
      <view class="delete-btn" :class="{ disabled: loading }" @click="submitDelete">
        {{ loading ? t('common.loading') : t('mine.accountDelete.submitBtn') }}
      </view>
    </view>

    <!-- 结果展示（失败原因 / 成功提示） -->
    <view v-if="resultMsg" class="result-box" :class="resultType">
      <text class="result-text">{{ resultMsg }}</text>
    </view>
  </view>
</template>

<script>
import { $t } from '@/utils/i18n.js'
import storage from '@/utils/storage.js'
import { userApi } from '@/api/index.js'
import { formatDateTime } from '@/utils/time.js'

export default {
  data() {
    return {
      password: '',
      loading: false,
      pending: null,
      resultMsg: '',
      resultType: '',
    }
  },
  computed: {
    requirements() {
      return ['require1', 'require2', 'require3', 'require4'].map(k => $t('mine.accountDelete.' + k))
    },
    isDeleted() {
      return !!(this.pending && this.pending.deleted)
    },
    isPending() {
      if (!this.pending || this.pending.deleted) return false
      if (this.pending.status === 1) return true
      return !!(this.pending.delete_at && this.pending.delete_at * 1000 > Date.now())
    },
    graceText() {
      if (!this.pending) return ''
      const deleteAt = Number(this.pending.delete_at) || 0
      const graceDays = Number(this.pending.grace_days) || 7
      const days = deleteAt ? Math.max(1, Math.ceil((deleteAt * 1000 - Date.now()) / 86400000)) : graceDays
      return $t('mine.accountDelete.graceNotice')
        .replace('{days}', graceDays)
        .replace('{date}', deleteAt ? this.formatDate(deleteAt * 1000) : '--')
    },
  },
  onLoad() {
    uni.setNavigationBarTitle({ title: $t('mine.accountDelete.title') })
  },
  onShow() {
    this.loadStatus()
  },
  methods: {
    t(key) { return $t(key) },

    formatDate(ts) {
      return formatDateTime(ts)
    },

    // 以 /api/me 返回为准读取注销状态（delete_requested_at / deleted_at），失败回退本地缓存
    async loadStatus() {
      const cached = storage.getDeleteStatus()
      this.pending = cached
      try {
        const res = await userApi.getProfile()
        const d = res.data || {}
        const requestedAt = Number(d.delete_requested_at) || 0
        const deletedAt = Number(d.deleted_at) || 0

        if (deletedAt > 0) {
          // 已彻底注销
          this.pending = { deleted: true }
          storage.setDeleteStatus(this.pending)
          return
        }
        if (requestedAt > 0) {
          const graceDays = Number(d.grace_days) || (cached && cached.grace_days) || 7
          // 优先用删除接口返回的精确 delete_at，否则按申请时间 + 宽限期推算
          const deleteAt = (cached && cached.delete_at) || requestedAt + graceDays * 86400
          this.pending = {
            status: 1,
            delete_at: deleteAt,
            delete_requested_at: requestedAt,
            grace_days: graceDays,
          }
          storage.setDeleteStatus(this.pending)
        } else {
          this.pending = null
          storage.removeDeleteStatus()
        }
      } catch (e) {
        // 沿用本地缓存（cached）
      }
    },

    submitDelete() {
      if (!this.password) {
        uni.showToast({ title: $t('mine.accountDelete.passwordPlaceholder'), icon: 'none' })
        return
      }
      uni.showModal({
        title: $t('mine.accountDelete.consequenceTitle'),
        content: $t('mine.accountDelete.consequence'),
        confirmText: $t('mine.accountDelete.confirmDelete'),
        cancelText: $t('common.cancel'),
        confirmColor: '#ff4d4f',
        success: (res) => {
          if (res.confirm) this.doDelete()
        },
      })
    },

    async doDelete() {
      this.loading = true
      this.resultMsg = ''
      try {
        const res = await userApi.deleteAccount(this.password)
        const data = res.data || {}
        this.pending = {
          status: 1,
          delete_at: data.delete_at,
          delete_requested_at: data.delete_requested_at,
          grace_days: data.grace_days,
        }
        storage.setDeleteStatus(this.pending)
        this.password = ''
        this.resultMsg = $t('mine.accountDelete.deleteSuccess')
        this.resultType = 'success'
      } catch (e) {
        this.resultMsg = e.msg || $t('common.fail')
        this.resultType = 'error'
      } finally {
        this.loading = false
      }
    },

    cancelDelete() {
      uni.showModal({
        title: $t('common.confirm'),
        content: $t('mine.accountDelete.cancelConfirm'),
        confirmText: $t('common.confirm'),
        cancelText: $t('common.cancel'),
        success: (res) => {
          if (res.confirm) this.doCancel()
        },
      })
    },

    async doCancel() {
      this.loading = true
      try {
        await userApi.cancelDeleteAccount()
        this.pending = null
        storage.removeDeleteStatus()
        this.resultMsg = $t('mine.accountDelete.cancelSuccess')
        this.resultType = 'success'
      } catch (e) {
        this.resultMsg = e.msg || $t('common.fail')
        this.resultType = 'error'
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.delete-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding: 24rpx 20rpx 60rpx;
}
.card {
  background: #fff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 24rpx;
}
.card-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 20rpx;
}
.require-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 16rpx;
}
.require-item:last-child {
  margin-bottom: 0;
}
.require-dot {
  color: #00A651;
  font-size: 28rpx;
  margin-right: 14rpx;
  line-height: 1.6;
}
.require-text {
  flex: 1;
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
}
.password-input {
  height: 88rpx;
  background: #f5f5f5;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
  margin-bottom: 24rpx;
}
.delete-btn {
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  background: #ff4d4f;
  color: #fff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 600;
}
.delete-btn:active { background: #d9363e; }
.delete-btn.disabled { background: #ffc4c4; }

/* 冻结期 */
.pending-card {
  text-align: center;
}
.pending-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
}
.pending-desc {
  display: block;
  font-size: 26rpx;
  color: #666;
  margin-top: 16rpx;
  line-height: 1.6;
}
.cancel-btn {
  margin-top: 30rpx;
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  background: #00A651;
  color: #fff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 600;
}
.cancel-btn:active { background: #33CC7A; }

/* 结果 */
.result-box {
  border-radius: 12rpx;
  padding: 24rpx;
}
.result-box.success {
  background: #f0fdf4;
}
.result-box.error {
  background: #fff1f0;
}
.result-text {
  font-size: 26rpx;
  line-height: 1.6;
}
.result-box.success .result-text { color: #00A651; }
.result-box.error .result-text { color: #ff4d4f; }
</style>
