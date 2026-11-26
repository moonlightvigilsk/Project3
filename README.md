# Project3 – Học ngữ pháp tiếng Pháp qua ngữ cảnh

Công cụ giúp người học tiếp thu ngữ pháp tiếng Pháp từ chính văn bản họ chọn đọc (trang web, PDF, EPUB): nhận ra cấu trúc trong câu, xem giải thích, tự đặt câu và nhận phản hồi sửa lỗi.

```
Đọc văn bản → nhận ra cấu trúc → xem giải thích + ví dụ → tự đặt câu → AI chấm, sửa → đọc tiếp
```

Lộ trình chi tiết và trạng thái từng user story: [docs/user-stories.md](docs/user-stories.md).

## Thành phần

| Thư mục | Nội dung | Trạng thái |
|---|---|---|
| [extension/](extension/) | **TextChecker** – extension Chrome/Edge/Brave/Firefox (WXT, React 19, TypeScript, Tailwind 4): tra từ Wiktionary, sổ từ vựng, phân tích ngữ pháp câu, thẻ ngữ pháp, luyện đặt câu, kiểm tra chính tả trong ô nhập, side panel trợ lý. | Giai đoạn 1 – xong US-01 → US-19 |
| [backend/](backend/) | API FastAPI + spaCy (`fr_core_news_md`) + SQLite: catalog ngữ pháp, phân tích câu, chấm bài luyện tập, đọc PDF/EPUB/TXT, sổ từ vựng. LLM: `mock` (mặc định, offline), OpenAI, Gemini, Ollama. | Dùng chung cho extension và web app |
| [desktop/](desktop/) | **TextChecker cho Windows** – app Tauri 2 (React 19, TypeScript, Tailwind 4): kiểm tra đoạn văn dán vào, tra từ Wiktionary, sổ từ vựng, cài đặt. Bộ cài `.msi` và `.exe`. | Giai đoạn 2 – khung app (US-21) |
| [packages/core/](packages/core/) | `@project3/core` – logic TypeScript dùng chung, không phụ thuộc trình duyệt: sổ từ vựng, tra từ Wiktionary, gợi ý sửa lỗi, tách câu, client backend ngữ pháp, bookmarks, lịch sử luyện tập. Storage và mạng đi qua interface, mỗi app tự cài đặt. | Dùng chung cho extension và app desktop (US-20) |
| [packages/theme/](packages/theme/) | `@project3/theme` – token màu, chế độ tối và style nền (CSS), dùng chung cho extension và app desktop. | US-21 |
| [frontend/](frontend/) | Web app đọc sách (React 19, Vite): Reader từng câu, giải thích ngữ pháp, luyện viết, Notebook. | Sẽ nhúng vào app desktop (US-26) |
| [test/](test/) | Trang thử nghiệm thủ công cho extension (`test/index.html`). | |
| [docs/](docs/) | User stories, thiết kế Figma (`docs/design/`). | |

## Yêu cầu

