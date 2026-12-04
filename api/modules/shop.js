import request from '@/utils/request.js'

export function getShopList(params) {
  return request.get('/shops', params, { skipAuth: true })
}

export function getCategories(shopId) {
  return request.get('/shops/' + shopId + '/categories', null, { skipAuth: true })
}

export function getProducts(shopId, params) {
  return request.get('/shops/' + shopId + '/products', params, { skipAuth: true })
}

export function getShopHome(shopId, params) {
  return request.get('/shops/' + shopId + '/home', params, { skipAuth: true })
}

export function getShopDetail(shopId) {
  return request.get('/shops/' + shopId, null, { skipAuth: true })
}

export function getShopReviews(shopId, params) {
  return request.get('/shops/' + shopId + '/reviews', params, { skipAuth: true })
}

export function getProductDetail(shopId, productId) {
  return request.get('/shops/' + shopId + '/products/' + productId, null, { skipAuth: true })
}

export function getShopCategories() {
  return request.get('/shop-categories', null, { skipAuth: true })
}

// 店铺资质（脱敏，公开）
export function getShopQualification(shopId) {
  return request.get('/shops/' + shopId + '/qualification', null, { skipAuth: true })
}
