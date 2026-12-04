<template>
  <view class="star-rating" :style="{ width: totalWidth, height: size + 'rpx' }">
    <!-- 5 颗星：灰色底 + 按分值裁切的金色层 -->
    <view
      v-for="i in 5"
      :key="'s' + i"
      class="star-wrap"
      :style="{ width: size + 'rpx', height: size + 'rpx' }"
    >
      <text class="star star-bg" :style="glyphStyle">★</text>
      <view class="star-fill" :style="{ width: starFill(i) }">
        <text class="star star-on" :style="glyphStyle">★</text>
      </view>
    </view>

    <!-- 半星点击热区（0.5 步长） -->
    <view v-if="!readonly" class="hits">
      <view v-for="n in 10" :key="'h' + n" class="hit" @click.stop="select(n)" />
    </view>
  </view>
</template>

<script>
export default {
  name: 'StarRating',
  props: {
    value: { type: Number, default: 0 },
    readonly: { type: Boolean, default: false },
    size: { type: Number, default: 40 },
  },
  emits: ['change'],
  computed: {
    totalWidth() {
      return (this.size * 5) + 'rpx'
    },
    glyphStyle() {
      return { fontSize: this.size + 'rpx', lineHeight: this.size + 'rpx' }
    },
  },
  methods: {
    starFill(i) {
      const v = Math.max(0, Math.min(5, Number(this.value) || 0))
      const fill = Math.max(0, Math.min(1, v - (i - 1)))
      return (fill * 100) + '%'
    },
    select(n) {
      this.$emit('change', n * 0.5)
    },
  },
}
</script>

<style scoped>
.star-rating {
  position: relative;
  display: inline-flex;
}
.star-wrap {
  position: relative;
  display: inline-block;
  flex-shrink: 0;
}
.star {
  position: absolute;
  left: 0;
  top: 0;
  display: block;
}
.star-bg { color: #e6e6e6; }
.star-on { color: #faad14; }
.star-fill {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  overflow: hidden;
}
.hits {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
}
.hit {
  flex: 1;
  height: 100%;
}
</style>
