# Mẫu user story

```
### US-XX: <Tên ngắn> ⬜
Là <vai trò>, tôi muốn <việc> để <lý do>.
- **Bối cảnh**: vì sao cần, liên quan US nào.
- **AC** (mỗi dòng kiểm chứng được bằng test hoặc thao tác cụ thể):
  1. ...
  2. ...
- **Ngoài phạm vi**: ...
- **Phụ thuộc**: US-.. / dữ liệu / dịch vụ
- **Bất biến liên quan**: key storage, message, API, quyền, i18n...
- **File dự kiến**: ...
- **Kiểm thử**: unit ... / e2e ... / thủ công ...
- **Rủi ro, điểm chưa chắc**: ... (có điểm chưa chắc thì cần /spike trước)
- **Cổng kiểm tra**: L1 / L2 / L3
- **Quyền riêng tư và store**: có quyền mới hoặc dữ liệu mới gửi ra ngoài không?
```

## US tốt trông như thế nào
- AC đo được: thay "nhanh", "đẹp", "mượt" bằng con số hoặc hành vi ("hiện trong ≤ 1,5s", "Esc đóng và focus về ô cũ").
- Không quá 7 AC. Nhiều hơn thì tách.
- Làm xong trong một phiên làm việc. Cần nhiều phiên thì chia thành lát và ghi rõ.
- Có mục "Ngoài phạm vi": đây là mục chống agent làm lan man hiệu quả nhất.
- Ghi sẵn file chính và test để agent không phải đoán.
