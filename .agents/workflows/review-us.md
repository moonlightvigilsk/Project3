---
description: Review một US đã làm (chạy ở phiên MỚI): đối chiếu AC, rà lỗi, chạy cổng kiểm tra. Thêm "fix" để sửa luôn
argument-hint: "[US-XX] [fix]"
---

# /review-us — Review với con mắt mới

Tham số: `$ARGUMENTS`, dạng `US-XX`, `US-XX fix` (hoặc `US-XX --fix`, cùng nghĩa). Nếu chuỗi này hiện nguyên văn, lấy phần người dùng gõ sau tên lệnh.

Nhiệm vụ: kiểm tra một user story (US) đã code xong có làm **đủ** và **đúng** chưa. Mặc định **không sửa gì**; chỉ sửa khi tham số có `fix`. Bạn KHÔNG phải tác giả của đoạn code này; đừng giả định nó đúng.

Mọi đường dẫn tính từ gốc repo (thư mục chứa `AGENTS.md`, `docs/`, `extension/`, `backend/`).

## Bước 1: Xác định US cần review

- Tham số có `US-XX` thì dùng US đó.
- Không có thì lấy US cuối cùng được đánh dấu `✅ Đã xong` trong `docs/user-stories.md`. Nếu thay đổi chưa commit (`git status`) rõ ràng thuộc US kế tiếp chưa đánh dấu, hỏi lại người dùng trước khi chọn.
- Đọc `AGENTS.md` (bất biến, quy tắc), `docs/agent/lessons.md`, và toàn bộ mục của US: mô tả, AC, phần "Đã làm", danh sách file. Đọc thêm phần "Kiểm thử" ở cuối `docs/user-stories.md`.

## Bước 2: Gom thay đổi của US

- `git status --short` và `git diff HEAD` cho phần chưa commit, kể cả file mới chưa track (đọc trực tiếp).
- Đã commit trên nhánh riêng: `git log --oneline master..HEAD` và `git diff master...HEAD`. Đã vào `master`: tìm commit theo tên US hoặc theo file trong danh sách (`git log --oneline -20`) rồi `git show` từng commit.
- Đọc đầy đủ các file được nêu trong US và các file bị sửa. Không review chỉ dựa trên diff: cần xem cả đoạn code xung quanh chỗ gọi tới.

## Bước 3: Lập checklist và đối chiếu

Tách AC thành các mục nhỏ, mỗi mục kiểm tra được độc lập. Ví dụ "Ẩn khi bỏ chọn, cuộn trang hoặc nhấn Esc" là 3 mục. Thêm các mục chung:

- TypeScript strict, không có `any` thừa, không `@ts-ignore` mới.
- Bất biến trong `AGENTS.md` không bị chạm ngoài phạm vi US: key storage và cấu trúc dữ liệu lưu (đổi thì phải có migration, xem skill `storage-migration`), tên message, quyền và phím tắt trong manifest, đường dẫn và tên trường API `/api/...`, `ENABLE_AI`.
- Giao diện theo Figma (US-15): dùng token màu trong `packages/theme/theme.css` (extension và desktop dùng chung) và biến `--tc-*` trong `src/lib/theme.ts`, không mã màu cứng, màu mới có bản tối. Không gamification.
- Bàn phím: Tab/Shift+Tab chạy vòng trong thẻ, Esc đóng và trả focus về chỗ cũ, Enter chọn, nút chỉ có icon có `aria-label`.
- i18n đủ 3 ngôn ngữ VI/EN/FR trong `extension/src/lib/i18n.ts`: mọi chuỗi hiển thị mới đều có key, và key có ở cả 3 ngôn ngữ.
- Setting mới: có trong kiểu `Settings` (`extension/src/types/index.ts`), có giá trị mặc định, đọc được setting cũ chưa có trường mới, có UI trong options nếu AC yêu cầu.
- Permission mới (nếu cần) đã khai báo trong `extension/wxt.config.ts`, và `extension/PRIVACY.md` + `extension/store/listing.md` đã cập nhật (kể cả khi có dữ liệu mới gửi ra ngoài).
- Không thêm thư viện nặng (`package.json`); dependency mới đã được hỏi.
- Có unit test cho logic mới nếu AC yêu cầu hoặc logic thuần (parse, chuẩn hoá, migration...). Test thật sự kiểm tra AC, không chỉ chạy qua mã. Không có test bị xoá, skip hay nới lỏng assertion.
- Đúng vị trí file như US gợi ý (ví dụ tách ra `src/lib/...` thay vì nhồi vào `content.ts`).
- Phạm vi: không có thay đổi ngoài US (refactor tiện tay, format hàng loạt, đổi tên).
- `docs/user-stories.md` có phần "Đã làm"; `docs/agent/architecture.md` đã cập nhật nếu đổi message, storage key hay API.

Với từng mục, ghi trạng thái kèm bằng chứng `file:dòng`, test, hoặc thao tác đã chạy:
- ✅ Đạt
- ⚠️ Làm một phần hoặc có rủi ro
- ❌ Chưa làm hoặc sai
- ❔ Không kiểm chứng được (nêu lý do)

Không được đánh ✅ khi chưa tìm thấy code cụ thể làm việc đó.

## Bước 4: Rà soát lỗi

Đọc code mới như một reviewer khó tính. Ưu tiên lỗi gây hỏng chức năng, sau đó mới tới chất lượng code. Những chỗ hay lỗi trong repo này:

