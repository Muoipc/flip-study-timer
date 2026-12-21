<div align="center">

<img src="assets/icon.png" width="120" alt="Flip Study Timer icon" />

# Flip Study Timer

**Đồng hồ lật (flip clock) nổi trên màn hình, giúp bạn học tập trung — Timer · Stopwatch · Pomodoro · Clock**

*A minimalist Fliqlo-style floating flip clock for focused studying on macOS & Windows.*

![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-1f1f1f)
![Electron](https://img.shields.io/badge/Electron-35-47848f?logo=electron&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-2ea44f)

<br />

<img src="docs/demo.gif" width="720" alt="Flip Study Timer Demo" />

<sub>🎬 <a href="docs/demo.mp4">Xem / tải video demo gốc (MP4)</a></sub>

</div>

---

## Giới thiệu

**Flip Study Timer** là widget đồng hồ lật phong cách [Fliqlo](https://fliqlo.com) luôn nổi ở góc màn hình. Bạn đặt thời gian học (ví dụ **3 giờ**), đồng hồ đếm ngược về 0, hoặc bấm giờ xem hôm nay mình đã học được bao lâu. Giao diện tối giản, không gây xao nhãng; các nút điều khiển tự ẩn khi bạn không rê chuột vào.

## Tính năng

| | |
|---|---|
| ⏳ **Timer** | Đếm ngược tùy chỉnh giờ / phút / giây, có preset nhanh `25m` `45m` `1h` `2h` `3h` |
| ⏱️ **Stopwatch** | Đếm tiến để theo dõi thời gian đã học |
| 🍅 **Pomodoro** | Focus nền **đen** (hoặc **Sepia**), Break tự đảo tương phản; chọn nhanh giờ nghỉ `5p` `10p` `15p` |
| 🕘 **Clock** | Giờ hệ thống kiểu Fliqlo, định dạng 12h (AM/PM) hoặc 24h |
| 🍎 **Tích hợp sâu macOS** | Icon Retina trên **Menu Bar** kèm giờ đếm trực tiếp (`monospacedDigit`), nổi trên mọi Space & app **Fullscreen**, tùy chọn **Ẩn icon dưới Dock** và **Khởi động cùng macOS** |
| 🔔 **Âm báo & Notification** | Chuông báo nhẹ bằng WebAudio (có nút nghe thử & bật/tắt) + thông báo hệ thống khi hết phiên |
| 🔢 **Hiển thị giây linh hoạt** | 3 thẻ `HH : MM : SS`, hoặc 2 thẻ + giây nhỏ ở góc thẻ phút, hoặc ẩn giây |
| 📊 **Thống kê hôm nay** | Tự cộng dồn thời gian đã học (Timer, Stopwatch, Pomodoro-Focus), reset khi sang ngày mới |
| 🪟 **Cửa sổ nổi** | Không viền, bo góc gọn, kéo di chuyển & đổi kích thước 8 hướng mượt mà, nhớ vị trí |
| 🎨 **Tùy biến & Sepia** | Độ trong suốt 35–100%, 4 giao diện/tông màu (**Classic** / **Trắng** / **Ấm mắt** / **Sepia** dịu mắt) |
| 😴 **Chống ngủ màn hình** | Giữ màn hình sáng khi đồng hồ đang chạy |

<div align="center">
<img src="docs/pomodoro-break.png" width="420" alt="Pomodoro break (light theme)" />
&nbsp;
<img src="docs/clock.png" width="300" alt="Clock mode with seconds in corner" />
</div>

## Phím tắt

| Phím | Chức năng |
|---|---|
| `Space` | Bắt đầu / Tạm dừng |
| `R` | Đặt lại |
| `S` | Đổi kiểu hiển thị giây (3 thẻ → góc phút → ẩn) |
| `M` | Chuyển chế độ |
| `T` | Bật / tắt luôn nổi trên cùng |
| `⌘,` / `Ctrl+,` | Mở / đóng bảng cài đặt |
| `⌘⇧F` / `Ctrl+Shift+F` | Phím tắt toàn cục: Ẩn / Hiện nhanh đồng hồ nổi |
| `⌘⇧R` (macOS) | Đưa đồng hồ về góc trên bên phải |
| `⌘W` / `⌘Q` (macOS) | Thu gọn về Menu Bar / Thoát hẳn ứng dụng |
| `Option + Click` Tray (macOS) | Ẩn / Hiện nhanh đồng hồ từ icon Menu Bar |
| `Esc` | Đóng bảng cài đặt |

## Cài đặt & chạy từ mã nguồn

Yêu cầu: [Node.js](https://nodejs.org) 18+.

```bash
git clone https://github.com/Muoipc/flip-study-timer.git
cd flip-study-timer
npm install
npm start
```

Trên Windows, bấm đúp `Launch-FlipClock.vbs` để mở nhanh không hiện cửa sổ terminal.

## Đóng gói

### macOS (Apple Silicon `arm64` & Universal)

Build trực tiếp `.app` trên máy Mac và cài vào `/Applications`:

```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npm run pack:mac
xattr -cr "dist/mac-arm64/Flip Study Timer.app"
codesign --force --deep --sign - "dist/mac-arm64/Flip Study Timer.app"
ditto "dist/mac-arm64/Flip Study Timer.app" "/Applications/Flip Study Timer.app"
```

Xuất file `.dmg` và `.zip` để phân phối:

```bash
npm run dist:mac              # Apple Silicon (arm64)
npm run dist:mac:universal    # Apple Silicon (arm64) + Intel (x64)
```

Không có máy Mac? Script [`mac-build/make-mac-app.js`](mac-build/make-mac-app.js) hỗ trợ đóng gói sẵn `.app` từ bản Electron chính thức trên Windows.

### Windows

```bash
npm run dist:win              # ra file .exe (installer + portable) trong dist/
```

## Tinh chỉnh font số trên macOS

macOS dùng font `DIN Condensed` (đã đo chính xác CoreText cap-height để chữ số nằm ngay tâm đường cắt lật). Nếu muốn tự chỉnh thêm, sửa trong [`renderer/styles.css`](renderer/styles.css) mục `body.platform-mac`:

```css
body.platform-mac {
  --digit-y-offset: 0.286em;  /* căn tâm dọc theo cap-height DIN Condensed */
  --mac-digit-scale: 0.9;     /* cỡ số */
}
```

## Cấu trúc dự án

```text
flip-study-timer/
├── main.js            # Electron main: cửa sổ nổi, Menu Bar Tray, Dock, Spaces, shortcuts
├── preload.js         # Cầu nối IPC an toàn (contextIsolation)
├── renderer/
│   ├── index.html     # Giao diện thẻ lật, tab chế độ, bảng cài đặt (kèm mục macOS)
│   ├── styles.css     # Theme Dark/Light/Sepia, animation lật 3D, zero-jitter layout
│   └── app.js         # Logic Timer / Stopwatch / Pomodoro / Clock, WebAudio chime, thống kê
├── assets/            # Icon (.ico / .icns / .png) & Menu Bar Retina trayTemplate
├── mac-build/         # Script đóng gói .app cho macOS từ Windows
└── docs/              # Ảnh minh họa
```

## Công nghệ

- [Electron](https://www.electronjs.org) · HTML5 · CSS3 (3D transform, container queries) · Vanilla JavaScript · WebAudio API
- Thời gian tính theo timestamp (`Date.now()`), không bị trôi giây khi chạy nhiều giờ

## Giấy phép

MIT © Phuc
