# YmFood Ứng dụng người dùng

Dự án uni-app **phía người dùng** của YmFood (悦美 / GS 外卖), dựa trên **Vue 3**, hỗ trợ đa nền tảng H5 / App / WeChat Mini Program, song ngữ Trung – Việt (中文 · Tiếng Việt).

> Dự án đi kèm: phía nhà hàng / phía tài xế / quản trị (xem repo tương ứng).
> Tài liệu API phiên bản chuẩn: `docs/api.html` (hoặc trực tuyến `b.roy.com/api.html`).

## Các module chức năng

- **Trang chủ** (`pages/public/index.vue`): định vị, lọc theo danh mục, danh sách nhà hàng (sắp xếp theo khoảng cách / phí giao tối thiểu, trạng thái hoạt động)
- **Tìm kiếm** (`pages/search`): tìm nhà hàng
- **Nhà hàng** (`pages/shop`): sản phẩm trong cửa hàng, tùy chọn / topping, giỏ hàng, đánh giá, thông tin cửa hàng
- **Ăn tại chỗ** (`pages/dine`): gọi món qua QR, số bàn / số người, gọi nhân viên, gọi món cộng tác nhiều người, thanh toán trước khi ăn / ăn trước trả sau
- **Đơn hàng** (`pages/order`): danh sách / chi tiết / xác nhận đơn hàng, ba hình thức: giao hàng, tự đến lấy, ăn tại chỗ
- **Thanh toán**: số dư, ngân hàng Việt Nam, thanh toán trực tuyến (ECOPAY)... (`utils/pay.js`, `components/pay-sheet.vue`)
- **Ví** (`pages/mine/wallet*`): số dư, nạp tiền, lịch sử số dư
- **Tin nhắn / IM** (`pages/message`): tin nhắn nhà hàng, CSKH nền tảng, thông báo hệ thống, thông báo đơn hàng, câu trả lời nhanh
- **Cá nhân** (`pages/mine`): thông tin cá nhân, địa chỉ giao hàng, đánh giá, khiếu nại / phản hồi, xóa tài khoản, chuyển ngôn ngữ
- **Thông báo đẩy**: UniPush (App) + FCM (H5 PWA, xem `static/firebase-messaging-sw.js`)

## Cấu trúc thư mục

```
├── api/                 # Đóng gói gọi API
│   ├── index.js         # Điểm vào, tổng hợp các module
│   └── modules/         # Chia theo nghiệp vụ: user / shop / cart / order / wallet / ...
├── components/          # Component dùng chung (tabbar, popup thanh toán, đánh giá, đăng nhập, chuyển ngôn ngữ...)
├── pages/               # Các trang
│   ├── public/          # Trang chủ
│   ├── search/          # Tìm kiếm
│   ├── shop/            # Nhà hàng / đánh giá / thông tin
│   ├── dine/            # Gọi món ăn tại chỗ
│   ├── order/           # Danh sách / chi tiết / thanh toán đơn hàng
│   ├── message/         # Trung tâm tin nhắn / hội thoại
│   └── mine/            # Cá nhân (địa chỉ, ví, đánh giá, khiếu nại, cài đặt...)
├── static/              # Tài nguyên tĩnh (logo, icon tabbar, font, FCM SW)
├── utils/               # Thư viện tiện ích
│   ├── request.js       # Đóng gói request (refresh token retry, chuyển môi trường)
│   ├── i18n.js          # Song ngữ Trung – Việt
│   ├── pay.js           # Logic thanh toán
│   ├── storage.js       # Lưu trữ cục bộ
│   └── ...              # order / time / qrcode / agreement...
├── App.vue              # Điểm vào ứng dụng
├── main.js              # Điểm vào Vue 3 createSSRApp
├── manifest.json        # Cấu hình ứng dụng (AppID, đa nền tảng, quyền, push)
├── pages.json           # Cấu hình route và thanh điều hướng
└── docs/                # Tài liệu (chỉ lưu cục bộ, không đẩy lên repo, xem .gitignore)
```

## Yêu cầu môi trường

- **HBuilderX** (khuyến nghị, 3.6+): dự án này là dự án HBuilderX, không có `package.json`
- Node.js (tùy chọn, chỉ cần khi dùng CLI)

## Chạy dự án

### Cách 1: HBuilderX (khuyến nghị)

1. Mở thư mục gốc dự án bằng HBuilderX («File → Import → Import từ thư mục cục bộ»)
2. Chọn mục tiêu chạy:
   - **H5**: menu «Run → Run to Browser → Chrome»
   - **App**: menu «Run → Run to phone or simulator»
   - **WeChat Mini Program**: menu «Run → Run to Mini Program Simulator → WeChat DevTools»
3. Debug trên máy thật cần cấu hình AppID / chứng chỉ của nền tảng tương ứng trong `manifest.json`

### Cách 2: CLI (tùy chọn)

Dự án không có sẵn `package.json`, nếu muốn dùng CLI hãy khởi tạo cấu trúc uni-app CLI trước:

```bash
npm install -D @dcloudio/vite @dcloudio/uni-app @dcloudio/uni-h5 @dcloudio/uni-app-plus
# Sau khi bổ sung scripts và vite.config.js:
npm run dev:h5        # H5
npm run dev:mp-weixin # WeChat Mini Program
```

> Phía WeChat Mini Program cần điền AppID của bạn vào `mp-weixin.appid` trong `manifest.json`, và bật «Không kiểm tra tên miền hợp lệ» trong WeChat DevTools.

## Cấu hình

### Địa chỉ API (`utils/request.js`)

```js
const ENV = {
  development: 'http://b.roy.com/api',          // Local / test
  production: 'https://api.yuemei.com.vn/api'   // Production
}
```

Tự động chuyển theo `NODE_ENV`; `STATIC_BASE` được suy ra từ tên miền API, tài nguyên tĩnh cùng tên miền với API.

### Push (H5 PWA)

Cấu hình FCM nằm ở `FIREBASE_CONFIG` đầu file `static/firebase-messaging-sw.js`, hãy thay bằng cấu hình Firebase Web project của bạn (`apiKey` là định danh công khai phía client, tính bảo mật được đảm bảo bởi Firebase Security Rules).

## Quy ước chung

- **Xác thực đăng nhập**: `utils/request.js` tự động thêm `Authorization: Bearer <token>`, khi 401 / token hết hạn sẽ tự động refresh và retry một lần
- **Cấu trúc response**: backend thống nhất `{ code, msg, data }`, `code === 1` là thành công, `code === 0` là lỗi nghiệp vụ
- **Tiền tệ**: tính theo VND, `utils/i18n.js` cung cấp `formatMoney` (viết tắt K) và `formatVnd` (phân cách hàng nghìn)
- **Ngôn ngữ**: `i18n.switchTo('zh' | 'vi')`, key tập trung ở `messages` trong `utils/i18n.js`

## Tài liệu liên quan

Các tài liệu dưới đây chỉ lưu cục bộ trong thư mục `docs/`, đã thêm vào `.gitignore`, không đẩy lên repo:

- `docs/api.html` — tài liệu API (bản sao cục bộ, bản chuẩn tại `b.roy.com/api.html`)
- `docs/TEST_REPORT_*.md` / `docs/CODE_REVIEW_*.md` / `docs/REVIEW YM *.md` — báo cáo kiểm thử và ghi chú review
- `docs/IM_FRONTEND_INTEGRATION.md` / `docs/NOTIFICATION_IMPLEMENTATION_DELIVERY.md` — hướng dẫn triển khai IM và thông báo
