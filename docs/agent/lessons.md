# Bài học và cạm bẫy (agent đọc đầu phiên dài, thêm tối đa 3 dòng mỗi lần)

- LLM đếm vị trí ký tự rất hay lệch, nhất là với chữ có dấu tiếng Pháp. Đừng tin `startIndex/endIndex`; tìm lại theo chuỗi gốc (`resolveSuggestions`).
- Agent từng khẳng định "model ID không tồn tại" và "chắc chắn 100%" chỉ dựa vào trí nhớ cũ, đồng thời đề xuất model có thể đã bị ngừng. Luôn kiểm chứng bằng tài liệu chính thức hoặc endpoint liệt kê model.
- Chẩn đoán chỉ bằng đọc code là giả thuyết, chưa phải bằng chứng. Phải chạy thật và dán nguyên văn lỗi.
- Backend: `uv run pytest` trên mạng công ty lỗi `invalid peer certificate: UnknownIssuer` vì `uv run` tự sync và tải `fr_core_news_md`. Dùng `uv run --system-certs pytest` (cổng `verify.mjs` đã thêm sẵn).
- Gọi `localhost` từ content script trên trang HTTPS có thể bị chặn (mixed content, truy cập mạng nội bộ). Gọi từ background hoặc side panel.
- Phím tắt toàn cục ở cấp hệ điều hành chặn phím trước khi extension nhận được. `Ctrl+Shift+G` là "Đếm từ" của Word, `Ctrl+Shift+D` là "đánh dấu tất cả tab" của Chrome; `Ctrl+Alt+chữ` trùng AltGr.
- Gói zip "sources" của Firefox phải chứa mọi workspace được import, nếu không bản nộp sẽ không build lại được.
- Windows: cẩn thận CRLF/LF và đường dẫn; dùng script Node thay vì lệnh bash.
- Tên message không nằm ở dạng `type: '…'`: phần lớn là hằng số (`export const X = 'X'`) hoặc `case '…'` trong `background.ts`. Grep cả hai (xem `docs/agent/architecture.md`).
- Công việc giai đoạn 1 từng chỉ nằm ở nhánh `ui_update`, `master` cũ hơn nhiều. Trước khi tạo nhánh từ `master`, kiểm tra `git log master..<nhánh đang làm>` để không bỏ sót code.
- WXT `zip.excludeSources`: mẫu bắt đầu bằng `!` là phủ định và thắng cả mặc định của WXT (bỏ test, `web-ext.config.ts`). Muốn "chỉ giữ thư mục A, B" thì dùng extglob `@(!(A|B))/**`, không dùng `!A/**`.
- GitHub Actions: `defaults.run.working-directory` không áp cho bước `uses:`; đường dẫn của `upload-artifact` tính từ gốc repo (`extension/.output/...`).
- Tailwind 4 tạo CSS từ mọi chữ giống tên class trong file nguồn của extension (kể cả comment, tên biến). Chuyển code ra `packages/core` có thể làm mất utility không dùng tới (US-20: `.inline` biến mất vì chữ "inline" trong `store.ts`). So CSS build ra sau mỗi lần chuyển; class dùng thật luôn nằm trong file UI.
- `git mv` rồi sửa nhiều trong cùng commit: nếu file mới giống file cũ dưới 50%, git không coi là đổi tên và `git log --follow` mất lịch sử. Kiểm bằng `git show -M --summary HEAD`; giữ phần sửa tối thiểu (US-20: `bookmarks.ts` 41% → 52%).
- Dữ liệu đã lưu: sinh kết quả mong đợi từ code *trước* thay đổi (tag `pre-…`, bundle bằng esbuild) chứ không từ code mới, nếu không test chỉ so code mới với chính nó.
- Zip mã nguồn Firefox phải có `extension/.gitignore`: WXT bỏ file ẩn, và thiếu nó thì Tailwind quét `.output/` (background.js build trước CSS) nên CSS build lại khác bản phát hành. Kiểm bằng cách giải nén vào thư mục trống, `npm ci`, build, so sha256 từng file.
- Vitest của `frontend/` lỗi "Cannot read properties of undefined (reading 'config')" khi thư mục hiện tại có chữ ổ đĩa viết thường (`c:\…`, mặc định của VS Code). `verify.mjs` tự viết hoa; chạy tay thì `cd C:\…` trước.
- rustup và cargo không đọc proxy của Windows (máy công ty: `ProxyServer` trong Internet Settings): lỗi `tcp connect error ... os error 10060`. Đặt `HTTPS_PROXY`/`HTTP_PROXY` cho lệnh đó. WebView2 và `Invoke-WebRequest` thì tự dùng proxy hệ thống.
