# 三端连调测试报告（后台 / 商户端 / 用户端，越南语）

- **执行日期**：2026-12-02
- **环境**：本地联调（后端 PHP 8.3 / ThinkPHP + EasyAdmin，MySQL 5.7 docker 容器 `local_ser`）
- **测试范围**：后台管理端 + 商户端 + 用户端 三端联动，订单全部 9 个状态 × 全部 3 种订单类型 × 4 种支付方式
- **测试数据**：全部使用越南语填写，**测试数据全部保留未删除**
- **结论**：订单状态与类型覆盖完整；发现 **6 个严重缺陷（S1）**、**9 个一般缺陷（S2）**、**8 个轻微问题（S3）**，其中 S1-1 / S1-2 / S1-3 直接导致堂食与自提场景在部分端不可用

---

## 〇、修复标注（2026-12-02，后台/API/用户端 gsuser 已处理）

| 编号 | 处理结果 |
|---|---|
| S1-1 | 后端已兜底：自提下单未传 `pay_type` 时默认 `cod`（`user/Order::create`、`user/Cart::checkout`）。前端已改：`gsuser/pages/order/checkout.vue` 自提（type=2）显式传 `pay_type='cod'` |
| S1-2 | 前端已改：`gsuser/pages/order/list.vue` 不再过滤掉堂食（type=3）订单 |
| S1-3 | 前端已改：`gsuser/pages/order/list.vue`、`detail.vue` 改取顶层 `table_no` |
| S1-4 | 后台已改：订单类型下拉改为 1=外卖/2=自提/3=堂食、状态映射修正；菜单挂载见 SQL |
| S1-5 | 后端已改：按既定「废弃 CNY」设计，CNY 列仍置 0；小票/通知等读取方改为使用 `*_vnd` |
| S1-6 | 后端已改：商家端订单列表/轮询改用 `merchantOrderWhere`，堂食先付后吃未支付单可被商家看到并线下收款；用户端已改：`gsuser/App.vue` 全局提升 `uni-modal` z-index，余额二次确认不再被遮挡 |
| S2-1 | 前端待改（gsshop 刷新后 tabbar 语言回退） |
| S2-2 | 后端已改：订单类型/来源/状态/支付状态文案接入 i18n |
| S2-3 | 后端已改：催单越文文案 `giục` → `thúc đẩy` |
| S2-4 | 前端待改（gsshop request.js 网络错误提示） |
| S2-5 | 数据已补：新增越文菜单标题回填 SQL；菜单树本身已走 `ea8_i18n` |
| S2-6 | 前端已改：`gsuser/pages/order/checkout.vue` 动态设置导航标题，i18n 增 `order.checkoutTitle` |
| S2-7 | 环境问题：EcoPay 网关 403，非代码可修 |
| S2-8 | 按设计不改：`cod/cash` 属商家直收轨，只扣手续费、允许负余额（见 WALLET_SYSTEM_DESIGN §5.4/决策 2c） |
| S2-9 | 后端已改：打印失败日志补 `method` 并改用正确字段；打印机 token 属设备/配置问题 |
| S3-1 | 前端已改：`gsuser/App.vue` 按公告内容记忆，每个版本只弹一次 |
| S3-2 | 前端已改：`gsuser/pages/shop/index.vue` onShow 检测 hash 参数变化并刷新；商户端 order/detail 待 gsshop 处理 |
| S3-3 | 环境/资源问题：存储图片 ORB 拦截，需检查域名/响应头 |
| S3-4 | 数据清洗：历史脏数据需单独清洗 |
| S3-5 | 后端已改：取消订单缺原因时写入默认中越文；前端已改：取消弹窗可输入原因并传 `reason_vi`/`reason_zh`（`gsuser/pages/order/list.vue`、`detail.vue`、`api/modules/order.js`） |
| S3-6 | 后端已恢复：自提与堂食均生成取餐码，前端统一显示即可 |
| S3-7 | 后台已改：桌码订单面板改显示 `price_vnd/subtotal_vnd/actual_amount_vnd`；用户端已改：`gsuser/pages/order/detail.vue` 桌号与人数补空格 |
| S3-8 | 后端已改：新订单语音文本去中英混排、金额千分位 |

---

## 一、测试环境与账号