- Node.js 22.12+ hoặc 24 (vitest 5 cần `^22.12 || ^24 || >=26`, không chạy trên Node 20)
- Python 3.11 – 3.14 và [uv](https://docs.astral.sh/uv/getting-started/installation/)
- Chrome, Edge, Brave hoặc Firefox
- App desktop: Rust và Visual Studio Build Tools 2022 (C++), xem [desktop/README.md](desktop/README.md)

## Chạy nhanh

### 1. Backend (cổng 8000)

```bash
cd backend
uv sync                  # tạo .venv, cài cả model spaCy fr_core_news_md
cp .env.example .env     # mặc định LLM_PROVIDER=mock, không cần API key
uv run uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

Đổi LLM trong `.env`:

| `LLM_PROVIDER` | Biến cần đặt |
|---|---|
| `mock` | – |
| `openai` (hoặc API tương thích: Groq, DeepSeek, OpenRouter) | `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` |
| `gemini` | `GEMINI_API_KEY`, `GEMINI_MODEL` |
| `ollama` | `OLLAMA_BASE_URL`, `OLLAMA_MODEL` |

Hoặc chạy bằng Docker (không cần cài Python, `uv`):

```bash
docker build -t project3-backend backend
docker run -p 8000:8000 -v project3-data:/app/data project3-backend
```

Volume `/app/data` giữ database SQLite, file tải lên và cache. Đổi LLM bằng `-e LLM_PROVIDER=gemini -e GEMINI_API_KEY=...`.

### 2. Extension

```bash
npm install              # ở gốc repo: cài extension, desktop và packages/* (npm workspaces)
cd extension
npm run dev              # mở trình duyệt với extension, hot reload
```

`npm run dev` tự tìm Chrome/Chromium/Brave/Edge; muốn chọn trình duyệt cụ thể thì đặt `CHROME_PATH`.

Cài bản build thủ công: `npm run build`, mở `chrome://extensions`, bật Developer mode, **Load unpacked** → chọn `extension/.output/chrome-mv3`. Firefox: `npm run build:firefox`.

Phân tích ngữ pháp, thẻ ngữ pháp và luyện tập cần backend đang chạy; địa chỉ backend chỉnh trong Settings của extension (mặc định `http://127.0.0.1:8000`).

Phím tắt mặc định: `Alt+Shift+D` tra từ, `Alt+Shift+G` kiểm tra / phân tích ngữ pháp, `Alt+Shift+K` mở trợ lý, `Alt+Shift+V` mở sổ từ. Chi tiết: [extension/README.md](extension/README.md).

### 3. App desktop (Windows)

```bash
cd desktop
npm run tauri dev        # mở cửa sổ app; giao diện tự nạp lại khi sửa code
npm run tauri build      # bộ cài .msi và .exe trong desktop/src-tauri/target/release/bundle/
```

Phím tắt trong app: `Ctrl+1…4` chuyển tab, `Ctrl+Enter` kiểm tra văn bản. Dữ liệu lưu ở `%APPDATA%\com.textchecker.desktop\`, tách riêng dữ liệu của extension.

### 4. Web app (cổng 5173, tuỳ chọn)

```bash
cd frontend
npm install
npm run dev
```

Phím tắt trong Reader: `j`/`k` chuyển câu, `e` giải thích, `p` luyện viết, `Ctrl+Enter` nộp bài, `Esc` bỏ chọn.

## Kiểm thử

```bash
npm install                                    # ở gốc repo, một lần
cd extension     && npx tsc --noEmit && npm test && npm run e2e
cd packages/core && npm run typecheck && npm test
cd desktop       && npm run typecheck && npm test && npx vite build
cd backend       && uv run pytest
cd frontend      && npm test && npm run build
```

Hoặc chạy tất cả bằng một lệnh: `node scripts/verify.mjs --scope all --e2e --firefox` (chi tiết: [docs/agent/testing.md](docs/agent/testing.md)).

Quy ước: mỗi user story chỉ chạy test liên quan; hết một epic thì chạy toàn bộ (xem mục *Kiểm thử* trong [docs/user-stories.md](docs/user-stories.md)).

## CI / Release

- [.github/workflows/ci.yml](.github/workflows/ci.yml) (push và PR vào `master`): `npm ci` ở gốc repo; extension (type check, build Chrome + Firefox, tải bản build lên làm artifact, unit test, e2e); `packages/core` (type check không có kiểu DOM, unit test); desktop (type check, unit test, build giao diện; chưa build Rust); backend (`uv sync --locked`, `pytest`); build image Docker và kiểm tra `/api/health`.
- [.github/workflows/release.yml](.github/workflows/release.yml): đẩy tag trùng `version` trong `extension/package.json` (vd. `v1.0.1`) → chạy test (cả `packages/core`), build zip, tạo GitHub Release. Zip mã nguồn cho Firefox lấy từ gốc repo, gồm `extension/` và `packages/` (core, theme); người duyệt build lại bằng `npm ci && npm run build:firefox -w extension`.
- [.github/workflows/desktop-release.yml](.github/workflows/desktop-release.yml) (US-27): đẩy tag `desktop-v<phiên bản>` → runner Windows chạy test, build `backend.exe` và bộ cài `.msi`/`-setup.exe` (`tauri-action`), tạo Release nháp; ký số nếu repo có secret chứng chỉ. Cách làm: [desktop/README.md](desktop/README.md) mục "Phát hành".

## Thêm ngôn ngữ mới (backend)

Kế thừa `BaseLanguageEngine` (`backend/app/services/language_engine/base.py`), đăng ký vào `get_language_registry()` (`registry.py`), thêm catalog ngữ pháp vào `backend/grammar/<mã ngôn ngữ>/`.

## Việc cần làm

- [x] Image Docker cho backend (`backend/Dockerfile`), CI build và kiểm tra `/api/health`.
- [ ] Đẩy image lên registry (GHCR) khi merge vào `master`.
- [ ] Giai đoạn 2: app Windows bằng Tauri 2 (US-20 → US-27; đã xong US-20, US-21).

## Giấy phép

Extension: MIT, xem [extension/LICENSE](extension/LICENSE). Chính sách quyền riêng tư: [extension/PRIVACY.md](extension/PRIVACY.md).
