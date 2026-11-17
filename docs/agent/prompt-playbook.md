# Sổ tay prompt (dành cho bạn, không phải cho agent)

## 1. Mô hình ba tầng
| Tầng | Ở đâu | Nạp khi nào | Chứa gì |
|---|---|---|---|
| Luôn bật | `AGENTS.md` | Mọi phiên | Bất biến, quy trình, quy tắc bằng chứng/phạm vi/git/test |
| Theo nhu cầu | `.agents/workflows/` (gõ `/tên`) và `.agents/skills/` (agent tự chọn) | Khi gọi hoặc khi khớp mô tả | Quy trình lặp lại; kiến thức chuyên biệt |
| Prompt của bạn | Ô chat | Một lần | CHỈ phần khác biệt của việc này: mục tiêu, phạm vi, điều agent không thể tự biết |

Nguyên tắc: thứ gì lặp lại ở mọi prompt thì chuyển vào tầng trên. Prompt càng ngắn càng tốt, miễn là đủ mục tiêu, phạm vi và tiêu chí xong.

Nguồn duy nhất là `AGENTS.md` và `.agents/`. `CLAUDE.md` chỉ nhúng `AGENTS.md` (`@AGENTS.md`) và thêm vài dòng riêng của Claude Code; `.claude/commands/` và `.claude/skills/` là bản sao do `node scripts/sync-agent-files.mjs` tạo ra, đừng sửa tay.

### Vòng làm việc hằng ngày
```
/new-us <ý tưởng>      (nếu chưa có US)
/plan-us US-XX         đọc kế hoạch, chỉnh, trả lời "OK"
/implement-us US-XX    agent làm từng lát, tự chạy cổng kiểm tra
(phiên mới)  /review-us US-XX    xem báo cáo, rồi /review-us US-XX fix nếu cần
/handoff               khi nghỉ giữa chừng hoặc phiên quá dài
```
Có bug: `/diagnose`. Có điều chưa chắc về kỹ thuật: `/spike`.

### Bảo trì (làm đều thì bộ quy tắc mới có giá trị)
- Sau mỗi US: `docs/agent/architecture.md` cập nhật nếu đổi message/storage/API.
- Quyết định mới: thêm một dòng vào `docs/agent/decisions.md`.
- Agent mắc lỗi đáng nhớ: một đến ba dòng vào `docs/agent/lessons.md`.
- Sửa workflow/skill trong `.agents/` xong: chạy `node scripts/sync-agent-files.mjs` (hoặc `--check` để xem chỗ lệch).
- Mỗi tháng: đọc lại `AGENTS.md`, bỏ quy tắc không còn đúng hoặc không còn cần. File ngắn thì agent tuân thủ tốt hơn.

## 2. Công thức prompt tự do
```
MỤC TIÊU: <1 câu; kết quả nhìn thấy được>
NGỮ CẢNH: <US/file liên quan; điều agent không tự đọc được từ code>
PHẠM VI: làm <A, B>. KHÔNG làm <C, D>.
RÀNG BUỘC: <ngoài AGENTS.md, ví dụ "không thêm dependency">
XONG KHI: <AC kiểm chứng được; lệnh verify nào phải xanh>
DỪNG VÀ HỎI NẾU: <điều kiện>
```
Ví dụ:
```
MỤC TIÊU: Nút "Thêm ví dụ" trong thẻ ngữ pháp lấy thêm 3 câu mỗi lần bấm.
NGỮ CẢNH: US-18, packages/core/src/grammar/rule.ts. Dữ liệu từ catalog, chưa dùng AI.
PHẠM VI: làm logic và UI nút. KHÔNG làm tạo ví dụ bằng AI.
XONG KHI: có test cho logic lấy ví dụ; verify --scope extension xanh.
DỪNG VÀ HỎI NẾU: cần đổi tên trường trong API backend.
```

