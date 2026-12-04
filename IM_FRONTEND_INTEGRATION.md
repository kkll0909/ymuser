# IM 前端对接方案（uni-app）

> 版本：2026-08-25 | 面向：uni-app 前端（用户端 + 商家端）
> 后端 Phase 1 + Phase 2 已完成，接口可直接联调。接口总览见 `public/api.html`，后端设计见 `IM_SYSTEM_DESIGN.md`。

---

## 0. 一页看懂实时方案

| 页面 | 数据来源 | 轮询 |
|------|---------|------|
| 会话列表页 | `GET /conversations` | 每 3~5s 刷新一次 |
| 聊天详情页 | 先 `GET /conversations/:peer` 拉历史，再 `GET /messages/poll?peer=...` 拉增量 | 每 3s 增量轮询 |
| 后台/锁屏提醒 | FCM push（商家端 `msg_user` 会带语音） | push 触发后回到列表页刷新一次 |

关键点：**在线（对话框开着）靠轮询，离线靠 FCM**。消息 `id` 全局自增，用它去重 + 算增量。

---

## 1. 通用约定

### 1.1 认证
- 用户端请求头：`Authorization: Bearer <user_token>`
- 商家端请求头：`Authorization: Bearer <shop_token>`

### 1.2 响应格式
```json
{ "code": 1, "msg": "成功", "time": 1724580000, "data": { ... } }
```
- `code === 1` 成功，`code === 0` 失败（`msg` 是错误信息）。
- 除特别说明，接口返回的业务数据都在 `data` 里。

### 1.3 消息字段（ChatMessage）
聊天/通知共用的消息对象，前端主要关注这几个：

| 字段 | 说明 |
|------|------|
| `id` | 全局自增，去重和增量都靠它 |
| `sender_type` | 1=用户 2=商家 3=平台客服 |
| `sender_name` | 发送者名字（已按当前语言解析；用户昵称 / 店铺名 / 平台客服） |
| `sender_avatar` | 发送者头像 URL（用户 avatar / 店铺 logo / 平台为空） |
| `receiver_type` | 1=用户 2=商家 3=平台客服 |
| `type` | `text` / `image` / `location` |
| `content` | 消息正文；图片为 URL，定位为 `lat,lng` |
| `msg_category` | `chat`(聊天) / `order` / `waiter` / `system` |
| `sub_type` | `msg_user` / `msg_merchant` / `msg_platform` / 订单类… |
| `is_read` | 0 未读 1 已读 |
| `create_time` | 秒级时间戳 |

> `sender_name` / `sender_avatar` 在所有返回消息的接口都带：`messages`（列表）、`messages/poll`、`messages/:id`、`conversations/:peer`、`messages/send`（返回刚发送的那条）。

---

## 2. 用户端（uni-app）

### 2.1 页面清单

| 页面 | 说明 |
|------|------|
| `pages/message/index` | 消息中心：会话列表 + 未读角标 |
| `pages/chat/detail` | 聊天页（对商家 / 对平台客服） |

入口：店铺详情页「联系商家」→ 跳 `pages/chat/detail?peer=shop:12`（`12` 是 `shop_id`）。
消息中心里每条会话也跳同一个聊天页，`peer` 由列表项提供。

### 2.2 会话列表

**接口**：`GET /api/user/conversations`

**返回**：
```json
{ "code": 1, "data": {
  "list": [
    { "peer": "shop:12", "peer_type": 2, "peer_id": 12,
      "peer_name": "测试店铺", "peer_avatar": "https://.../logo.ico",
      "last_message": "营业的，欢迎光临", "last_time": 1724580000, "last_id": 801, "unread": 1, "total": 8 },
    { "peer": "platform", "peer_type": 3, "peer_id": 0,
      "peer_name": "平台客服", "peer_avatar": "",
      "last_message": "客服您好", "last_time": 1724580060, "last_id": 802, "unread": 0, "total": 2 }
  ],
  "total": 2
}}
```

**逻辑**：
- `peer` 直接当跳转参数传给聊天页。
- `peer_name` / `peer_avatar`：会话对方名字/头像（商家是 `shop_name`+`logo`，用户是 `nickname`+`avatar`，平台客服是「平台客服」+空头像）；名字已是当前语言，直接用。
- `last_time`：最后一条消息时间（秒级时间戳）。
- 列表按后端排序展示即可；`unread > 0` 显示角标。
- `onShow` 拉一次 + 定时器 3~5s 刷新（页面隐藏时 `clearInterval`）。

### 2.3 聊天详情页

**步骤**：

1. `onLoad(options)` 拿到 `peer`（`shop:12` 或 `platform`）。
2. 拉历史：`GET /api/user/conversations/{peer}?page=1&limit=20`（返回倒序，前端 `reverse` 后正序展示）。
3. 标记已读：`POST /api/user/messages/read`，body `{ "peer": "shop:12" }`。
4. 启动 3s 定时器拉增量（见下）。

**接口**：`GET /api/user/messages/poll?last_id={当前页最大id}&peer={peer}`

**返回**：`{ "code": 1, "data": { "list": [...], "last_id": 803 } }`

**增量合并逻辑**：
```js
// lastId 初始 = 历史里最大 id（没有历史则为 0）
const res = await get('/api/user/messages/poll', { last_id: lastId, peer });
for (const m of res.data.list) {
  if (!msgMap.has(m.id)) {           // 按 id 去重
    msgMap.set(m.id, m);
    list.push(m);
  }
  lastId = Math.max(lastId, m.id);
}
// 渲染 + 滚到底部
```

### 2.4 发送消息

**接口**：`POST /api/user/messages/send`

