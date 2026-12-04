import request from '@/utils/request.js'

export function uploadFile(filePath, formData) {
  return request.upload('/upload', filePath, formData)
}
