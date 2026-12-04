import request from '@/utils/request.js'

// 我的评价列表
export function getMyReviews(params) {
  return request.get('/reviews', params)
}

// 查看某订单的评价（判断是否已评价）
export function getOrderReview(orderId) {
  return request.get('/reviews/order/' + orderId)
}

// 提交评价：order_id / rating(1.0~5.0, 步长0.5) / content / images / is_anonymous
export function createOrderReview(data) {
  return request.post('/reviews', data)
}

// 用户追加回复
export function replyReview(id, content) {
  return request.post('/reviews/' + id + '/reply', { content })
}