| 端 | 地址 | 账号 | 语言 |
|---|---|---|---|
| 后台 | http://b.roy.com/admin | admin / 123456（Google Authenticator 二次验证已开启） | 越南语（Tiếng Việt） |
| 商户端 | http://localhost:5173/#/ | test1 / 123456（店铺：BORDER CAFE，shop_id=2） | 越南语 |
| 用户端 | http://localhost:5174/#/ | test@test.com / 123456（user_id=1） | 越南语 |

**关键数据基线**
- 后台 GA 密钥：admin id=1 的 `ga_secret`，本机离线生成 6 位 TOTP（30 秒时间片、discrepancy=1），登录成功
- 配送地址统一使用系统内已有越南文地址：`52 Phạm Hồng Thái, Móng Cái 2, Quảng Ninh`（用户 id=1 默认地址，lat 21.5325547 / lng 107.9584650），按用户要求全程不走 Google Maps、不新建地址
- 桌码：A01/A02/A04 = 先吃后付（`table_pay_type=1`），A03 = 先付后吃（`table_pay_type=2`）
- 商品：`Cà Phê Phin` ₫60,000、`Đen/Nâu (Nóng/Đá)` ₫300,000
- 汇率：`rate_cny_to_vnd = 3850`

---

## 二、覆盖矩阵

### 2.1 订单状态（9/9 全覆盖）

| 状态 | 语义 | 覆盖单号 | 触发方式 | 结果 |
|---|---|---|---|---|
| 0 | 待支付 / 待接单 | #181、#180 | 外卖-ecopay 未支付；堂食 A03 先付后吃未支付 | ✅ |
| 1 | 已接单 | #177 #179 #182 #183 | 商户端「Nhận đơn」 | ✅ |
| 2 | 制作中 | #177 #179 #182 #183 | 商户端「Nấu」 | ✅ |
| 3 | 配送中 | #177 #182 | 商户端「Đang giao」 | ✅ |
| 4 | 已完成 | #179 #182 #183 | 用户「Đã nhận hàng」/「Xác nhận lấy hàng」；堂食「Hoàn thành」 | ✅ |
| 5 | 已取消 | #178 | 用户端「Hủy đơn」 | ✅ |
| 6 | 退款中 | #177 #182 | 用户端 API `POST /api/orders/<id>/refund` | ✅ |
| 7 | 已退款 | #177 #182 | ①商户端「Hoàn tiền」审批 ②后台「Duyệt hoàn tiền」审核 | ✅ |
| 8 | 待配送 / 待取货 | #177 #179 #182 | 商户端「Lên món」 | ✅ |

### 2.2 订单类型（3/3 全覆盖）

| 类型 | 名称 | 覆盖单号 | 说明 |
|---|---|---|---|
| 1 | 外卖（Giao hàng） | #177 #178 #181 #182 | 全链路 + 退款 |
| 2 | 自提（Tự đến lấy） | #179 | 取餐码 4223、商户全流程、用户确认取货 |
| 3 | 堂食（Ăn tại chỗ） | #180 #183 | #183 为先吃后付全链路；#180 为先付后吃（受 S1-6 阻塞） |

### 2.3 支付方式（4/4）

| 方式 | 单号 | 结果 |
|---|---|---|
| COD | #177 #178 #179 | ✅ 商户端「Thu tiền」确认收款 |
| 余额（Số dư） | #182 | ✅ 钱包 1,285,000 → 958,900，退款后回到 1,285,000 |
| 在线支付（ecopay） | #181 | ⚠️ 通道 403（见 S2-7） |
| 线下现金（cash） | #183 | ✅ 堂食收银 |

---

## 三、逐单测试记录

### #177 外卖 / COD / 状态 7（已退款）
完整链路 0→1→2→8→3→4：商户「Nhận đơn → Nấu → Lên món → Đang giao → Hoàn thành → Thu tiền」，pay_status=1；用户在用户端提交越南文评价（review id=28，4.5 星，`Cà phê đậm đúng ý, đóng gói cẩn thận, giao hàng nhanh. Sẽ quay lại ủng hộ shop!`）。
退款：用户 API 申请 → 状态 6 → 后台「退款管理 → Xử lý → Duyệt hoàn tiền」→ 状态 7，refund_amount=101.29（389,950 VND）。COD 直收轨只退手续费：`feeback:8 +18,343`。

### #178 外卖 / COD / 状态 5（已取消）
用户端「Hủy đơn」，越南文备注 `Đơn kiểm thử hủy, xin lỗi shop nhé!`。`cancel_reason_vi` 为空（见 S3-5）。

