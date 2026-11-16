---
name: storage-migration
description: Dùng khi thay đổi cấu trúc dữ liệu lưu ở storage.local / storage.sync / storage.session / SQLite của người dùng thật (thêm trường, đổi cấu trúc, đổi key, gộp dữ liệu). Quy trình migration không làm mất dữ liệu.
---
# Migration dữ liệu lưu

Người dùng cũ đang giữ dữ liệu thật (sổ từ, lịch sử luyện tập, cài đặt). Mất dữ liệu là lỗi nghiêm trọng nhất.

1. **Không đổi tên key đã phát hành.** Cần cấu trúc mới thì thêm trường có giá trị mặc định, hoặc tạo key mới kèm migration một chiều. Đọc `docs/agent/architecture.md` để biết key hiện có.
2. **Có số phiên bản** (`version`) trong bản ghi gốc. Migration chạy một lần, **idempotent** (chạy lại không gây hại), và chạy ở một nơi duy nhất (background).
3. **Giữ bản gốc cũ làm bản sao lưu** (như key `dictionary` cũ trong sync) cho tới khi có US nói rõ có thể bỏ.
4. **Chỉ một nơi ghi** (hiện là background, tuần tự theo lệnh) để nhiều tab không ghi đè nhau. Nơi khác đọc trực tiếp và ghi qua message.
5. **Fixture bắt buộc**: với mỗi định dạng đã từng phát hành, lưu một ảnh chụp dữ liệu mẫu và viết test chạy migration trên nó (dùng bộ nhớ giả), khẳng định: không mất bản ghi, trường mới có mặc định đúng, chạy hai lần cho kết quả như một lần.
6. **Test chốt danh sách key** được ghi ra storage, để không ai vô tình đổi tên key.
7. **Dữ liệu hỏng**: bản ghi sai định dạng thì bỏ qua kèm cảnh báo, không làm crash toàn bộ.
8. Cập nhật `docs/agent/architecture.md` (mục Storage) và, nếu dữ liệu đi ra ngoài máy, `extension/PRIVACY.md`.
