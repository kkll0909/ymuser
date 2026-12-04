// 订单菜品双语显示工具
// 订单 items 的 snapshot 含双语字段，切语言时按当前语言取值，避免历史订单菜名不跟随语言。

import { i18n } from './i18n.js'

function pick(isVi, zh, vi) {
  return isVi ? (vi || zh) : (zh || vi)
}

// 价格：统一显示越南盾（VND 千位缩写），CNY 字段保留仅不展示
function fmtPrice(isVi, price, priceVnd) {
  const v = Number(priceVnd || price) || 0
  const k = v / 1000
  return '₫' + (k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)) + 'K'
}

// 规格标签：group[:value]
function specLabel(s, isVi) {
  const g = pick(isVi, s.group_zh, s.group_vi) || ''
  const v = pick(isVi, s.value_zh, s.value_vi) || ''
  return v ? (g ? g + ':' + v : v) : g
}

// 属性标签：group:value
function attrLabel(a, isVi) {
  const g = pick(isVi, a.group_zh, a.group_vi) || ''
  const v = pick(isVi, a.value_zh, a.value_vi) || ''
  return v ? (g ? g + ':' + v : v) : g
}

// 从订单 item 提取当前语言的 菜品名/规格/加料/属性
export function mapOrderItem(item, isVi) {
  if (isVi == null) isVi = i18n.lang === 'vi'
  const snap = item.snapshot || {}
  const prod = snap.product || {}

  const name = pick(isVi, prod.name_zh, prod.name_vi) ||
    item.product_name || item.title || item.name || ''

  const specs = (snap.specs || []).map(s => {
    const label = specLabel(s, isVi)
    const price = s.price || s.price_vnd
    return price ? label + '(+' + fmtPrice(isVi, s.price, s.price_vnd) + ')' : label
  })
  const spec = specs.filter(Boolean).join('; ') || item.spec_name || ''

  const addons = (snap.addons || []).map(a => {
    const n = pick(isVi, a.name_zh, a.name_vi) || ''
    const price = a.price || a.price_vnd
    return price ? n + '(+' + fmtPrice(isVi, a.price, a.price_vnd) + ')' : n
  })
  const addonStr = addons.filter(Boolean).join('; ') ||
    (typeof item.addon_name === 'string' ? item.addon_name : '')

  const attrs = (snap.attrs || []).map(a => attrLabel(a, isVi)).filter(Boolean)
  const attrStr = attrs.join('; ') || item.attr_name || ''

  return { name, spec, addons: addonStr, attrs: attrStr }
}
