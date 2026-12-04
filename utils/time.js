import { i18n } from './i18n.js'

function pad(n) {
  return String(n).padStart(2, '0')
}

function toDate(value) {
  if (value == null || value === '') return null
  if (typeof value === 'number') {
    const n = String(Math.floor(value))
    return new Date(n.length > 10 ? value : value * 1000)
  }
  const str = String(value).trim()
  if (/^\d+$/.test(str)) {
    const n = Number(str)
    return new Date(String(n).length > 10 ? n : n * 1000)
  }
  return new Date(str.replace(' ', 'T'))
}

// 统一时间格式：越南语 DD/MM/YYYY HH:mm，其余 YYYY-MM-DD HH:mm
export function formatDateTime(value, lang = i18n.lang) {
  const d = toDate(value)
  if (!d || isNaN(d.getTime())) return value ? String(value) : ''
  if (lang === 'vi') {
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
