---
description: Triển khai kế hoạch đã được duyệt theo từng lát nhỏ, có cổng kiểm tra sau mỗi lát
---
# /implement-us — Triển khai

Đầu vào: `$ARGUMENTS` (mã US). Điều kiện tiên quyết: đã có kế hoạch được người dùng duyệt trong phiên này. Chưa có thì chạy `/plan-us` trước.

1. Tạo nhánh `feat/us-XX-<tên ngắn>` từ `master` (cây làm việc phải sạch). Trước đó chạy `git log --oneline master..<nhánh hiện tại>`: nếu nhánh hiện tại có commit chưa vào `master`, hỏi người dùng nên tạo nhánh từ đâu. Chạy cổng kiểm tra baseline mức L1 cho các module sẽ đụng (refactor/di chuyển code: L3) và ghi lại số liệu thật.
2. Với mỗi lát trong kế hoạch:
   1. Thay đổi đúng phạm vi lát (không làm lẫn lát khác).
   2. Viết hoặc cập nhật test cho hành vi của lát.
   3. Chạy cổng kiểm tra mức L1 (xem `docs/agent/testing.md`). Đỏ thì sửa; không xóa hay nới lỏng test.
   4. Commit: `US-XX: <việc>`.
3. DỪNG và báo người dùng (đừng cố tiếp) khi: cùng một cổng đỏ sau 2 lần sửa; cần đụng bất biến hoặc file ngoài kế hoạch; phát hiện giả định sai; cần thêm dependency.
4. Hết các lát: chạy cổng kiểm tra mức L2, chỉ test liên quan (L3 nếu US là cuối epic hoặc là refactor/di chuyển code; xem `docs/agent/testing.md`). Cập nhật `docs/user-stories.md`: đánh dấu ✅ và thêm ghi chú "Đã làm" theo văn phong các US trước (làm gì, quyết định nào, cái gì cố ý không làm). Cập nhật `docs/agent/architecture.md` nếu đổi message, storage key hay API.
5. Báo cáo theo "Mẫu báo cáo cuối" trong AGENTS.md. Không push. Gợi ý người dùng mở phiên mới và chạy `/review-us`.
