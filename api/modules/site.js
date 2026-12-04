import request from '@/utils/request.js'

// 站点公开配置（测试模式横幅文案等）
export function getSiteConfig() {
  return request.get('/site-config', {}, { skipAuth: true })
}