- **Hồi quy**: hành vi cũ có đổi không, số test có giảm không.
- **Content script**: listener (`mouseup`, `selectionchange`, `scroll`, `keydown`...) có được gỡ khi dọn dẹp không, có debounce không, có bị gắn trùng không. Element trong Shadow DOM (`createOverlayContainer`) có bị rò rỉ, đặt sai vị trí khi cuộn hoặc trong iframe không.
- **input/textarea/contenteditable**: lấy vùng chọn bằng `selectionStart/End` có đúng không, ánh xạ vị trí text có lệch không (mô hình text chung `extension/src/lib/editable-text.ts`). Có làm hỏng luồng kiểm tra ngữ pháp, gạch chân, Apply, popover lỗi sẵn có không.
- **Message background**: kiểu message có khai báo, có trả lời trong mọi nhánh (kể cả lỗi), xử lý bất đồng bộ đúng, không treo `sendResponse`. Gọi mạng (Wiktionary, backend) đi từ background hoặc side panel, không từ content script.
- **Mạng và cache**: timeout, lỗi mạng, 404/không tìm thấy, race khi tra liên tiếp (kết quả cũ đè kết quả mới), giới hạn cache (LRU) có thật sự giới hạn không, encode URL (`encodeURIComponent`) cho từ có dấu hoặc nháy.
- **Storage**: `storage.sync` và `storage.local` dùng đúng chỗ, giới hạn kích thước, migration dữ liệu cũ, ghi đè đồng thời.
- **An toàn**: `innerHTML` với dữ liệu từ trang/mạng, tải mã từ xa, secret trong code/log.
- **Unicode tiếng Pháp**: dấu (é, è, ç, œ), nháy cong `’` và nháy thẳng `'`, chữ hoa đầu câu, khoảng trắng không ngắt (U+00A0, U+202F).
- **UI**: trạng thái loading/lỗi/rỗng, Esc, click ra ngoài, z-index, trang có CSP chặt.
- **Firefox**: chức năng chỉ có ở Chrome (side panel, offscreen) có đường thay thế hoặc bị ẩn có điều kiện.
- Code chết, log debug còn sót, TODO bỏ dở, trùng lặp logic đã có sẵn ở chỗ khác.

Mỗi lỗi ghi: mức độ (Nghiêm trọng / Nên sửa / Nhỏ), `file:dòng`, tình huống cụ thể gây lỗi (đầu vào nào thì ra kết quả sai gì), cách sửa đề xuất. Chỉ báo lỗi đã kiểm chứng bằng cách đọc code hoặc chạy thử. Chỗ nghi ngờ mà chưa chắc thì ghi riêng vào mục "Cần kiểm tra thêm".

## Bước 5: Chạy cổng kiểm tra

Theo mức trong `docs/agent/testing.md`:

- Mặc định **L2**, chỉ test liên quan tới US này (file test mới hoặc bị sửa, và test của module mà US đụng tới):
  `node scripts/verify.mjs --scope extension --tests <đường dẫn,…>` (đường dẫn tính từ `extension/`, ví dụ `src/lib/selection`; code trong `packages/core` thì thêm `--scope core --tests <…>`, đường dẫn tính từ `packages/core/`, ví dụ `src/dictionary`). Thêm `--e2e-files <tên>` nếu US đổi UI trên trang, `--firefox` nếu đổi manifest hoặc API trình duyệt, `--scope backend` nếu đụng backend. Không chạy lại toàn bộ test của các US trước.
- **L3** (`node scripts/verify.mjs --scope all --e2e --firefox`) khi US này là US cuối của một epic (các US còn lại trong epic đều đã ✅) hoặc là refactor/di chuyển code.

Ghi lại kết quả thật của từng bước. Bước nào lỗi thì trích phần lỗi chính (log ở `.verify-logs/`), không tóm tắt chung chung là "có lỗi". SKIP không phải PASS.

## Bước 6: Báo cáo

Viết bằng tiếng Việt, theo thứ tự:

1. **Kết luận**: một câu, "Đạt", "Đạt nhưng cần sửa nhỏ" hoặc "Chưa đạt", kèm lý do chính.
2. **Checklist AC**: bảng gồm Mục | Trạng thái | Bằng chứng / ghi chú.
3. **Lỗi tìm thấy**: sắp từ Nghiêm trọng tới Nhỏ.
4. **Kết quả kiểm tra**: bảng KẾT QUẢ của `verify.mjs`, kèm số test pass/fail.
5. **Cần kiểm tra thủ công**: các bước người dùng nên tự thử trên Chrome (trang nào, thao tác gì), theo phần "Kiểm thử" của `docs/user-stories.md`.

## Khi có `fix`

Sau khi báo cáo, sửa các mục ❌/⚠️ và các lỗi Nghiêm trọng/Nên sửa. Lỗi Nhỏ chỉ sửa khi rõ ràng và ít rủi ro. Sửa bug thì viết test tái hiện (đỏ) trước nếu được. Sửa xong chạy lại Bước 5 (cùng mức như trên) và báo lại mục nào đã sửa, mục nào còn lại.

Sửa cần đụng bất biến, thêm dependency, hoặc đụng hơn 5 file thì DỪNG và hỏi trước.

Không commit: để thay đổi trong cây làm việc cho người dùng xem diff và tự commit. Không tự đổi dấu `✅ Đã xong` trong `docs/user-stories.md`; nếu US chưa được đánh dấu mà review đạt hết, đề xuất người dùng đánh dấu.
