# US-20: baseline và kiểm kê (bước A0)

> File tạm của US-20 (`docs/agent/testing.md`, mục Baseline): ảnh chụp số liệu tại commit `c332d64`, trước khi tách `packages/core`. Xoá ở lát 4; số liệu chuyển vào mô tả commit/PR.

- Commit đo baseline: `c332d64` (nhánh `ui_update`). Nhánh làm việc: `refactor/us-20-core`. Tag `pre-us-20` trỏ vào `fa0b255` (gốc thật của US-20, xem dòng dưới).
- Trong lúc chờ duyệt A0, `refactor/us-20-core` được fast-forward lên `master` = `fa0b255` (thêm `2dc3fc4` agent kit, `fa0b255` bỏ handler `TRIGGER_CHECK` trong `content.ts`). Số đo ở đây vẫn là của `c332d64`. Khác biệt duy nhất ở bản build của `fa0b255`: `content.js` 165 777 → 165 705 B (chỉ mất khối `TRIGGER_CHECK`, đã so từng token); `background.js` và manifest giống hệt. Các lát sau so với `c332d64` và giải thích riêng 72 B này.
- Máy: Windows 11, Node 24.21.0, npm 11.19.0, Chrome 157, uv 0.12.18 (Python 3.14 trong `backend/.venv`).
- Ngày chạy: 2026-11-16.

## 1. Số liệu baseline

| Gói | Lệnh | Kết quả | Trong docs | Lệch |
|---|---|---|---|---|
| extension | `npx tsc --noEmit` | 0 lỗi | | |
| extension | `npm test` (vitest) | **238** test / 24 file, đều qua | 236 | +2 (docs chưa cập nhật) |
| extension | `npm run e2e` | **34** kịch bản / 5 suite, đều qua | 34 | 0 |
| extension | `npm run build`, `npm run build:firefox`, `npm run zip`, `npm run zip:firefox` | đều qua | | |
| frontend | `npm ci && npm test && npm run build` | **25** test / 5 file, build qua | 25 | 0 |
| backend | `uv run --system-certs pytest -q` | **64** passed | 64 | 0 |

Ghi chú backend: `uv run pytest` (không có `--system-certs`) lỗi `invalid peer certificate: UnknownIssuer`, vì `uv run` tự sync lại và tải `fr_core_news_md` qua mạng công ty. CLAUDE.md chỉ nhắc cờ này cho `uv sync`.

### Vitest theo file (extension)

| Số test | File | Dự kiến sau US-20 |
|---|---|---|
| 5 | `src/lib/__tests__/commands.test.ts` | ở lại |
| 11 | `src/lib/__tests__/editable-text.test.ts` | ở lại (linkedom) |
| 2 | `src/lib/__tests__/extension-context.test.ts` | ở lại |
| 4 | `src/lib/__tests__/theme.test.ts` | ở lại (linkedom) |
| 5 | `src/lib/chat/__tests__/prompts.test.ts` | core |
| 7 | `src/lib/chat/__tests__/source-preview.test.ts` | ở lại (linkedom, DOMParser) |
| 20 | `src/lib/grammar/__tests__/backend.test.ts` | core |
| 10 | `src/lib/grammar/__tests__/practice.test.ts` | core |
| 9 | `src/lib/grammar/__tests__/rule.test.ts` | core |
| 23 | `src/lib/dictionary/__tests__/lookup.test.ts` | core |
| 10 | `src/lib/dictionary/__tests__/sources.test.ts` | core |
| 16 | `src/lib/dictionary/__tests__/wikitext.test.ts` | core |
| 4 | `src/lib/selection/__tests__/context-menu.test.ts` | ở lại |
| 18 | `src/lib/selection/__tests__/pronunciation.test.ts` | ở lại |
| 18 | `src/lib/selection/__tests__/selection-info.test.ts` | core (chỉ test hàm thuần) |
| 8 | `src/lib/suggestions/__tests__/case.test.ts` | core |
| 5 | `src/lib/suggestions/__tests__/navigation.test.ts` | core |
| 9 | `src/lib/suggestions/__tests__/resolve.test.ts` | core |
| 6 | `src/lib/vocab-highlight/__tests__/matcher.test.ts` | core |
| 7 | `src/lib/vocabulary/__tests__/browse.test.ts` | core |
| 9 | `src/lib/vocabulary/__tests__/review.test.ts` | core |
| 9 | `src/lib/vocabulary/__tests__/store.test.ts` | core |
| 11 | `src/lib/vocabulary/__tests__/transfer.test.ts` | core |
| 12 | `src/lib/vocabulary/__tests__/vocabulary.test.ts` | core |

