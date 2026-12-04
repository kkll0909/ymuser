<template>
  <view class="complaints-page">
    <!-- 状态筛选 -->
    <view class="filter-tabs">
      <view
        v-for="(tab, idx) in tabs"
        :key="idx"
        class="filter-tab"
        :class="{ active: activeStatus === tab.value }"
        @click="switchStatus(tab.value)"
      >
        <text>{{ tab.label }}</text>
        <view v-if="activeStatus === tab.value" class="filter-line"></view>
      </view>
    </view>

    <!-- 列表 -->
    <view class="complaint-list">
      <view v-if="loading && !list.length" class="state-tip">{{ t('common.loading') }}</view>
      <view v-else-if="!list.length" class="state-tip">{{ t('complaint.empty') }}</view>
      <view
        v-else
        v-for="item in list"
        :key="item.id"
        class="complaint-card"
        @click="goDetail(item)"
      >
        <view class="card-top">
          <text class="complaint-no">{{ t('complaint.complaintNo') }}：{{ item.complaintNo }}</text>
          <text :class="['status-badge', statusClass(item.status)]">{{ item.statusText }}</text>
        </view>
        <view class="target-row">
          <text class="target-text">{{ item.targetText }}</text>
          <text class="card-time">{{ item.timeText }}</text>
        </view>
        <text class="content-text">{{ item.content }}</text>
        <view v-if="item.images.length" class="content-images">
          <image
            v-for="(img, idx) in item.images"
            :key="idx"
            :src="img"
            class="content-img"
            mode="aspectFill"
            @click.stop="previewImage(item.images, idx)"
          />
        </view>
        <view v-if="item.reply" class="reply-row">
          <text class="reply-label">{{ t('complaint.reply') }}：</text>
          <text class="reply-content">{{ item.reply }}</text>
        </view>
      </view>

      <view v-if="list.length" class="state-tip">{{ hasMore ? t('common.loading') : t('common.noMore') }}</view>
    </view>

    <!-- 悬浮提交按钮 -->
    <view class="fab" @click="goSubmit">
      <text class="fab-icon">＋</text>
    </view>
  </view>
</template>

<script>
import { i18n, $t } from '@/utils/i18n.js'
import { complaintApi } from '@/api/index.js'
import { imgUrl } from '@/utils/request.js'

const STATUS_KEYS = ['complaint.status0', 'complaint.status1', 'complaint.status2', 'complaint.status3']

