---
description: Biến một ý tưởng thô thành user story đúng mẫu (AC kiểm chứng được) và thêm vào docs/user-stories.md
---
# /new-us — Viết user story mới

Đầu vào: `$ARGUMENTS` (ý tưởng thô).

1. Đọc `docs/agent/us-template.md`, các US gần nhất và `docs/agent/decisions.md` để khớp văn phong và không mâu thuẫn quyết định đã chốt.
2. Hỏi tối đa 5 câu, gộp trong một lượt, chỉ những câu quyết định phạm vi: ai dùng, khi nào, thành công trông như thế nào, cái gì cố ý không làm, có phụ thuộc gì chưa có.
3. Viết US đúng mẫu. Mỗi AC phải kiểm chứng được bằng test hoặc thao tác cụ thể (thay tính từ như "nhanh", "đẹp" bằng con số hoặc hành vi). US quá lớn (hơn 7 AC, hoặc không làm nổi trong một phiên) thì đề xuất tách.
4. Đưa bản nháp cho người dùng xem. Chỉ sau khi được đồng ý mới ghi vào đúng epic trong `docs/user-stories.md`, đánh dấu ⬜.
