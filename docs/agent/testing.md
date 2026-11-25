# Kiểm thử và cổng kiểm tra

## Các mức
Nguyên tắc: mỗi US chỉ chạy test liên quan; chạy toàn bộ khi xong epic hoặc khi refactor/di chuyển code. Không chạy lại toàn bộ test từ US-01 cho mỗi US.

| Mức | Khi nào | Gồm | Lệnh |
|---|---|---|---|
| L1 | Sau mỗi lát | `tsc --noEmit` + vitest của module bị đụng (và của `packages/core` nếu đụng) | `node scripts/verify.mjs --scope extension --no-build --tests src/lib/<module>`; core: `node scripts/verify.mjs --scope core --tests src/<module>`; desktop: `node scripts/verify.mjs --scope desktop --no-build --tests src/<module>` |
| L2 | Xong một US; review một US | L1 + build. Đổi UI trên trang: thêm file e2e liên quan. Đổi manifest hoặc API trình duyệt: thêm build Firefox. Đụng backend: `pytest` | `node scripts/verify.mjs --scope extension --tests <…> [--e2e-files <tên>] [--firefox]` |
| L3 | US cuối của epic; refactor/di chuyển code (skill `safe-refactor`) | Toàn bộ: vitest, e2e, build Chrome + Firefox, desktop (typecheck, vitest, build giao diện), frontend, `pytest`. Đụng Rust hoặc cấu hình Tauri: thêm `--tauri` (build `backend.exe` nếu thiếu hoặc cũ hơn mã backend, `cargo test`, rồi build bộ cài) | `node scripts/verify.mjs --scope all --e2e --firefox [--tauri]` |
| L4 | Trước phát hành | L3 + `npm run zip` + kiểm tra nội dung zip (manifest, icon, không có sourcemap/test) | |

`--tests` nhận danh sách đường dẫn hoặc tên file cách nhau bằng dấu phẩy, truyền thẳng cho `vitest run`, tính từ thư mục của gói (ví dụ `--scope extension --tests src/lib/grammar,src/lib/selection`, `--scope core --tests src/dictionary,src/vocabulary`). Không có `--tests` thì chạy toàn bộ vitest của phạm vi đó.

## Lệnh đơn lẻ
- Cổng một lệnh: `node scripts/verify.mjs --scope <extension|core|desktop|frontend|backend|all> [--tests a,b] [--e2e] [--e2e-files a,b] [--firefox] [--tauri] [--no-build] [--keep-going]`. Chạy được từ bất kỳ thư mục nào; log đầy đủ ở `.verify-logs/`.
- Cài đặt: `npm install` (hoặc `npm ci`) ở gốc repo, cho `extension/`, `desktop/` và `packages/*` (npm workspaces, một `package-lock.json` ở gốc). `frontend/` cài riêng (`npm ci --prefix frontend`); build desktop cũng cần nó (US-26: `npm run build:reader` build frontend vào `desktop/public/reader/`). Thêm dependency cho một gói: sửa `package.json` của gói đó rồi `npm install` ở gốc (`npm i -w <gói>` của npm 11 lỗi `Cannot read properties of null (reading 'location')` trên repo này).
- Core (trong `packages/core/`): `npm run typecheck` (mã nguồn không có kiểu DOM/Node, rồi test với kiểu Node), `npx vitest run <file hoặc thư mục>`, `npm test`.
- Extension (trong `extension/`): `npx tsc --noEmit`, `npx vitest run <file hoặc thư mục>`, `npm test` (toàn bộ vitest), `npm run build`, `npm run build:firefox`, `npm run e2e` (build rồi chạy mọi e2e), `npm run e2e:nobuild -- <tên>` (cần build trước), `npm run zip`.
- Backend (trong `backend/`): `uv run --system-certs pytest`. Không có `--system-certs` thì `uv run` tự sync lại, tải model qua mạng công ty và lỗi `UnknownIssuer`.
- Desktop (trong `desktop/`): `npm run typecheck`, `npx vitest run <file hoặc thư mục>`, `npm test`, `npx vite build` (giao diện, không cần Rust), `npm run tauri dev`, `npm run tauri build` (bộ cài `.msi`/`.exe`; cần Rust và VS Build Tools, `desktop/README.md`). `npm run tauri build -- --debug --no-bundle` cho bản exe debug nhanh hơn, không có bộ cài. Test Rust (trong `desktop/src-tauri/`): `cargo test --lib`.
- Frontend (trong `frontend/`): `npm test`, `npm run build`.

