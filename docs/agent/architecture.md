# Kiến trúc (bản đồ cho agent)

> Đối chiếu với code ngày 2026-11-23 (nhánh `feat/us-25-sidecar-sync`, sau khi thêm backend đi kèm app desktop và đồng bộ sổ từ). Có thể đã cũ: khi nghi ngờ, kiểm tra bằng grep (lệnh ở từng mục). Đổi message, storage key hay API thì cập nhật file này trong cùng commit.

## Thành phần
- `extension/`: entrypoints `content.ts`, `background.ts`, `popup/`, `options/`, `sidepanel/`, `offscreen/` (phát audio, chỉ Chrome). Phần gắn với trình duyệt ở `src/lib/`: `platform` (adapter `browser.storage` và `fetch` cho các cổng của core), `checker` (chọn checker, checker AI), `ai`, `vocabulary/client.ts` (đọc sổ từ, gửi `VOCAB_*`), `vocab-highlight/highlighter.ts`, `selection` (vùng chọn, thẻ tra từ, phát âm), `grammar` (thẻ trên trang, tên message), `chat` (gọi AI, lưu hội thoại, xem trước trang nguồn), `commands`, `editable-text`, `i18n`, `theme`, `page-theme`, `focus`, `side-panel`, `storage` (Settings, API key, cache kiểm tra), `config`.
- `backend/`: FastAPI. Catalog ngữ pháp `backend/grammar/fr/*.yaml`; engine ngôn ngữ kế thừa `BaseLanguageEngine`, đăng ký qua `get_language_registry()`; LLM mặc định `mock`; SQLite.
- `frontend/`: web app đọc sách, gọi backend.
- `packages/core/` (US-20): logic TS thuần, không biết trình duyệt; storage, `fetch` và đồng hồ đi qua các cổng (`./ports`: `KeyValueStore`, `HttpFetch`, `Clock`). Subpath: `types`, `ports`, `suggestions`, `checker` (mock + interface), `vocabulary` (mô hình, `VocabularyStore`, review, import/export, matcher), `text` (tách câu), `dictionary` (Wiktionary, `LookupCache`), `chat` (prompt, thẻ ngữ pháp), `grammar` (client backend, `AnalysisCache`, rule, luyện tập, `PracticeHistoryStore`), `bookmarks`, `testing` (chỉ cho test: `keyValueStoreContract`, các phép kiểm mọi adapter storage phải qua). Extension và desktop import qua `@project3/core/<subpath>`; xem `packages/core/README.md`.
- `packages/theme/` (US-21): `theme.css`, token màu, bảng màu tối và style nền; `extension/src/styles.css` và `desktop/src/styles.css` import nó sau Tailwind.
- `desktop/` (US-21, US-22): app Windows Tauri 2, hai cửa sổ: `main` (`index.html`, `App.tsx`) và `popup` (`popup.html`, `src/popup/PopupApp.tsx`: tra từ đang chọn ở ứng dụng khác). `src/` là React (tab `CheckTab`, `LookupTab`, `VocabularyTab`, `SettingsTab`; `services.ts` dựng dịch vụ cho từng cửa sổ: store, `LookupCache`, `VocabularyStore`, `MockChecker`; thẻ tra từ dùng chung ở `src/lookup/ResultView.tsx`), `src/platform/` là adapter cho các cổng của core (`tauri-store.ts` trên `tauri-plugin-store`, `http.ts` là `fetch` của WebView2), `src/i18n.ts` chuỗi VI/EN/FR riêng của desktop. `src-tauri/` (Rust): `lib.rs` nạp plugin `opener`, `store`, `global-shortcut`, mở sẵn `local.json` (`LOCAL_STORE`; cửa sổ lấy nó bằng `getStore`, không có quyền `store:allow-load`), đăng ký phím tắt, rồi mới tạo cửa sổ (`"create": false` trong `tauri.conf.json`); `shortcut.rs` phím tắt tra từ (mặc định `Ctrl+Shift+KeyD`, đổi được); `selection.rs` đọc chữ đang chọn (lưu clipboard → `SendInput` Ctrl+C → đọc → trả clipboard cũ); `popup.rs` đặt popup cạnh con trỏ và gửi chữ cho trang; `sidecar.rs` (US-25) chạy `backend.exe` (`externalBin`, build bằng `backend/scripts/build_sidecar.py` từ `backend/sidecar.py`) ở `127.0.0.1:8000`, dữ liệu `backend.db` trong thư mục dữ liệu của app, trong một job object để nó tắt theo app; dùng luôn backend đang chạy sẵn trên cổng đó. `src/sync/desktop-sync.ts` (chỉ cửa sổ chính) đồng bộ sổ từ qua backend đó. Lệnh riêng của app (`popup_request`, `lookup_shortcut_status`, `set_lookup_shortcut`, `backend_status`) có quyền qua `build.rs` (AppManifest); quyền trong `capabilities/default.json`, CSP trong `tauri.conf.json`.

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
| `VOCAB_SYNC_NOW` (US-25) | popup / options → background: đồng bộ sổ từ với app desktop ngay; trả `{ success, result, last }` | `src/lib/vocabulary/sync.ts` |
| `RUN_COMMAND` | background → content (phím tắt) | `src/lib/commands.ts` |
| `CONTEXT_MENU_ANALYZE` | background → content (menu chuột phải) | `src/lib/grammar/messages.ts` |
| `CONTEXT_MENU_LOOKUP` | background → content | `src/lib/selection/messages.ts` |
| `CLEAR_CHAT_HIGHLIGHT` | side panel → content | chuỗi trong `content.ts` |
| `OFFSCREEN_PLAY_AUDIO` | background → offscreen | `src/lib/audio-messages.ts` |
| `NO_OFFSCREEN` | mã lỗi trả về (không phải message) | `src/lib/audio-messages.ts` |