export default {
  data() {
    return {
      activeStatus: null, // null=全部
      tabs: [
        { label: $t('common.all'), value: null },
        { label: $t('complaint.status0'), value: 0 },
        { label: $t('complaint.status1'), value: 1 },
        { label: $t('complaint.status2'), value: 2 },
        { label: $t('complaint.status3'), value: 3 },
      ],
      list: [],
      page: 1,
      hasMore: true,
      loading: false,
    }
  },
  watch: {
    lang() {
      this.updateTabs()
      this.setTitle()
    },
  },
  onLoad() {
    this.setTitle()
    this.fetch()
  },
  onReachBottom() {
    this.loadMore()
  },
  methods: {
    t(key) { return $t(key) },
    imgUrl,

    setTitle() {
      uni.setNavigationBarTitle({ title: $t('complaint.listTitle') })
    },
    updateTabs() {
      this.tabs = [
        { label: $t('common.all'), value: null },
        { label: $t('complaint.status0'), value: 0 },
        { label: $t('complaint.status1'), value: 1 },
        { label: $t('complaint.status2'), value: 2 },
        { label: $t('complaint.status3'), value: 3 },
      ]
    },

    switchStatus(v) {
      if (this.activeStatus === v) return
      this.activeStatus = v
      this.page = 1
      this.list = []
      this.fetch()
    },

    async fetch() {
      this.loading = true
      try {
        const params = { page: this.page, limit: 20 }
        if (this.activeStatus !== null && this.activeStatus !== undefined) {
          params.status = this.activeStatus
        }
        const res = await complaintApi.getComplaintList(params)
        const d = res.data
        let arr = []
        let total = 0
        if (Array.isArray(d)) {
          arr = d
          total = Number(res.total) || 0
        } else if (d && typeof d === 'object') {
          arr = Array.isArray(d.data) ? d.data : (Array.isArray(d.list) ? d.list : [])
          total = Number(d.total) || 0
        }

        const mapped = arr.map(c => this.mapItem(c))
        this.list = this.page === 1 ? mapped : this.list.concat(mapped)
        this.hasMore = total ? this.list.length < total : arr.length >= 20
      } catch (e) {
        // 拉取失败保持现有列表
      } finally {
        this.loading = false
      }
    },

    mapItem(c) {
      const status = Number(c.status) || 0
      return {
        id: c.id,
        complaintNo: c.complaint_no || c.complaint_no_vi || '',
        status,
        statusText: c.status_text || c.status_text_vi || this.localStatus(status),
        targetType: Number(c.target_type) || 0,
        targetText: this.pickTargetText(c),
        content: c.content || '',
        images: (Array.isArray(c.images) ? c.images : (c.images ? String(c.images).split(',') : [])).filter(Boolean).map(imgUrl),
        reply: c.reply || '',
        replyTime: this.formatTime(c.reply_time),
        timeText: this.formatTime(c.create_time || c.created_at || c.time),
        orderId: c.order_id || 0,
        orderNo: c.order_no || '',
      }
    },

    pickTargetText(c) {
      const isVi = i18n.lang === 'vi'
      if (Number(c.target_type) === 3) return $t('complaint.targetPlatform')
      const shop = c.shop || {}
      const zh = c.shop_name || c.shop_name_zh || shop.shop_name || shop.shop_name_zh || ''
      const vi = c.shop_name_vi || shop.shop_name_vi || ''
      const name = isVi ? (vi || zh) : (zh || vi)
      return name || $t('complaint.targetShop')
    },

    localStatus(status) {
      return $t(STATUS_KEYS[status] || 'complaint.status0')
    },

    statusClass(status) {
      if (status === 0) return 'status-pending'
      if (status === 1) return 'status-processing'
      if (status === 2) return 'status-resolved'
      if (status === 3) return 'status-rejected'
      return 'status-pending'
    },

    loadMore() {
      if (!this.hasMore || this.loading) return
      this.page += 1
      this.fetch()
    },

    goDetail(item) {
      uni.navigateTo({ url: '/pages/mine/complaint-detail?id=' + item.id })
    },
    goSubmit() {
      uni.navigateTo({ url: '/pages/mine/complaint-form' })
    },
    previewImage(urls, current) {
      uni.previewImage({ urls, current })
    },

    formatTime(ts) {
      if (!ts) return ''
      let d
      if (typeof ts === 'number' || /^\d+$/.test(String(ts))) {
        d = new Date(Number(ts) * 1000)
      } else {
        d = new Date(String(ts).replace(' ', 'T'))
      }
      if (isNaN(d.getTime())) return ''
      const pad = n => (n < 10 ? '0' + n : n)
      const date = i18n.lang === 'vi'
        ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      return `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    },
  },
}
</script>

<style lang="scss" scoped>
.complaints-page {
  min-height: 100vh;
  background: #f5f5f5;
  padding-bottom: calc(140rpx + env(safe-area-inset-bottom));
}

// 筛选 Tab
.filter-tabs {
  display: flex;
  background: #fff;
  position: sticky;
  top: 0;
  z-index: 10;
}
.filter-tab {
  flex: 1;
  text-align: center;
  padding: 24rpx 0;
  font-size: 26rpx;
  color: #666;
  position: relative;
}
.filter-tab.active {
  color: #00A651;
  font-weight: 700;
}
.filter-line {
  position: absolute;
  bottom: 4rpx;
  left: 50%;
  transform: translateX(-50%);
  width: 40rpx;
  height: 4rpx;
  background: #00A651;
  border-radius: 2rpx;
}

.complaint-list {
  padding: 20rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}
.state-tip {
  text-align: center;
  color: #999;
  padding: 40rpx 0;
  font-size: 26rpx;
}

.complaint-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
}
.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}
.complaint-no {
  font-size: 22rpx;
  color: #999;
}
.status-badge {
  font-size: 22rpx;
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  flex-shrink: 0;
}
.status-pending { background: #fff7e6; color: #fa8c16; }
.status-processing { background: #e6f7ff; color: #1890ff; }
.status-resolved { background: #f0fdf4; color: #00A651; }
.status-rejected { background: #fff1f0; color: #ff4d4f; }

.target-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}
.target-text {
  font-size: 26rpx;
  color: #333;
  font-weight: 600;
}
.card-time {
  font-size: 22rpx;
  color: #bbb;
  flex-shrink: 0;
}
.content-text {
  display: block;
  font-size: 28rpx;
  color: #333;
  line-height: 1.6;
}
.content-images {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}
.content-img {
  width: 180rpx;
  height: 180rpx;
  border-radius: 12rpx;
  background: #f5f5f5;
}
.reply-row {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  background: #f7f7f7;
  border-radius: 12rpx;
  font-size: 26rpx;
}
.reply-label {
  color: #00A651;
  font-weight: 600;
}
.reply-content {
  color: #666;
  line-height: 1.6;
}

// 悬浮按钮
.fab {
  position: fixed;
  right: 30rpx;
  bottom: calc(40rpx + env(safe-area-inset-bottom));
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: #00A651;
  box-shadow: 0 8rpx 24rpx rgba(0, 166, 81, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 20;
}
.fab-icon {
  color: #fff;
  font-size: 56rpx;
  line-height: 1;
}
</style>
