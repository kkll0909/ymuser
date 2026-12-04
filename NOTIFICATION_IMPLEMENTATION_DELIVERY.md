# 通知系统 — 实现交付文档

> 日期: 2026-07-21 | 基于 `NOTIFICATION_SYSTEM_DESIGN.md` + `AUDIO_RECORDING_CHECKLIST.md`

---

## 一、文件清单

### 1.1 新增文件（12 个）

| 文件 | 说明 |
|------|------|
| `sql/20260721_notification.sql` | DB 迁移（ALTER ea8_chat_message +10 字段, CREATE ea8_call_waiter, CREATE ea8_device_token, ALTER ea8_shop +2 字段） |
| `app/common/model/CallWaiter.php` | 呼叫服务员记录模型 |
| `app/common/model/DeviceToken.php` | 设备推送 Token 模型 |
| `app/common/service/FirebaseService.php` | Firebase FCM 底层封装（对标 GoogleMapsService，静态方法，sysConfig 读凭证） |
| `app/common/service/PushService.php` | 推送编排层（查 ea8_device_token → 调 FirebaseService） |
| `app/common/service/NotificationService.php` | 业务 dispatch 核心（写 ChatMessage + 调 PushService） |
| `app/api/controller/shop/Message.php` | 商家端消息中心（列表/详情/轮询/已读/已播报） |
| `app/api/controller/shop/Device.php` | 商家端设备注册/注销 |
| `app/api/controller/shop/WaiterCall.php` | 商家端呼叫服务员响应/忽略 |
| `app/api/controller/user/Message.php` | 用户端消息中心（列表/详情/轮询/已读） |
| `app/api/controller/user/Device.php` | 用户端设备注册/注销 |
| `app/admin/view/system/config/push.html` | Admin 推送配置页（push_enabled + FCM 凭证） |

### 1.2 修改文件（9 个）

| 文件 | 改动 |
|------|------|
| `app/common/model/ChatMessage.php` | +6 组常量（CATEGORY_*, SUB_*, VOICE_KEYS, VOICE_TEXTS）+ voiceKey() / requiresVoice() / isShopTarget() / isUserTarget() |
| `app/api/config/route.php` | 商家端 +12 路由，用户端 +8 路由 |
| `app/api/controller/shop/Order.php` | accept/reject/startCook/finishCook/deliver/complete/cancel 各追加 1 行 NotificationService::dispatch() |
| `app/api/controller/shop/Settings.php` | +notification() 方法（GET/PUT voice_enabled + push_enabled） |
| `app/api/controller/user/Order.php` | create/cancel/refund/urge 各追加 1 行 NotificationService::dispatch() |
| `app/api/controller/user/Table.php` | +callWaiter() + callStatus() |
| `app/admin/view/system/config/index.html` | +1 个 push tab（`<li>` + `<div>` include） |
| `app/admin/lang/zh-cn.php` + `vi-vn.php` | +12 键（推送配置相关） |
| `app/api/lang/zh-cn.php` + `vi-vn.php` | +17 键（消息/设备/呼叫/设置） |
| `public/api.html` | +6 个 API section（消息/设备/呼叫 × 商家+用户端） |
| `composer.json` | +`"kreait/firebase-php": "^7.0"` |

---

## 二、新增 API 端点

### 2.1 商家端（12 个）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/shop/messages` | 消息列表（分页，按 msg_category 筛选） |
| GET | `/api/shop/messages/poll` | 轮询增量（Push 兜底，last_id 增量查询） |
| GET | `/api/shop/messages/<id>` | 单条消息详情 |
| POST | `/api/shop/messages/read` | 标记已读 `{ids: [...]}` |
| POST | `/api/shop/messages/voiced` | 标记已播报 `{ids: [...]}` |
| POST | `/api/shop/devices/register` | 注册设备 FCM Token |
| POST | `/api/shop/devices/unregister` | 注销设备 Token |
| GET | `/api/shop/waiter-calls` | 呼叫列表（按 status 筛选） |
| POST | `/api/shop/waiter-calls/<id>/respond` | 响应呼叫（标记已处理+通知用户） |
| POST | `/api/shop/waiter-calls/<id>/dismiss` | 忽略呼叫 |
| GET | `/api/shop/settings/notification` | 获取通知设置 `{voice_enabled, push_enabled}` |
| PUT | `/api/shop/settings/notification` | 更新通知设置 |

