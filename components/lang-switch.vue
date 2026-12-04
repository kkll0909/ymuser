<template>
  <view class="lang-switch" @click="switchLang">
    <text :class="{ active: lang === 'zh' }">中</text>
    <text class="lang-divider">/</text>
    <text :class="{ active: lang === 'vi' }">VN</text>
  </view>
</template>

<script>
import { i18n } from '@/utils/i18n.js'

export default {
  computed: {
    lang() { return i18n.lang },
  },
  methods: {
    switchLang() {
      const next = i18n.lang === 'zh' ? 'vi' : 'zh'
      i18n.switchTo(next)
    },
  },
}
</script>

<style lang="scss" scoped>
.lang-switch {
  display: flex;
  align-items: center;
  font-size: 24rpx;
  color: #fff;
  background: rgba(0,0,0,0.25);
  padding: 8rpx 20rpx;
  border-radius: 24rpx;
  gap: 2rpx;
}
.lang-switch text { opacity: 0.6; font-weight: 500; }
.lang-switch .active { opacity: 1; font-weight: 700; }
.lang-divider { margin: 0 2rpx; opacity: 0.4; }
</style>
