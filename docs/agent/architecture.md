# Kiến trúc (bản đồ cho agent)

> Đối chiếu với code ngày 2026-11-17 (nhánh `feat/us-21-tauri`, sau khi thêm app desktop). Có thể đã cũ: khi nghi ngờ, kiểm tra bằng grep (lệnh ở từng mục). Đổi message, storage key hay API thì cập nhật file này trong cùng commit.

## Thành phần
- `extension/`: entrypoints `content.ts`, `background.ts`, `popup/`, `options/`, `sidepanel/`, `offscreen/` (phát audio, chỉ Chrome). Phần gắn với trình duyệt ở `src/lib/`: `platform` (adapter `browser.storage` và `fetch` cho các cổng của core), `checker` (chọn checker, checker AI), `ai`, `vocabulary/client.ts` (đọc sổ từ, gửi `VOCAB_*`), `vocab-highlight/highlighter.ts`, `selection` (vùng chọn, thẻ tra từ, phát âm), `grammar` (thẻ trên trang, tên message), `chat` (gọi AI, lưu hội thoại, xem trước trang nguồn), `commands`, `editable-text`, `i18n`, `theme`, `page-theme`, `focus`, `side-panel`, `storage` (Settings, API key, cache kiểm tra), `config`.
- `backend/`: FastAPI. Catalog ngữ pháp `backend/grammar/fr/*.yaml`; engine ngôn ngữ kế thừa `BaseLanguageEngine`, đăng ký qua `get_language_registry()`; LLM mặc định `mock`; SQLite.
- `frontend/`: web app đọc sách, gọi backend.
- `packages/core/` (US-20): logic TS thuần, không biết trình duyệt; storage, `fetch` và đồng hồ đi qua các cổng (`./ports`: `KeyValueStore`, `HttpFetch`, `Clock`). Subpath: `types`, `ports`, `suggestions`, `checker` (mock + interface), `vocabulary` (mô hình, `VocabularyStore`, review, import/export, matcher), `text` (tách câu), `dictionary` (Wiktionary, `LookupCache`), `chat` (prompt, thẻ ngữ pháp), `grammar` (client backend, `AnalysisCache`, rule, luyện tập, `PracticeHistoryStore`), `bookmarks`, `testing` (chỉ cho test: `keyValueStoreContract`, các phép kiểm mọi adapter storage phải qua). Extension và desktop import qua `@project3/core/<subpath>`; xem `packages/core/README.md`.
- `packages/theme/` (US-21): `theme.css`, token màu, bảng màu tối và style nền; `extension/src/styles.css` và `desktop/src/styles.css` import nó sau Tailwind.
- `desktop/` (US-21): app Windows Tauri 2. `src/` là React (tab `CheckTab`, `LookupTab`, `VocabularyTab`, `SettingsTab`; `App.tsx` dựng các dịch vụ: store, `LookupCache`, `VocabularyStore`, `MockChecker`), `src/platform/` là adapter cho các cổng của core (`tauri-store.ts` trên `tauri-plugin-store`, `http.ts` là `fetch` của WebView2), `src/i18n.ts` chuỗi VI/EN/FR riêng của desktop. `src-tauri/` (Rust) chỉ mở cửa sổ, nạp plugin `opener`, `store` và mở sẵn file `local.json` (`LOCAL_STORE` trong `src/lib.rs`; cửa sổ lấy nó bằng `getStore`, không có quyền `store:allow-load` để mở file khác); quyền trong `capabilities/default.json`, CSP trong `tauri.conf.json`.

