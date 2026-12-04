import request from '@/utils/request.js'

export function getTable(tableId) {
  return request.get('/table/' + tableId, null, { skipAuth: true })
}

export function callWaiter(tableId) {
  return request.post('/user/tables/' + tableId + '/call-waiter')
}

export function getCallStatus(tableId) {
  return request.get('/user/tables/' + tableId + '/call-status')
}
