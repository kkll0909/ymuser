<template>
  <view class="login-sheet">
    <!-- 遮罩 -->
    <view class="mask" @click="close"></view>

    <!-- 底部抽屉 -->
    <view class="sheet">
      <view class="sheet-header flex-between">
        <text class="sheet-title text-bold">{{ title }}</text>
        <text class="sheet-close" @click="close">✕</text>
      </view>

      <view class="sheet-body">
        <view class="login-form">
          <input
            class="login-input"
            v-model="loginForm.email"
            :placeholder="t('mine.loginEmail')"
            type="text"
          />
          <input
            v-if="mode !== 'forgot'"
            class="login-input"
            v-model="loginForm.password"
            :placeholder="t('mine.loginPassword')"
            type="password"
          />
          <input
            v-if="mode === 'forgot'"
            class="login-input"
            v-model="loginForm.password"
            :placeholder="t('mine.newPassword')"
            type="password"
          />
          <input
            v-if="mode === 'register'"
            class="login-input"
            v-model="loginForm.nickname"
            :placeholder="t('mine.loginNickname')"
            type="text"
          />

          <!-- 验证码（注册 / 忘记密码） -->
          <view v-if="mode === 'register' || mode === 'forgot'" class="code-row">
            <input
              class="login-input code-input"
              v-model="loginForm.code"
              :placeholder="t('mine.loginCode')"
              type="text"
              maxlength="6"
            />
            <view
              class="code-btn"
              :class="{ disabled: codeCountdown > 0 || sendingCode }"
              @click="sendCode"
            >{{ codeBtnText }}</view>
          </view>
        </view>

        <!-- 协议勾选（仅注册） -->
        <view v-if="mode === 'register'" class="agreement-row">
          <view class="agreement-check" :class="{ checked: agreed }" @click="agreed = !agreed">
            <text v-if="agreed">✓</text>
          </view>
          <view class="agreement-text">
            <text>{{ t('mine.agreementPrefix') }}</text>
            <text class="agreement-link" @click="openAgreement('privacy')">{{ t('mine.privacyPolicy') }}</text>
            <text>{{ t('mine.agreementAnd') }}</text>
            <text class="agreement-link" @click="openAgreement('terms')">{{ t('mine.userTerms') }}</text>
          </view>
        </view>

        <view class="submit-btn" :class="{ 'submit-btn-disabled': loginLoading }" @click="submit">
          {{ loginLoading ? t('common.loading') : submitLabel }}
        </view>

        <!-- 登录 / 注册 切换 -->
        <view v-if="mode !== 'forgot'" class="toggle" @click="toggleMode">
          {{ mode === 'register' ? t('mine.loginToggle') : t('mine.registerToggle') }}
        </view>

        <!-- 忘记密码（仅登录） -->
        <view v-if="mode === 'login'" class="forgot-link" @click="goForgot">{{ t('mine.forgotPassword') }}</view>

        <!-- 返回登录（忘记密码） -->
        <view v-if="mode === 'forgot'" class="toggle" @click="backToLogin">{{ t('mine.backToLogin') }}</view>
      </view>
    </view>

    <!-- 协议内容弹窗 -->
    <view v-if="agreementVisible" class="agreement-mask" @click="closeAgreement">
      <view class="agreement-modal" @click.stop>
        <view class="agreement-modal-header flex-between">
          <text class="agreement-modal-title text-bold">{{ agreementTitle }}</text>
          <text class="agreement-modal-close" @click="closeAgreement">✕</text>
        </view>
        <view class="agreement-modal-body">
          <view v-if="agreementLoading" class="agreement-loading">{{ t('common.loading') }}</view>
          <rich-text v-else :nodes="agreementContent"></rich-text>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { $t } from '@/utils/i18n.js'
import storage from '@/utils/storage.js'
import { userApi, agreementApi } from '@/api/index.js'
import { registerDeviceIfNeeded } from '@/api/modules/device.js'
import { prettifyAgreement } from '@/utils/agreement.js'

