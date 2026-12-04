import request from '@/utils/request.js'

// 提交投诉（投诉商家或平台）
// data: { target_type: 1=商家/3=平台, target_id: shop_id(商家时必填), order_id?: 关联订单, content: 必填, images?: 逗号分隔URL }
export function submitComplaint(data) {
  return request.post('/user/complaints', data)
}

// 投诉列表（含状态跟踪）query: page/limit/status(0待处理 1处理中 2已解决 3已驳回)
export function getComplaintList(params) {
  return request.get('/user/complaints', params)
}

// 投诉详情（含 replies[] 回复记录）
export function getComplaintDetail(id) {
  return request.get('/user/complaints/' + id)
}

// 追加回复（发起方追问，可多次）data: { content: 必填 }
export function replyComplaint(id, data) {
  return request.post('/user/complaints/' + id + '/reply', data)
}

// 删除本人追加的回复（平台回复不可删除）
export function deleteComplaintReply(id, replyId) {
  return request.del('/user/complaints/' + id + '/replies/' + replyId)
}
