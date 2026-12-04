# YM App 评审修改方案（03/11/2026）

> 依据：`docs/REVIEW APP YM 03_11_2026.docx`
> 图例：🟢 = 后端（接口 / 数据库 / 逻辑 / 数据）　🔵 = 前端（页面 / UI / 文案展示）
> 状态：✅ = 已完成　❌ = 已取消　⏳ = 待处理

---

## 完成状态总览

| 后端项 | 状态 |
|---|---|
| 菜单改名（越南文） | ✅ |
| 语言包去中文 + 默认越南文 | ✅ |
| 废弃 CNY、金额统一 VND | ✅（表列保留，应用不再使用） |
| 评价统计 1~5 星分布 | ✅ |
| 测试模式文案 + `/api/site-config` | ✅ |
| 用户端注册验证码 | ✅ |
| 用户端忘记密码 | ✅ |
| 订单详情 shop 信息补全 | ✅ |
| 商家端忘记密码 | ✅ |
| 商家自助注册 | ❌（不做注册页） |
| 协议 8 章节 | ✅ |
| 社会组织评价字段 + 接口 | ✅ |
| 退款金额 VND（refund_amount_vnd） | ✅ |
| 财务 / 报告 / 分类 / 余额演示数据 | ⏳（等前端确认字段） |

> **币种说明（重要）**：全平台金额统一为 **VND（越南盾）**，`currency` 恒为 `VND`。CNY（人民币）字段**仅保留在数据库表中不删除**，后台与接口**均不再读写**（写入置 0，读取用 `*_vnd` 列）。`api.html` 已同步更新。

---

## 一、后台（Tài khoản quản trị）

> 总体：**去中文、去人民币、菜单改名、字体统一、补数据、修 tab、首页重设计**

### 🟢 后端要做的

1. ✅ **菜单改名**（`ea8_system_menu` 的 `title` 越南文 i18n）：16 个菜单越南文名已修正（`TTDVKH→Chăm sóc khách hàng`、`QL tài chính→Quản lý tài chính`、`CSKH→Hội thoại nền tảng` 等），并修正「数据统计」3 个子菜单错位翻译。
2. ✅ **语言包去中文**：后台 JS ~250 处中文 fallback 全部越南化；`config/lang.php` 默认 `zh-cn`→`vi-vn`；`layout/default.html` 分页 fallback 越南化。vi-vn(1556 key) / zh-cn(1552 key) 语言包均完整，语言隔离正确。
3. ✅ **废弃 CNY、金额统一 VND**：价格格式化器 `￥`→`₫`；钱包/用户/订单/商家/加料/改价/提现/商品规格/配送费配置等所有页面只显示 VND；编辑表单只录入 VND（控制器用 `*_vnd` 字段，CNY 列置 0）。
4. ⏳ **补数据（seed）**：
   - ✅ 评价管理 → 1~5 星分布（`Review::stats` + `stats.html`，数量/占比/平均分）。
   - ⏳ 数据统计各页、门店管理空列表、财务/报告演示数据 —— 等前端确认字段后补。
5. ✅ 改完清缓存（生产需登录后台保存一次配置或删 `runtime/cache/EA8TP/*`）。

### 🔵 前端要做的

1. 后台首页（`welcome_*.html`）重设计（含去掉硬编码中文）。
2. 全站字体统一「首字母大写」。
3. 修 `Nhật ký`（日志）/ `Phân tích nhật ký`（日志分析）「开新 tab 看不到」的问题。
4. 系统管理各页 UI 重设计。

---

## 二、用户端（YmFood）

### 🟢 后端要做的

1. ✅ **注册验证码**：`POST /api/user/send-code` + `register` 需验证码，注册后 `email_verified=1`。
2. ✅ **忘记密码**：`POST /api/user/forgot-password` + `POST /api/user/reset-password`。
3. ⏳ **分类数据 seed**（10 个分类）—— 等前端。
4. ⏳ **余额充值/提现演示** —— 等前端。
5. ✅ **订单详情 shop 信息**：`user/Order` 的 shop 补全 `announcement`/`description`。
6. ✅ **金额 VND**：下单接口 currency 恒 VND，CNY 字段置 0。

### 🔵 前端要做的

1. ✅ 注册页：验证码 + 隐私/条款勾选。
2. ✅ 登录页加「Quên mật khẩu」。
3. ⏳ 主界面分类金刚区展示 10 个分类（等后端 seed）。
4. ⏳ 余额页：sample 卡片（等后端演示数据）。
5. ✅ 订单详情「Giao hàng」点击 shop 显示完整信息。
6. ✅ 去英文、全部越南语（默认越南语；品牌名 YmFood/YUEMEI/YmShop 保留）。
7. ✅ 测试模式横幅（接口 `/api/site-config` 已就绪，显示在首页定位栏下方）。

---

## 三、商家端（YmShop）

### 🟢 后端要做的

1. ❌ **商家自助注册**：**已取消**（仍走后台「入驻申请」审核开通）。
2. ✅ **忘记密码**：`POST /api/shop/forgot-password` + `reset-password`（发码到 `ea8_shop_staff.email`）。
3. ✅ **协议/条款 8 章节**：`user_terms`/`shop_terms` 重构为 8 章节。
4. ⏳ **财务数据**演示 —— 等前端。
5. ⏳ **经营报告 7 块数据** —— 等前端。
6. ✅ **社会组织评价**：`ea8_shop.social_evaluation` 字段 + `Settings` 接口。
7. ✅ **测试模式文案**：`site.test_mode_notice` + `GET /api/site-config`。

### 🔵 前端要做的

