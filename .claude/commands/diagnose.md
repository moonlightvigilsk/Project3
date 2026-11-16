---
description: Chẩn đoán lỗi theo bằng chứng: tái hiện, đo, kiểm chứng giả thuyết, rồi mới sửa
---
# /diagnose — Chẩn đoán lỗi

Đầu vào: `$ARGUMENTS` (triệu chứng; kèm cách tái hiện và kết quả mong đợi nếu có). Thiếu cách tái hiện thì hỏi đúng một câu để có nó.

1. **Tái hiện** lỗi bằng cách chạy thật (test, trang `test/index.html`, e2e, hoặc lệnh). Không tái hiện được thì dừng và báo, đừng đoán.
2. **Thu bằng chứng**: log, thông báo lỗi nguyên văn, ảnh chụp màn hình, giá trị trung gian. Dán nguyên văn, không diễn giải.
3. **Giả thuyết**: liệt kê, xếp theo khả năng. Mỗi giả thuyết nêu một thí nghiệm nhỏ có thể bác bỏ nó.
4. **Kiểm chứng** từng giả thuyết bằng thí nghiệm (thêm log tạm, test nhỏ, đổi một biến). Gắn nhãn `[ĐÃ XÁC NHẬN]` hoặc `[ĐÃ BÁC BỎ]`. Gỡ log tạm sau khi xong.
5. **Báo cáo chẩn đoán** (nguyên nhân gốc, bằng chứng, cách sửa đề xuất) và DỪNG nếu cách sửa đụng hơn 5 file hoặc bất biến (cùng ngưỡng với `AGENTS.md`).
6. Nếu được phép sửa: viết test tái hiện (đỏ) trước, sửa tối thiểu, test xanh, chạy cổng kiểm tra L2, một commit `fix: …`.
Không "sửa mò" nhiều chỗ cùng lúc. Một lần một thay đổi.
