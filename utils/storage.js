const KEYS = {
  TOKEN: 'auth_token',
  TOKEN_EXPIRES_AT: 'auth_token_expires_at',
  USER_INFO: 'user_info',
  LOCATION: 'user_location',
  GPS_LOCATION: 'gps_location',
  DELETE_STATUS: 'account_delete_status',
}

const storage = {
  getToken() {
    try {
      const token = uni.getStorageSync(KEYS.TOKEN) || null
      const expiresAt = uni.getStorageSync(KEYS.TOKEN_EXPIRES_AT) || null
      return { token, expiresAt }
    } catch (e) {
      return { token: null, expiresAt: null }
    }
  },

  setToken(token, expiresIn) {
    try {
      uni.setStorageSync(KEYS.TOKEN, token)
      uni.setStorageSync(KEYS.TOKEN_EXPIRES_AT, Date.now() + expiresIn * 1000)
    } catch (e) {
      // storage full or unavailable
    }
  },

  removeToken() {
    try {
      uni.removeStorageSync(KEYS.TOKEN)
      uni.removeStorageSync(KEYS.TOKEN_EXPIRES_AT)
    } catch (e) {}
  },

  isTokenExpired() {
    const { expiresAt } = this.getToken()
    if (!expiresAt) return true
    return Date.now() > expiresAt - 60000 // 60s buffer
  },

  getUserInfo() {
    try {
      return uni.getStorageSync(KEYS.USER_INFO) || null
    } catch (e) {
      return null
    }
  },

  setUserInfo(user) {
    try {
      uni.setStorageSync(KEYS.USER_INFO, user)
    } catch (e) {}
  },

  removeUserInfo() {
    try {
      uni.removeStorageSync(KEYS.USER_INFO)
    } catch (e) {}
  },

  clearAll() {
    this.removeToken()
    this.removeUserInfo()
  },

  getDeleteStatus() {
    try {
      return uni.getStorageSync(KEYS.DELETE_STATUS) || null
    } catch (e) {
      return null
    }
  },

  setDeleteStatus(status) {
    try {
      uni.setStorageSync(KEYS.DELETE_STATUS, status)
    } catch (e) {}
  },

  removeDeleteStatus() {
    try {
      uni.removeStorageSync(KEYS.DELETE_STATUS)
    } catch (e) {}
  },

  getLocation() {
    try {
      return uni.getStorageSync(KEYS.LOCATION) || null
    } catch (e) {
      return null
    }
  },

  setLocation(loc) {
    try {
      uni.setStorageSync(KEYS.LOCATION, loc)
    } catch (e) {}
  },

  getGpsLocation() {
    try {
      return uni.getStorageSync(KEYS.GPS_LOCATION) || null
    } catch (e) {
      return null
    }
  },

  setGpsLocation(loc) {
    try {
      uni.setStorageSync(KEYS.GPS_LOCATION, loc)
    } catch (e) {}
  },

  init() {
    // restore from storage (no-op, storage is sync)
  },
}

export default storage
