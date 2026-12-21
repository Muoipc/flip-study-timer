# Flip Study Timer (macOS Custom Edition)

Minimalist Fliqlo-style floating Flip Clock (Timer / Stopwatch / Pomodoro / Clock) customized natively for macOS Apple Silicon (`arm64`) and Windows.

## Điểm nâng cấp cho macOS
- **Nổi chuẩn trên mọi Space & Fullscreen:** Dùng window level `screen-saver` kết hợp `visibleOnFullScreen` + `skipTransformProcessType`.
- **macOS Menu Bar (Tray) Retina:** Icon monochrome tự đổi màu theo thanh Menu Bar Sáng/Tối + hiển thị trực tiếp đồng hồ đếm (`monospacedDigit`, không giật chữ).
- **Chế độ Widget thuần:** Có tùy chọn **Ẩn icon dưới thanh Dock**, nút đóng thu gọn về Menu Bar, và **Khởi động cùng macOS**.
- **Phím tắt chuẩn Mac:** `⌘,` mở Cài đặt, `⌘⇧F` ẩn/hiện đồng hồ toàn cục, `⌘⇧R` đưa về góc trên phải, `⌘Q` thoát ứng dụng, `Space` chạy/tạm dừng, `R` đặt lại, `S` đổi kiểu giây, `M` chuyển chế độ.
- **Giao diện Retina & Theme Sepia:** Đo chính xác CoreText cap-height của `DIN Condensed` trên macOS, chống nhảy tab (`zero layout jitter`), bổ sung theme **Sepia** ấm dịu mắt và âm báo WebAudio chime nhẹ + macOS Notification khi hết phiên.

## Chạy từ source
```bash
npm install
node node_modules/electron/install.js
npm start
```

## Build & cài đặt trên Mac Apple Silicon (`arm64`)
```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack:mac
xattr -cr "dist/mac-arm64/Flip Study Timer.app"
codesign --force --deep --sign - "dist/mac-arm64/Flip Study Timer.app"
ditto "dist/mac-arm64/Flip Study Timer.app" "/Applications/Flip Study Timer.app"
```