## Luồng chính
1. Bôi đen từ → `LOOKUP_WORD` → background gọi Wiktionary → thẻ tra từ (lưu ☆ → `VOCAB_COMMAND` → sổ từ).
2. Bôi đen câu → `ANALYZE_GRAMMAR` → `POST /api/grammar/analyze` → thẻ phân tích → bấm cấu trúc → `GRAMMAR_RULE` → `GET /api/grammar/rules/{id}` → thẻ ngữ pháp → tự đặt câu → `PRACTICE_SUBMIT` → `POST /api/practice/submit`.
3. Gõ trong ô nhập → content script → `CHECK_GRAMMAR` (checker mock) → `resolveSuggestions` → gạch chân trong Shadow DOM → popover/Apply (`CORRECTION_APPLIED`).
4. Một mô hình text chung (`editable-text.ts`) dùng cho: gửi đi kiểm tra, vẽ gạch chân, Apply.

## Message (tên là bất biến)
Tìm lại: `grep -rnE "export const [A-Z_]+ = '[A-Z_]+'" extension/src` (hằng số) và `grep -n "case '" extension/src/entrypoints/background.ts` (chuỗi viết thẳng). Grep `type:` KHÔNG đủ.

| Message | Hướng | Khai báo |
|---|---|---|
| `CHECK_GRAMMAR`, `REWRITE_TEXT`, `ADD_TO_DICTIONARY`, `CORRECTION_APPLIED`, `GET_SETTINGS`, `LOOKUP_WORD`, `PLAY_AUDIO`, `OPEN_CHAT`, `CHAT_SEND` | content / trang extension → background | chuỗi trong `case` của `background.ts` |
| `ANALYZE_GRAMMAR`, `CHECK_BACKEND`, `OPEN_OPTIONS` | content / options → background | `src/lib/grammar/messages.ts` |
| `GRAMMAR_RULE` | content → background | `src/lib/grammar/messages.ts` |
| `PRACTICE_SUBMIT` | content → background | `src/lib/grammar/messages.ts` |
| `VOCAB_COMMAND`, `VOCAB_ENSURE`, `VOCAB_IMPORT` | content / popup / options → background (nơi duy nhất ghi sổ từ) | `src/lib/vocabulary/client.ts` |
| `RUN_COMMAND` | background → content (phím tắt) | `src/lib/commands.ts` |
| `CONTEXT_MENU_ANALYZE` | background → content (menu chuột phải) | `src/lib/grammar/messages.ts` |
| `CONTEXT_MENU_LOOKUP` | background → content | `src/lib/selection/messages.ts` |
| `CLEAR_CHAT_HIGHLIGHT` | side panel → content | chuỗi trong `content.ts` |
| `OFFSCREEN_PLAY_AUDIO` | background → offscreen | `src/lib/audio-messages.ts` |
| `NO_OFFSCREEN` | mã lỗi trả về (không phải message) | `src/lib/audio-messages.ts` |

## Storage (key là bất biến)
Tìm lại: `grep -rnE "_KEY = '|KEY = '|PREFIX = '" extension/src packages/core/src`. Các key mà store của core ghi hoặc xoá, theo từng vùng, được cố định trong `packages/core/src/__tests__/storage-keys.test.ts`; dữ liệu của các bản cũ được kiểm bằng `packages/core/src/vocabulary/__tests__/legacy-data.test.ts`.
- `storage.local`:
  - `vocabulary` (`{ version: 2, index, importedLegacy, rev }`) + `vocab:<id>` mỗi từ một key (`id` = lemma chuẩn hóa NFC, chữ thường). Chỉ background ghi (`VocabularyStore` trong `packages/core/src/vocabulary/store.ts`, tuần tự theo lệnh, qua adapter `extension/src/lib/platform/browser-store.ts`); nơi khác đọc trực tiếp, ghi qua `VOCAB_COMMAND`.
  - `bookmarks` (thẻ ngữ pháp, tài liệu; từ cũ được chuyển sang sổ từ ở US-05; `packages/core/src/bookmarks/bookmarks.ts`, content script và side panel ghi trực tiếp qua adapter `browser-store.ts`).
  - `practiceHistory` (tối đa 500; định dạng trong `packages/core/src/grammar/practice.ts`, `PracticeHistoryStore` trong `practice-history.ts`: background thêm, popup đọc và xoá).
  - `chatSessions` (`src/lib/chat/storage.ts`).
  - `lookupIndex` + `lookup:<từ>` (cache tra từ, LRU 500; `LookupCache` trong `packages/core/src/dictionary/cache.ts`, ghi từ background qua adapter `browser-store.ts`). `lookupCache` là key cũ, bị xoá ở lần dùng đầu.
  - `cache` (cache kiểm tra ngữ pháp, hết hạn sau 1 giờ; `src/lib/storage.ts`).