Desktop không dùng message của extension. Sự kiện Tauri (US-22): `popup:lookup` (Rust → popup, `{ seq, text }` mỗi lần nhấn phím tắt; trang mới tải đọc lại bằng lệnh `popup_request`), `tc:store-changed` (cửa sổ → cửa sổ kia, `{ source, changes }`, `desktop/src/platform/tauri-store.ts`).

## Storage (key là bất biến)
Tìm lại: `grep -rnE "_KEY = '|KEY = '|PREFIX = '" extension/src packages/core/src`. Các key mà store của core ghi hoặc xoá, theo từng vùng, được cố định trong `packages/core/src/__tests__/storage-keys.test.ts`; dữ liệu của các bản cũ được kiểm bằng `packages/core/src/vocabulary/__tests__/legacy-data.test.ts`.
- `storage.local`:
  - `vocabulary` (`{ version: 2, index, importedLegacy, rev }`) + `vocab:<id>` mỗi từ một key (`id` = lemma chuẩn hóa NFC, chữ thường). Chỉ background ghi (`VocabularyStore` trong `packages/core/src/vocabulary/store.ts`, tuần tự theo lệnh, qua adapter `extension/src/lib/platform/browser-store.ts`); nơi khác đọc trực tiếp, ghi qua `VOCAB_COMMAND`.
  - `bookmarks` (thẻ ngữ pháp, tài liệu; từ cũ được chuyển sang sổ từ ở US-05; `packages/core/src/bookmarks/bookmarks.ts`, content script và side panel ghi trực tiếp qua adapter `browser-store.ts`).
  - `practiceHistory` (tối đa 500; định dạng trong `packages/core/src/grammar/practice.ts`, `PracticeHistoryStore` trong `practice-history.ts`: background thêm, popup đọc và xoá).
  - `chatSessions` (`src/lib/chat/storage.ts`).
  - `lookupIndex` + `lookup:<từ>` (cache tra từ, LRU 500; `LookupCache` trong `packages/core/src/dictionary/cache.ts`, ghi từ background qua adapter `browser-store.ts`). `lookupCache` là key cũ, bị xoá ở lần dùng đầu.
  - `cache` (cache kiểm tra ngữ pháp, hết hạn sau 1 giờ; `src/lib/storage.ts`).
  - `vocabSync` (US-25: `{ deleted: { [id]: thời điểm xoá } }`, từ đã xoá để việc xoá tới được app desktop, giữ một năm; `VocabularySync` trong `packages/core/src/vocabulary/sync.ts`, chỉ background ghi, ghi cả khi tắt tuỳ chọn đồng bộ).
