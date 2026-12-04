# 全项目评审报告 — yuemei (Ym) 系统

- **日期**：2026-09-18
- **范围**：管理后台 + API（`/Volumes/Data/Program/PHP/gs`）、商家端（`gsshop`）、用户端（`gsuser`）、数据库 schema
- **方法**：6 个并行深审（鉴权/安全、钱包/结算、订单/购物车/堂食、Admin 后台、商家端前端、用户端前端）+ 独立 schema/迁移核查
- **性质**：只读评审，未修改任何代码
- **基线**：对照 2026-07-11 `CODE_REVIEW_20260711.md` 核验旧问题修复状态 + 审查新增子系统（钱包/结算、ECOPAY 支付、IM、通知、打印机）

---

## 总体结论

代码质量较 07-11 有明显进步：JWT 密钥、token type 校验、登录限流、下单事务、服务端重算金额、mass-assignment 白名单等均已真实落地。但当前**仍不建议上生产**，原因集中在三点：

1. **存在 1 个已确诊的 P0 资金 bug**：余额支付订单结算时以**负数入账**，商家账户被倒扣。
2. **商家端 API 全程无 RBAC 执行**——`role_id`/`permissions` 模型只建了、从未被校验，任意登录员工（含收银员）都能提现、退款、改价、管理员工。
3. **共享桌堂食鉴权模型有跨用户越权**，可读取/清空/结算他人桌单，甚至扣取订单属主余额。

---

## 🔴 P0 — 资金级（立即修复）

**1. 余额支付订单结算金额为负（商家被倒扣货款）**
`app/common/service/wallet/ShopWalletService.php:61,67-68` 配合 `UserWalletService.php:24-28`。
`consume` 流水按「负数借记」约定写入 `amount_vnd`（正确），但 `settleOrder()` 对无 `ea8_payment` 凭证的余额单直接取 `$consume->amount_vnd`（= −实付额）且不再取反，写入 `order_settle`。结果：用户余额支付 100万 → 商家钱包 `order_settle −100万` + `order_fee −5万` = −105万，平台吞掉用户的钱。每笔余额支付订单必中（代码 `:63-65` 自己都打 warning）。ECOPAY 分支不受影响（`payment.amount_vnd` 为正）。→ 根因是 `consume.amount_vnd` 存负数、下游却按正数假设，需与下面 #4 一起修。

**2.（潜在 P0）网关原路退款无幂等键 + `EcoPayService::refundPayment()` 是空壳**
`app/common/service/wallet/RefundService.php:49-55`（无幂等键）、`shop/Order.php:547-618`（商家审批路径无 `WHERE status=PENDING` 条件更新）、`EcoPayService.php:149-154`（`refundPayment()` 是 TODO，直接 `success=false`）。当前 ecopay 原路退款会直接抛错无法完成；一旦 stub 实现，双重点击或商家+后台并发审批会签发两笔网关退款。

---

## 🟠 P1 — 高危

**3. 商家端 API 全程无 RBAC（任意员工 = 老板）**
`ShopJwtAuth.php:82-87` 注入 `role_id`，但无任何中间件/控制器/辅助函数读取它；`ShopRole.permissions` 只写不校验。收银员可调 `shop/Finance::withdraw`/`addPayoutAccount`、`shop/Order::refund`/`modify`/`settle`、`shop/Staff` 员工/角色 CRUD、`shop/Settings`。→ 与设计文档权限矩阵直接冲突。

**4. 共享桌堂食购物车/订单跨用户越权**
`user/Cart.php:56-64,1036-1063`（共享菜单模式不校验 `user_id`）、`user/Order.php:519-539,649-662,712-725`（结算/支付仅凭 `table->current_order_id === order->id`）。任意登录用户可改/删/清空/结算他人共享桌，或把订单落到自己名下；`payBalance` 甚至扣取订单属主的余额（`Order.php:684-693`）。`user/Table::scan` 还是公开无鉴权，可枚举桌号拿到进行中订单号。

