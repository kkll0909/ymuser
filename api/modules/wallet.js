import request from '@/utils/request.js'

// 余额概览
export function getWallet() {
  return request.get('/wallet')
}

// 余额流水（分页，可选 type 筛选）
export function getWalletLogs(params) {
  return request.get('/wallet/logs', params)
}

// 充值规则（min_vnd / max_vnd / wallet_pay_enabled）
export function getWalletConfig() {
  return request.get('/wallet/config')
}

// 发起充值 → 统一 action 契约
export function recharge(data) {
  return request.post('/wallet/recharge', data)
}

// 充值状态查询（轮询）
export function getRechargeDetail(id) {
  return request.get('/wallet/recharge/' + id)
}

// 充值记录（分页）
export function getRecharges(params) {
  return request.get('/wallet/recharges', params)
}