### #179 自提 / COD / 状态 4（已完成）
取餐码 4223，越南文备注 `Mình tự đến lấy sau 30 phút, cảm ơn shop!`；商户 0→1→2→8→4，用户「Xác nhận lấy hàng」完成。
⚠️ 该单 `pay_type` 原本为空（前端 bug，见 S1-1），商户端完全看不到；本次为继续跑通商户流程，直接把 DB 的 `pay_type` 改成 `'cod'` 绕过 —— **这是一次测试用脏改**。

### #180 堂食 / 先付后吃（A03）/ 状态 0（未支付）
越南文备注 `Mình ngồi bàn A03, gọi thêm sau nha!`，2 人，桌 A03 `status=1`、`current_order_id=180`。
订单创建成功但**无法在 H5 端完成支付**：结算页支付面板中「余额二次确认」弹窗被 `picker-wrap` 遮挡不可点击；该单同时被商户端 `realOrderWhere()` 排除（只放行 `type=3 且 table_pay_type=1`），商户端也没有「待收款」入口 → **该单永久卡在状态 0**（见 S1-6）。按用户要求保留此单作为缺陷证据。

### #181 外卖 / ecopay / 状态 0（待支付）
`expire_time` 为下单后 30 分钟，详情页出现「Thanh toán」按钮；点击后 `POST https://mgw.finviet.com.vn:6868/api/v1/payment/init` 返回 **HTTP 403**，无 `ea8_payment` 落库，用户端报错 `Khởi tạo thanh toán thất bại: Invalid JSON response (HTTP 403)`。

### #182 外卖 / 余额 / 状态 7（已退款）
结算页选「Số dư」→ pay_status=1、pay_time 已写；钱包 1,285,000 → 958,900，流水 `consume:182 -326,100`；商户 0→1→2→8→3，用户「Đã nhận hàng」→ 状态 4。
退款：用户 API 申请 → 状态 6 → 商户端「Hoàn tiền → Xác nhận」→ 状态 7，refund_amount=84.70（326,100 VND）。资金链路完整且正确：
- 用户钱包 `refund:7 +326,100`，余额回到 1,285,000 ✅
- 商户侧 `settleback:7 -326,100` + `feeback:7 +15,150`，货款与手续费全额冲回 ✅

### #183 堂食 / 先吃后付（A01）/ 状态 4（已完成）
本轮新建，完整跑通堂食链路：
扫桌码 A01 → 点单（Đen/Nâu ×1 + Cà Phê Phin ×1）→ 人数 2 → 越南文备注 `Bàn A01, 2 người, xin làm cà phê đen không đá, cảm ơn shop!` → 商户端「Nhận đơn → Nấu → Lên món → Thanh toán → Tiền mặt」→ status=4、pay_status=1、pay_type=`cash`、pay_time/settle_time/complete_time 均写入 → 桌 A03/A01 状态自动释放（`status=0, current_order_id=0`）✅
商户端订单详情正确显示 `🪑 A01`、`Cách thanh toán: Ăn trước trả sau`、`Chế độ menu: Menu chung`。

---

## 四、缺陷清单

### S1 — 严重（阻断业务）

#### S1-1 自提订单商户端永远不可见（前端未提交 pay_type）
- **位置**：`UNIAPP/gsshop/gsuser/pages/order/checkout.vue`（仅 `orderType === 1` 时提交 `payload.pay_type`）
- **现象**：type=2 自提单 `pay_type` 为空字符串。后端 `app/common/model/Order.php::realOrderWhere()` 条件为 `pay_status=1 OR pay_type='cod' OR (type=3 AND table_pay_type=1)`，因此自提单 **商户端订单列表永远不出现**，商家无法接单，订单只能由用户在超时后取消。
- **复现**：用户端下单自提 → 商户端「Quản lý đơn」无该单。
- **本次规避**：DB 直接改 `pay_type='cod'`（脏改，见 #179）。

#### S1-2 用户端订单列表整体过滤掉堂食订单
- **位置**：`UNIAPP/gsshop/gsuser/pages/order/list.vue:163-175`
- **代码**：`list = list.filter(o => o.type === 1 || o.type === 2)`
- **现象**：从「Đơn hàng」入口进列表时 type=3（堂食）订单被整体排除。#180、#183 在列表 5 个 Tab 中均查不到，用户无法查看堂食订单状态、无法评价、无法催单。
- **证据**：接口 `GET /api/orders?page=1&per_page=20` 返回 `total=49`，首条即 id=183，但 UI「Hoàn thành」Tab 无此单。

