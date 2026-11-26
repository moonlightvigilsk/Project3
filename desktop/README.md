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

Build trên máy không ký số, nên Windows SmartScreen sẽ cảnh báo. Cài và kiểm tra thủ công: `docs/desktop-install.md`. Dữ liệu của app nằm ở `%APPDATA%\com.textchecker.desktop\local.json`.

Cổng kiểm tra: `node scripts/verify.mjs --scope desktop` (thêm `--tauri` để build cả bộ cài).

## Phát hành (US-27)

Workflow `.github/workflows/desktop-release.yml` chạy trên runner Windows của GitHub khi đẩy tag `desktop-v<phiên bản>`: kiểm tag, test (backend, desktop, frontend, Rust), build `backend.exe`, rồi `tauri-apps/tauri-action` build bộ cài và tạo một Release **nháp** có `.msi`, `-setup.exe` và hướng dẫn cài. Mất khoảng 30 phút. Bộ cài cũng được giữ 7 ngày ở trang của lần chạy (Artifacts).

1. Đặt cùng một phiên bản `x.y.z` ở `desktop/package.json`, `desktop/src-tauri/tauri.conf.json` và `desktop/src-tauri/Cargo.toml` (`[package]`), rồi `cargo check` trong `src-tauri/` để `Cargo.lock` theo. Commit.
2. Kiểm trên máy: `node desktop/scripts/check-release-version.mjs desktop-vx.y.z` (cùng phép kiểm workflow chạy đầu tiên).
3. `git tag desktop-vx.y.z` trên commit đó, rồi `git push origin desktop-vx.y.z`. Bản thử: `desktop-vx.y.z-rc.1` (Release được đánh dấu pre-release; ba file vẫn ghi `x.y.z`, vì MSI chỉ nhận phiên bản dạng số).
4. Xong workflow: GitHub → Releases → bản nháp. Tải bộ cài về, thử theo `docs/desktop-install.md`, rồi **Publish release**.

Tag desktop không chạy workflow phát hành extension (`release.yml` bỏ qua `desktop-v*`).

### Ký số (tuỳ chọn)

Không cấu hình gì thì bộ cài chưa ký, trang Release ghi cách vượt SmartScreen. Muốn ký: cần chứng chỉ ký code (OV hoặc EV, file `.pfx` có khoá riêng; các lựa chọn: D-09 trong `docs/agent/decisions.md`). Thêm ở GitHub → Settings → Secrets and variables → Actions:

| Tên | Loại | Giá trị |
|---|---|---|
| `WINDOWS_CERTIFICATE` | Secret | Nội dung file `.pfx` mã hoá base64: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\cert.pfx")) \| Set-Clipboard` (PowerShell) |
| `WINDOWS_CERTIFICATE_PASSWORD` | Secret | Mật khẩu của file `.pfx` |
| `WINDOWS_TIMESTAMP_URL` | Variable (không bắt buộc) | Máy chủ timestamp của nhà cung cấp chứng chỉ; mặc định `http://timestamp.digicert.com` |

`scripts/windows-signing.ps1` nạp chứng chỉ vào kho chứng chỉ của runner rồi ghi một file cấu hình Tauri (`bundle.windows.certificateThumbprint`, `digestAlgorithm: sha256`, `timestampUrl`); `tauri build --config <file>` ký bằng `signtool`. `tauri.conf.json` không đổi, nên build trên máy vẫn không cần chứng chỉ. Chứng chỉ OV mới vẫn có thể bị SmartScreen cảnh báo tới khi đủ lượt tải (uy tín); chứng chỉ tự ký không giúp gì.
