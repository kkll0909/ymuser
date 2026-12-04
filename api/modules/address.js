import request from '@/utils/request.js'

export function getList() {
  return request.get('/user/addresses')
}

export function create(data) {
  return request.post('/user/addresses', data)
}

export function update(id, data) {
  return request.put('/user/addresses/' + id, data)
}

export function remove(id) {
  return request.del('/user/addresses/' + id)
}
