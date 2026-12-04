<template>
  <view class="agreements-page">
    <!-- 标签切换 -->
    <view class="tabs">
      <view class="tab" :class="{ active: activeTab === 'privacy' }" @click="switchTab('privacy')">
        {{ t('mine.privacyTitle') }}
      </view>
      <view class="tab" :class="{ active: activeTab === 'terms' }" @click="switchTab('terms')">
        {{ t('mine.termsTitle') }}
      </view>
    </view>

    <view class="content">
      <view v-if="loading" class="loading">{{ t('common.loading') }}</view>
      <rich-text v-else :nodes="currentContent"></rich-text>
    </view>
  </view>
</template>

<script>
import { $t, i18n } from '@/utils/i18n.js'
import { agreementApi } from '@/api/index.js'
import { prettifyAgreement } from '@/utils/agreement.js'

export default {
  data() {
    return {
      activeTab: 'privacy',
      loading: true,
      agreements: {
        privacy: { title: '', content: '' },
        terms: { title: '', content: '' },
      },
    }
  },
  computed: {
    lang() { return i18n.lang },
    currentContent() {
      return this.agreements[this.activeTab].content
    },
  },
  watch: {
    lang() { this.fetch() },
  },
  onLoad() {
    uni.setNavigationBarTitle({ title: $t('mine.termsPolicy') })
    this.fetch()
  },
  methods: {
    t(key) { return $t(key) },

    switchTab(tab) {
      this.activeTab = tab
    },

    async fetch() {
      this.loading = true
      try {
        const res = await agreementApi.getAgreements()
        const list = Array.isArray(res.data) ? res.data : []
        list.forEach(item => {
          const key = item.code === 'user_privacy' ? 'privacy' : (item.code === 'user_terms' ? 'terms' : '')
          if (key) {
            this.agreements[key] = {
              title: item.title || '',
              content: prettifyAgreement(item.content),
            }
          }
        })
      } catch (e) {
        // 失败保持空白，由 loading 结束
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.agreements-page {
  min-height: 100vh;
  background: #fff;
}
.tabs {
  display: flex;
  position: sticky;
  top: 0;
  z-index: 10;
  background: #fff;
  border-bottom: 1rpx solid #f0f0f0;
}
.tab {
  flex: 1;
  text-align: center;
  padding: 24rpx 0;
  font-size: 28rpx;
  color: #666;
  position: relative;
}
.tab.active {
  color: #00A651;
  font-weight: 600;
}
.tab.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 60rpx;
  height: 6rpx;
  background: #00A651;
  border-radius: 3rpx;
}
.content {
  padding: 30rpx;
  word-break: break-word;
}
.loading {
  text-align: center;
  color: #999;
  padding: 80rpx 0;
}
</style>
