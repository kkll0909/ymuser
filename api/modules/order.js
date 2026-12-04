import request from '@/utils/request.js'

export function createOrder(data) {
  return request.post('/orders', data)
}

export function getOrderList(params) {
  return request.get('/orders', params)
}

export function getOrderDetail(id) {
  return request.get('/orders/' + id)
}

export function payOrder(id, data) {
  return request.post('/orders/' + id + '/pay', data || {})
}

export function cancelOrder(id, data) {
  return request.post('/orders/' + id + '/cancel', data || {})
}

export function refundOrder(id, reason) {
  return request.post('/orders/' + id + '/refund', { reason })
}

export function receiveOrder(id) {
  return request.post('/orders/' + id + '/receive')
}

export function urgeOrder(id) {
  return request.post('/orders/' + id + '/urge')
}

export function reorderOrder(id) {
  return request.post('/orders/' + id + '/reorder')
}
