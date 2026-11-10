# CLAUDE.md – quy tắc làm việc trong repo

File này dành cho người và AI (Claude Code, Antigravity…) viết code trong repo. Giới thiệu dự án và cách chạy: [README.md](README.md). Lộ trình, user story (US) và tiêu chí nghiệm thu: [docs/user-stories.md](docs/user-stories.md).

## Quy tắc chung

- **README.md do người trong nhóm viết.** AI chỉ sửa README khi được yêu cầu rõ; ghi chú, báo cáo, kết quả do AI sinh ra thì để ở đây hoặc trong `docs/`, không đưa vào README.
- Không ghi số lượng test hay kết quả chạy test vào tài liệu (nhanh lỗi thời). Kết quả để trong mô tả commit/PR.
- Mỗi phiên làm một US. Làm xong thì đánh dấu `✅ Đã xong` và ghi phần "Đã làm" ngay dưới US đó trong `docs/user-stories.md`.
- Review US trong một phiên mới bằng `/review-us US-XX` (thêm `--fix` để sửa luôn).
- Nhánh chính là `master`. CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) chạy khi push và khi mở PR vào `master`.

## Cấu trúc

| Thư mục | Công nghệ | Ghi chú |
|---|---|---|
| `extension/` | WXT (MV3), React 19, TypeScript strict, Tailwind 4 | Sản phẩm chính của giai đoạn 1 |
| `backend/` | Python 3.14, FastAPI, spaCy `fr_core_news_md`, SQLAlchemy + SQLite | Quản lý bằng `uv` |
| `frontend/` | React 19, Vite, Tailwind | Web app đọc sách, sẽ nhúng vào app desktop (US-26) |
| `test/index.html` | | Trang thử thủ công, e2e cũng dùng |
| `docs/design/` | | Ảnh chụp và CSS xuất từ Figma |

## Extension

- Logic đặt trong `src/lib/<module>/` (`checker`, `suggestions`, `selection`, `dictionary`, `vocabulary`, `grammar`, `chat`…), không nhồi vào `src/entrypoints/content.ts` hay `background.ts`.
- **i18n**: mọi chuỗi hiển thị phải có key trong `src/lib/i18n.ts`, đủ 3 ngôn ngữ VI / EN / FR.
- **Giao diện**: theo Figma (US-15), nền trung tính, màu nhấn xanh. Chỉ dùng token màu trong `src/styles.css` (tên token cũ `parchment-*`, `ink-*` vẫn giữ nhưng giá trị đã đổi) và biến `--tc-*` trong `src/lib/theme.ts` cho phần chèn vào trang. Không viết mã màu cứng. Mọi màu mới phải có cả bản tối.
- Nguyên tắc UI: tối giản, lấy chữ làm trọng tâm, không gamification (không điểm, chuỗi ngày, huy hiệu), ưu tiên desktop, mọi thao tác chính dùng được bằng bàn phím (Tab / Esc / Enter, phím tắt khai báo ở `src/lib/commands.ts`).
- Setting mới: thêm vào kiểu `Settings` (`src/types/index.ts`) kèm giá trị mặc định, đọc được dữ liệu cũ chưa có trường đó.
- Permission mới khai báo trong `wxt.config.ts`.
- Không thêm thư viện nặng.
- AI đang tắt mặc định: `ENABLE_AI = false` trong `src/lib/config.ts`. Tính năng mới phải chạy được khi AI tắt.

## Backend

- Cài và chạy bằng `uv` (`uv sync`, `uv run …`). Thêm thư viện bằng `uv add`, commit cả `uv.lock`. CI dùng `uv sync --locked`.
- Mặc định `LLM_PROVIDER=mock`. Test không được gọi mạng hay cần API key.
- Catalog ngữ pháp: `backend/grammar/<mã ngôn ngữ>/*.yaml`. Ngôn ngữ mới: kế thừa `BaseLanguageEngine`, đăng ký qua `get_language_registry()`.
- Nếu đổi cách khởi động backend, sửa cả `BACKEND_START_COMMAND` trong `extension/src/lib/grammar/types.ts` (lệnh hiện cho người dùng khi backend chưa chạy).

## Kiểm thử

Mỗi US chỉ chạy test liên quan:

```bash
cd extension
npx tsc --noEmit
npx vitest run <file hoặc thư mục test liên quan>
npx wxt build
node e2e/run.mjs <tên file e2e>     # cần build trước
```

Xong cả một epic thì chạy toàn bộ: `npm test`, `npm run e2e` trong `extension/`; `uv run pytest` trong `backend/` nếu có đụng backend; `npm test && npm run build` trong `frontend/` nếu có đụng frontend.

Máy dùng mạng công ty kiểm tra HTTPS: thêm `--system-certs` cho `uv sync` (lỗi `invalid peer certificate: UnknownIssuer`).
