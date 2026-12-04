# YmFood 用户端

悦美外卖（YmFood / GS 外卖）**用户端** uni-app 项目，基于 **Vue 3**，支持 H5 / App / 微信小程序多端，中越双语（中文 · Tiếng Việt）。

> 配套项目：商家端 / 骑手端 / 管理后台（另见对应仓库）。
> 接口文档权威版本：`docs/api.html`（或线上 `b.roy.com/api.html`）。

## 功能模块

- **首页**（`pages/public/index.vue`）：定位、分类筛选、商家列表（距离/起送价排序、营业状态）
- **搜索**（`pages/search`）：搜索商家
- **店铺**（`pages/shop`）：店内商品、规格/加料、购物车、评价、门店资质
- **堂食**（`pages/dine`）：扫码点餐、桌号/人数、呼叫服务员、多人协作点餐、先付后吃 / 先吃后付
- **订单**（`pages/order`）：订单列表 / 详情 / 确认订单，外卖配送、到店自提、堂食三种形态
- **支付**：余额、越南银行、线上支付（ECOPAY）等渠道（`utils/pay.js`、`components/pay-sheet.vue`）
- **钱包**（`pages/mine/wallet*`）：余额、充值、余额明细
- **消息 / IM**（`pages/message`）：商家消息、平台客服、系统通知、订单通知、快捷短语
- **我的**（`pages/mine`）：个人信息、收货地址、评价、投诉/申诉、删除账号、语言切换
- **推送通知**：UniPush（App）+ FCM（H5 PWA，见 `static/firebase-messaging-sw.js`）

## 目录结构

```
├── api/                 # 接口封装
│   ├── index.js         # 入口，聚合各模块
│   └── modules/         # 按业务拆分：user / shop / cart / order / wallet / ...
├── components/          # 公共组件（tabbar、支付弹层、评价、登录、语言切换等）
├── pages/               # 页面
│   ├── public/          # 首页
│   ├── search/          # 搜索
│   ├── shop/            # 店铺 / 评价 / 资质
│   ├── dine/            # 堂食点餐
│   ├── order/           # 订单列表 / 详情 / 结算
│   ├── message/         # 消息中心 / 会话
│   └── mine/            # 我的（地址、钱包、评价、投诉、设置等）
├── static/              # 静态资源（logo、tabbar 图标、字体、FCM SW）
├── utils/               # 工具库
│   ├── request.js       # 请求封装（token 刷新重试、环境切换）
│   ├── i18n.js          # 中越双语
│   ├── pay.js           # 支付逻辑
│   ├── storage.js       # 本地存储
│   └── ...              # order / time / qrcode / agreement 等
├── App.vue              # 应用入口
├── main.js              # Vue 3 createSSRApp 入口
├── manifest.json        # 应用配置（AppID、多端、权限、推送）
├── pages.json           # 页面路由与导航栏配置
└── docs/                # 文档（仅本地存放，不随仓库上传，见 .gitignore）
```

## 环境要求

- **HBuilderX**（推荐，3.6+）：本项目为 HBuilderX 工程，无 `package.json`
- Node.js（可选，仅 CLI 方式需要）

## 运行

### 方式一：HBuilderX（推荐）

1. 用 HBuilderX 打开本项目根目录（「文件 → 导入 → 从本地目录导入」）
2. 选择运行目标：
   - **H5**：菜单「运行 → 运行到浏览器 → Chrome」
   - **App**：菜单「运行 → 运行到手机或模拟器」
   - **微信小程序**：菜单「运行 → 运行到小程序模拟器 → 微信开发者工具」
3. 真机调试需先在 `manifest.json` 配置对应平台的 AppID / 证书

### 方式二：CLI（可选）

项目未内置 `package.json`，如需 CLI 请先初始化 uni-app CLI 工程结构：

```bash
npm install -D @dcloudio/vite @dcloudio/uni-app @dcloudio/uni-h5 @dcloudio/uni-app-plus
# 补充 scripts 与 vite.config.js 后：
npm run dev:h5        # H5
npm run dev:mp-weixin # 微信小程序
```

> 微信小程序端需在 `manifest.json` 的 `mp-weixin.appid` 填入你的小程序 AppID，并在微信开发者工具中开启「不校验合法域名」。

## 配置

### 接口地址（`utils/request.js`）

```js
const ENV = {
  development: 'http://b.roy.com/api',          // 本地/测试
  production: 'https://api.yuemei.com.vn/api'   // 生产
}
```

按 `NODE_ENV` 自动切换；`STATIC_BASE` 由 API 域名派生，静态资源与接口同域。

### 推送（H5 PWA）

FCM 配置在 `static/firebase-messaging-sw.js` 顶部 `FIREBASE_CONFIG`，替换为你自己的 Firebase Web 项目配置（`apiKey` 为客户端公开标识，安全性由 Firebase Security Rules 保证）。

## 常用约定

- **登录鉴权**：`utils/request.js` 统一注入 `Authorization: Bearer <token>`，401 / token 过期自动刷新并重试一次
- **响应结构**：后端统一 `{ code, msg, data }`，`code === 1` 为成功，`code === 0` 为业务失败
- **金额**：VND 计价，`utils/i18n.js` 提供 `formatMoney`（K 缩写）与 `formatVnd`（千位分隔）
- **语言**：`i18n.switchTo('zh' | 'vi')`，键值集中在 `utils/i18n.js` 的 `messages`

## 相关文档

以下文档仅本地保存于 `docs/` 目录，已加入 `.gitignore`，不会上传到仓库：

- `docs/api.html` — 接口文档（本地副本，权威版在 `b.roy.com/api.html`）
- `docs/TEST_REPORT_*.md` / `docs/CODE_REVIEW_*.md` / `docs/REVIEW YM *.md` — 测试报告与评审记录
- `docs/IM_FRONTEND_INTEGRATION.md` / `docs/NOTIFICATION_IMPLEMENTATION_DELIVERY.md` — IM 与通知落地说明
