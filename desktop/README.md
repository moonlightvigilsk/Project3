# TextChecker desktop (Tauri 2)

App Windows của dự án (giai đoạn 2, từ US-21). Giao diện React + TypeScript trong `src/`, logic dùng chung lấy từ `@project3/core` (`packages/core/README.md`). Phần Rust trong `src-tauri/` chỉ mở cửa sổ và nạp plugin.

## Cài đặt một lần

- Node.js như ở `README.md` gốc, rồi `npm install` ở gốc repo (npm workspaces).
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
```

Lần build Rust đầu tiên mất vài phút; `src-tauri/target/` không commit.

Cổng kiểm tra: `node scripts/verify.mjs --scope desktop` (thêm `--tauri` để build cả bộ cài).