- `storage.sync`: `settings` (kiểu `Settings`; `desktopSync` từ US-25, mặc định tắt); `dictionary` cũ giữ làm bản sao lưu (US-05).
- `storage.session`: `grammarAnalysisCache` (cache phân tích câu, tối đa 100; `AnalysisCache` trong `packages/core/src/grammar/backend.ts`, qua adapter `browser-store.ts`), `chatContext` (câu gửi kèm side panel).
- `localStorage` của trang extension (chỉ tiện ích hiển thị): `tc-theme`, `tc-popup-tab`, `tc-practice-filter`, `tc-vocab-sort`.
- `VocabEntry` ánh xạ sang bảng `vocabulary_items` của backend qua `toBackendVocabulary()`.
- Desktop (US-21): một file `%APPDATA%\com.textchecker.desktop\local.json` (`tauri-plugin-store`, adapter `desktop/src/platform/tauri-store.ts`), tách riêng dữ liệu của extension. Key: `settings` (kiểu `DesktopSettings` trong `desktop/src/settings.ts`: `uiLanguage`, `theme`, `lookupShortcut` (US-22, Rust đọc lúc khởi động)), `vocabulary` + `vocab:<id>`, `vocabSync` (US-25, chỉ cửa sổ chính ghi) và `lookupIndex` + `lookup:<từ>` cùng định dạng với extension (ghi bằng `VocabularyStore`, `VocabularySync` và `LookupCache` của core). Backend đi kèm (US-25): `%APPDATA%\com.textchecker.desktop\backend.db` (SQLite, mọi bảng của backend), nhật ký `%LOCALAPPDATA%\com.textchecker.desktop\logs\backend.log`. Không có vùng sync: `legacy` của `VocabularyStore` là store rỗng. `localStorage` của WebView: `tc-desktop-prefs` (bản sao ngôn ngữ và giao diện để màn hình khởi động đúng ngôn ngữ, không nháy sáng; `desktop/src/startup-prefs.ts`).

## API backend (đường dẫn là bất biến)
Mọi route có tiền tố `/api` (`backend/app/api/__init__.py`). Tìm lại: `grep -rnE "@router\.(get|post|patch|delete)" backend/app/api/routes`.
- Extension dùng: `GET /api/grammar/rules`, `GET /api/grammar/rules/{id}`, `POST /api/grammar/analyze`, `POST /api/practice/submit`.
- Đồng bộ sổ từ (US-25), extension và desktop dùng: `GET /api/vocabulary/sync` → `{ rev, entries, deleted }`, `PUT /api/vocabulary/sync` ← `{ base_rev, entries, deleted }` → `{ rev }` (409 khi `base_rev` cũ). `entries` là `VocabEntry` giữ nguyên như client gửi; bảng `vocab_sync_entries`, `vocab_sync_meta`; từ đã lưu được ghi theo sang `vocabulary_items` (`backend/app/api/routes/vocabulary_sync.py`). Gộp ở client: `packages/core/src/vocabulary/sync.ts`.
- Khác: `GET /api/health`; `GET /api/grammar/{id}`, `GET /api/sentences/{id}/analysis`; `POST /api/practice/evaluate`, `POST /api/practice/explain`, `GET /api/practice/history`, `GET /api/practice/stats`; `POST /api/vocabulary/lookup`, `GET /api/vocabulary`, `PATCH /api/vocabulary/{id}/status`, `PATCH /api/vocabulary/lemma/{lemma}/status`, `GET /api/vocabulary/export/csv`, `GET /api/vocabulary/status-map`; `/api/documents…` (upload, sections, sentences, occurrences, mine, delete; dùng cho frontend).

## Ràng buộc đã biết
- Gọi `localhost` từ content script trên trang HTTPS dễ bị chặn: gọi từ background hoặc side panel.
- Firefox: dùng `sidebarAction` thay `sidePanel` (`src/lib/side-panel.ts`); permission `sidePanel`/`offscreen` chỉ khai báo cho Chrome.
- Gói zip "sources" của Firefox lấy cả `packages/` (core, theme).
- Desktop: host mới mà app gọi tới phải thêm vào `connect-src` trong CSP (`desktop/src-tauri/tauri.conf.json`), nếu không WebView chặn. Hai cửa sổ desktop dùng chung một store trong Rust; mỗi lần ghi, adapter gửi sự kiện `tc:store-changed` cho cửa sổ kia (mỗi cửa sổ có `VocabularyStore` riêng, bỏ bản sao khi cửa sổ kia ghi). Hai cửa sổ ghi sổ từ đúng cùng lúc vẫn có thể ghi đè nhau (hiếm: popup đang có focus thì không bấm được cửa sổ chính).
- Đồng bộ sổ từ (US-25): extension và desktop gộp ở client, server chỉ lưu bản đã gộp kèm `rev`. Hai máy khác giờ thì "bản mới hơn thắng" có thể sai; hiện chỉ đồng bộ trên cùng một máy. `backend.exe` một file mất 15–20 giây mới trả lời (giải nén mỗi lần chạy): đừng chờ nó ở đường khởi động của app.
