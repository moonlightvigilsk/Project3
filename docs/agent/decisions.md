# Nhật ký quyết định

Trạng thái: **Đã chốt** (người dùng quyết định) · **Đề xuất** (chờ xác nhận) · **Thay thế bởi D-xx**. Thêm mục mới ở cuối; không sửa lịch sử, chỉ đổi trạng thái.

| ID | Quyết định | Lý do | Trạng thái |
|---|---|---|---|
| D-01 | Tạm hoãn tích hợp mô hình AI; làm nền tảng theo luật (rule-based) trước | Không phụ thuộc API, dễ test, rẻ | Đã chốt |
| D-02 | Hình thức sản phẩm: Chrome extension trước, app Windows bằng Tauri 2 sau | File cài nhỏ, tái dùng React/TS | Đã chốt |
| D-03 | Logic ngữ pháp và dữ liệu dùng chung chuyển vào `packages/core` (TS thuần, không biết trình duyệt) | Extension độc lập backend; desktop tái dùng | Đề xuất |
| D-04 | Extension hoạt động offline-first (engine TS), backend/desktop/cloud là tầng tăng cường tùy chọn | Cài từ Web Store là dùng được | Đề xuất |
| D-05 | Sidecar Python (spaCy) cho desktop là tùy chọn, làm sau cùng; hotkey tra từ/sửa câu dùng `packages/core` | Giảm dung lượng, RAM, rủi ro antivirus | Đề xuất |
| D-06 | Đồng bộ dữ liệu: local-first, bản ghi có UUID + `updatedAt` + tombstone, lịch sử ôn tập dạng nhật ký chỉ thêm | Gộp hai nơi an toàn | Đề xuất |
| D-07 | Phím tắt toàn cục của desktop cấu hình được; tránh `Ctrl+Shift+D/G` (trùng Chrome, Word) và `Ctrl+Alt+chữ` (trùng AltGr trên AZERTY) | Tránh xung đột | Thay thế bởi D-14 |
| D-08 | Không đổi model ID, không thêm provider AI nếu chưa kiểm chứng bằng danh sách model chính thức | Agent từng khẳng định sai từ trí nhớ | Đã chốt |
| D-09 | Ký số Windows: kiểm tra điều kiện Azure Trusted Signing cho người ở Việt Nam trước khi tính vào kế hoạch; phương án thay thế: chứng chỉ OV, Microsoft Store, hoặc phát hành bản chưa ký kèm hướng dẫn | Nguồn tìm được ghi dịch vụ giới hạn theo quốc gia/tổ chức | Đề xuất; US-27 làm phương án chứng chỉ `.pfx` (OV/EV) và bản chưa ký (D-16), Azure Trusted Signing chưa kiểm |
| D-10 | Mỗi US (và mỗi lần review) chỉ chạy test liên quan; chạy toàn bộ (L3) khi xong epic hoặc khi refactor/di chuyển code | Chạy lại toàn bộ test từ US-01 cho mỗi US là thừa | Đã chốt |
| D-11 | Ngưỡng "việc lớn" là hơn 5 file (lập kế hoạch và chờ duyệt; `/diagnose` dừng trước khi sửa), áp dụng chung cho mọi workflow | Thống nhất ngưỡng giữa AGENTS.md, playbook và workflow | Đã chốt |
| D-12 | `/review-us … fix` không commit; người dùng xem diff rồi tự commit | Giữ quyền kiểm soát bản sửa sau review | Đã chốt |
| D-13 | Nguồn quy tắc duy nhất là `AGENTS.md` + `.agents/`; `CLAUDE.md` chỉ nhúng `@AGENTS.md`, `.claude/commands|skills` là bản sao do `scripts/sync-agent-files.mjs` tạo | Hai công cụ (Antigravity, Claude Code) dùng cùng quy tắc, không lệch nhau | Đã chốt |
| D-14 | Phím tắt tra từ của desktop (US-22): mặc định `Ctrl+Shift+D` như tiêu chí nghiệm thu, đổi được trong Cài đặt; chỉ nhận Ctrl hoặc Alt (không cả hai, vì AltGr) kèm Shift hoặc F1–F12, không dùng phím Windows | Người dùng chọn khi duyệt kế hoạch US-22; khi app chạy, `Ctrl+Shift+D` của Chrome không dùng được nên phải đổi được | Đã chốt |
| D-15 | Tab Đọc, Ngữ pháp, Sổ tay của desktop (US-26) là web app `frontend/` nhúng bằng iframe, giữ chuỗi tiếng Việt và bảng màu riêng của nó (ngoại lệ của bất biến 5 và quy ước token màu); chỉ theo sáng/tối của desktop, EN/FR có dòng báo phần này chỉ có tiếng Việt. Dịch VI/EN/FR và chuyển màu sang `packages/theme` làm ở một US riêng | frontend khoảng 5.300 dòng, khoảng 270 dòng chữ tiếng Việt, 333 mã màu viết cứng; người dùng duyệt khi lập kế hoạch US-26 | Đã chốt |
| D-16 | Phát hành app desktop (US-27): tag riêng `desktop-v<phiên bản>` (phiên bản trùng ở `desktop/package.json`, `tauri.conf.json`, `Cargo.toml`; `-rc.N` là pre-release), workflow riêng trên Windows, Release dạng nháp (người duyệt thử rồi tự Publish); ký số tuỳ chọn bằng secret chứng chỉ `.pfx`, không có thì phát hành bản chưa ký kèm hướng dẫn SmartScreen | Tag của extension (`*.*.*`) và desktop không lẫn nhau; bộ cài khoảng 170 MB, nên thử trước khi công bố; chưa có chứng chỉ (D-09); người dùng duyệt khi lập kế hoạch US-27 | Đã chốt |