export default {
  name: 'LoginSheet',
  emits: ['close', 'success'],
  data() {
    return {
      mode: 'login', // login | register | forgot
      loginForm: { email: '', password: '', nickname: '', code: '' },
      loginLoading: false,
      sendingCode: false,
      codeCountdown: 0,
      codeSentOnce: false,
      codeTimer: null,
      agreed: false,
      agreementVisible: false,
      agreementLoading: false,
      agreementTitle: '',
      agreementContent: '',
    }
  },
  computed: {
    title() {
      if (this.mode === 'register') return $t('mine.registerTitle')
      if (this.mode === 'forgot') return $t('mine.resetPasswordTitle')
      return $t('mine.loginTitle')
    },
    submitLabel() {
      if (this.mode === 'register') return $t('mine.registerBtn')
      if (this.mode === 'forgot') return $t('mine.resetPasswordBtn')
      return $t('mine.loginBtn')
    },
    codeBtnText() {
      if (this.codeCountdown > 0) return this.codeCountdown + 's'
      return this.codeSentOnce ? $t('mine.resendCode') : $t('mine.sendCode')
    },
  },
  beforeUnmount() {
    this.clearCountdown()
  },
  methods: {
    t(key) { return $t(key) },

    close() {
      this.clearCountdown()
      this.$emit('close')
    },

    toggleMode() {
      this.mode = this.mode === 'login' ? 'register' : 'login'
      this.clearCountdown()
      this.loginForm.code = ''
    },

    goForgot() {
      this.mode = 'forgot'
      this.clearCountdown()
      this.loginForm.password = ''
      this.loginForm.code = ''
    },

    backToLogin() {
      this.mode = 'login'
      this.clearCountdown()
      this.loginForm.code = ''
      this.loginForm.password = ''
    },

    submit() {
      if (this.mode === 'register' && !this.agreed) {
        uni.showToast({ title: $t('mine.agreementRequired'), icon: 'none' })
        return
      }
      if (this.mode === 'register') this.doRegister()
      else if (this.mode === 'forgot') this.doResetPassword()
      else this.doLogin()
    },

    sendCode() {
      if (this.codeCountdown > 0 || this.sendingCode) return
      const email = this.loginForm.email.trim()
      if (!email) {
        uni.showToast({ title: $t('common.pleaseInput') + $t('mine.loginEmail'), icon: 'none' })
        return
      }
      this.sendingCode = true
      const req = this.mode === 'forgot' ? userApi.forgotPassword(email) : userApi.sendCode(email, 'register')
      req.then(() => {
        uni.showToast({ title: $t('mine.codeSent'), icon: 'success' })
        this.codeSentOnce = true
        this.startCountdown()
      }).catch(e => {
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      }).finally(() => {
        this.sendingCode = false
      })
    },

    startCountdown() {
      this.clearCountdown()
      this.codeCountdown = 60
      this.codeTimer = setInterval(() => {
        this.codeCountdown -= 1
        if (this.codeCountdown <= 0) this.clearCountdown()
      }, 1000)
    },

    clearCountdown() {
      if (this.codeTimer) {
        clearInterval(this.codeTimer)
        this.codeTimer = null
      }
      this.codeCountdown = 0
    },

    async openAgreement(type) {
      const code = type === 'privacy' ? 'user_privacy' : 'user_terms'
      const fallbackTitle = type === 'privacy' ? $t('mine.privacyPolicy') : $t('mine.userTerms')
      this.agreementTitle = fallbackTitle.replace(/《|》/g, '')
      this.agreementContent = ''
      this.agreementVisible = true
      this.agreementLoading = true
      try {
        const res = await agreementApi.getAgreements()
        const list = Array.isArray(res.data) ? res.data : []
        const item = list.find(a => a.code === code)
        if (item) {
          this.agreementTitle = item.title || this.agreementTitle
          this.agreementContent = prettifyAgreement(item.content)
        }
      } catch (e) {
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
        this.agreementVisible = false
      } finally {
        this.agreementLoading = false
      }
    },

    closeAgreement() {
      this.agreementVisible = false
    },

    async doLogin() {
      if (!this.loginForm.email || !this.loginForm.password) {
        uni.showToast({ title: $t('common.pleaseInput') + $t('mine.loginEmail') + ' / ' + $t('mine.loginPassword'), icon: 'none' })
        return
      }
      this.loginLoading = true
      try {
        const res = await userApi.loginByPassword(this.loginForm.email, this.loginForm.password)
        if (res.code === 1) {
          storage.setToken(res.data.token, res.data.expires_in)
          storage.setUserInfo(res.data.user_info)
          uni.showToast({ title: res.msg || $t('common.success'), icon: 'success' })
          this.registerDevice()
          this.$emit('success')
        }
      } catch (e) {
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      } finally {
        this.loginLoading = false
      }
    },

    async doRegister() {
      if (!this.loginForm.email || !this.loginForm.password) {
        uni.showToast({ title: $t('common.pleaseInput') + $t('mine.loginEmail') + ' / ' + $t('mine.loginPassword'), icon: 'none' })
        return
      }
      if (!this.loginForm.code) {
        uni.showToast({ title: $t('common.pleaseInput') + $t('mine.loginCode'), icon: 'none' })
        return
      }
      this.loginLoading = true
      try {
        const res = await userApi.register(this.loginForm.email, this.loginForm.password, this.loginForm.nickname, this.loginForm.code)
        if (res.code === 1) {
          storage.setToken(res.data.token, res.data.expires_in)
          storage.setUserInfo(res.data.user_info)
          uni.showToast({ title: res.msg || $t('common.success'), icon: 'success' })
          this.registerDevice()
          this.$emit('success')
        }
      } catch (e) {
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      } finally {
        this.loginLoading = false
      }
    },

    async doResetPassword() {
      if (!this.loginForm.email || !this.loginForm.code || !this.loginForm.password) {
        uni.showToast({ title: $t('common.pleaseInput') + $t('mine.loginEmail') + ' / ' + $t('mine.loginCode') + ' / ' + $t('mine.newPassword'), icon: 'none' })
        return
      }
      this.loginLoading = true
      try {
        const res = await userApi.resetPassword(this.loginForm.email, this.loginForm.code, this.loginForm.password)
        if (res.code === 1) {
          uni.showToast({ title: res.msg || $t('common.success'), icon: 'success' })
          this.backToLogin()
        }
      } catch (e) {
        uni.showToast({ title: e.msg || $t('common.fail'), icon: 'none' })
      } finally {
        this.loginLoading = false
      }
    },

    registerDevice() {
      registerDeviceIfNeeded()
    },
  },
}
</script>