#### S1-3 堂食订单不显示桌号（字段取值路径错误）
- **位置**：`gsuser/pages/order/detail.vue:393`、`gsuser/pages/order/list.vue:266`
- **代码**：`tableNo: apiOrder.table?.table_no || ''`
- **现象**：接口返回的是**顶层** `table_no`（如 `"A01"`），响应中不存在 `table` 对象 → 取值恒为空。
- **证据**：用户端 #183 详情「Thông tin bàn」区块显示 `（Số người ăn: 2người）`，桌号为空；订单列表同样无桌号。

#### S1-4 后台订单列表「Loại」列映射错位
- **位置**：`public/static/admin/js/order/order.js:31`
- **代码**：`selectList: {1: common_takeout, 2: common_dinein}` —— 用的是**商品类型**语义（1=外卖/自提，2=堂食），而**订单类型**是 1=外卖、2=自提、3=堂食。
- **现象**（后台实拍）：
  - #182/#181/#178/#177（type=1 外卖）→ 「Mang đi/Tự lấy」（合并标签，外卖与自提无法区分）
  - #179（type=2 自提）→ **「Ăn tại chỗ」**（被误标为堂食）
  - #180（type=3 堂食）→ **「3」**（无映射，显示原始数字）
- **附带**：后台菜单「订单列表 ?type=1 / ?type=2」挂在「外卖商品 / 堂食商品」下（pid 281 / 288），语义与订单类型不符，「堂食商品 → 订单列表」实际筛出的是自提单。

#### S1-5 下单时订单的人民币本位金额字段恒为 0
- **位置**：`app/api/controller/user/Order.php:367,375`（正常下单）、`:1041,1047`（再来一单）；明细 `OrderItem.price / pack_fee / subtotal` 同样写 0
- **代码**：`'total_amount' => 0, 'actual_amount' => 0, 'pack_fee' => 0, 'delivery_fee' => 0, ...`（只有 `*_vnd` 被正确赋值）
- **现象**：`ea8_order` 中 #177~#183 全部 `total_amount=0.00`、`actual_amount=0.00`，而 `total_amount_vnd/actual_amount_vnd` 正确。
- **后果（已实测）**：
  - 后台「桌码管理 → A03 → Xem đơn hàng」订单面板：菜品单价显示 `0`、合计显示 `Thực thu: 0.00`（实际 63,850 VND）
  - `app/common/service/TicketPrintService.php:241,245,253` 用 `total_amount/actual_amount` 计算小票金额 → 小票金额恒为 0
  - `app/common/service/NotificationService.php:71` 用 `actual_amount` 作为通知金额 → 通知里的 `order_amount` 为 0
- **说明**：手续费明细、商家/用户钱包等模块按 VND 现算 CNY，未受影响（例：`amount 4.76 / amount_vnd 18343`，3850 汇率一致）。

#### S1-6 堂食「先付后吃」桌下单后无法支付，订单与桌台双重卡死
- **位置**：`gsuser/pages/order/checkout.vue`（type=3 且 `table_pay_type===2` 时弹支付面板）、`app/common/model/Order.php::realOrderWhere()`
- **现象**：
  1. 结算页支付面板中「余额二次确认」弹窗被 `picker-wrap` 遮挡（z-index 缺陷），按钮不可点击；
  2. 绕过弹窗直接触发 DOM 事件时，跨域 XHR 被 `ERR_BLOCKED_BY_CLIENT` 拦截，H5 端无法完成支付；
  3. 未支付的 type=3 + `table_pay_type=2` 订单既不在商户端 `realOrderWhere()` 范围内，后台/商户端也**没有「待收款」处理入口**，用户端只有超时自动取消。
- **后果**：#180 至今 `status=0`，桌 A03 `status=1 / current_order_id=180` 被永久占用，无法开台。

---

### S2 — 一般

