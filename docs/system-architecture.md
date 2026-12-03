# System Architecture — Project3 (TextChecker)

Tài liệu hợp nhất kiến trúc hệ thống, các thành phần chính, design pattern / architectural style, và các quyết định thiết kế (trade-offs) của **Project3** — công cụ học ngữ pháp tiếng Pháp qua ngữ cảnh.

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        EXT["Browser Extension (WXT / MV3)\ncontent.ts · background.ts · popup · options · sidepanel · offscreen"]
        DESK["Windows Desktop App (Tauri 2)\nReact UI (Main + Popup) + Rust OS Bridge"]
        FE["Reading Web App (frontend/)\nVite + React (Standalone or Embedded Iframe)"]
    end

    subgraph Shared["Shared Packages (npm workspaces)"]
        CORE["@project3/core\nPure TypeScript Logic + Ports"]
        THEME["@project3/theme\nDesign Tokens & Dark Mode CSS"]
    end

    subgraph Backend["Backend Service (backend/)"]
        API["FastAPI (/api/*)\nGrammar · Practice · Vocab Sync · Docs · Correction"]
        NLP["spaCy Engine (fr_core_news_md)\n+ YAML Grammar Catalog (grammar/fr/*.yaml)"]
        LLM["LLM / Correction Layer\nMock (default) · OpenAI · Gemini · Ollama · Flan-T5"]
        DB[("SQLite + Local Data\nlanguage_tool.db · uploads · caches")]
    end

    subgraph External["External Services (On-Demand)"]
        WIK["Wiktionary API\n(FR/EN lookup + audio)"]
        BYOK["User AI Providers (BYOK)\nGoogle · OpenAI · Anthropic"]
    end

    subgraph Docker["Docker Compose Demo Stack"]
        DC_HELIUM["Helium Browser (Selkies UI :3001)\nUnpacked Extension + /config volume"]
        DC_BACK["Backend Container (:8000 internal)\nnetwork_mode: service:backend + /app/data volume"]
    end

    EXT --> CORE
    EXT --> THEME
    DESK --> CORE
    DESK --> THEME
    DESK -- "Embeds via iframe\n(postMessage + BroadcastChannel)" --> FE

    EXT -- "REST /api/*\n(from background.ts)" --> API
    DESK -- "REST 127.0.0.1:8000/api/*\n(starts backend.exe sidecar)" --> API
    FE -- "REST /api/*" --> API

    EXT -- "Wiktionary lookup\n(background.ts)" --> WIK
    DESK -- "Wiktionary lookup\n(WebView2 fetch)" --> WIK
    EXT -- "Side Panel Chat\n(when user adds API key)" --> BYOK

    API --> NLP
    API --> LLM
    API --> DB

    DC_HELIUM -. "Shares 127.0.0.1\nvia service:backend" .-> DC_BACK