### 2.2 用户端（8 个）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/user/messages` | 消息列表（分页） |
| GET | `/api/user/messages/poll` | 轮询增量（H5 唯一通道） |
| GET | `/api/user/messages/<id>` | 单条消息详情 |
| POST | `/api/user/messages/read` | 标记已读 |
| POST | `/api/user/devices/register` | 注册设备 FCM Token |
| POST | `/api/user/devices/unregister` | 注销设备 Token |
| POST | `/api/user/tables/<id>/call-waiter` | 呼叫服务员 |
| GET | `/api/user/tables/<id>/call-status` | 查询呼叫状态 |

---

## 三、前端对接清单

### 3.1 商家端（uni-app App + PWA）

#### 音频播放

音频文件路径约定：`/static/audio/{lang}/{voice_key}.mp3`

- `lang` = `zh`（中文）或 `vi`（越南文）
- `voice_key` 由 Push payload 或 API 返回的 `voice_key` 字段提供

**呼叫服务员拼接顺序：**

| 语言 | 播放顺序 |
|------|---------|
| 中文 | `letter_{x}.mp3` → `num_{n}.mp3` → `table_prefix.mp3` → `waiter_call_suffix.mp3` |
| 越南文 | `table_prefix.mp3` → `letter_{x}.mp3` → `num_{n}.mp3` → `waiter_call_suffix.mp3` |

- 桌号含字母（如 A3）：先播字母再播数字
- 桌号含多位数字（如 13）：逐个数字拼接 `num_1.mp3` + `num_3.mp3`

**播放实现：**
- App 端：`uni.createInnerAudioContext()` 播放，支持多段顺序拼接
- PWA 端：`new Audio()` 或 Web Audio API
- 语音播放队列（VoiceQueueManager）：
  - 优先级：waiter_call（P0）> order_new（P1）> refund/urge/cancel（P2）> msg_user（P3）
  - 高优插队，同类型 5s 内合并去重
  - 最大队列长度 10，超出丢弃
  - 页面不可见时暂停（`visibilitychange`）

#### FCM / Push 集成

1. 安装 uni-push 插件（App）或 FCM Web SDK（PWA）
2. 获取 Token → `POST /api/shop/devices/register { platform, token, endpoint?, p256dh?, auth? }`
3. 收到 data-only Push 后解析字段：

```json
{
  "message_id": "789",
  "msg_category": "waiter",
  "sub_type": "waiter_call",
  "voice_key": "waiter_call",
  "title_zh": "3号桌呼叫服务员",
  "body_zh": "...",
  "title_vi": "bàn số 3 gọi phục vụ",
  "body_vi": "..."
}
```

4. 处理逻辑：
   - 检查 `voice_enabled` 设置 → true + voice_key 非空 → 加入播放队列
   - 播完调用 `POST /api/shop/messages/voiced { ids: [message_id] }` 标记已播
   - `waiter_call` → `uni.showModal` 模态框，要求点击"已响应"
   - 其他 → toast 弹窗 5s，点击跳转对应页面

#### 轮询兜底（10s 间隔）

```
GET /api/shop/messages/poll?last_id={上次最大ID}&msg_category=order,waiter,chat
```

#### 消息中心 UI

- `GET /api/shop/messages?msg_category={tab}` → 按四个 Tab 展示（订单/消息/呼叫/系统）
- 未读数 Badge：返回的 `unread_counts: {chat, order, waiter, system}` 字段
- 点击通知 → deep link 跳转（extra 字段含 order_id / table_no）
- 支持单条/全部标记已读

#### 通知设置 UI

```
GET  /api/shop/settings/notification  → { voice_enabled: true, push_enabled: true }
PUT  /api/shop/settings/notification  → 保存开关（独立控制）
```

#### 呼叫服务员处理

- `GET /api/shop/waiter-calls?status=0` → 待处理列表
- `POST /api/shop/waiter-calls/:id/respond` → 标记已响应
- `POST /api/shop/waiter-calls/:id/dismiss` → 忽略

---

### 3.2 用户端（uni-app App + PWA + H5）

#### App / PWA

- 同商家端注册 FCM Token → `POST /api/user/devices/register`
- 收到 Push 仅弹窗 toast，**不播语音**
- 点击通知 → deep link 跳转订单详情

#### H5（微信/Zalo/浏览器）

- **不注册 Device Token**（FCM 不可用）
- 纯轮询 `GET /api/user/messages/poll?last_id=0&msg_category=order,chat`（建议 **8s** 间隔）
- 页面内 toast 展示新通知
- 页面关闭即断（无法后台推送）

#### 消息中心

