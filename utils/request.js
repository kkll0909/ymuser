import storage from './storage.js'
import { i18n } from './i18n.js'

const ENV = {
  development: 'http://b.roy.com/api',
  production: 'https://api.yuemei.com.vn/api'
}
export const BASE_URL = process.env.NODE_ENV === 'production' ? ENV.production : ENV.development
// 静态资源域名从 API 地址派生，与 BASE_URL 保持同域
export const STATIC_BASE = BASE_URL.replace(/\/api$/, '')

export function imgUrl(path) {
  if (!path) return ''
  // 已是完整 URL 直接返回
  if (/^https?:\/\//.test(path)) return path
  // 相对路径 → 确保以 / 开头后拼装
  return STATIC_BASE + (path.startsWith('/') ? path : '/' + path)
}

const TIMEOUT = 15000

let isRefreshing = false
let pendingQueue = []

function processQueue(err, token) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (err) {
      reject(err)
    } else {
      resolve(token)
    }
  })
  pendingQueue = []
}

async function refreshToken() {
  const { token } = storage.getToken()
  if (!token) {
    throw new Error('no_token')
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE_URL + '/user/auth/refresh',
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token,
        'Accept-Language': i18n.lang === 'vi' ? 'vi' : 'zh-cn',
      },
      timeout: TIMEOUT,
      success(res) {
        const data = res.data
        if (res.statusCode === 200 && data.code === 1 && data.data && data.data.token) {
          storage.setToken(data.data.token, data.data.expires_in || 7200)
          resolve(data.data.token)
        } else {
          reject(new Error(data.msg || 'refresh_failed'))
        }
      },
      fail(err) {
        reject(err)
      },
    })
  })
}

async function getValidToken() {
  if (!storage.isTokenExpired()) {
    const { token } = storage.getToken()
    if (token) return token
  }

  if (isRefreshing) {
    return new Promise((resolve, reject) => {
      pendingQueue.push({ resolve, reject })
    })
  }

  isRefreshing = true
  try {
    const token = await refreshToken()
    processQueue(null, token)
    return token
  } catch (err) {
    processQueue(err)
    // Only clear auth data on actual auth failures, not transient network errors
    // uni network errors carry an `errMsg` property (e.g. "request:fail timeout")
    if (!err || !err.errMsg) {
      storage.clearAll()
    }
    throw err
  } finally {
    isRefreshing = false
  }
}

function request(options) {
  const { url, method = 'GET', data, header = {}, skipAuth = false, ...rest } = options

  return new Promise(async (resolve, reject) => {
    const headers = { ...header }

    if (!skipAuth) {
      try {
        const token = await getValidToken()
        headers['Authorization'] = 'Bearer ' + token
      } catch (e) {
        reject({ code: -1, msg: '请先登录' })
        return
      }
    }

    uni.request({
      url: BASE_URL + url,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        'Accept-Language': i18n.lang === 'vi' ? 'vi' : 'zh-cn',
        ...headers,
      },
      timeout: TIMEOUT,
      ...rest,
      success(res) {
        const body = res.data
        // Backend now returns HTTP 401 + JSON for auth failures.
        // msg: 缺token→请先登录, 签名无效→Token无效, 过期→Token已过期, type不符→无权限访问
        // Refresh and retry once before giving up.
        const isTokenError = res.statusCode === 401 ||
          (body && body.code === 0 && /token|令牌|登录|认证/i.test(body.msg || ''))

        if (isTokenError && !options._isRetry) {
          refreshToken().then(newToken => {
            headers['Authorization'] = 'Bearer ' + newToken
            uni.request({
              url: BASE_URL + url,
              method,
              data,
              header: {
                'Content-Type': 'application/json',
                'Accept-Language': i18n.lang === 'vi' ? 'vi' : 'zh-cn',
                ...headers,
              },
              timeout: TIMEOUT,
              ...rest,
              success(retryRes) {
                const retryBody = retryRes.data
                if (retryRes.statusCode >= 200 && retryRes.statusCode < 300) {
                  if (retryBody && retryBody.code === 0) {
                    reject({ code: 0, msg: retryBody.msg || '请求失败', data: retryBody.data })
                  } else {
                    resolve(retryBody || {})
                  }
                } else {
                  storage.clearAll()
                  reject({ code: -1, msg: '登录已过期，请重新登录' })
                }
              },
              fail() {
                reject({ code: -1, msg: '登录已过期，请重新登录' })
              },
            })
          }).catch(() => {
            reject({ code: -1, msg: '登录已过期，请重新登录' })
          })
          return
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          if (body && body.code === 0) {
            reject({ code: 0, msg: body.msg || '请求失败', data: body.data })
          } else {
            resolve(body || {})
          }
        } else {
          reject({ code: -1, msg: body?.msg || '网络错误', data: body })
        }
      },
      fail(err) {
        reject({ code: -1, msg: err.errMsg || '网络连接失败' })
      },
    })
  })
}

export default {
  get(url, params, options = {}) {
    let query = ''
    if (params) {
      const qs = Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v))
        .join('&')
      if (qs) query = '?' + qs
    }
    return request({ url: url + query, method: 'GET', ...options })
  },

  post(url, data, options = {}) {
    return request({ url, method: 'POST', data, ...options })
  },

  put(url, data, options = {}) {
    return request({ url, method: 'PUT', data, ...options })
  },

  del(url, data, options = {}) {
    return request({ url, method: 'DELETE', data, ...options })
  },

  upload(url, filePath, formData = {}) {
    return new Promise(async (resolve, reject) => {
      let token = ''
      try {
        token = await getValidToken()
      } catch (e) {
        // upload may be called without auth for public uploads
      }

      uni.uploadFile({
        url: BASE_URL + url,
        filePath,
        name: 'file',
        formData,
        header: { 'Accept-Language': i18n.lang === 'vi' ? 'vi' : 'zh-cn', ...(token ? { 'Authorization': 'Bearer ' + token } : {}) },
        timeout: 30000,
        success(res) {
          try {
            const body = JSON.parse(res.data)
            if (body.code === 0) {
              reject({ code: 0, msg: body.msg || '上传失败' })
            } else {
              resolve(body)
            }
          } catch (e) {
            reject({ code: -1, msg: '响应解析失败' })
          }
        },
        fail(err) {
          reject({ code: -1, msg: err.errMsg || '上传失败' })
        },
      })
    })
  },
}