**请求体**：
```json
{ "content": "还有货吗？", "type": "text", "receiver_type": 2, "shop_id": 12 }
```
- `receiver_type`：`2`=商家（默认），`3`=平台客服。
- 发商家必须带 `shop_id`；发平台客服不用带。
- `type`：`text` / `image` / `location`（图片/定位先走 `POST /api/user/upload` 上传拿 URL）。

**返回**：`{ "code": 1, "data": { "id": 801, "sender_type": 1, "content": "...", ... } }`

**逻辑**：发送后先本地插入一条临时气泡（`sending` 状态），成功用返回的真实 `id` 覆盖；失败标红可重试。

---

## 3. 商家端（uni-app）

### 3.1 页面清单

| 页面 | 说明 |
|------|------|
| `pages/message/index` | 消息中心（现有 4 Tab：订单 / 聊天 / 呼叫 / 系统） |
| `pages/message/conversations` | 会话列表（放在「聊天」Tab 内） |
| `pages/chat/detail` | 聊天页（对买家 / 对平台客服） |

### 3.2 消息中心（4 Tab 保持现状）

**接口**：`GET /api/shop/messages?msg_category=order|chat|waiter|system`

**返回**（保留原逻辑）：
```json
{ "code": 1, "data": {
  "list": [...], "total": 25,
  "unread_counts": { "chat": 5, "order": 3, "waiter": 1, "system": 0 }
}}
```
- 底部 Tab 角标用 `unread_counts`。
- 「聊天」Tab 里展示 `msg_category = chat` 的消息，或直接换成下面 3.3 的会话列表（推荐用会话列表，体验更好）。

### 3.3 会话列表

**接口**：`GET /api/shop/conversations`

**返回**：
```json
{ "code": 1, "data": {
  "list": [
    { "peer": "user:1024", "peer_type": 1, "peer_id": 1024,
      "peer_name": "买家小明", "peer_avatar": "https://.../avatar.png",
      "last_message": "还有货吗？", "last_time": 1724580000, "last_id": 800, "unread": 3, "total": 12 },
    { "peer": "platform", "peer_type": 3, "peer_id": 0,
      "peer_name": "平台客服", "peer_avatar": "",
      "last_message": "...", "last_time": 1724580060, "last_id": 803, "unread": 0, "total": 2 }
  ],
  "total": 5
}}
```
- 点击会话跳 `pages/chat/detail?peer=user:1024`。
- `peer_name`（用户昵称）/ `peer_avatar` / `last_time` 同用户端会话列表。
- `onShow` + 3~5s 轮询刷新。

### 3.4 聊天详情页

与用户端步骤一致，接口前缀换成 `shop`：
1. 历史：`GET /api/shop/conversations/{peer}?page=1&limit=20`（`peer` 为 `user:1024` 或 `platform`）。
2. 已读：`POST /api/shop/messages/read`，body `{ "peer": "user:1024" }`。
3. 增量：`GET /api/shop/messages/poll?last_id={max}&peer={peer}`（3s 轮询，按 `id` 去重）。

### 3.5 发送消息

**接口**：`POST /api/shop/messages/send`

**请求体**：
```json
{ "content": "有货的", "type": "text", "receiver_type": 1, "user_id": 1024 }
```
- `receiver_type`：`1`=用户（默认），`3`=平台客服。
- 发用户必须带 `user_id`；发平台客服不用带。

### 3.6 快捷短语

**接口**：`GET /api/shop/messages/quick-replies`

**返回**：`{ "code": 1, "data": [ { "id": 1, "content_zh": "您好", "content_vi": "Xin chào", "category": "问候" } ] }`

**逻辑**：进入聊天页时拉一次，按当前语言展示 `content_zh` 或 `content_vi`；点击短语填入输入框。

### 3.7 新消息语音（商家特有）

- 轮询到 `msg_category === 'chat' && sub_type === 'msg_user'` 的新消息时，触发语音播报（复用现有语音逻辑）。
- 播报后调用 `POST /api/shop/messages/voiced`，body `{ "ids": [新消息id] }`，防止重复播报。

---

## 4. 通用工具封装（建议）

```js
// 请求封装（按端换 baseURL 和 token 来源）
async function api(path, { method = 'GET', data, params } = {}) {
  const res = await uni.request({
    url: BASE_URL + path,
    method,
    data,
    header: { Authorization: 'Bearer ' + getToken() },
  });
  // 后端返回 { code, msg, data }，code===1 成功
  return res.data;
}

// 增量轮询合并
function mergeIncrement(list, msgMap, lastIdRef, incoming) {
  for (const m of incoming) {
    if (!msgMap.has(m.id)) { msgMap.set(m.id, m); list.push(m); }
    lastIdRef.value = Math.max(lastIdRef.value, m.id);
  }
}
```

---

## 5. 注意点 / 易错项

1. **`peer` 是字符串**：用户端 `shop:12` / `platform`，商家端 `user:1024` / `platform`，不要拼错。
2. **`last_id` 是全局 id**：切换会话要重置 `last_id = 0`，否则会漏消息。
3. **历史是倒序**：`conversations/:peer` 返回 `id desc`，前端要 `reverse` 成正序展示。
4. **去重靠 `id`**：轮询增量可能和本地已渲染的重叠，必须按 `id` 去重。
5. **未读数以 `conversations` 的 `unread` 为准**；进入聊天页后本地清零 + 调 `read` 接口。
6. **气泡方向**：用户端自己发（`sender_type === 1`）靠右；商家端自己发（`sender_type === 2`）靠右；平台（`sender_type === 3`）单独样式。
7. **图片/定位**：先走现有上传接口（用户 `POST /api/user/upload`，商家 `POST /api/shop/upload`）拿 URL，再 `type=image/location` 发送。
