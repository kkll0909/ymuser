import request from '@/utils/request.js'
import storage from '@/utils/storage.js'
import { FIREBASE_CONFIG } from '@/App.vue'

export function registerDevice(data) {
  return request.post('/user/devices/register', data)
}

export function unregisterDevice(token) {
  return request.post('/user/devices/unregister', { token })
}

// 平台相关的 Token 获取 → 注册
// App: uni-push 原生插件 → FCM token
// PWA: Firebase Web SDK → FCM token
// H5 (微信等): 跳过 → 纯轮询
export async function registerDeviceIfNeeded() {
  const { token } = storage.getToken()
  if (!token) return

  // #ifdef APP-PLUS
  try {
    const push = uni.requireNativePlugin ? uni.requireNativePlugin('uni-push') : null
    if (push) {
      push.getClientInfo({
        success: async (info) => {
          if (info && info.token) {
            await registerDevice({
              platform: uni.getSystemInfoSync().platform || 'android',
              token: info.token,
            }).catch(() => {})
          }
        },
        fail: () => {},
      })
    }
  } catch (e) {}
  // #endif

  // #ifdef H5
  // PWA: 仅通知已授权时注册 FCM（授权需用户手势，不能在启动时请求）
  // 普通 H5 (微信等): 跳过
  if ('serviceWorker' in navigator && 'Notification' in window && window.Notification.permission === 'granted') {
    try {
      const registration = await navigator.serviceWorker.register('/static/firebase-messaging-sw.js')
      if (window.firebase && window.firebase.messaging) {
        const messaging = window.firebase.messaging()
        const cfg = FIREBASE_CONFIG || {}
        const fcmToken = await messaging.getToken({
          serviceWorkerRegistration: registration,
          vapidKey: cfg.vapidKey || '',
        })
        if (fcmToken) {
          await registerDevice({
            platform: 'web',
            token: fcmToken,
          }).catch(() => {})
        }
      }
    } catch (e) {
      // 非 PWA 环境静默跳过
    }
  }
  // #endif
}

// PWA 申请通知权限（需从按钮点击等用户手势中调用）
export async function requestNotificationPermission() {
  // #ifdef H5
  if ('Notification' in window) {
    const perm = await window.Notification.requestPermission()
    if (perm === 'granted') {
      await registerDeviceIfNeeded()
    }
    return perm
  }
  // #endif
  return 'denied'
}

// 注销设备（退出登录时调）
export async function unregisterDeviceIfNeeded() {
  const { token } = storage.getToken()
  // #ifdef APP-PLUS
  try {
    const push = uni.requireNativePlugin ? uni.requireNativePlugin('uni-push') : null
    if (push) {
      push.getClientInfo({
        success: async (info) => {
          if (info && info.token) {
            await unregisterDevice(info.token).catch(() => {})
          }
        },
        fail: () => {},
      })
    }
  } catch (e) {}
  // #endif
  // #ifdef H5
  if (window.firebase && window.firebase.messaging) {
    try {
      const messaging = window.firebase.messaging()
      const fcmToken = await messaging.getToken({ vapidKey: (FIREBASE_CONFIG || {}).vapidKey || '' })
      if (fcmToken) {
        await messaging.deleteToken().catch(() => {})
        await unregisterDevice(fcmToken).catch(() => {})
      }
    } catch (e) {}
  }
  // #endif
}
