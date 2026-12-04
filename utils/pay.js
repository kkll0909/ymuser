import qrcode from './qrcode.js'
import { BASE_URL } from './request.js'

// 走 ECOPAY 线上支付流程的支付方式（货到付款/余额支付除外）
const ONLINE_PAY_TYPES = ['ecopay', 'alipay', 'wechat', 'vn_bank']

export function isOnlinePay(payType) {
  return ONLINE_PAY_TYPES.includes(payType)
}

// 支付容器检测 + action 分发工具

// 判断当前运行容器（参考接入方案 1.1）
export function detectContainer() {
  // #ifdef APP-PLUS
  return 'app'
  // #endif

  // #ifdef H5
  const ua = (navigator.userAgent || '').toLowerCase()
  if (/alipayclient/i.test(ua)) return 'alipay'
  if (/micromessenger/i.test(ua)) return 'wechat'
  if (/zalo/i.test(ua)) return 'zalo'
  // iOS Safari 添加到主屏幕（webclip）
  if (typeof navigator.standalone === 'boolean' && navigator.standalone) return 'webclip'
  // PWA standalone 显示模式
  if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return 'pwa'
  return 'browser'
  // #endif
}

// 打开系统浏览器（open_app 用）
export function openSystemBrowser(url) {
  // #ifdef APP-PLUS
  if (typeof plus !== 'undefined' && plus.runtime) {
    plus.runtime.openURL(url)
    return
  }
  // #endif

  // #ifdef H5
  const w = window.open(url)
  if (!w) window.location.href = url
  // #endif
}

// 拼接 jump_url（相对路径 → 补全 host）
export function resolveJumpUrl(jumpUrl) {
  if (!jumpUrl) return ''
  if (/^https?:\/\//.test(jumpUrl)) return jumpUrl
  // #ifdef APP-PLUS
  // App 内没有 window.location，交给 BASE_URL 域
  return BASE_URL.replace(/\/api$/, '') + (jumpUrl.startsWith('/') ? jumpUrl : '/' + jumpUrl)
  // #endif
  // #ifdef H5
  return window.location.origin + (jumpUrl.startsWith('/') ? jumpUrl : '/' + jumpUrl)
  // #endif
}

// 生成二维码 dataURL
export function makeQrDataUrl(text, cellSize = 8, margin = 4) {
  // qrcode-generator：typeNumber=0 自动选版本，纠错级别 M
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  return qr.createDataURL(cellSize, margin)
}
