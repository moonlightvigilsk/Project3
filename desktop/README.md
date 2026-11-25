# TextChecker desktop (Tauri 2)

App Windows của dự án (giai đoạn 2, từ US-21). Giao diện React + TypeScript trong `src/`, logic dùng chung lấy từ `@project3/core` (`packages/core/README.md`). Hai cửa sổ: cửa sổ chính (`index.html`) và popup tra từ (`popup.html`, US-22). Phần Rust trong `src-tauri/` mở cửa sổ, nạp plugin, và làm việc cần hệ điều hành: phím tắt toàn hệ thống, đọc chữ đang chọn ở ứng dụng khác, đặt popup cạnh con trỏ.

## Cài đặt một lần

- Node.js như ở `README.md` gốc, rồi `npm install` ở gốc repo (npm workspaces).
- Web app đọc sách (US-26: tab Đọc, Ngữ pháp, Sổ tay) cài riêng: `npm ci --prefix frontend` ở gốc repo. `npm run dev` và `npm run build` build nó vào `public/reader/` (không commit) bằng `scripts/build-reader.mjs`; sửa `frontend/` khi đang `tauri dev` thì chạy lại `npm run build:reader` rồi tải lại cửa sổ (không tự nạp lại).
- Rust (rustup, toolchain `stable-x86_64-pc-windows-msvc`): https://rustup.rs
- Visual Studio Build Tools 2022, workload "Desktop development with C++" (MSVC và Windows SDK):
  `winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"` (cần quyền admin).
- WebView2: có sẵn trên Windows 10/11.
- Máy đi qua proxy: rustup và cargo không đọc proxy của Windows. Đặt `HTTPS_PROXY` (và `HTTP_PROXY`) trước khi cài Rust và trước lần build đầu tiên (cargo tải crate).

Hướng dẫn gốc: https://tauri.app/start/prerequisites/

## Lệnh

```bash
cd desktop
npm run tauri dev      # chạy app, giao diện tự nạp lại khi sửa src/
npm run typecheck
npx vite build         # chỉ build giao diện (không cần Rust)
npm run tauri build    # bộ cài .msi và .exe (NSIS) trong src-tauri/target/release/bundle/
# Trước lần build/dev đầu tiên (và mỗi khi đổi backend/): backend đi kèm app (US-25), ~5 phút, ~180 MB
# cd ../backend; uv run --system-certs python scripts/build_sidecar.py   (verify.mjs --tauri tự chạy khi cần)
cd src-tauri && cargo test --lib   # test Rust: vùng chọn, vị trí popup, phím tắt đã lưu
```

Lần build Rust đầu tiên mất vài phút; `src-tauri/target/` không commit.

Lần `tauri build` đầu tiên tải WiX và NSIS về `%LOCALAPPDATA%\tauri\`. Nếu bước NSIS báo `failed to bundle project: Access is denied. (os error 5)` (phần mềm diệt virus khoá thư mục vừa giải nén, nên Tauri không đổi tên được `nsis-3.13` thành `NSIS`):

1. Đổi tên `%LOCALAPPDATA%\tauri\nsis-3.13` thành `NSIS`.
2. Tải `https://github.com/tauri-apps/nsis-tauri-utils/releases/download/nsis_tauri_utils-v0.5.3/nsis_tauri_utils.dll` vào `NSIS\Plugins\x86-unicode\additional\` (SHA1 `75197FEE3C6A814FE035788D1C34EAD39349B860`, đúng bản Tauri CLI 2.12 cần; CLI mới hơn có thể cần bản khác: chạy `npx tauri build --bundles nsis --verbose` để xem URL).
3. Chạy lại `npm run tauri build`.

Bộ cài chưa ký số, nên Windows SmartScreen sẽ cảnh báo (ký số: US-27). Cài và kiểm tra thủ công: `docs/desktop-install.md`. Dữ liệu của app nằm ở `%APPDATA%\com.textchecker.desktop\local.json`.

Cổng kiểm tra: `node scripts/verify.mjs --scope desktop` (thêm `--tauri` để build cả bộ cài).