<style lang="scss" scoped>
.login-sheet {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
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
  max-height: 80vh;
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
  padding: 40rpx 30rpx calc(30rpx + env(safe-area-inset-bottom));
  overflow-y: auto;
}
.login-form {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-bottom: 30rpx;
}
.login-input {
  height: 88rpx;
  background: #f5f5f5;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
}
.code-row {
  display: flex;
  gap: 20rpx;
}
.code-input {
  flex: 1;
}
.code-btn {
  width: 200rpx;
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  background: #00A651;
  color: #fff;
  border-radius: 12rpx;
  font-size: 26rpx;
  flex-shrink: 0;
}
.code-btn.disabled {
  background: #ccc;
}
.agreement-row {
  display: flex;
  align-items: flex-start;
  margin: 20rpx 0 10rpx;
}
.agreement-check {
  width: 32rpx;
  height: 32rpx;
  border: 2rpx solid #bbb;
  border-radius: 50%;
  margin-right: 12rpx;
  margin-top: 2rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  color: #fff;
}
.agreement-check.checked {
  background: #00A651;
  border-color: #00A651;
}
.agreement-text {
  flex: 1;
  font-size: 24rpx;
  color: #999;
  line-height: 1.5;
}
.agreement-link {
  color: #00A651;
}
.submit-btn {
  width: 100%;
  height: 88rpx;
  line-height: 88rpx;
  text-align: center;
  background: #00A651;
  color: #fff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: 600;
  margin-top: 10rpx;
}
.submit-btn:active { background: #33CC7A; }
.submit-btn-disabled { background: #ccc; }
.toggle {
  margin-top: 24rpx;
  text-align: center;
  font-size: 26rpx;
  color: #00A651;
  padding: 10rpx;
}
.forgot-link {
  margin-top: 16rpx;
  text-align: center;
  font-size: 26rpx;
  color: #999;
  padding: 10rpx;
}

/* 协议内容弹窗 */
.agreement-mask {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 60rpx;
}
.agreement-modal {
  width: 100%;
  height: 80vh;
  background: #fff;
  border-radius: 16rpx;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.agreement-modal-header {
  padding: 26rpx 30rpx;
  border-bottom: 1rpx solid #f0f0f0;
  flex-shrink: 0;
}
.agreement-modal-title {
  font-size: 30rpx;
  max-width: 520rpx;
}
.agreement-modal-close {
  color: #999;
  font-size: 36rpx;
  padding: 10rpx;
}
.agreement-modal-body {
  flex: 1;
  min-height: 0;
  height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  box-sizing: border-box;
  padding: 30rpx;
  word-break: break-word;
}
.agreement-loading {
  text-align: center;
  color: #999;
  padding: 60rpx 0;
}
</style>