**5. 非堂食单仍可占用/劫持共享桌**
`user/Order.php:414-424` 拒绝 `TYPE_DINEIN` 却不拒绝 `table_id`；外卖/自提单传共享桌 `table_id` 会顶掉进行中堂食单。

**6. 取消/拒单路径不退款（预付资金丢失）**
`shop/Order.php:508-541`（商家取消，无任何退款）、`shop/Order.php:200-203`（拒单）、`user/Order.php:818-820`（用户取消）——只在 `pay_type==='balance'` 时退，ecopay 单取消/拒单后用户资金直接消失；商家取消已接单的余额单也不退。

**7. 后台 SQL 注入 ×2（任意管理员可读任意表）**
- `app/common/controller/AdminController.php:228-233` `selectList` 的 `field(input('selectFields'))` 未转义，含 `(`/`'`/`"` 时走 `fieldRaw` → SELECT 列表注入。
- `AdminController.php:205` `buildTableParams` 的 `FIND_IN_SET(:param, $key)` 中 `$key` 为攻击者可控 JSON 键，直接拼接进 raw SQL。
`selectFields=(select password from ea8_system_admin limit 1)` 即可读密码哈希/用户 PII/支付数据。

**8. 后台 CRUD mass-assignment 绕过商家审核门槛**
`app/admin/traits/Curd.php:45-76`（`$rule=[]` 无 allowField）+ `admin/model/Shop.php` 无字段白名单 + `Shop.php:134/220`。仅有 `shop/edit`（无 `shop/approve`）权限的管理员可 POST `is_enabled=1`/费率字段自行通过审核；`CommonController::allowModifyFields` 默认含 `is_enabled` 是第二条口子（`AdminController.php:39-47`）。

**9. 后台 UEditor 上传校验绕过（潜在 RCE）**
`app/admin/controller/Ajax.php:147-220` `uploadUEditor` 直接调 `UploadService`，无扩展名/大小/MIME 校验（对比 `Ajax::upload:72-76` 有校验）；写入 `public/storage/...` 保留 `$file->extension()`。若 web 服务器执行该目录 PHP 即 RCE，且 `ajax` 控制器在 no-auth 白名单里。

**10. 对账 `T`（在途）项符号错误**
`ReconcileService.php:51-56` 对 `consume` 流水求和得负值，`T=t1+t2` 在余额支付未完成单上算出 −实付额，导致对账等式 `C+E−W=U+S+T+F` 恒不成立、`balanced=false`。

**11. 结算 `settle` 与 `fee` 分属两个事务**
`ShopWalletService.php:67-77` 两次 `WalletService::change` 各自开事务，中途崩溃 → 有 settle 无 fee（商家多结）或反之；订单已 COMPLETED，无 hook 重触发，状态永久损坏。

**12. 定时任务自动完成不结算**
`app/index/controller/Cron.php:263-284` `orderAutoComplete` 直接 `update(status=COMPLETED)`，不调 `settleOrder()`。每 5 分钟跑，所有自动完成单（COD 漏扣费、在线支付漏结算）永久绕过结算 hook。

**13. 充值：先标 PAID 后入账，幂等门挡住重试**
`Callback.php:168,175-186` + `RechargeService.php:109-125`。支付行先 `status=PAID`（自动提交），入账失败则充值单仍 PENDING；重发的 IPN 被 `status===PAID` 早退拦截，永远不再补入账。用户扣了钱没余额。

**14. 对账等式缺「网关原路退款」外流项**
`ReconcileService.php:28-87` 的 `E` 不扣减 ecopay 原路退款，`RefundService::execute` 也不回写 `payment.status=REFUNDED`，任何 ecopay 退款后等式永久失衡——安全网在它该校验的那类交易上误报。

