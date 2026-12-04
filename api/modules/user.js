import request from '@/utils/request.js'

export function loginByPassword(email, password) {
  return request.post('/user/login', { email, password }, { skipAuth: true })
}

export function loginBySocial(openid, platform = 'wechat', nickname = '') {
  return request.post('/user/login', { openid, platform, nickname }, { skipAuth: true })
}

export function register(email, password, nickname = '', code = '') {
  return request.post('/user/register', { email, password, nickname, code }, { skipAuth: true })
}

// 发送邮箱验证码（purpose: register / reset）
export function sendCode(email, purpose = 'register') {
  return request.post('/user/send-code', { email, purpose }, { skipAuth: true })
}

// 忘记密码：发送重置验证码
export function forgotPassword(email) {
  return request.post('/user/forgot-password', { email }, { skipAuth: true })
}

// 重置密码（验证码 + 新密码）
export function resetPassword(email, code, password) {
  return request.post('/user/reset-password', { email, code, password }, { skipAuth: true })
}

export function getProfile() {
  return request.get('/me')
}

export function updateProfile(data) {
  return request.put('/me', data)
}

// 发起账号注销（宽限期 7 天，需二次验证密码）
export function deleteAccount(password) {
  return request.post('/user/account/delete', { password })
}

// 撤销账号注销
export function cancelDeleteAccount() {
  return request.post('/user/account/delete/cancel')
}