1. ~~注册页~~（已取消）。
2. 登录页加「Quên mật khẩu」。
3. 隐私/条款勾选 + 两个跳转链接。
4. `Cài đặt shop` 中越双语介绍展示。
5. 财务页展示 Lịch sử rút + Tài khoản nhận tiền。
6. `Báo cáo kinh doanh` 7 tab 展示数据。
7. `Quản lý NV` 去中文。
8. 个人页加「Đánh giá của tổ chức xã hội」。
9. 测试模式横幅（接口已就绪）。

---

## 新增迁移文件

- `sql/20261118_shop_staff_email.sql` — 商家员工加 `email`（忘记密码用）
- `sql/20261118_shop_social_evaluation.sql` — 商家加 `social_evaluation`
- `sql/20261118_refund_amount_vnd.sql` — 订单/明细加 `refund_amount_vnd`（废弃 CNY）

> 以上迁移都已对本地 + 生产执行。

---

## 优先级建议（最终状态）

| 优先级 | 内容 | 状态 |
|---|---|---|
| P0 | 忘记密码（两端）+ 用户端注册验证码 | ✅ |
| P0 | 协议 8 章节结构化 + 前端勾选跳转 | ✅ 后端 + 前端 |
| P0 | 全后台去中文 + 菜单改名 + 废弃 CNY/VND | ✅ |
| P1 | 补数据（评价 / 统计 / 财务 / 报告 / 分类） | ⏳ 评价✅，其余等前端 |
| P1 | 测试模式横幅 + 订单详情 shop 信息 | ✅ 后端 + 前端 |
| P2 | 首页重设计、字体统一、tab 修复 | ⏳ 前端 |

---

## 四、收尾优化（双语单语 / 控件越南化 / 废弃 CNY 补充）

> 评审方案之外的追加优化，2026-11-18 完成并部署生产。

### 1. 双语字段单语显示

- 通用机制：`layout/default.html` 暴露 `window.currentLang` + `window.pickLang(row, base)`，越文取 `_vi`、中文取 `_zh`。
- 列表页：16 个 JS 表把「中文列 + 越文列」合并成一列，用 `window.pickLang` 显示（位置/快捷短语/商家/门店分类/协议/快捷入口/支付通道/角色/菜单/商品/规格/加料/标签/属性/分类/单位）。
- 表单/下拉：`{$x.xxx_zh} {$x.xxx_vi}` 拼接 → `{if 越文}{$x.xxx_vi}{else}{$x.xxx_zh}{/if}`（店铺/资质/员工/菜单/角色/商品规格/分类/加料等）。
- 动态下拉 `data-select`（`easy-admin.js`）：3 字段(id,_zh,_vi)时按 `window.currentLang` 取单语，不再 `zh / vi` 拼接。
- 商品规格 `<datalist>` 的 `value` 也按语言取（之前只改显示、value 写死中文）。
- 统计页「分类」两列合并一列；堂食桌码门店列表去掉副语言（灰色小字）；商家列表分类名（`cate_names`）、商品列表规格/加料价格、入驻申请店铺名列，均改单语。
- 门店下拉单语：商品分类（`mall.cate`）、扩展参数（标签/单位/属性/规格）新增/编辑页的门店下拉，原来写死 `shop_name_zh`，已改按当前语言取。

### 2. 控件越南化

- **时间控件（Layui laydate）**：月份/星期/时/分/秒、选择日期时间、确定/清空/现在/重置、校验提示 → 越南文。
- **下拉多选（xmSelect）**：加越南语语言包，默认语言跟随 `window.currentLang`。
- **编辑器（wangEditor）**：注入越南语 i18n（工具栏菜单、图片/视频/表格/链接弹窗、确定/删除等），越文模式自动切换。
- **Layui 其余 i18n 模块**：`layer`/`code`/`colorpicker`/`dropdown`/`flow`/`form`/`table`/`upload`/`transfer`/`photos` 等全部越南化，`layui.js` 中文 Unicode 转义清零。

### 3. 废弃 CNY 补充

- 商品列表规格/加料价格：`injectRelNames` 里 `$isVi ? price_vnd : price` 残留 → 恒 `price_vnd`/`packing_fee_vnd`。
- 下单接口（`Cart`/`Order`）：`currency` 恒 `VND`，订单/明细 CNY 字段置 0，`DeliveryFeeService` 默认 `VND`。
- 结果：后台/接口/中文/越文都只显示 VND，CNY 仅存于表里不再读写。

### 4. 其它

- 移除商品列表搜索栏「模拟数据」多选（`status2`）。
- 上传选择图片弹窗中文 → 越南文：`easy-admin.js` 列标题（图片信息/文件原名/mime类型/创建时间/文件名）、「AI建议」按钮；`tableSelect.js`「选择」按钮、「关键词搜索」占位。
- 加料列表重复价格列删除（之前废弃 CNY 后遗留两个 `price_vnd` 列）。
- Bug 修复：`layui.js` 越南化时漏逗号导致语法错误；`Index.php` `getMerchantRanking()` 缺 `$langCode` 定义导致 welcome 500。

### 5. 商品扩展参数按门店过滤

- 商品新增/编辑页的扩展参数（规格/属性/加料/标签/单位）改为**跟随所选门店**：没选门店时只显示通用项（`shop_id=0`），选门店后加载「通用 + 该门店」。
- 后端：`Goods::add/edit` 按 `shop_id` 过滤；新增接口 `mall.goods/params`（按 `shop_id + type` 返回扩展参数）。
- 前端：`goods.js` 门店 `shopChange` 事件 → AJAX 动态刷新规格/单位/加料/标签/属性下拉。

### 仍待前端

- `welcome_*.html` 首页重设计（含去硬编码中文）。
- 补数据（分类/财务/报告/余额演示）。
- 日志 tab 打开方式、系统管理 UI 重设计、字体统一。