| 编号 | 缺陷 | 位置 / 证据 |
|---|---|---|
| S2-1 | **商户端刷新后底部导航回退中文**。`syncTabBar()` 只在 `i18n.switchTo()` 中调用，`App.vue onLaunch` 未调用；页面刷新后 `app_lang` 仍为 `vi`（页面正文是越南语），但 `uni-tabbar` 回到 `pages.json` 的中文默认值（首页/订单/商品/财务/我的），`document.documentElement.lang` 也回落为 `zh-CN` | `gsshop/utils/i18n.js:35`、`:992`；`gsshop/App.vue onLaunch` |
| S2-2 | **接口返回的状态/类型/支付方式文案硬编码中文**：`status_text='待接单'`、`type_text='堂食'`、`pay_status_text='先吃后付'`、`source_text='私域'`。用户端「Trạng thái thanh toán: 先吃后付」直接透传中文；请求头 `Accept-Language: vi-VN` 未生效 | `app/common/model/Order.php` 的 `getTypeTextAttr/getStatusTextAttr/...`；`GET /api/orders/183` 实测 |
| S2-3 | **催单自动文案用词错误**：`Đơn #... đang được giục giao` —— `giục` 意为「抢夺」，应为 `đang được thúc giao`/`đang được giục`→`đang được đẩy giao` | 商户端「Tin nhắn」消息中心实测：`Khách đang giục giao hàng` / `Đơn #... đang được giục giao` |
| S2-4 | **商户端网络错误提示未国际化**：`utils/request.js:176` `'网络错误'`、`:180` `'网络连接失败'` | `gsshop/utils/request.js` |
| S2-5 | **后台侧边栏与顶部导航仍为中文**：越南语模式下仪表盘正文为越南语，但菜单为「系统管理/财务统计/门店管理/用户管理/客服中心/协议管理/管理员管理/支付通道管理/角色管理/菜单管理/打印机管理/配置管理/上传管理/快捷入口/后台首页」。根因：`ea8_system_menu` 只有单一 `title` 列，无多语言字段 | 后台首页截图 |
| S2-6 | **用户端结算页标题未国际化**：导航标题为中文「确认订单」（`Chi tiết đơn - Ăn tại chỗ` 等其它页正常） | 用户端 `/pages/order/checkout?type=3...` |
| S2-7 | **EcoPay 通道不可用**：`POST https://mgw.finviet.com.vn:6868/api/v1/payment/init` 返回 HTTP 403（IP/沙箱问题），无 payment 落库，在线支付链路整体不可用 | `POST /api/orders/181/pay` 实测 |
| S2-8 | **COD / 现金订单完成后商户只被扣手续费、货款不入账**，商户钱包余额被扣成负数（当前 **-206,609 VND**），「Rút tiền」可提现余额显示 **₫0**。退款 `feeback` 只能退回手续费 | `ea8_shop_wallet_log`：`fee:183 -18,343`、`fee:182 -15,150`、`fee:179 -15,150`，无 `order_settle` 之外的货款入账；`app/common/service/wallet/ShopWalletService.php::settleOrder` |
| S2-9 | **打印机不可用**：① `PrinterService::print failed ... access_token 有误`（机器号 4004956392）；② 打印失败日志落库报错 `Field 'method' doesn't have a default value`（表结构缺默认值） | API 运行日志 |

---

### S3 — 轻微

| 编号 | 问题 |
|---|---|
| S3-1 | 试用模式公告每次刷新都弹出（应按版本记忆）。商户端与用户端均复现 |
| S3-2 | uniapp H5 同页 hash 参数变化不刷新：用户端 `/pages/shop/index?type=2`、商户端 `/pages/order/detail?id=xxx` 切换后仍是旧数据，必须手动 reload |
| S3-3 | 后台商品图片 `http://b.roy.com/storage/...` 被 ORB 拦截（ERR_BLOCKED_BY_ORB），图片不显示 |
| S3-4 | 历史脏数据未国际化：联系人「22」、电话「1111111」、区「西湖区」、坐标地址尾部「越南」；商品列表出现无意义文案「Kho11」 |
| S3-5 | 用户端取消订单未记录越南文取消原因（`cancel_reason_vi` 为空） |
| S3-6 | 堂食订单也显示「Mã lấy hàng / Mã nhận hàng」取餐码（#183 取餐码 8095，无业务含义） |
| S3-7 | 用户端订单详情「（Số người ăn: 2người）」缺空格；后台桌码订单面板菜品单价显示为异常格式「`:`\n0」 |
| S3-8 | 商户端消息文案中英混排「Bạn có đơn mới ship đi」，且金额无千分位「số tiền ₫366850」（UI 内为 ₫366,850） |

---

## 五、模块巡检覆盖