**15. 后台手动退款无累计上限、无订单状态门**
`app/admin/controller/finance/Refund.php:133-191` 单次只校验不超过 `actual_amount_vnd`，却覆盖而非累加 `refund_amount`，且每次生成新 biz_no（跨调用不幂等）。同一订单可反复退款 2–3 倍金额。

**16. 余额支付 consume 先提交、订单后标支付**
`user/Order.php:692-704` 违反设计 §7.2「consume + onPaid 同事务」：consume 已提交、订单 `save`/`onPaid` 分步，崩溃窗口内余额已扣、订单仍待支付。

**17. 用户端在线支付无结果校验（重复支付/弃单）**
`components/pay-sheet.vue:62-67,245-249`、`checkout.vue:571-577`、`order/detail.vue:382-390`。扫码/拉起 App 后点「我已完成支付」只跳转，不轮询 `/orders/:id`、不 `pay-confirm`（对比 `wallet-recharge.vue` 有轮询）。IPN 未落前用户看到「待支付」再点 → 生成第二笔 `ea8_payment`（新 payment_no），双扣；二维码过期重试同样再开一笔。

**18. 前后端 BASE_URL 硬编码开发服 + 明文 HTTP**
用户端 `utils/request.js:4-8`、商家端 `config/env.js:6`：`ENV.production` 是死代码，生产构建也指向 `http://b.roy.com/api`。上线包会把 JWT + PII 用明文 HTTP 发给开发域名。

**19. 商家端退款/线下支付确认/改价已定义但从未接线**
`api/order.js` 的 `refundOrder`/`payConfirm`/`updateOrderPrice` 全部 0 调用点。后果：状态 6（退款中）订单对商家永久卡死、COD 单无法标记已付、改价功能不存在（而 ARCHITECTURE.md 明确列为已实现）。

---

## 🟡 P2 — 中危（摘要）

- **负数量绕过**：`shop/Order::addDish`（`:741`）无 `max(1,…)` 夹取，负数量压低实付额。
- **库存无校验/不扣减（超卖）**：下单路径从不读/写 `stock`。
- **共享桌占座竞态**：无行锁，两用户并发 checkout 产生孤儿订单。
- **零价下单**：商品表无价格字段，单价=规格加价之和，未校验必选规格，空 `spec_rel_ids` 可得 0 元单。
- **`reorder` 非事务 + 复制旧金额**：部分失败→有单无明细；照抄旧 `total_amount`/`actual_amount` 不重算，也不重算配送费。
- **`settle` 仍可从「未接单」跳结账**、不校验实收/找零。
- **充值 `create` 非事务**：网关已建单、本地 `ea8_payment` 写失败 → 资金被收但无法入账。
- **`total_withdraw_vnd` 永不累加**（`WalletService.php:114-117` 传 amountVnd=0），商家累计提现恒 0。
- **商家撤销提现非原子**（`shop/Finance.php:252-266`）→ 崩溃后资金永久冻结。
- **部分退款误标整单 REFUNDED + 覆盖 refund_amount**（`shop/Order.php:607-609`）。
- **`feeRefund` 用当前费率而非结算快照重算**，费率变更后退费与原扣费不等。
- **用户端**：401 重试重发同一被拒 token（时钟偏差/强制过期→硬登出）；充值轮询错用列表接口；`mine/index.vue` 用 VND 格式化器渲染 CNY；堂食「本桌已点」永远空；地址 GCJ-02/WGS-84 坐标基准混用；`currency` 传参被后端忽略。
- **商家端**：新单轮询是死代码（新单只在手动下拉出现）；`markReadByPeer` body 形状错误（已读态不生效）；设备注册 `platform:'app'` 非法；财务首页读后端未文档化字段（三张收入卡恒 0）；流水 `type` 枚举与 DB schema 不一致（收入/退款 tab 恒空）；列表渲染依赖列表接口不返回的字段。

---

## ⚪ P3 — 低危/待办（择要）

