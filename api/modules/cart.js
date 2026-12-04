import request from '@/utils/request.js'

export function getCart(type, shopId, tableId, addressId) {
  return request.get('/cart', { type, shop_id: shopId, table_id: tableId || 0, address_id: addressId || 0 })
}

export function addToCart(data) {
  return request.post('/cart', data)
}

export function updateCartItem(id, data) {
  return request.put('/cart/' + id, data)
}

export function removeCartItem(id) {
  return request.del('/cart/' + id)
}

export function clearCart(type, shopId, tableId) {
  const qs = `type=${type}&shop_id=${shopId}&table_id=${tableId || 0}`
  return request.del('/cart?' + qs)
}

export function confirm(type, shopId, addressId, tableId) {
  return request.get('/cart/confirm', { type, shop_id: shopId, address_id: addressId || 0, table_id: tableId || 0 })
}

export function checkout(data) {
  return request.post('/cart/checkout', data)
}