## Quy ước
- Unit test: vitest, đặt cạnh module ở `__tests__/`. Test cần DOM dùng `linkedom`. Test của `packages/core` chạy môi trường `node`, dùng `createMemoryStore()` thay cho storage thật.
- Dữ liệu đã lưu: `packages/core/src/vocabulary/__tests__/legacy-data.test.ts` so dữ liệu của các bản cũ với `fixtures/legacy/*.expected.json` (sinh từ code trước US-20, không sinh lại từ code hiện tại); `packages/core/src/__tests__/storage-keys.test.ts` chốt danh sách key được ghi hoặc xoá ở từng vùng (local, sync, session). Hai test này đỏ nghĩa là định dạng lưu đã đổi: dùng skill `storage-migration`.
- Test của `desktop/` chạy môi trường `node` (logic: adapter, model của tab, dịch vụ); adapter storage mới chạy `keyValueStoreContract` của `@project3/core/testing`. Giao diện desktop chưa có e2e. Kiểm trong app thật: chạy exe với biến môi trường `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`, rồi `puppeteer.connect({ browserURL: 'http://127.0.0.1:9333' })` (puppeteer-core là devDependency của `extension/`, npm cài nó vào `node_modules/` ở gốc repo) để đọc DOM, bấm phím, xem console. Dữ liệu thử ghi vào `%APPDATA%\com.textchecker.desktop\local.json` thật: xoá sau khi thử. Popup (US-22) là trang thứ hai (`popup.html`) trên cùng cổng gỡ lỗi. Thử phím tắt toàn hệ thống: script PowerShell mở một cửa sổ WinForms có ô chữ đã chọn sẵn, đưa nó lên trước (`SetForegroundWindow`), rồi `keybd_event` tổ hợp phím; so clipboard trước và sau bằng `Get-Clipboard`. Cách này không dùng được cho trình xem PDF của Chrome/Edge (phím và chuột giả lập không chọn, không copy được chữ ở đó) và cho Word hết bản quyền (không copy được): kiểm tay.
- E2E: `extension/e2e/*.e2e.mjs`, `node:test` + `puppeteer-core`, có backend giả `e2e/fake-backend.mjs`. `E2E_HEADFUL=1` để xem trình duyệt, `CHROME_PATH` để chọn Chrome. Lọc theo tên: `npm run e2e:nobuild -- lookup`.
- Trang thử thủ công: `test/index.html`. Thủ công thêm: reload extension trong `chrome://extensions`, thử trên Gmail, Messenger, Google Translate, Wikipedia FR.

## Baseline
- Không ghi số test vào tài liệu này (nhanh lỗi thời). Trước thay đổi lớn, đo lại bằng cổng L3 và ghi số thật vào file tạm `docs/us-XX-baseline.md` của US đó; xong US thì chuyển số liệu vào mô tả commit/PR và xoá file tạm.
- Cả năm gói (extension, core, desktop, frontend, backend) đều đã chạy được trên máy này (desktop: cần Rust và VS Build Tools cho phần Tauri); backend cần `--system-certs` (xem trên).

## Quy tắc
- SKIP không phải PASS. Công cụ không có (ví dụ `uv`) thì ghi "chưa chạy được".
- Không xóa/skip/nới lỏng test để qua cổng.
