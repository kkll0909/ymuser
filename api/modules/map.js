import request from '@/utils/request.js'

export function reverseGeocode(lat, lng, coordType = 'wgs84') {
  return request.get('/map/reverseGeocode', { lat, lng, coord_type: coordType }, { skipAuth: true })
}