- `GET /api/user/messages?msg_category=order` → 订单通知列表
- `GET /api/user/messages?msg_category=chat` → 商家消息
- `POST /api/user/messages/read { ids: [...] }` → 标记已读
- 未读数 Badge 显示在导航图标

#### 呼叫服务员（扫码点餐页）

- 页面加"呼叫服务员"按钮
- `POST /api/user/tables/:id/call-waiter` → 发起呼叫
- `GET /api/user/tables/:id/call-status` → 轮询查状态（pending/responded/dismissed/none）
- 按钮点击后 3 分钟内禁用（防抖由服务端保证，前端也可本地防抖）

---

### 3.3 数据流总览

```
┌──────────────────────────────────────────────────────┐
│  用户下单 / 催单 / 退款 / 呼叫服务员                    │
│    ↓                                                 │
│  NotificationService::dispatch()                     │
│    ├─ INSERT ea8_chat_message (落一条消息即通知)       │
│    └─ PushService::sendToShop()                      │
│         └─ FirebaseService::sendMulticast()          │
│              └─ FCM → 商家所有注册设备                  │
│                   ├─ 解析 voice_key → 播语音 + 弹窗    │
│                   └─ 调 /messages/voiced 标记已播      │
│                                                      │
│  商家接单 / 拒单 / 制作 / 配送 / 完成                   │
│    ↓                                                 │
│  NotificationService::dispatch()                     │
│    ├─ INSERT ea8_chat_message                        │
│    └─ PushService::sendToUser()                      │
│         └─ FCM → 用户已注册设备（App/PWA 可收）        │
│              └─ 弹窗 toast（无语音）                   │
│                                                      │
│  H5 用户（微信/Zalo/浏览器）                            │
│    → 8s 轮询 GET /user/messages/poll（唯一通道）       │
└──────────────────────────────────────────────────────┘
```

**Push payload 结构（data-only，客户端自行渲染通知）：**

```json
{
  "message_id": "789",
  "msg_category": "order",
  "sub_type": "order_new",
  "voice_key": "new_order_delivery",
  "title_zh": "您有新的外卖订单",
  "body_zh": "新外卖订单 #20260721001，金额 ¥38.00",
  "title_vi": "Bạn có đơn giao hàng mới",
  "body_vi": "Đơn giao hàng mới #20260721001",
  "order_id": "108",
  "order_no": "20260721001",
  "order_type": "1",
  "order_amount": "38.00"
}
```

---

## 四、测试报告

### 4.1 部署步骤

```bash
# 1. 执行数据库迁移
mysql -u root -p gs < sql/20260721_notification.sql

# 2. 安装 PHP 依赖
composer install

# 3. 优化路由
php think optimize:route
```

### 4.2 部署前检查

- [ ] `sql/20260721_notification.sql` 已执行（确认 ea8_chat_message 新字段存在）
- [ ] `composer install` 成功（确认 `vendor/kreait/firebase-php` 存在）
- [ ] `php think optimize:route` 无报错
- [ ] `public/static/audio/zh/` 和 `public/static/audio/vi/` 各有 45 个 mp3 文件
- [ ] Admin 后台 → 系统配置 → 通知推送 → 填入 Firebase 服务账号 JSON → 开启推送

### 4.3 功能测试清单

