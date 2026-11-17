---
name: wxt-extension
description: Dùng khi thêm hoặc sửa tính năng của extension WXT (message mới giữa content/background/sidepanel, UI chèn vào trang, quyền mới, phím tắt, parity Firefox, i18n, chế độ tối).
---
# Làm việc với extension (WXT, MV3)

**Thêm một message mới**
1. Khai báo kiểu message ở một chỗ chung; thêm handler ở `background.ts`; luôn trả về `{ success, ... }` hoặc lỗi có cấu trúc, không im lặng nuốt lỗi.
2. Mọi lời gọi mạng (Wiktionary, backend) đi từ background hoặc side panel, KHÔNG gọi trực tiếp từ content script (tránh mixed content và chặn truy cập mạng nội bộ khi gọi `localhost` từ trang HTTPS).
3. Service worker có thể bị tắt giữa chừng: có timeout, và content script xử lý "message port closed" bằng một lần thử lại.

**UI chèn vào trang**
- Nằm trong Shadow DOM sẵn có; màu lấy từ biến `--tc-*` (đã có bản tối); không `innerHTML` với dữ liệu từ trang/mạng.
- Bàn phím: Tab/Shift+Tab chạy vòng trong thẻ, Esc đóng và trả focus về chỗ cũ, nút chỉ có icon phải có `aria-label`. Phím gõ trong ô nhập không được lọt ra phím tắt của trang.

**i18n và giao diện**
- Mọi chuỗi mới thêm đủ VI/EN/FR trong `src/lib/i18n.ts`. Chỉ dùng token màu trong `packages/theme/theme.css`. Không gamification.

**Quyền và quyền riêng tư**
- Không thêm permission nếu chưa thật sự cần; mỗi quyền mới phải có lý do trong `extension/store/listing.md`. Dữ liệu mới gửi ra ngoài thì cập nhật `extension/PRIVACY.md`.
- Chrome chỉ nhận tối đa 4 phím tắt gợi ý; tránh tổ hợp trùng phím của trình duyệt.

**Firefox**
- Chức năng chỉ có ở Chrome (side panel, offscreen) phải có đường thay thế hoặc bị ẩn có điều kiện. Luôn chạy `npm run build:firefox` sau khi đổi manifest hoặc API trình duyệt.

**Kiểm tra**
- Thêm hoặc cập nhật e2e (`extension/e2e/*.e2e.mjs`) cho luồng người dùng; chạy riêng file đó bằng `node scripts/verify.mjs --scope extension --tests <…> --e2e-files <tên>` (toàn bộ e2e chỉ khi xong epic, xem `docs/agent/testing.md`).