**后台（40+ 页面，全部 HTTP 200 且数据接口 code=0）**
仪表盘 / 订单列表 / 退款管理 / 商家列表 / 商家对账单 / 提现管理 / 汇率配置 / 商家钱包 / 用户钱包 / 手续费明细 / 充值记录 / 资金对账 / 商家列表 / 门店分类 / 地区管理 / 商品列表(外卖·堂食) / 商品分类 / 桌码管理 / 商品规格 / 商品属性 / 加料管理 / 商品单位 / 商品标签 / 评价管理 / 投诉管理 / 提示信息 / 快捷短语 / 商家↔用户 / 平台会话 / 用户列表 / 经营概览 / 商家统计 / 订单统计 / 营收统计 / 用户统计 / 商品统计 / 菜单管理 / 管理员管理 / 角色管理 / 配置管理 / 上传管理 / 快捷入口 / 打印机管理 / 支付通道管理 / 协议管理 / 店铺打印机配置

**商户端（页面均正常渲染、越南语）**
仪表盘 / 订单列表（类型·状态双维度 Tab）/ 订单详情（时间线）/ 商品管理 / 财务管理 / 账单记录 / 申请提现 / 收款账户 / 我的 / 店铺设置 / 营业时间 / 配送设置 / 评价管理（评分分布+回复）/ 员工管理 / 角色管理 / 桌码管理 / 通知设置 / 打印机设置 / 资质认证 / 门店评价 / 经营报表（7 个报表入口）/ 消息中心 / 会话 / 投诉申诉

**用户端**
登录 / 越南语切换 / 首页 / 店铺列表·详情 / 加购 / 结算（地址·备注·支付方式·费用明细）/ 堂食扫码点餐（人数、呼叫服务员、菜单模式）/ 订单列表（5 Tab）/ 订单详情（时间线·取餐码·评价·催单·取消·确认收货·确认取货）/ 地址簿 / 钱包（余额·流水·退款）/ 评价 / 评价管理（商户端回复）

---

## 六、遗留事项

1. **#180 堂食先付后吃订单仍为 status=0**，桌 A03 被占用 —— 待 S1-6 修复后补测。
2. **在线支付（ecopay）链路无法端到端验证** —— 待 S2-7 环境恢复后补测支付成功/回调/对账。
3. **打印机链路无法验证** —— 待 S2-9 修复后补测小票打印（当前小票金额还会受 S1-5 影响显示 0）。
4. **未覆盖**：App 端（app-plus）打包、推送通知、多商家入驻/审核、投诉仲裁、提现审批全流程、商城评价申诉。

---

## 七、测试数据保留清单（全部保留，未删除）

| 单号 | 类型 | 状态 | 金额(VND) | 备注（越南文） |
|---|---|---|---|---|
| 20261202113138953909 | 外卖 | 7 已退款 | 389,950 | Giao nhanh giúp mình, cảm ơn shop! |
| 20261202113745329038 | 外卖 | 5 已取消 | 326,100 | Đơn kiểm thử hủy, xin lỗi shop nhé! |
| 20261202113955977265 | 自提 | 4 已完成 | 303,000 | Mình tự đến lấy sau 30 phút, cảm ơn shop! |
| 20261202114139250038 | 堂食 A03 | 0 待支付 | 63,850 | Mình ngồi bàn A03, gọi thêm sau nha! |
| 20261202114339340839 | 外卖 | 0 待支付 | 86,950 | Đơn kiểm thử thanh toán online, giữ giúp mình nhé! |
| 20261202114843240422 | 外卖 | 7 已退款 | 326,100 | Đơn hàng kiểm thử thanh toán số dư, cảm ơn! |
| 20261202120659683516 | 堂食 A01 | 4 已完成 | 366,850 | Bàn A01, 2 người, xin làm cà phê đen không đá, cảm ơn shop! |

其它保留：评价 id=28（4.5 星，越南文）、退款记录 id=7/#182、id=8/#177、钱包流水 id=16/17（consume:182 / refund:7）、商户钱包流水 id=157~163、review 商家回复。

**环境还原**：BORDER CAFE `auto_accept_order` 已通过后台「Cấu hình giao hàng → Tự động nhận đơn → Bật → Xác nhận」恢复为 **1**（原始值）。
**唯一脏改**：#179 的 `pay_type` 由空改为 `'cod'`（见 S1-1），如需还原请执行 `UPDATE ea8_order SET pay_type='' WHERE id=179;`。
