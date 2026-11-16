---
description: Lập kế hoạch cho một user story hoặc yêu cầu, rồi DỪNG chờ duyệt (chưa viết code)
---
# /plan-us — Lập kế hoạch

Đầu vào: `$ARGUMENTS` (mã US hoặc mô tả; nếu chuỗi này hiện nguyên văn, lấy phần người dùng gõ sau tên lệnh).

1. Đọc `AGENTS.md`, `docs/agent/architecture.md`, `docs/agent/lessons.md`, rồi mục US tương ứng trong `docs/user-stories.md` (kèm ghi chú "Đã làm" của các US liên quan). Đọc code mà US sẽ đụng tới.
2. Chạy `git status`. Cây làm việc bẩn thì báo và dừng.
3. Viết kế hoạch gồm đúng các mục sau:
   - **Hiểu yêu cầu**: 1–3 câu, bằng lời của bạn.
   - **Giả định**: đánh số; giả định nào có thể sai thì nêu hậu quả.
   - **Câu hỏi chặn**: chỉ những câu thật sự cần trả lời trước khi làm. Không có thì ghi "không".
   - **Các lát**: bảng Lát | Việc | File chính | Test | Commit. Mỗi lát phải chạy được độc lập.
   - **Bất biến bị chạm**: đối chiếu danh sách trong AGENTS.md và nêu cách bảo vệ.
   - **Cổng kiểm tra**: mức L1–L4 trong `docs/agent/testing.md`.
   - **Ngoài phạm vi**: những thứ dễ bị tưởng nhầm là thuộc US.
   - **Rủi ro và cách phát hiện sớm**: có điểm kỹ thuật chưa chắc thì đề xuất `/spike` trước.
4. DỪNG. Không sửa file nào (kể cả tài liệu) cho tới khi người dùng trả lời "OK" hoặc chỉnh kế hoạch.