- 后台管理员密码哈希不一致：`system/Admin::add` 用 `password()`（sha1 拼接）而登录用 `password_verify`（bcrypt）→ UI 新建的管理员无法登录。
- 后台登录限流 `1 req/s` 过松 + `.env` 验证码/Turnstile 全关。
- `system/Config::save` 任意 key 无白名单，可改 `upload_allow_ext`/汇率/密钥。
- `order/Order::changePrice` 无边界校验；`order/Order::refund` 是空壳但返回「成功」。
- `CurdGenerate` raw SQL + 任意 console 参数；登录无 session 重建（防固定）；无 CSRF 校验。
- Google Maps / EcoPay 关闭 TLS 校验（`GoogleMapsService.php:304`、`EcoPayService.php:309`）。
- 设备 token 注册无归属约束，可劫持他人推送。
- 公开桌码扫描泄露进行中订单金额/单号。
- `verify_code` 4 位取餐码只打印、从不服务端校验；`daily_seq` MAX+1 无锁并发重复。
- 前端 JWT + 手机号明文存 uni storage；Firebase key/VAPID key 硬编码多处；`device.js`↔`App.vue` 循环导入；死页 `order/pay.vue` 币种 bug。

---

## ✅ 已确认修复（相对 2026-07-11）

| 旧问题 | 状态 |
|---|---|
| JWT 弱密钥/硬编码回退 | ✅ 修复（空/占位符直接抛异常） |
| `JwtAuth` 不校验 token type | ✅ 修复（admin/shop/user 三分） |
| 登录无限流 | ✅ 基本修复（有残余：fail-open、仅按 IP、注册不限制） |
| 社交登录信任前端 openid | ✅ 已停用（只剩邮箱+密码） |
| mass-assignment 覆盖 shop_id/role_id（API 层） | ✅ 修复（`only([...])` 白名单 + shop_id 取自 JWT） |
| 下单无事务 | ✅ 修复（`user/Order::create`、`Cart::checkout` 均已包事务；`reorder`/`addDish` 仍缺） |
| 数量无正数校验（用户端） | ✅ 修复（`max(1,…)`；`addDish` 仍缺） |
| 距离失败→0 绕过范围 | ✅ 修复（Haversine 兜底两条路径一致） |
| 提现无事务/无行锁 | ✅ 修复（钱包体系重写，admin 打款路径 `lockForUpdate`+条件更新） |
| 钱包只减不增、不写流水 | ✅ 修复（`ea8_wallet_log`/`ea8_shop_wallet_log` + `uk_biz_no` 幂等） |

---

## 🔍 schema/迁移一致性问题（独立核查）

1. **`ea8_cart` 无 `attr_value_ids` 列**（任何 SQL 均无此列），但 `Cart.php:559` 写入、`:121/:240/:713` 读取 → 商品属性静默丢失、购物车按属性去重失效。未修复。
2. **`ea8_i18n` 仍无 `CREATE TABLE`**（`20260614_v1.0.0_i18n.sql` 只有 INSERT）→ 全新库初始化失败。未修复。
3. **`ea8_languages` 全项目零引用、零建表** → 死表。未修复。

---

## 建议修复顺序

1. **P0#1**（结算负号，一行取反）＋ **P0#2**（退款幂等）＋ **#4**（对账 T 符号，同一根因）。
2. **#3 商家端 RBAC 执行**（一条中间件读取 `role_id`→`permissions` 即可收口）+ **#4/#5 共享桌鉴权**（补「到店凭证/桌成员」校验，`scan` 加鉴权）+ **#6 取消路径退款**。
3. **#7/#8/#9 后台注入与 mass-assignment**（字段白名单 + `field()` 参数化）。
4. **#10–#16 资金一致性**（结算/fee 同事务、Cron 补结算、充值状态机、退款累计上限）。
5. **#17/#18/#19 支付闭环与配置**（支付结果轮询、生产 BASE_URL 切换、接线退款/确认/改价）。
6. 补 `ea8_cart.attr_value_ids`、`ea8_i18n` 建表。