- `storage.sync`: `settings` (kiểu `Settings`); `dictionary` cũ giữ làm bản sao lưu (US-05).
- `storage.session`: `grammarAnalysisCache` (cache phân tích câu, tối đa 100; `AnalysisCache` trong `packages/core/src/grammar/backend.ts`, qua adapter `browser-store.ts`), `chatContext` (câu gửi kèm side panel).
- `localStorage` của trang extension (chỉ tiện ích hiển thị): `tc-theme`, `tc-popup-tab`, `tc-practice-filter`, `tc-vocab-sort`.
- `VocabEntry` ánh xạ sang bảng `vocabulary_items` của backend qua `toBackendVocabulary()`.
- Desktop (US-21): một file `%APPDATA%\com.textchecker.desktop\local.json` (`tauri-plugin-store`, adapter `desktop/src/platform/tauri-store.ts`), tách riêng dữ liệu của extension. Key: `settings` (kiểu `DesktopSettings` trong `desktop/src/settings.ts`: `uiLanguage`, `theme`), `vocabulary` + `vocab:<id>` và `lookupIndex` + `lookup:<từ>` cùng định dạng với extension (ghi bằng `VocabularyStore` và `LookupCache` của core). Không có vùng sync: `legacy` của `VocabularyStore` là store rỗng. `localStorage` của WebView: `tc-desktop-prefs` (bản sao ngôn ngữ và giao diện để màn hình khởi động đúng ngôn ngữ, không nháy sáng; `desktop/src/startup-prefs.ts`).

## API backend (đường dẫn là bất biến)
Mọi route có tiền tố `/api` (`backend/app/api/__init__.py`). Tìm lại: `grep -rnE "@router\.(get|post|patch|delete)" backend/app/api/routes`.
- Extension dùng: `GET /api/grammar/rules`, `GET /api/grammar/rules/{id}`, `POST /api/grammar/analyze`, `POST /api/practice/submit`.
- Khác: `GET /api/health`; `GET /api/grammar/{id}`, `GET /api/sentences/{id}/analysis`; `POST /api/practice/evaluate`, `POST /api/practice/explain`, `GET /api/practice/history`, `GET /api/practice/stats`; `POST /api/vocabulary/lookup`, `GET /api/vocabulary`, `PATCH /api/vocabulary/{id}/status`, `PATCH /api/vocabulary/lemma/{lemma}/status`, `GET /api/vocabulary/export/csv`, `GET /api/vocabulary/status-map`; `/api/documents…` (upload, sections, sentences, occurrences, mine, delete; dùng cho frontend).

## Ràng buộc đã biết
- Gọi `localhost` từ content script trên trang HTTPS dễ bị chặn: gọi từ background hoặc side panel.
- Firefox: dùng `sidebarAction` thay `sidePanel` (`src/lib/side-panel.ts`); permission `sidePanel`/`offscreen` chỉ khai báo cho Chrome.
- Gói zip "sources" của Firefox lấy cả `packages/` (core, theme).
- Desktop: host mới mà app gọi tới phải thêm vào `connect-src` trong CSP (`desktop/src-tauri/tauri.conf.json`), nếu không WebView chặn. Adapter storage của desktop chỉ báo thay đổi trong cùng cửa sổ; cửa sổ thứ hai (US-22) phải báo được thay đổi của cửa sổ khác.