Dự kiến sau khi chuyển: core 187 + test mới (fixture dữ liệu cũ, danh sách key), extension 51. Tổng không được dưới 238.

### Kích thước `.output/chrome-mv3` (byte)

| File | Byte |
|---|---|
| `background.js` | 488 943 |
| `content-scripts/content.js` | 165 777 |
| `chunks/page-theme-B4RMU8cL.js` | 242 809 |
| `chunks/options-C8nSWtfr.js` | 34 693 |
| `chunks/sidepanel-DpArhhtH.js` | 28 811 |
| `chunks/popup-BC_AmbR8.js` | 22 081 |
| `chunks/vocab-BiQtbYT2.js` | 6 211 |
| `chunks/commands-Cy0XpWAc.js` | 1 063 |
| `chunks/browser-BnURzfs5.js` | 875 |
| `chunks/offscreen-B9GlrLX6.js` | 593 |
| `chunks/x-DAmMGSpb.js` | 160 |
| `assets/page-theme-DQadz77X.css` | 40 858 |
| `manifest.json` | 1 394 |
| `options.html` / `popup.html` / `sidepanel.html` / `offscreen.html` | 1 144 / 1 125 / 1 036 / 361 |
| `icon.svg`, `icon/16,32,48,128.png` | 663, 548, 1 127, 1 810, 3 777 |

Firefox (`.output/firefox-mv2`): `background.js` 488 943, `content.js` 165 777, `page-theme` chunk 243 634, `manifest.json` 1 387.

### Zip

| File | Byte |
|---|---|
| `textchecker-1.0.0-chrome.zip` | 310 126 |
| `textchecker-1.0.0-firefox.zip` | 308 920 |
| `textchecker-1.0.0-sources.zip` | 1 051 970 |

