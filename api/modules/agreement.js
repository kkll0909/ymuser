import request from '@/utils/request.js'
import { i18n } from '@/utils/i18n.js'

// 用户端协议列表（公开，无需登录）
// 返回 data: [{ code: 'user_privacy'|'user_terms', title, content, update_time, ... }]
// content 为 HTML 字符串，title/content 按当前语言返回
export function getAgreements() {
  const lang = i18n.lang === 'vi' ? 'vi-vn' : 'zh-cn'
  return request.get('/agreements', { lang }, { skipAuth: true })
}