| # | 测试场景 | 预期结果 | 验证点 |
|---|---------|---------|--------|
| 1 | 用户下单（外卖） | `ea8_chat_message` +1 条 msg_category=order, sub_type=order_new | voice_key = new_order_delivery |
| 2 | 用户下单（自提） | chat_message +1 条 | voice_key = new_order_pickup |
| 3 | 用户下单（堂食） | chat_message +1 条 | voice_key = new_order_dinein |
| 4 | 商家接单 | chat_message +1 条 order_accept，receiver_type=1(user) | — |
| 5 | 商家拒单 | chat_message +1 条 order_reject → 用户 | — |
| 6 | 商家开始制作 | chat_message +1 条 order_cooking → 用户 | — |
| 7 | 商家完成制作（自提） | chat_message +1 条 order_ready → 用户 | content = "已做好，请到店取餐" |
| 8 | 商家完成制作（外卖） | chat_message +1 条 order_ready → 用户 | content = "已做好，等待配送" |
| 9 | 商家开始配送 | chat_message +1 条 order_delivering → 用户 | — |
| 10 | 商家完成订单 | chat_message +2 条 order_complete（店铺+用户各一） | 两条 receiver 不同 |
| 11 | 商家取消订单 | chat_message +1 条 order_cancel → 用户 | — |
| 12 | 用户取消订单 | chat_message +1 条 order_cancel → 店铺 | voice_key = order_cancel |
| 13 | 用户催单 | chat_message +1 条 order_urge → 店铺 | voice_key = order_urge |
| 14 | 用户申请退款 | chat_message +1 条 order_refund → 店铺 | voice_key = refund_request |
| 15 | 呼叫服务员 | chat_message(waiter_call) + call_waiter 记录各 1 条 | — |
| 16 | 同桌 3 分钟内重复呼叫 | 返回错误 "3分钟内已呼叫过" | 防抖 |
| 17 | 空闲桌呼叫 | 返回错误 "桌位未在使用中" | — |
| 18 | 商家响应呼叫 | call_waiter.status → 1, chat_message(waiter_respond) → 用户 | — |
| 19 | 商家忽略呼叫 | call_waiter.status → 2 | — |
| 20 | 轮询新消息 | GET /messages/poll?last_id=N 返回增量 | last_id 递增 |
| 21 | 标记已读 | POST /messages/read → is_read=1, read_time>0 | — |
| 22 | 标记已播报 | POST /messages/voiced → is_voiced=1 | — |
| 23 | 设备注册 | POST /devices/register → ea8_device_token 写入 | 同 token 重复注册更新 |
| 24 | 设备注销 | POST /devices/unregister → is_active=0 | — |
| 25 | 通知设置（获取） | GET /settings/notification → {voice_enabled, push_enabled} | — |
| 26 | 通知设置（更新） | PUT /settings/notification → ea8_shop 更新 | — |
| 27 | Admin 配置页 | 系统配置 → 通知推送 tab 可见 → 保存 FCM 凭证 | sysConfig('push',...) 持久化 |
| 28 | 双语（中文） | `?lang=zh-cn` 请求所有新 API → 中文 msg | — |
| 29 | 双语（越南文） | `?lang=vi-vn` 请求所有新 API → 越南文 msg | — |

### 4.4 向后兼容验证

| 检查项 | 状态 |
|--------|------|
| `GET /api/shop/orders/alert` 接口不变 | ✅ 未修改 |
| 原有订单流程逻辑不变 | ✅ 仅在方法末尾追加 dispatch 调用 |
| `ea8_chat_message` 现有字段不变 | ✅ 仅 ADD COLUMN，不改现有列 |
| 新增字段含 DEFAULT 值 | ✅ 旧数据自动兼容 |
| 原有 Admin 功能不变 | ✅ 仅加一个 tab，不改现有逻辑 |
| 路由不冲突 | ✅ poll/read 等静态路径在 `<id>` 之前注册 |

---

## 五、voice_key 与音频文件映射

| voice_key | 中文 (zh/) | 越南文 (vi/) | 触发场景 |
|-----------|-----------|-------------|---------|
| `new_order_delivery` | 您有新的外卖订单 | Bạn có đơn mới ship đi | 新外卖订单 |
| `new_order_pickup` | 您有新的自提订单 | Bạn có đơn mới nhận tại cửa hàng | 新自提订单 |
| `new_order_dinein` | 您有新的堂食订单 | Bạn có đơn mới tại bàn | 新堂食订单 |
| `order_cancel` | 订单已被取消 | Đơn hàng đã bị hủy | 用户/商家取消 |
| `order_urge` | 订单已被催单 | Khách đang giục giao hàng | 用户催单 |
| `refund_request` | 有退款申请 | Có yêu cầu hoàn tiền | 用户申请退款 |
| `new_message_user` | 您有新的客户消息 | Bạn có tin nhắn mới!Vui lòng kiềm tra | 用户→商家 IM |
| `waiter_call` | 呼叫服务员 | gọi phục vụ | 呼叫服务员 |

音频文件根路径：`/static/audio/{lang}/{voice_key}.mp3`

---

## 六、配置项汇总

### 平台级（Admin → 系统配置 → 通知推送）

| name | 类型 | 默认 | 说明 |
|------|------|------|------|
| `push_enabled` | switch | 0 | FCM 推送总开关 |
| `push_fcm_project_id` | text | — | Firebase 项目 ID |
| `push_fcm_credentials` | textarea | — | Firebase 服务账号 JSON |

### 店铺级（商家 App → 营业设置 → 通知）

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `voice_enabled` | tinyint | 1 | 语音播报开关（含呼叫服务员） |
| `push_enabled` | tinyint | 1 | 该店铺是否推送（关→纯轮询） |

> 两个开关互相独立：可只看弹窗不听语音，也可只轮询不收 Push。