```

---

## 2. Major Components & Responsibilities

| Thành phần | Công nghệ | Vai trò chính |
|---|---|---|
| **`packages/core`** (`@project3/core`) | Pure TypeScript (không import DOM/`chrome`/`browser`) | Chứa toàn bộ business logic dùng chung: từ điển Wiktionary & `LookupCache` (LRU 500), `VocabularyStore` & `VocabularySync`, `MockChecker` (rule-based offline), `AnalysisCache`, `PracticeHistoryStore`, tách câu, prompt/card ngữ pháp, và các interface cổng (`KeyValueStore`, `HttpFetch`, `Clock`). |
| **`packages/theme`** (`@project3/theme`) | CSS variables + Dark mode tokens | Bộ token màu và style nền dùng chung giữa `extension/` và `desktop/` (bản sáng & tối). |
| **`extension/`** (TextChecker) | WXT (MV3) + React 19 + TS + Tailwind 4 | Extension cho Chrome/Edge/Brave/Firefox gồm: `content.ts` (gạch chân & popover lỗi trong Shadow DOM, tra từ vùng chọn, thẻ phân tích/ngữ pháp/luyện tập), `background.ts` (Service Worker điều phối mạng, Wiktionary, backend, chat AI và là **nơi duy nhất ghi sổ từ**), `popup/`, `options/` (cấu hình, nhập BYOK API key, sổ từ), `sidepanel/` (trợ lý chat AI, bookmark, lịch sử), `offscreen/` (phát audio trên Chrome). |
| **`desktop/`** (TextChecker Desktop) | Tauri 2 (Rust + React 19 + TS) | App Windows gồm 2 cửa sổ: cửa sổ chính (`CheckTab`, `LookupTab`, `VocabularyTab`, `SettingsTab`, và 3 tab `ReaderTab` nhúng `frontend/`) + cửa sổ `popup.html` tra từ nhanh toàn hệ thống. Phần Rust (`src-tauri/`) xử lý global shortcut (`Ctrl+Shift+D`), đọc text đang chọn qua clipboard/`SendInput`, định vị popup cạnh con trỏ, và quản lý sidecar `backend.exe` trong Job Object để tắt theo app. |
| **`frontend/`** (Reading Web App) | React 19 + Vite + Tailwind | Web app đọc tài liệu (PDF/EPUB/TXT), phân tích ngữ pháp từng câu, tra từ, luyện viết, và Sổ tay. Có thể chạy độc lập hoặc build nhúng vào `desktop/public/reader/` (`?embed=1&view=reader\|catalog\|stats`). |
| **`backend/`** | Python 3.14 + FastAPI + spaCy (`fr_core_news_md`) + SQLAlchemy/SQLite | API server (prefix `/api`): phân tích câu tiếng Pháp (`spacy_engine` + matcher theo từng chủ điểm trong `backend/grammar/fr/*.yaml`), chấm bài luyện tập (`LLM_PROVIDER=mock` mặc định), quản lý tài liệu (`pymupdf`, `ebooklib`), đồng bộ sổ từ 2 chiều (`GET/PUT /api/vocabulary/sync`), và endpoint sửa câu tùy chọn (`POST /api/correction/correct`). Đóng gói được thành `backend.exe` (PyInstaller) cho desktop hoặc Docker image. |
| **`docker/` & `docker-compose.yml`** | Docker Compose + LinuxServer Helium (Selkies) + Backend | Đóng gói môi trường demo 1 lệnh (`docker compose up --build`): build sẵn extension vào Helium (`/opt/textchecker/extension`), chạy kèm `backend` ở nội bộ, lưu bền vững profile/API key/sổ từ trong volume `helium-config` và DB trong `backend-data`. |

### Luồng giao tiếp chính
1. **Extension ↔ Background**: dùng `browser.runtime.sendMessage` với tên message cố định (`CHECK_GRAMMAR`, `LOOKUP_WORD`, `ANALYZE_GRAMMAR`, `GRAMMAR_RULE`, `PRACTICE_SUBMIT`, `VOCAB_COMMAND`, `VOCAB_SYNC_NOW`, `CHAT_SEND`, `GET_SETTINGS`). Gọi `localhost` và Wiktionary đều đi qua `background.ts` để tránh bị chặn CORS/HTTPS trên trang web.
2. **Extension / Desktop / Frontend ↔ Backend**: qua REST `/api/*` (`http://127.0.0.1:8000` mặc định). Extension và Desktop đồng bộ sổ từ với nhau qua `GET/PUT /api/vocabulary/sync` theo `rev` + `deleted` tombstone.
3. **Desktop Main ↔ Embedded `frontend/`**: qua `iframe` cùng origin; giao tiếp theme/tab bằng `window.postMessage` (`tc:reader-theme`, `tc:reader-shown`) và đồng bộ tài liệu đang đọc giữa các tab bằng `BroadcastChannel('tc-reader')`.
4. **Desktop Main ↔ Popup Window**: dùng chung file `local.json` (`tauri-plugin-store`); khi một cửa sổ ghi, adapter phát sự kiện `tc:store-changed` sang cửa sổ kia; Rust phát `popup:lookup` khi nhấn phím tắt toàn cục.

### Lưu trữ dữ liệu
- **Extension**: `browser.storage.local` (`vocabulary`, `vocab:<id>`, `bookmarks`, `practiceHistory`, `chatSessions`, `lookupIndex`, `lookup:<word>`, `cache`, `vocabSync`), `browser.storage.sync` (`settings`, `apiKeys`), `browser.storage.session` (`grammarAnalysisCache`, `chatContext`).
- **Desktop**: `%APPDATA%\com.textchecker.desktop\local.json` (tách riêng dữ liệu với extension) + `backend.db` (SQLite).
- **Docker**: volume `helium-config:/config` (giữ profile Helium, `apiKeys`, `settings`, sổ từ, lịch sử chat khi `docker compose down`; chỉ xóa khi thêm `-v`) và `backend-data:/app/data`.

---

## 3. Design Patterns & Architectural Styles

1. **Hexagonal Architecture (Ports & Adapters)** — `packages/core`:
   - Logic nghiệp vụ ở `packages/core` hoàn toàn độc lập với trình duyệt và hệ điều hành. Mọi thao tác I/O đều đi qua interface trong `packages/core/src/ports/` (`KeyValueStore`, `HttpFetch`, `Clock`).
   - `extension/` cung cấp adapter `browser-store.ts` + `http.ts`; `desktop/` cung cấp adapter `tauri-store.ts` + `http.ts`; test dùng `MemoryStore` và contract test `keyValueStoreContract`.
2. **Offline-First & Local-First Sync**:
   - Extension có thể cài lên và chạy ngay các tính năng cốt lõi (kiểm tra lỗi bằng `MockChecker`, tra từ Wiktionary, sổ từ, ôn tập) mà không cần backend hay API key.
   - Đồng bộ giữa Extension và Desktop (`VocabularySync`) gộp xung đột ở client bằng `updatedAt` và danh sách `deleted` (tombstone giữ 1 năm), server giữ bản đã gộp kèm `rev` (trả `409` nếu `base_rev` cũ).
3. **Single-Writer / Message-Driven Concurrency (MV3)**:
   - `background.ts` là **writer duy nhất** của sổ từ (`VocabularyStore` xử lý tuần tự các `VOCAB_COMMAND`) để tránh race condition giữa content script, popup, options và side panel.
4. **Shadow DOM Isolation**:
   - Toàn bộ UI tiêm vào trang web (gạch chân, popover gợi ý, thẻ tra từ, thẻ ngữ pháp) nằm trong Shadow DOM với CSS tokens riêng (`--tc-*`) để không bị CSS trang host phá vỡ layout và không làm hỏng trang người dùng.
5. **Sidecar + OS Bridge Pattern (Tauri 2)**:
   - Giao diện desktop viết bằng React/TS, còn Rust chỉ đảm nhiệm phần cần OS (`global-shortcut`, `SendInput` copy vùng chọn, `sidecar.rs` chạy `backend.exe` trong Windows Job Object).
6. **Layered Service + Registry / Strategy Pattern (Backend)**:
   - FastAPI chia rõ `api/routes` → `services/` → `schemas/` → `models/`.
   - Phân tích ngôn ngữ dùng `BaseLanguageEngine` đăng ký qua `get_language_registry()` (kết hợp spaCy matchers + YAML rule catalog), dễ mở rộng thêm ngôn ngữ mới.
   - LLM provider dùng Factory pattern (`mock`, `openai`, `gemini`, `ollama`).
7. **Shared Network Namespace (Docker Compose)**:
   - Container `helium` cấu hình `network_mode: "service:backend"` để `127.0.0.1:8000` bên trong trình duyệt trỏ thẳng sang container `backend` mà không phải sửa URL mặc định trong extension.

---

## 4. Important Design Decisions & Trade-offs

| Chủ đề | Quyết định | Trade-off / Lý do |
|---|---|---|
| **Core dùng chung (`packages/core`)** | Tách logic thuần TS khỏi DOM/browser API (D-03). | Phải viết port/adapter và giữ `tsconfig` không có kiểu DOM; đổi lại Extension và Desktop dùng chung 100% logic sổ từ, Wiktionary, sync, kiểm tra câu. |
| **Offline-first & AI mặc định tắt (D-01, D-04, D-08)** | `ENABLE_AI = false` cho kiểm tra ô nhập mặc định và `LLM_PROVIDER = mock` ở backend; AI Chat trong Side Panel hỗ trợ **BYOK** (người dùng tự nhập API key Google/OpenAI/Anthropic trong Settings). | Chức năng nền tảng hoạt động ổn định, không tốn phí và test deterministically không cần mạng; người dùng vẫn bật được AI Chat bằng key riêng mà không làm hỏng chế độ offline. |
| **Từ điển Wiktionary trực tiếp + cache LRU** | Gọi API Wiktionary khi tra từ và cache LRU 500 mục thay vì nhúng file từ điển tĩnh lớn. | Giảm dung lượng gói extension/bộ cài, dữ liệu đầy đủ hơn; nhược điểm là lần tra đầu cần internet. |
| **App Desktop + Sidecar Python (D-02, D-05, D-16)** | Dùng Tauri 2 + nhúng `backend.exe` (PyInstaller + spaCy). | Bộ cài nặng (~170 MB) và `backend.exe` mất ~15–20s giải nén lúc khởi động lạnh (nên không chặn màn hình chính lúc mở app); đổi lại người dùng Windows cài 1 lần không cần cài Python/`uv`. |
| **Nhúng `frontend/` vào Desktop qua Iframe (D-15)** | 3 tab Đọc, Ngữ pháp, Sổ tay của Desktop nhúng web app `frontend/` qua iframe (`?embed=1`) thay vì viết lại toàn bộ sang Tauri UI. | Tiết kiệm viết lại ~5.300 dòng code Reader/PDF/EPUB; nhược điểm tạm thời là phần nhúng giữ bảng màu riêng và chuỗi tiếng Việt. |
| **Phím tắt toàn cục Desktop (D-14)** | Mặc định `Ctrl+Shift+D`, cho phép đổi trong Cài đặt (chỉ nhận Ctrl hoặc Alt, không cả hai). | Tránh xung đột với AltGr trên bàn phím AZERTY (tiếng Pháp) và phím tắt trình duyệt. |
| **Endpoint sửa câu `POST /api/correction/correct` (D-17)** | Tách `torch` + `transformers` (`CATIE-AQ/french_paraphrase_flan-t5-large`, ~3 GB) vào optional extra `correction`. | Không làm phình ảnh Docker mặc định / `backend.exe`; lưu ý đây là mô hình paraphrase nên có thể đổi thì/ngôi hoặc chưa sửa triệt để lỗi ngữ pháp thuần túy. |
| **Dockerize Extension (`docker/`)** | Đóng gói Helium (Selkies UI ở `127.0.0.1:3001`) chung network namespace với `backend`, cố định đường dẫn `/opt/textchecker/extension`. | Demo cực nhanh chỉ với 1 lệnh mà giữ nguyên Extension ID và volume `/config` qua các lần `docker compose down`; lưu ý không public port `3001`/`8000` ra internet vì mặc định không bật auth, và một số bản Helium có thể hạn chế UI Side Panel của Chrome. |
