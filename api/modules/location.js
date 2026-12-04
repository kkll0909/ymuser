import request from '@/utils/request.js'

// 行政区划列表（公开）
// params: { level?: 1, lang?: 'zh-cn' | 'vi-vn' }
export function getLocations(params = {}) {
  return request.get('/locations', params, { skipAuth: true })
}
