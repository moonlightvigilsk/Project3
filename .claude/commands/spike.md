---
description: Thí nghiệm có giới hạn thời gian để trả lời một câu hỏi kỹ thuật bằng số đo (không đụng mã sản phẩm)
---
# /spike — Thí nghiệm kỹ thuật

Đầu vào: `$ARGUMENTS` (câu hỏi cần trả lời, giới hạn thời gian, tiêu chí thành công).

1. Nhắc lại: **câu hỏi**, **giới hạn thời gian**, **số đo cần thu** (dung lượng, RAM, thời gian, tỉ lệ khớp…). Thiếu thì hỏi tối đa một câu.
2. Làm trong `spikes/<tên>/` (nhánh riêng, không sửa `extension/`, `backend/`, `frontend/`, `packages/`). Mã ném đi: ưu tiên nhanh và đo được, không cần đẹp.
3. Đo thật và ghi bảng số liệu kèm cách tái hiện (lệnh, phiên bản công cụ, cấu hình máy).
4. Viết kết luận 5–10 dòng: trả lời câu hỏi, các rủi ro phát hiện, đề xuất bước tiếp theo. Thêm một mục nháp vào `docs/agent/decisions.md` (trạng thái "đề xuất").
5. Hết giờ mà chưa có câu trả lời: nói rõ chưa trả lời được, vì sao, cần gì thêm. Không kéo dài âm thầm.
