import request from '@/utils/request.js'

// ===== 消息通知（订单/系统等，保留原逻辑）=====
export function getMessages(params) {
  return request.get('/user/messages', params)
}

export function pollMessages(params) {
  return request.get('/user/messages/poll', params)
}

export function getMessageDetail(id) {
  return request.get('/user/messages/' + id)
}

// 标记单条已读（订单通知等）
export function markRead(ids) {
  return request.post('/user/messages/read', { ids })
}

// ===== IM 会话 / 聊天 =====
// 会话列表（peer、last_message、unread、total）
export function getConversations() {
  return request.get('/user/conversations')
}

// 会话历史消息（倒序返回，前端 reverse）
// peer 走 query 参数（?peer=shop:12），避免路径里冒号被 nginx 拦截
export function getConversationMessages(peer, params) {
  return request.get('/user/conversations', { ...params, peer })
}

// 标记整个会话已读，body { peer: "shop:12" }
export function markReadByPeer(peer) {
  return request.post('/user/messages/read', { peer })
}

// 发送消息 { content, type, receiver_type, shop_id? }
export function sendMessage(data) {
  return request.post('/user/messages/send', data)
}
