# @project3/core

Logic TypeScript dùng chung cho extension (`extension/`) và app desktop (`desktop/`, US-21): sổ từ vựng, tra từ Wiktionary, gợi ý sửa lỗi, tách câu, client của backend ngữ pháp, bookmarks, lịch sử luyện tập.

## Nguyên tắc: core không biết trình duyệt

- Không import DOM, `window`, `document`, `chrome`, `browser`, Node (`fs`, `process`…) hay thư viện UI.
- Trình biên dịch tự kiểm điều này. `tsconfig.json` chỉ có `lib: ["ES2022"]` và `types: []`. Mọi API môi trường core được dùng phải khai báo trong [src/env.d.ts](src/env.d.ts), và chỉ khai báo API có ở cả trình duyệt, service worker, WebView2 và Node. Hiện có: `console.warn`, `setTimeout`/`clearTimeout`, `URL`, `URLSearchParams`, `AbortController`/`AbortSignal`. Thêm một dòng vào đây là một quyết định, nên ghi lý do bên cạnh.
- Storage và mạng đi qua các cổng trong [src/ports/](src/ports/): core không gọi `browser.storage` hay `fetch` toàn cục, app truyền adapter vào. Các store ghi dữ liệu nhận thêm một `Clock` (mặc định `Date.now`) để test được theo thời gian; vài cache chỉ trong bộ nhớ (`RuleCatalog`, `RuleDetailCache`) và `MockChecker` vẫn gọi `Date.now()` trực tiếp.
- Không đổi định dạng dữ liệu đã lưu: key và cấu trúc là dữ liệu người dùng đã phát hành (`AGENTS.md`, bất biến 1).
- Tên message giữa các phần của extension ở lại extension (bảng message trong [docs/agent/architecture.md](../../docs/agent/architecture.md)); core chỉ chứa kiểu của payload và reply.
- Import bên trong core dùng đường dẫn tương đối. Bên ngoài chỉ import qua subpath, không import thẳng file trong `src/`.

## Subpath

| Import | Nội dung |
|---|---|
| `@project3/core/types` | Kiểu miền: `VocabEntry`, `GrammarSuggestion`, `UILanguage`, nguồn từ điển |
| `@project3/core/ports` | `KeyValueStore`, `readKey`, `createMemoryStore`, `Clock`, `HttpFetch` |
| `@project3/core/suggestions` | Khớp gợi ý vào văn bản, giữ chữ hoa, lỗi theo con trỏ |
| `@project3/core/checker` | Interface `GrammarChecker` và `MockChecker` (checker AI ở extension) |
| `@project3/core/text` | Tách câu, câu ngữ cảnh, chữ đem đi tra |
| `@project3/core/dictionary` | `lookupWord` (Wiktionary, `fetch` truyền vào), parse wikitext, `LookupCache`, link từ điển ngoài |
| `@project3/core/vocabulary` | Mô hình sổ từ, `VocabularyStore` (ghi tuần tự, migration dữ liệu cũ), ôn tập SM-2, import/export, tìm từ đã lưu trong chữ |
| `@project3/core/chat` | Prompt của trợ lý, đọc thẻ ngữ pháp, danh sách nguồn tin cậy |
| `@project3/core/grammar` | Client backend (`analyzeWithBackend`, `fetchRule`, `submitPractice`…), `AnalysisCache`, rule, kết quả luyện tập, `PracticeHistoryStore` |
| `@project3/core/bookmarks` | Bookmarks (thẻ ngữ pháp, tài liệu) |
| `@project3/core/testing` | Chỉ cho test: `keyValueStoreContract`, các phép kiểm hợp đồng `KeyValueStore` mà mọi adapter phải qua |

Package xuất thẳng file `.ts`, không có bước build: Vite/WXT của app dùng nó sẽ bundle. `sideEffects: false` để phần không dùng bị bỏ khỏi bundle.

## Viết adapter cho một môi trường mới

Một adapter là một object thoả interface trong `src/ports/`, đặt ở app dùng nó, không đặt trong core. Hiện có:

- Extension: [browser-store.ts](../../extension/src/lib/platform/browser-store.ts) (`browser.storage.local/sync/session`) và [http.ts](../../extension/src/lib/platform/http.ts).
- Desktop (US-21): [tauri-store.ts](../../desktop/src/platform/tauri-store.ts) (file JSON của `tauri-plugin-store` trong thư mục dữ liệu của app) và [http.ts](../../desktop/src/platform/http.ts) (`fetch` của WebView2).

`KeyValueStore` theo đúng hợp đồng của `chrome.storage`, vì dữ liệu cũ được ghi bằng nó:

- `get(keys)` trả về giá trị của các key có dữ liệu; key không có thì vắng mặt trong kết quả.
- `set(items)` ghi mọi item trong một lần và báo một lần thay đổi. `VocabularyStore` dựa vào điều này: bản ghi `vocabulary` và các `vocab:<id>` phải được ghi cùng lúc.
- Giá trị là dữ liệu JSON (không có hàm, `Date`, `Map`; `undefined` bị bỏ).
- `watch(callback)` báo mọi thay đổi, kể cả thay đổi do cửa sổ hoặc tiến trình khác. Hàm trả về dùng để ngừng theo dõi. Adapter của desktop hiện chỉ báo thay đổi trong cùng cửa sổ (app có một cửa sổ); US-22 thêm cửa sổ popup thì phải báo cả thay đổi từ cửa sổ khác.

Adapter mới chạy [`keyValueStoreContract`](src/testing/key-value-store-contract.ts) trong test của nó (ví dụ [tauri-store.test.ts](../../desktop/src/platform/__tests__/tauri-store.test.ts)): mỗi mục là một hàm, chạy bằng một `it()`.

```ts
import { keyValueStoreContract } from '@project3/core/testing';

for (const c of keyValueStoreContract) it(c.name, () => c.run(() => makeEmptyStore()));
```

`HttpFetch` là phần nhỏ của `fetch` mà core cần (`method`, `headers`, `body` dạng chuỗi, `signal`, `credentials`; response có `ok`, `status`, `statusText`, `json()`, `text()`). `fetch` của trình duyệt và Node gán được thẳng cho nó.

## Kiểm thử

```bash
npm install            # ở gốc repo (npm workspaces)
cd packages/core
npm run typecheck      # src không có kiểu DOM/Node, rồi test với kiểu Node
npm test               # vitest, môi trường node
```

- Test đặt cạnh module trong `__tests__/` và dùng `createMemoryStore()` thay cho storage thật.
- [legacy-data.test.ts](src/vocabulary/__tests__/legacy-data.test.ts) chạy dữ liệu của các bản cũ (`dictionary` cũ, bookmarks cũ, sổ từ v1, v2) và so với `fixtures/legacy/*.expected.json`. Các file đó do code trước US-20 sinh ra; không sinh lại chúng từ code hiện tại.
- [storage-keys.test.ts](src/__tests__/storage-keys.test.ts) chốt danh sách key mà core ghi hoặc xoá ở từng vùng (local, sync, session).

Cổng kiểm tra của cả repo: `node scripts/verify.mjs --scope core` (hoặc `--scope all`).