---

## 🔧 修复进度（2026-09-18 第二轮 · 后端已改）

| # | 问题 | 状态 |
|---|---|---|
| #1 | 余额支付结算金额为负（商家被倒扣） | ✅ 已修复：`ShopWalletService::settleOrder` 对 `consume.amount_vnd` 取反（`:61`） |
| #10 | 对账 `T` 项符号错误 | ✅ 已修复：`ReconcileService::snapshot` 的 `t2` 取反（`:51-55`） |
| #11 | 结算 settle/fee 分属两事务 | ✅ 已修复：`settleOrder` 将 settle+fee 包入同一 `Db::transaction` |
| #2 | 退款幂等 + 网关退款 + IRN 回写 | ✅ 已修复：`EcoPayService::refundPayment` 对接 `POST /api/v1/refunds`；`RefundRecord.refund_transid` 落库（迁移 `20260918_refund_transid.sql`）；`Callback::irn` 验签→按 `fv_transid` 关联→置已退款→ack；退款审批「条件更新」防双击 |
| #3 | 商家端 RBAC 无执行 | ✅ 已修复：`ShopBase::checkPermission` + `requirePermission`；Finance/Staff/Settings 整控制器门禁 + Order settle/modify/payConfirm/refund 粒度校验（权限键 `module.action`/`module.*`，`['*']`=老板全通） |
| #6 | 取消/拒单路径不退款 | ✅ 已修复：`RefundService::cancelRefundPayment` 统一「余额退 / ecopay 原路退」，接入 shop reject/cancel + user cancel |
| #7 | 后台 SQL 注入 ×2 | ✅ 已修复：`AdminController::buildTableParams` 字段名白名单 `[A-Za-z0-9_.]`；`selectList` 的 `selectFields` 按白名单拆分校验 |
| #8 | 后台 mass-assignment 绕过审核 | ✅ 已修复：`shop/Shop::edit` 移除 `is_enabled`/`commission_rate_*` 写入 + 编辑表单去掉 `is_enabled` 下拉（改由 approve/toggle 专门接口） |
| #9 | UEditor 上传无校验 | ✅ 已修复：`Ajax::uploadUEditor` 增加服务端扩展名 + 大小校验（与 `upload()` 同规则） |
| #12 | 定时任务自动完成不结算 | ✅ 已修复：`Cron::orderAutoComplete` 完成后调用 `settleOrder()` |
| schema | cart.attr_value_ids 补列 / i18n 建表 | ✅ 已修复：补迁移 `20260918_schema_fixes.sql`（运行库已有，补齐全新库初始化脚本） |
| #13 | 充值先标 PAID 后入账、幂等门挡重试 | ✅ 已修复：`Callback::handleSuccess` 将 payment 置 PAID 与入账包同一事务，失败整体回滚可重试 |
| #14 | 对账 E 缺网关退款外流项 | ✅ 已修复：`RefundService` 退款后回写 `payment.status=REFUNDED`，`ReconcileService` 的 E 仅统计 PAID 自动排除 |
| #15 | 后台手动退款无累计上限 | ✅ 已修复：`finance/Refund::create` 累计已退款校验 + 累加 `refund_amount` |
| #16 | 余额 consume 先提交、订单后标支付 | ✅ 已修复：`user/Order` 余额支付 consume+标支付+onPaid+结算包同一事务 |
| #5 | 非堂食单占共享桌 | ✅ 已修复：`user/Order` 仅堂食(type=3)才占用桌位 `current_order_id` |
| #4 | 共享桌余额支付扣款归属 | ✅ 已修复（方案 C）：`payBalance` 改扣付款人 `$this->userId` 而非订单属主 `$order->user_id`；完整「桌成员」越权模型按决策暂缓 |
| 其余 #17–#19 / P2 / P3 | — | ⏳ 前端（gsshop/gsuser，见下方清单） |

