---
name: safe-refactor
description: Dùng khi di chuyển, tách hoặc đổi cấu trúc code mà KHÔNG đổi hành vi (ví dụ tách packages/core, đổi tên module, chuyển file). Đưa ra quy trình baseline, di chuyển từng lát nhỏ và kiểm tra hồi quy.
---
# Refactor an toàn

Mục tiêu: cấu trúc đổi, hành vi giữ nguyên. Mọi thay đổi hành vi là lỗi, kể cả "cải thiện" tiện tay.

1. **Baseline trước khi sửa**: chạy cổng kiểm tra đầy đủ, ghi số test, kích thước bundle/zip, và bản sao `manifest.json` đã build. Gắn tag `pre-<tên>`. Số liệu nào chưa chạy được thì ghi rõ.
2. **Kiểm kê và phân loại** từng file: THUẦN (chuyển thẳng) / CẦN CỔNG (logic thuần nhưng gọi API môi trường, phải tách interface) / Ở LẠI (phụ thuộc DOM hoặc trình duyệt). Lập đồ thị import và đi từ lá vào trong.
3. **Characterization test**: nơi chưa có test mà sắp bị chuyển, viết test khóa hành vi hiện tại trước khi chuyển.
4. **Di chuyển từng lát nhỏ**: một nhóm module một commit, dùng `git mv` để giữ lịch sử, sửa import trực tiếp (không để file shim tồn tại lâu). Sau mỗi lát chạy toàn bộ cổng kiểm tra.
5. **Bắt sót**: `tsc` và grep tên cũ/đường dẫn cũ (kể cả trong `vi.mock`, tài liệu, workflow CI, cấu hình zip).
6. **So sánh với baseline**: số test không giảm; manifest build ra giống hệt; bundle/zip lệch quá 5% thì dừng và giải thích.
7. Phát hiện lỗi hay điều đáng cải thiện giữa chừng: ghi lại ở "Phát hiện thêm", không sửa trong cùng refactor.