## 3. Prompt mẫu cho từng tình huống
**Bắt đầu một US**
```
/plan-us US-21
```
Đọc kế hoạch, chỉnh nếu cần, rồi trả lời "OK" và gõ `/implement-us US-21`.

**Có bug**
```
/diagnose Bôi đen "l'ami" thì thẻ tra từ báo không tìm thấy.
Tái hiện: mở test/index.html, bôi đen l'ami, nhấn Alt+Shift+D.
Mong đợi: thẻ hiện lemma "ami".
```

**Review (mở phiên MỚI, tốt nhất bằng công cụ hoặc model khác với lúc viết code)**
```
/review-us US-21
```
Thêm `fix` ở cuối (hoặc `--fix`) để sửa luôn. Bản sửa không được commit: xem diff rồi tự commit.

**Câu hỏi kỹ thuật chưa chắc (làm trước khi cam kết)**
```
/spike Đo gói PyInstaller của backend với fr_core_news_md: dung lượng, RAM, thời gian khởi động lạnh. Giới hạn 2 giờ. Thành công khi có bảng số đo và kết luận onefile hay onedir.
```

**Có ý tưởng chưa thành US**
```
/new-us Cho phép xuất các câu luyện tập sai thành file để tự ôn.
```

**Sau khi nghỉ hoặc đổi phiên**
```
Đọc docs/agent/handoff.md rồi tiếp tục bước tiếp theo. Báo lại bạn hiểu trạng thái thế nào trước khi sửa gì.
```

**Agent đi sai hướng**
```
Dừng lại, đừng sửa thêm gì. Tóm tắt: bạn đang cố làm gì, vì sao, đã đổi những file nào, và điều gì không như dự kiến. Sau đó chờ tôi.
```
Nếu đã lệch nhiều: `git stash` hoặc quay về tag/commit trước, rồi chia nhỏ việc.

**Agent khẳng định điều nghe quá chắc**
```
Cho tôi bằng chứng: lệnh đã chạy và kết quả nguyên văn, hoặc URL tài liệu chính thức. Nếu chưa kiểm chứng thì ghi [SUY LUẬN].
```

## 4. Vệ sinh phiên làm việc
- Một phiên = một US (hoặc một lát lớn). Trộn refactor với tính năng là nguồn lỗi khó truy vết.
- Việc đụng hơn 5 file, đụng bất biến hoặc vùng mới: luôn `/plan-us` trước (cùng ngưỡng với `AGENTS.md`). Việc nhỏ (sửa chữ, đổi màu): bỏ qua kế hoạch.
- Phiên dài thì chất lượng thường giảm (agent quên ràng buộc). Dấu hiệu: lặp lại lỗi cũ, bỏ qua quy tắc. Khi đó `/handoff` rồi mở phiên mới.
- Bắt đầu với cây git sạch; commit thường xuyên; trước thay đổi lớn gắn tag `pre-...`.
- Đưa đường dẫn file, đừng dán cả file vào prompt. Dán nguyên văn lỗi, đừng tóm tắt lại.
- Viết vào prompt hoặc tài liệu những thứ agent không thể tự biết (quyết định kinh doanh, lý do chọn, ràng buộc người dùng); đừng viết lại những gì nó đọc được từ code.
- Review ở phiên mới, tốt nhất bằng công cụ khác (ví dụ viết bằng Antigravity, review bằng Claude Code hoặc ngược lại).

## 5. Lỗi thường gặp
- "Sửa lỗi giúp tôi" mà không có cách tái hiện.
- Một prompt chứa nhiều việc không liên quan.
- Cho agent tự quyết phiên bản/model/API dựa trên trí nhớ.
- Tin "đã xong" mà không xem kết quả cổng kiểm tra.
- Chấp nhận báo cáo "chắc chắn 100%" khi chưa ai chạy gì.
- Dán lại cả AGENTS.md vào prompt (đã được nạp sẵn).
- Để agent tự chạy mọi lệnh terminal không giới hạn.
- Quyết định xong mà không ghi vào `decisions.md`, vài tuần sau mâu thuẫn.