> 上述 #1/#10/#11 为同一根因（consume 负号约定 + 结算原子性）；#2 补齐 ECOPAY 原路退款 + IRN 回环。均已 `php -l` 通过。
>
> ⚠️ **退款上线前须知**：ECOPAY 退款/IRN 依赖网关，需在 ECOPAY 商户后台配置 IRN 回调地址为 `/index/callback/irn`，并在 sandbox 实测一次「发起退款 → IRN 回环」（见 `ECO_REFUND_IMPLEMENTATION.md`）。同步退款返回 `status:initial` 仅表示受理，最终到账以 IRN 为准。

---

## 📱 前端修改清单（gsshop 商家端 / gsuser 用户端）

> ⚠️ `gsshop`/`gsuser` 为**独立前端工程**，不在本仓库（`/Volumes/Data/Program/PHP/gs`）内，以下改动需前端工程单独实施。

### 用户端 gsuser

> ✅ **已实施（2026-09-18）**：#17 支付结果轮询（pay-sheet.vue `confirmPaid`/`checkOrderPaid`）、#18 BASE_URL 按 `NODE_ENV` 切生产（request.js）、#3 401 强制刷新（request.js `refreshToken`）、P2 余额渲染（mine/index.vue 读 `walletApi.getWallet`）、堂食本桌已点（dine/index.vue 接 `current_order`）、地址统一 WGS-84（address-form.vue）、充值轮询 `/wallet/recharge/:id`（后端 `RechargeService` 返回 `id` + 前端 `getRechargeDetail`，无 id 兜底列表匹配）。`currency` 传参已确认按后端返回渲染，无需改。

1. **#17 在线支付无结果校验（重复支付风险）**：`components/pay-sheet.vue`（`:62-67`、`:245-249`）、`checkout.vue`（`:571-577`）、`order/detail.vue`（`:382-390`）点「我已完成支付」后应**轮询 `GET /orders/:id`** 直到 `pay_status=1` 或超时，不要只跳转（参考 `wallet-recharge.vue` 的轮询）。
2. **#18 BASE_URL 硬编码开发服 + 明文 HTTP**：`utils/request.js`（`:4-8`）与 `config/env.js`（`:6`）生产构建仍指向 `http://b.roy.com/api`，`ENV.production` 是死代码 → 改为按构建环境切生产 `https` 域名。
3. **P2**：401 重试重发同一被拒 token（改为刷新/登出）；充值轮询错用列表接口（改轮询 `/wallet/recharge/:id`）；`mine/index.vue` 用 VND 格式化器渲染 CNY（按 `currency` 选格式化器）；堂食「本桌已点」永远空（接 `current_order`）；地址 GCJ-02/WGS-84 坐标基准混用（统一 WGS-84）；`currency` 传参被后端忽略（前端按后端返回渲染）。

### 商家端 gsshop

1. **#19 退款/线下支付确认/改价未接线**：`api/order.js` 的 `refundOrder`/`payConfirm`/`updateOrderPrice` 0 调用点 → 订单详情/列表页接线：`refundOrder`（状态 6 退款中订单）、`payConfirm`（COD 标记已付）、`updateOrderPrice`（改价）。
2. **P2**：新单轮询是死代码（接真实轮询/推送）；`markReadByPeer` body 形状错误（对齐后端契约）；设备注册 `platform:'app'` 非法（用合法枚举）；财务首页读未文档化字段、三张收入卡恒 0（对齐 `/finance` 返回）；流水 `type` 枚举与 schema 不一致、收入/退款 tab 恒空（对齐枚举）；列表渲染依赖接口不返回的字段（补齐接口字段）。

### 通用 P3

- JWT + 手机号明文存 uni storage → 加密/缩短有效期；Firebase/VAPID key 硬编码多处 → 移环境变量；`device.js`↔`App.vue` 循环导入 → 解耦；死页 `order/pay.vue` → ✅ 已删除（2026-09-18）。
