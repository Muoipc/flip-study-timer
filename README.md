<div align="center">

<img src="assets/icon.png" width="120" alt="Flip Study Timer icon" />

# Flip Study Timer

**Đồng hồ lật (flip clock) nổi trên màn hình, giúp bạn học tập trung — Timer · Stopwatch · Pomodoro · Clock**

*A minimalist Fliqlo-style floating flip clock for focused studying.*

![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-1f1f1f)
![Electron](https://img.shields.io/badge/Electron-35-47848f?logo=electron&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-2ea44f)

<img src="docs/timer.png" width="560" alt="Timer mode" />

</div>

---

## Giới thiệu

**Flip Study Timer** là widget đồng hồ lật phong cách [Fliqlo](https://fliqlo.com) luôn nổi ở góc màn hình. Bạn đặt thời gian học (ví dụ **3 giờ**), đồng hồ đếm ngược về 0, hoặc bấm giờ xem hôm nay mình đã học được bao lâu. Giao diện tối giản, không gây xao nhãng; các nút điều khiển tự ẩn khi bạn không rê chuột vào.

## Tính năng

| | |
|---|---|
| ⏳ **Timer** | Đếm ngược tùy chỉnh giờ / phút / giây, có preset nhanh `25m` `1h` `2h` `3h` |
| ⏱️ **Stopwatch** | Đếm tiến để theo dõi thời gian đã học |
| 🍅 **Pomodoro** | Focus nền **đen**, Break tự đổi sang nền **trắng**; preset `5/1` `10/2` `25/5` `45/15` `50/10`, chọn nhanh giờ nghỉ `5p` `10p` `15p` |
| 🕘 **Clock** | Giờ hệ thống kiểu Fliqlo, định dạng 12h (AM/PM) hoặc 24h |
| 🔢 **Hiển thị giây linh hoạt** | 3 thẻ `HH : MM : SS`, hoặc 2 thẻ + giây nhỏ ở góc thẻ phút, hoặc ẩn giây |
| 📊 **Thống kê hôm nay** | Tự cộng dồn thời gian đã học (Timer, Stopwatch, Pomodoro-Focus), reset khi sang ngày mới |
| 🪟 **Cửa sổ nổi** | Không viền, bo góc, luôn nổi trên cùng, kéo di chuyển & đổi kích thước tự do, nhớ vị trí |
| 🎨 **Tùy biến** | Độ trong suốt 35–100%, 3 tông màu chữ số (Classic / Trắng sáng / Ấm mắt) |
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
| `Esc` | Đóng bảng cài đặt |

## Cài đặt & chạy

Yêu cầu: [Node.js](https://nodejs.org) 18+.

```bash
git clone https://github.com/Muoipc/flip-study-timer.git
cd flip-study-timer
npm install
npm start
```

Trên Windows, bấm đúp `Launch-FlipClock.vbs` để mở nhanh không hiện cửa sổ terminal.

## Đóng gói

### Windows

```bash
npm run dist:win        # ra file .exe (installer + portable) trong dist/
```

### macOS

`electron-builder` chỉ build được `.dmg` trên máy Mac:

```bash
npm run dist:mac        # ra .dmg và .zip (Apple Silicon + Intel) trong dist/
```

Không có máy Mac? Script [`mac-build/make-mac-app.js`](mac-build/make-mac-app.js) lắp sẵn `Flip Study Timer.app` từ bản Electron chính thức ngay trên Windows:

```bash
cd mac-build
npm install
# tải electron-v<phiên bản>-darwin-arm64.zip / -x64.zip từ GitHub Releases của Electron vào thư mục này
node make-mac-app.js    # ra Flip-Study-Timer-mac-arm64.zip và -x64.zip trong dist/
```

> **Lưu ý:** app chưa được Apple ký. Lần đầu mở trên Mac, chạy `Mo-app-lan-dau.command` đi kèm
> (hoặc chuột phải vào app → **Open**, hoặc `xattr -cr "Flip Study Timer.app"`).

## Tinh chỉnh font số trên macOS

macOS dùng font `DIN Condensed` thay cho Bahnschrift của Windows. Nếu số bị lệch hoặc quá to/nhỏ, chỉnh trong [`renderer/styles.css`](renderer/styles.css) mục `body.platform-mac`:

```css
body.platform-mac {
  --digit-y-offset: 0.06em;   /* lệch dọc */
  --mac-digit-scale: 0.9;     /* cỡ số */
}
```

## Cấu trúc dự án

```text
flip-study-timer/
├── main.js            # Electron main: cửa sổ nổi, kéo/resize, always-on-top, lưu vị trí
├── preload.js         # Cầu nối IPC an toàn (contextIsolation)
├── renderer/
│   ├── index.html     # Giao diện thẻ lật, tab chế độ, bảng cài đặt
│   ├── styles.css     # Theme Dark/Light, animation lật 3D, responsive theo cửa sổ
│   └── app.js         # Logic Timer / Stopwatch / Pomodoro / Clock, thống kê ngày
├── assets/            # Icon (.ico / .icns / .png)
├── mac-build/         # Script đóng gói .app cho macOS từ Windows
└── docs/              # Ảnh minh họa
```

## Công nghệ

- [Electron](https://www.electronjs.org) · HTML5 · CSS3 (3D transform, container queries) · Vanilla JavaScript
- Thời gian tính theo timestamp (`Date.now()`), không bị trôi giây khi chạy nhiều giờ

## Giấy phép

MIT © Phuc