Sources zip hiện chứa (gốc là `extension/`): `src/` (102 file), `e2e/` (16), `store/` (17), `public/` (7), `scripts/` (3), `test/` (2), `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `wxt.config.ts`, `postcss.config.js`, `README.md`, `PRIVACY.md`, `LICENSE`. Không có test (`__tests__`, `*.test.ts` bị WXT loại mặc định), không có file ẩn, `node_modules`, `.output`.

### Manifest

SHA-256: Chrome `b7c80348…0a47`, Firefox `4280a6a9…d302`. Bản sao đầy đủ:

```json
{"manifest_version":3,"name":"TextChecker – French grammar in context","description":"Read French on any page: look up words, keep a vocabulary notebook, see the grammar of a sentence and practise it.","version":"1.0.0","short_name":"TextChecker","icons":{"16":"icon/16.png","32":"icon/32.png","48":"icon/48.png","128":"icon/128.png"},"permissions":["storage","activeTab","sidePanel","offscreen","contextMenus","alarms"],"host_permissions":["<all_urls>"],"action":{"default_title":"TextChecker","default_popup":"popup.html"},"commands":{"lookup-selection":{"suggested_key":{"default":"Alt+Shift+D","mac":"Alt+Shift+D"},"description":"Look up the selected word"},"check-grammar":{"suggested_key":{"default":"Alt+Shift+G","mac":"Alt+Shift+G"},"description":"Check the text field (next error on each press), or analyze the grammar of the selected sentence"},"open-assistant":{"suggested_key":{"default":"Alt+Shift+K","mac":"Alt+Shift+K"},"description":"Open the grammar assistant with the selected sentence"},"open-vocabulary":{"suggested_key":{"default":"Alt+Shift+V","mac":"Alt+Shift+V"},"description":"Open the vocabulary notebook"}},"background":{"service_worker":"background.js"},"options_ui":{"page":"options.html"},"side_panel":{"default_path":"sidepanel.html"},"content_scripts":[{"matches":["<all_urls>"],"all_frames":true,"run_at":"document_idle","js":["content-scripts/content.js"]}]}
```

```json
{"manifest_version":2,"name":"TextChecker – French grammar in context","description":"Read French on any page: look up words, keep a vocabulary notebook, see the grammar of a sentence and practise it.","version":"1.0.0","short_name":"TextChecker","icons":{"16":"icon/16.png","32":"icon/32.png","48":"icon/48.png","128":"icon/128.png"},"permissions":["storage","activeTab","contextMenus","alarms","<all_urls>"],"commands":{"lookup-selection":{"suggested_key":{"default":"Alt+Shift+D","mac":"Alt+Shift+D"},"description":"Look up the selected word"},"check-grammar":{"suggested_key":{"default":"Alt+Shift+G","mac":"Alt+Shift+G"},"description":"Check the text field (next error on each press), or analyze the grammar of the selected sentence"},"open-assistant":{"suggested_key":{"default":"Alt+Shift+K","mac":"Alt+Shift+K"},"description":"Open the grammar assistant with the selected sentence"},"open-vocabulary":{"suggested_key":{"default":"Alt+Shift+V","mac":"Alt+Shift+V"},"description":"Open the vocabulary notebook"}},"background":{"scripts":["background.js"]},"browser_action":{"default_title":"TextChecker","default_popup":"popup.html"},"options_ui":{"page":"options.html"},"sidebar_action":{"default_panel":"sidepanel.html","default_title":"TextChecker"},"content_scripts":[{"matches":["<all_urls>"],"all_frames":true,"run_at":"document_idle","js":["content-scripts/content.js"]}]}
```

## 2. Kiểm kê `extension/src/lib/**` và `src/types`

Môi trường: `browser` = `browser.*` của WXT, DOM = `document`/`window`/Node/Range…, `fetch` = fetch toàn cục, storage = gọi `browser.storage.*` trực tiếp.

Phân loại: **THUẦN** chuyển thẳng; **CỔNG** logic thuần nhưng đang chạm storage/mạng/API trình duyệt, cần interface; **Ở LẠI** DOM hoặc extension.

| File | Chức năng | Phụ thuộc môi trường | Phân loại | Đích |
|---|---|---|---|---|
| `types/index.ts` | Kiểu miền + Settings + hằng số UI | `TextFieldInfo` dùng `HTMLElement`/`DOMRect` | **tách** | miền → `core/types`; Settings, AI, `TextFieldInfo`, `Message` ở lại |
| `vocabulary/model.ts` | Mô hình sổ từ, migration, gộp | không | THUẦN | `core/vocabulary` |
| `vocabulary/browse.ts` | Tìm/lọc/sắp xếp | không | THUẦN | `core/vocabulary` |
| `vocabulary/review.ts` | SM-2, badge | không | THUẦN | `core/vocabulary` |
| `vocabulary/transfer.ts` | CSV/Anki/JSON, import | không | THUẦN | `core/vocabulary` |
| `vocabulary/store.ts` | Chủ sở hữu sổ (ghi tuần tự, `rev`, migration v1→v2) | đã có cổng `VocabularyStorage` (adapter ở background) | CỔNG | `core/vocabulary` qua `KeyValueStore` |
| `vocabulary/client.ts` | Đọc storage, gửi `VOCAB_COMMAND` | browser (runtime, storage) | Ở LẠI | adapter extension |
| `vocab-highlight/matcher.ts` | Tìm từ đã lưu trong chữ | không | THUẦN | `core/vocabulary` |
| `vocab-highlight/highlighter.ts` | Tô bằng CSS Highlight | DOM | Ở LẠI | |
| `suggestions/case.ts` | Giữ chữ hoa | không | THUẦN | `core/suggestions` |
| `suggestions/navigation.ts` | Lỗi theo con trỏ / lỗi kế tiếp | không | THUẦN | `core/suggestions` |
| `suggestions/resolve.ts` | Khớp gợi ý vào văn bản | `console.warn` | THUẦN | `core/suggestions` |
| `checker/types.ts` | Interface checker | không | THUẦN | `core/checker` |
| `checker/mock-checker.ts` | Quy tắc mock | không | THUẦN | `core/checker` |
| `checker/ai-checker.ts` | Checker AI | thư viện `ai` (mạng) | Ở LẠI (đề xuất, mục 7) | |
| `checker/index.ts` | Chọn checker theo `ENABLE_AI` | `config.ts` | Ở LẠI | |
| `ai/grammar-check.ts`, `ai/providers.ts` | Gọi LLM qua `ai`, `@ai-sdk/*` | thư viện nặng, mạng | Ở LẠI (đề xuất) | |
| `ai/prompts.ts` | Prompt kiểm tra ngữ pháp | không | THUẦN, ở lại cùng `ai/` | |
| `dictionary/types.ts` | Kiểu kết quả tra từ | không | THUẦN | `core/dictionary` |
| `dictionary/normalize.ts` | Chuẩn hoá từ tra | không | THUẦN | `core/dictionary` |
| `dictionary/wikitext.ts` | Parse wikitext | không | THUẦN | `core/dictionary` |
| `dictionary/sources.ts` | Link từ điển ngoài | không (cần `DictionarySourcePref` từ types) | THUẦN | `core/dictionary` |
| `dictionary/wiktionary.ts` | Gọi Wiktionary | `fetch`, `AbortSignal.timeout`, `URLSearchParams` | CỔNG | `core/dictionary`, fetch truyền vào |
| `dictionary/cache.ts` | LRU cache tra từ | đã có cổng `KeyValueStore` riêng | CỔNG | `core/dictionary` qua cổng chung |
| `grammar/types.ts` | Kiểu phân tích + tên message + URL mặc định + lệnh bật backend | không | **tách** | kiểu, `DEFAULT_BACKEND_URL`, `BACKEND_START_COMMAND` → core; tên message ở lại |
| `grammar/segments.ts` | Chia đoạn tô chữ | không | THUẦN | `core/grammar` |
| `grammar/rule.ts` | Đọc rule, chọn ngôn ngữ, ví dụ | không (dùng `chat/types`, `chat/prompts`) | THUẦN (+ tên message `GRAMMAR_RULE`) | `core/grammar` |
| `grammar/practice.ts` | Đọc kết quả chấm, lịch sử | không (+ `PRACTICE_SUBMIT`, `PRACTICE_HISTORY_KEY`) | THUẦN | `core/grammar` |
| `grammar/backend.ts` | Gọi backend, gom kết quả, cache | `FetchFn` đã truyền vào; kiểu `RequestInit`/`Response`/`DOMException`; `AbortController`, `setTimeout`; `CacheArea` | CỔNG | `core/grammar` |
| `grammar/analysis-ui.ts`, `rule-ui.ts`, `practice-ui.ts`, `page-highlight.ts` | Thẻ trên trang | DOM | Ở LẠI | |
| `chat/types.ts` | `GrammarCard`, `ChatSession`… | không | THUẦN | `core/chat` (đề xuất, mục 7) |
| `chat/prompts.ts` | Prompt chat, `TRUSTED_SOURCE_HOSTS`, `parseGrammarCard` | không | THUẦN | `core/chat` |
| `chat/chat.ts` | Gọi LLM | `ai` | Ở LẠI | |
| `chat/storage.ts` | Lịch sử chat, ngữ cảnh chờ | browser (storage local + session) | CỔNG, để US-21 | ở lại |
| `chat/source-preview.ts` | Tải và lọc trang nguồn | DOMParser, fetch | Ở LẠI | |
| `bookmarks.ts` | Đánh dấu | browser (storage local + onChanged) | CỔNG | `core/bookmarks` qua `KeyValueStore` (đề xuất subpath) |
| `selection/selection-info.ts` | Tách câu (thuần) + đọc vùng chọn (DOM) | DOM (một phần) | **tách** | `sentenceBounds`, `extractSentence`, `toLookupText`, `toSentenceText`, hằng số → `core/text`; phần DOM ở lại |
| `selection/context-menu.ts` | Hành vi menu chuột phải | không, nhưng gắn với menu của trình duyệt | Ở LẠI (import từ core) | |
| `selection/pronunciation.ts` | Chọn giọng fr, phát âm | `speechSynthesis` (đã có `SpeechLike` truyền vào) | Ở LẠI (để US-21 quyết) | |
| `selection/lookup-ui.ts`, `selection-lookup.ts`, `context-highlight.ts` | Thẻ tra từ, nút nổi | DOM | Ở LẠI | |
| `selection/messages.ts`, `audio-messages.ts` | Tên message | không | Ở LẠI (giao thức extension) | |
| `storage.ts` | Settings, API key, stats, cache kết quả kiểm tra | browser (sync, local) | Ở LẠI (Settings ở lại theo yêu cầu) | |
| `i18n.ts` | Chuỗi VI/EN/FR | không | THUẦN, ở lại (chuỗi UI, có chuỗi riêng của extension; để US-21) | |
| `commands.ts` | Phím tắt extension | `navigator` (truyền vào được) | Ở LẠI | |
| `config.ts` | `ENABLE_AI` | không | Ở LẠI (cờ build) | |
| `side-panel.ts` | Mở side panel | browser | Ở LẠI | |
| `editable-text.ts`, `utils.ts`, `text-rects.ts`, `focus.ts`, `theme.ts`, `page-theme.ts`, `download.ts`, `extension-context.ts` | Mô hình text, focus, theme… | DOM / window / localStorage | Ở LẠI | |
| `components/vocab.tsx`, `entrypoints/**` | UI React, content, background | React, DOM, browser | Ở LẠI | |

Ngoài `src/lib`: lịch sử luyện tập được ghi trực tiếp trong `entrypoints/background.ts` (hàng đợi `historyWrites`) và xoá trong `popup/PopupPractice.tsx`: logic ghi chuyển vào core (`PracticeHistoryStore` qua `KeyValueStore`), hai nơi này gọi qua adapter.

## 3. Đồ thị import (module thuộc diện chuyển)

Mũi tên: "import". `types` = phần miền của `types/index.ts`.

```
types ◄─────────────────────────────────────────────────────────────── (gần như mọi module)
  ▲
  ├── suggestions/case ◄── suggestions/resolve ◄── checker/mock-checker ◄── checker/types
  ├── suggestions/navigation
  ├── dictionary/types ◄── dictionary/wikitext ◄── dictionary/wiktionary ◄── dictionary/sources
  │        ▲          ◄── dictionary/cache            ▲
  │        │          dictionary/normalize ───────────┘
  │        └── vocabulary/model ◄── review ◄──┐
  │                        ▲    ◄── transfer ◄┴── vocabulary/store
  │                        └── browse (chỉ types)
  ├── vocab-highlight/matcher (chỉ types)
  ├── chat/types ◄── chat/prompts ◄── grammar/rule ◄── grammar/backend
  │        ▲                                 grammar/practice ◄──┘
  │        └── bookmarks                     grammar/types ◄── segments, backend
  └── selection-info (phần thuần, không import gì)
```

Thứ tự chuyển rút ra (lá trước): `types` → `suggestions` + `checker` → `vocabulary` (thuần) + `matcher` → `text` → `dictionary` → `chat` (thuần) + `grammar` → các store (vocabulary/store, bookmarks, practice history).

Khác với thứ tự gợi ý: `types` phải đi trước (bước 5 trong đề), vì mọi module thuần đều import `VocabEntry`, `GrammarSuggestion`, `UILanguage` từ `@/types`; core không import ngược từ extension được.

## 4. CI/release khi có workspace gốc

| Chỗ | Hiện tại | Ảnh hưởng | Sửa |
|---|---|---|---|
| `ci.yml` job `build`, `test`: `setup-node` | `cache-dependency-path: extension/package-lock.json` | lock chuyển lên gốc | `package-lock.json` |
| `ci.yml` `npm ci` | chạy trong `extension/` (`defaults.run.working-directory`) | phải chạy ở gốc để cài cả workspace | `working-directory: .` cho bước cài |
| `ci.yml` type check / test | chỉ extension | thiếu core | thêm `npm run typecheck -w @project3/core`, `npm test -w @project3/core` |
| `ci.yml` upload artifact | `path: .output/chrome-mv3/` | `defaults.run` không áp cho `uses:`, nên đường dẫn này tính từ gốc repo: **đã sai từ trước** (xem phát hiện thêm) | ghi nhận, chờ quyết |
| `ci.yml` `backend`, `docker` | | không đổi | |
| `release.yml` `setup-node`, `npm ci` | như CI | như CI | như CI |
| `release.yml` kiểm tra tag | `require('./package.json').version` trong `extension/` | vẫn đúng (bước vẫn chạy trong `extension/`) | không đổi |
| `release.yml` zip | `npm run zip`, `npm run zip:firefox`, file `extension/.output/*.zip` | sources zip phải chứa core (mục 5) | cấu hình `zip` trong `wxt.config.ts` |
| `release.yml` test | tsc + vitest + e2e extension | thiếu core | thêm như CI |

## 5. Sources zip cho Firefox

WXT 0.20.13 (`node_modules/wxt/dist/core/zip.mjs`): sources zip = mọi file dưới `zip.sourcesRoot` (mặc định là thư mục extension) qua `fast-glob` (`**/*`, bỏ `node_modules`, không vào thư mục ẩn), trừ `excludeSources` (mặc định: `web-ext.config.ts`, file ẩn, `__tests__`, `*.test.*`, `.output`), cộng `includeSources`.

Kết luận: đặt trong `wxt.config.ts`

```ts
zip: {
  sourcesRoot: '..',          // gốc repo: chứa package.json, package-lock.json của workspace và packages/core
  excludeSources: ['backend/**', 'frontend/**', 'docs/**', 'test/**', 'CLAUDE.md'],
}
```

Đường dẫn trong zip sẽ thành `extension/…`, `packages/core/…`, `package.json`, `package-lock.json`, `README.md`. Người duyệt build bằng `npm ci && npm run build:firefox -w extension` ở gốc. Mẫu `.output/**` mặc định của WXT tính theo thư mục extension nên không còn khớp khi đổi gốc, nhưng `.output` là thư mục ẩn nên vẫn bị bỏ. Sẽ chứng minh bằng `unzip -l` ở lát 1.

## 6. Kế hoạch lát

| Lát | Nội dung | E2E |
|---|---|---|
| 1 | Workspace gốc, `packages/core` (hàm mẫu + test), tsconfig thuần (`lib: ES2022`, `types: []`), vitest `node`, CI/release, `zip.sourcesRoot` | có |
| 2 | `ports/`: `KeyValueStore` (get nhiều key / set một lần / remove / watch), `Clock`, `HttpFetch` (kiểu tối thiểu), `createMemoryStore()`; adapter `browser.storage.{local,sync,session}` ở extension, thay 3 adapter viết tay trong `background.ts` | có |
| 3a | `core/types`: kiểu miền tách khỏi `types/index.ts` | có |
| 3b | `core/suggestions` + `core/checker` (mock, types) | |
| 3c | `core/vocabulary` thuần (model, browse, review, transfer, matcher) | |
| 3d | `core/text` (phần thuần của `selection-info.ts`) | |
| 3e | `core/dictionary` (types, normalize, wikitext, sources, wiktionary với fetch truyền vào, cache qua cổng) | có (cache tra từ) |
| 3f | `core/chat` (types, prompts) + `core/grammar` (types, segments, rule, practice, backend; cache qua cổng) | có |
| 3g | Store: `vocabulary/store.ts`, bookmarks, practice history vào core; test fixture dữ liệu cũ (a–d) và test chốt danh sách key | có |
| 4 | Dọn dẹp, README, `packages/core/README.md`, user-stories | có |

Mỗi lát: `git mv`, một commit, chạy đủ cổng kiểm tra. E2E chạy mất khoảng 70 s (thêm 16 s build), nên chạy được ở mọi lát; cột "E2E" là các lát bắt buộc.

## 7. Quyết định đã duyệt

1. Thêm subpath `./chat` (types, prompts), `./text` (tách câu), `./bookmarks`.
2. AI (`ai/*`, `checker/ai-checker.ts`, `checker/index.ts`, `chat/chat.ts`) ở lại extension; `core/checker` chỉ có mock và interface.
3. `fetch` được truyền vào (kiểu `HttpFetch` tối thiểu trong core), không dùng fetch toàn cục. `env.d.ts` của core chỉ khai báo `console`, `setTimeout`/`clearTimeout`, `URL`/`URLSearchParams`, `AbortController`/`AbortSignal`.
4. Tên message (`GRAMMAR_RULE`, `PRACTICE_SUBMIT`, `ANALYZE_GRAMMAR`, `VOCAB_COMMAND`…) ở lại extension, giá trị chuỗi giữ nguyên.
5. `KeyValueStore` theo lô: get nhiều key, set nhiều key trong một lần ghi (một sự kiện thay đổi), remove, watch.
6. File này là file tạm: xoá ở lát 4, số liệu chuyển vào mô tả commit/PR.
8. Tag `pre-us-20` dời từ `c332d64` sang `fa0b255`. Sửa các phát hiện của lát 1 (`verify.mjs` typecheck core, `allowScripts` của npm 11, trường `version` sót trong lockfile) trong một commit riêng trước lát 2.
7. Sửa đường dẫn `upload-artifact` trong `ci.yml` cùng lúc cập nhật CI (lát 1).

## 8. Phát hiện thêm (chưa sửa)

1. `docs/user-stories.md` ghi 236 vitest, thực tế 238.
2. **(Đã sửa ở lát 1, quyết định 7.)** `ci.yml`: hai bước `upload-artifact` dùng `path: .output/chrome-mv3/` và `.output/firefox-mv2/`. `defaults.run.working-directory` chỉ áp cho bước `run:`, nên đường dẫn tính từ gốc repo và không có file nào (mặc định `if-no-files-found: warn`, job vẫn xanh). Artifact build có lẽ chưa bao giờ được tải lên.
3. `extension/package.json`: `@webext-core/storage` không được import ở đâu trong `src/`. `zod` không được import trực tiếp (chỉ do `ai` kéo vào).
4. `.gitignore` gốc có `lib/` (cho Python) với ngoại lệ `!extension/src/lib/`: mọi thư mục `lib/` trong `packages/` sẽ bị bỏ qua. Core sẽ không dùng tên thư mục `lib`.
5. `test/index.html` (gốc) và `extension/test/index.html` giống hệt nhau; e2e dùng bản trong `extension/`.
6. `uv run pytest` cần `--system-certs` trên mạng công ty (CLAUDE.md chỉ ghi cho `uv sync`).
7. ~~Nhánh `ui_update` lệch `master`~~: đã xử lý ngoài US-20 (`master` cục bộ đã nhận `ui_update`, `2dc3fc4`, `fa0b255`). `master` cục bộ chưa push lên `origin/master`.
8. Mô tả trong `extension/package.json` ("Open-source AI-powered grammar and writing assistant") đã cũ so với manifest/README.
9. Cảnh báo khi build: dữ liệu Browserslist cũ 11 tháng; Rollup bỏ chú thích `@__PURE__` trong `zod`. Không ảnh hưởng kết quả.
