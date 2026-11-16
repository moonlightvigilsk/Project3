---
description: Ghi lại trạng thái phiên làm việc để phiên sau (hoặc công cụ khác) tiếp tục không mất ngữ cảnh
---
# /handoff — Bàn giao phiên

Ghi đè `docs/agent/handoff.md` (tối đa 40 dòng, theo đúng mẫu trong file) với:
- **Mục tiêu** của phiên và US liên quan.
- **Trạng thái**: nhánh, commit cuối, cây làm việc có thay đổi chưa commit không (`git status`).
- **Đã xong** (kèm bằng chứng ngắn) và **dở dang**.
- **Bước tiếp theo**: một hành động cụ thể, đủ để người khác làm ngay.
- **Quyết định và giả định** đã đưa ra trong phiên (và đã thêm vào `docs/agent/decisions.md` chưa).
- **Điều cần người dùng quyết định**.
- **Lệnh để tiếp tục** (verify nào đã xanh, test nào đang đỏ).
Cuối cùng thêm vào `docs/agent/lessons.md` nếu phiên này có cạm bẫy đáng nhớ. Không commit nếu chưa được yêu cầu.