## 6. Những thứ dễ bị bỏ sót
1. **Cổng kiểm tra một lệnh** (`scripts/verify.mjs`): agent và bạn dùng cùng một thước đo, và biết rõ cái gì SKIP.
2. **Baseline trước thay đổi lớn**: không có số đo trước thì không biết đã làm hỏng gì.
3. **Test khóa hành vi (golden corpus)** trước khi đổi engine hoặc refactor: ví dụ vài trăm câu tiếng Pháp có nhãn đúng, so engine Python với engine TS.
4. **Spike trước khi cam kết** với thứ chưa chắc (đóng gói Python, bắt vùng chọn qua clipboard).
5. **Nhật ký quyết định** và **nhật ký bài học**: agent mới không lặp lại sai lầm cũ.
6. **Fixture dữ liệu thật** cho mọi migration: người dùng cũ không được mất sổ từ.
7. **Đồng bộ PRIVACY.md và listing.md** mỗi khi thêm quyền hoặc dữ liệu gửi ra ngoài; Web Store sẽ hỏi.
8. **Windows**: CRLF/LF. Cân nhắc thêm `.gitattributes` với `* text=auto eol=lf` (commit riêng, vì sẽ chuẩn hóa lại toàn repo).
9. **Secret**: `.env` trong `.gitignore`; cân nhắc quét secret trước khi commit (ví dụ gitleaks).
10. **Giới hạn chi phí/vòng lặp**: đặt điều kiện dừng (cổng đỏ hai lần thì dừng), tránh agent loay hoay đốt quota.
11. **Không để `.agents/` trong `.gitignore`**: Antigravity cần nó để nhận rules/skills/workflows. Muốn giữ cục bộ thì thêm vào `.git/info/exclude`.

## 7. Cài đặt công cụ (tên mục có thể khác theo phiên bản)
- Antigravity: với việc rủi ro hoặc lớn, dùng chế độ có bước lập kế hoạch/duyệt trước. Đừng bật "tự chạy mọi lệnh terminal". Nếu có danh sách cho phép/chặn lệnh: chặn `git push`, `git reset --hard`, `git clean`, `rm -rf`, và mọi lệnh publish.
- Kiểm tra trong màn hình Customizations/Rules rằng `AGENTS.md`, workflows và skills đã được nhận; hỏi thử agent "liệt kê quy tắc và workflow bạn đang thấy".
- Claude Code: `CLAUDE.md` nhúng `AGENTS.md`; workflow và skill được chép sang `.claude/` bằng `node scripts/sync-agent-files.mjs` (chạy lại mỗi khi sửa `.agents/`). Kiểm tra bằng `/memory` (thấy `AGENTS.md`) và gõ `/` (thấy `/plan-us`…).
- Antigravity, theo tài liệu chính thức (đọc ngày 2026-11-16):
  - Rules: đọc `AGENTS.md` (hoặc `GEMINI.md`) ở gốc repo, không có frontmatter; giới hạn 24 KB mỗi file, tổng 20.000 token. Không đọc `CLAUDE.md`. Nguồn: https://antigravity.google/docs/rules.md
  - Skills: `.agents/skills/<tên>/SKILL.md`, bắt buộc `description`; `.agent/skills` (số ít) vẫn nhận nhưng là cách cũ. Nguồn: https://antigravity.google/docs/skills.md
  - Workflows: trang tài liệu chính thức không mở được (404), nên CHƯA kiểm chứng thư mục `.agents/workflows/`. Vài hướng dẫn bên ngoài ghi `.agent/workflows/` (số ít). Thử trong Antigravity: gõ `/` xem có `/plan-us` không. Nếu không có, đổi tên thư mục thành `.agent/workflows/` và sửa `scripts/sync-agent-files.mjs` cho khớp.
  - Không tạo `GEMINI.md` nếu không cần: Antigravity ưu tiên nó hơn `AGENTS.md`, hai file dễ lệch nhau.
