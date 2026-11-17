# Kiến trúc (bản đồ cho agent)

> Đối chiếu với code ngày 2026-11-16 (nhánh `master` sau khi merge `ui_update`). Có thể đã cũ: khi nghi ngờ, kiểm tra bằng grep (lệnh ở từng mục). Đổi message, storage key hay API thì cập nhật file này trong cùng commit.

## Thành phần
- `extension/`: entrypoints `content.ts`, `background.ts`, `popup/`, `options/`, `sidepanel/`, `offscreen/` (phát audio, chỉ Chrome). Logic ở `src/lib/`: `checker`, `suggestions`, `dictionary`, `vocabulary`, `vocab-highlight`, `selection`, `grammar`, `chat`, `bookmarks`, `commands`, `editable-text`, `i18n`, `theme`, `page-theme`, `focus`, `side-panel`, `storage`, `config`.
- `backend/`: FastAPI. Catalog ngữ pháp `backend/grammar/fr/*.yaml`; engine ngôn ngữ kế thừa `BaseLanguageEngine`, đăng ký qua `get_language_registry()`; LLM mặc định `mock`; SQLite.
- `frontend/`: web app đọc sách, gọi backend.
- `packages/core/` (sau US-20): logic TS thuần, không biết trình duyệt; môi trường đi qua các "cổng" (ports).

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
Tìm lại: `grep -rnE "_KEY = '|KEY = '|PREFIX = '" extension/src packages/core/src`. Các key mà store của core ghi hoặc xoá được cố định trong `packages/core/src/__tests__/storage-keys.test.ts`; dữ liệu của các bản cũ được kiểm bằng `packages/core/src/vocabulary/__tests__/legacy-data.test.ts`.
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

## API backend (đường dẫn là bất biến)
Mọi route có tiền tố `/api` (`backend/app/api/__init__.py`). Tìm lại: `grep -rnE "@router\.(get|post|patch|delete)" backend/app/api/routes`.
- Extension dùng: `GET /api/grammar/rules`, `GET /api/grammar/rules/{id}`, `POST /api/grammar/analyze`, `POST /api/practice/submit`.
- Khác: `GET /api/health`; `GET /api/grammar/{id}`, `GET /api/sentences/{id}/analysis`; `POST /api/practice/evaluate`, `POST /api/practice/explain`, `GET /api/practice/history`, `GET /api/practice/stats`; `POST /api/vocabulary/lookup`, `GET /api/vocabulary`, `PATCH /api/vocabulary/{id}/status`, `PATCH /api/vocabulary/lemma/{lemma}/status`, `GET /api/vocabulary/export/csv`, `GET /api/vocabulary/status-map`; `/api/documents…` (upload, sections, sentences, occurrences, mine, delete; dùng cho frontend).

## Ràng buộc đã biết
- Gọi `localhost` từ content script trên trang HTTPS dễ bị chặn: gọi từ background hoặc side panel.
- Firefox: dùng `sidebarAction` thay `sidePanel` (`src/lib/side-panel.ts`); permission `sidePanel`/`offscreen` chỉ khai báo cho Chrome.
- Gói zip "sources" của Firefox phải chứa được `packages/core` sau US-20.
