# Cài và thử app desktop TextChecker (Windows)

Hướng dẫn cho người trong nhóm cài bản build của app desktop (US-21) lên máy Windows và tự kiểm tra. Cách build bộ cài: `desktop/README.md`.

## 1. Chuẩn bị

- Windows 10 hoặc 11, 64-bit.
- WebView2 Runtime: Windows 11 có sẵn. Nếu máy chưa có, bộ cài tự tải về, nên lần cài đó cần mạng.
- Mạng internet: cần cho tab Tra từ (gọi fr.wiktionary.org và en.wiktionary.org). Các tab khác chạy không cần mạng.
- Bộ cài: tải ở trang **Releases** của repo trên GitHub (bản `TextChecker desktop x.y.z`, mục Assets; cách phát hành: `desktop/README.md`), hoặc tự build: sau `npm run tauri build` trong `desktop/`, có hai file:

| File | Kiểu | Cần quyền admin | Cài vào |
|---|---|---|---|
| `desktop\src-tauri\target\release\bundle\nsis\TextChecker_0.1.0_x64-setup.exe` | NSIS, cho người dùng hiện tại | Không | `%LOCALAPPDATA%\TextChecker` |
| `desktop\src-tauri\target\release\bundle\msi\TextChecker_0.1.0_x64_en-US.msi` | MSI, cho cả máy | Có (hộp thoại UAC) | `C:\Program Files\TextChecker` |

Chỉ cần MỘT trong hai. Nên dùng file `.exe` vì không cần admin. Dùng `.msi` khi máy công ty chặn chạy chương trình trong thư mục người dùng (xem mục 5).

Nếu chép bộ cài sang máy khác qua Teams, email, USB hoặc file zip, Windows đánh dấu file là "tải từ Internet". Trước khi chạy: chuột phải file → Properties → tab General → tích **Unblock** (nếu có dòng này) → OK. Nếu tải zip về thì làm việc này với file zip trước khi giải nén.

## 2. Cài bằng file .exe (khuyên dùng)

1. Đóng TextChecker nếu đang mở.
2. Nhấp đúp `TextChecker_0.1.0_x64-setup.exe`.
3. Nếu hiện màn hình xanh **"Windows protected your PC"** (SmartScreen: bộ cài chưa ký số, hoặc đã ký nhưng chứng chỉ còn mới; trang Release ghi bộ cài có ký hay không): bấm **More info** → **Run anyway**. Không có nút Run anyway thì xem mục 5.
4. Trình cài đặt bằng tiếng Anh:
   - **Welcome** → Next.
   - **Choose Install Location**: để mặc định `%LOCALAPPDATA%\TextChecker` → Install.
   - Trang cài đặt hiện log → Next. Nếu máy thiếu WebView2, log có dòng tải WebView2; mất mạng thì dừng ở đây (xem mục 5).
   - **Completing**: tích **Create desktop shortcut** nếu muốn, để **Run TextChecker** được tích → Finish.
5. App mở ra. Lần sau mở từ Start menu: gõ "TextChecker".

Cài lại khi đã có bản cùng phiên bản: trình cài hỏi **Already Installed**, chọn cài lại hoặc gỡ.

## 3. Cài bằng file .msi

1. Nhấp đúp `TextChecker_0.1.0_x64_en-US.msi`. Nếu SmartScreen cảnh báo: **More info** → **Run anyway**.
2. **Welcome** → Next → **Destination Folder** (mặc định `C:\Program Files\TextChecker`) → Next → **Install**.
3. Windows hỏi quyền admin (UAC): bấm **Yes**. Tài khoản không có quyền admin thì dùng file `.exe`.
4. Trang cuối: để tích **Launch TextChecker** → Finish.

Bản MSI tạo lối tắt ở Start menu và ngoài desktop, và thêm thư mục cài vào biến PATH. Bản `.exe` không sửa PATH.

## 4. Kiểm tra sau khi cài

Làm lần lượt. Kết quả khác với cột "Đúng khi" thì ghi lại bước, ảnh chụp màn hình và nội dung lỗi.

| # | Làm | Đúng khi |
|---|---|---|
| 1 | Mở app | Cửa sổ "TextChecker" có 7 tab: Kiểm tra văn bản, Tra từ, Sổ từ vựng, Đọc, Ngữ pháp, Sổ tay, Cài đặt (lần đầu bằng tiếng Việt). |
| 2 | Bấm `Ctrl+1` … `Ctrl+7`. Rồi bấm vào một tab và dùng phím mũi tên trái/phải | Chuyển đúng tab. Trên bàn phím AZERTY cũng chạy. |
| 3 | Tab Kiểm tra văn bản: dán `Je suis aller avec mon amis , c est beau.` → bấm Kiểm tra (hoặc `Ctrl+Enter`) | Có các chỗ gạch chân, mỗi chỗ có một thẻ gợi ý bên dưới. |
| 4 | Bấm « Áp dụng sửa lỗi » ở một thẻ, rồi « Sửa tất cả » | Văn bản được sửa, gạch chân tương ứng mất đi. Sau khi áp dụng bằng Enter, focus nhảy sang nút « Áp dụng sửa lỗi » kế tiếp. |
| 5 | Sửa văn bản sau khi kiểm tra | Hiện « Văn bản đã thay đổi. Bấm « Kiểm tra » để kiểm lại. » |
| 6 | Tab Tra từ: gõ `maison` → Enter | Thẻ có từ, loại từ, IPA, giống, phần Định nghĩa, Từ nguyên, Dịch (tiếng Anh). Lần đầu mất khoảng 1–2 giây. |
| 7 | Tra lại `maison` | Ra ngay (lấy từ cache). |
| 8 | Tra `mangé` | Thẻ ghi « Dạng của manger », bấm vào `manger` thì tra từ gốc. |
| 9 | Tra một chuỗi vô nghĩa, ví dụ `xqzwv` | Báo « Không tìm thấy « xqzwv » trong Wiktionary. » |
| 10 | Bấm « Xem đầy đủ trên Wiktionary ↗ » ở cuối thẻ | Trình duyệt mặc định mở trang Wiktionary. |
| 11 | Ngắt mạng (tắt Wi-Fi hoặc rút cáp) → tra một từ chưa tra bao giờ, ví dụ `fenêtre` | Báo « Không kết nối được tới Wiktionary. » và nút « Thử lại ». Bật mạng lại → « Thử lại » → ra kết quả. |
| 12 | Ở thẻ tra từ, bấm ☆ « Lưu vào sổ từ vựng » | Đổi thành ★ « Đã lưu ». Tab Sổ từ vựng có từ đó. |
| 13 | Tab Sổ từ vựng: đổi trạng thái (Mới / Đang học / Đã thuộc), tìm kiếm, lọc, sắp xếp, bấm « Tra », bấm ✕ | Mỗi thao tác cập nhật danh sách ngay. « Tra » mở tab Tra từ với từ đó. ✕ xoá từ khỏi sổ. |
| 14 | Tab Cài đặt, mục « Ngôn ngữ giao diện »: chọn English, rồi Français, rồi Tiếng Việt | Toàn bộ giao diện đổi ngôn ngữ ngay. |
| 15 | Mục « Giao diện sáng / tối »: chọn Sáng, Tối | Màu đổi ngay; chữ đọc rõ ở cả hai nền. |
| 16 | Chọn « Theo hệ thống », rồi đổi Windows: Settings → Personalization → Colors → Choose your mode (Light/Dark) | App đổi màu theo Windows, không cần mở lại. |
| 17 | Đóng app và mở lại | Ngôn ngữ, giao diện và sổ từ vẫn giữ nguyên. Màn hình lúc khởi động đã đúng ngôn ngữ, không nháy nền sáng khi đang ở chế độ tối. |
| 18 | Chỉ dùng bàn phím (Tab, Shift+Tab, Enter, Space, mũi tên) đi qua các tab Kiểm tra văn bản, Tra từ, Sổ từ vựng, Cài đặt | Làm được mọi thao tác chính, luôn thấy rõ phần tử đang được focus. |

Tra từ ở ứng dụng khác (phím tắt toàn hệ thống). Để TextChecker chạy (có thể thu nhỏ cửa sổ chính), rồi:

| # | Làm | Đúng khi |
|---|---|---|
| 19 | Copy một đoạn chữ bất kỳ (để kiểm clipboard). Mở Notepad, gõ `maison`, bôi đen, nhấn `Ctrl+Shift+D` | Một cửa sổ nhỏ hiện cạnh con trỏ chuột với thẻ tra từ « maison »; ô nhập đã có `maison`. Dán (`Ctrl+V`) ở đâu đó: ra đoạn chữ đã copy lúc đầu, không phải `maison`. |
| 20 | Trong cửa sổ nhỏ, bấm ☆ « Lưu vào sổ từ vựng » | Tab Sổ từ vựng ở cửa sổ chính có từ đó ngay. |
| 21 | Nhấn `Esc`; mở lại rồi bấm ra chỗ khác | Cửa sổ nhỏ ẩn đi cả hai lần. |
| 22 | Không bôi đen gì, nhấn `Ctrl+Shift+D` | Cửa sổ nhỏ hiện ô nhập trống và dòng « Không lấy được chữ đang chọn… ». Gõ một từ rồi Enter: ra thẻ tra từ. |
| 23 | Làm như bước 19 trong: Chrome hoặc Edge (trang web), Word, một file PDF mở bằng Edge, Zalo PC, trình đọc PDF khác nếu có | Ghi lại ứng dụng nào không ra chữ (ô nhập trống). |
| 24 | Bôi đen gần mép phải hoặc mép dưới màn hình rồi nhấn phím tắt | Cửa sổ nhỏ nằm trọn trong màn hình (lật sang trái hoặc lên trên con trỏ). |
| 25 | Cài đặt → mục Phím tắt → « Đổi phím » → nhấn `Alt+Shift+L` | Dòng phím tắt đổi thành `Alt+Shift+L`. Từ giờ `Ctrl+Shift+D` không làm gì, `Alt+Shift+L` mở cửa sổ nhỏ. Đóng mở lại app: vẫn là `Alt+Shift+L`. Bấm « Mặc định » để quay về `Ctrl+Shift+D`. |
| 26 | « Đổi phím » rồi nhấn `Ctrl+C` | Báo cần dùng Ctrl hoặc Alt kèm Shift (hoặc F1–F12); phím tắt không đổi. |
| 27 | Đóng cửa sổ chính | App thoát; phím tắt hết tác dụng (không có biểu tượng ở khay hệ thống: US-24 đã bỏ). Task Manager không còn tiến trình `backend.exe`. |

Đồng bộ sổ từ với extension (backend đi kèm app). Cần extension TextChecker trong Chrome hoặc Edge trên cùng máy:

| # | Làm | Đúng khi |
|---|---|---|
| 28 | Mở app, vào tab Cài đặt, mục « Đồng bộ sổ từ với extension » | Lúc đầu « Đang khởi động backend… », khoảng 20 giây sau đổi thành « Đồng bộ lần cuối lúc … » hoặc « Backend đang chạy, chưa đồng bộ lần nào. ». Task Manager có `backend.exe`. |
| 29 | Extension: Cài đặt → bật « Đồng bộ với app desktop » → « Đồng bộ ngay » | Báo « Đã đồng bộ lúc … ». Từ đã lưu trong extension hiện trong tab Sổ từ vựng của app (trong khoảng 30 giây). |
| 30 | Trong app, lưu một từ mới (☆), rồi mở popup của extension, tab Sổ từ | Từ đó có trong popup (mở popup là extension đồng bộ). |
| 31 | Xoá từ đó trong extension; đợi 30 giây | Từ biến mất khỏi Sổ từ vựng của app, và không quay lại sau khi đóng mở app. |
| 32 | Đóng app, rồi « Đồng bộ ngay » trong extension | Báo « Không kết nối được app desktop. App đã mở chưa? ». Sổ từ của extension không đổi. |
| 33 | Khi đang chạy backend dev (`uv run uvicorn app.main:app --port 8000`), mở app | Cài đặt ghi « Đang dùng backend đã chạy sẵn ở 127.0.0.1:8000 ». App không chạy `backend.exe` riêng. |

Đọc sách, ngữ pháp, sổ tay luyện tập (web app đọc sách nhúng vào app, cần backend đi kèm; ba tab này hiện chỉ có tiếng Việt):

| # | Làm | Đúng khi |
|---|---|---|
| 34 | Mở app, bấm ngay `Ctrl+4` (tab Đọc) | « Phần này cần backend đi kèm app. Đang khởi động… »; khoảng 20 giây sau hiện « Tủ sách » (hoặc « Tủ sách trống »), không có thanh tiêu đề « Grammaire en Contexte ». |
| 35 | « Tải lên tài liệu đầu tiên » (hoặc « Thêm tài liệu ») → chọn một file `.txt`, `.epub` hoặc `.pdf` có chữ tiếng Pháp → tải lên | Hộp chọn file của Windows mở ra; sau vài giây tài liệu mở ở chế độ đọc, câu có cấu trúc ngữ pháp được đánh dấu. Lần đầu chậm hơn khoảng 10 giây (nạp model). |
| 36 | Trong tài liệu (sau `Ctrl+4` focus ở thanh tab: bấm vào nội dung hoặc nhấn Tab một lần): `j`/`k` chọn câu, `e` giải thích, `p` luyện viết, bấm đúp một từ | Thẻ giải thích, khung luyện viết, popup tra từ hiện đúng. Nút sáng/tối và phím `d` không có (giao diện theo Cài đặt của app). |
| 37 | Tab Ngữ pháp (`Ctrl+5`) và Sổ tay (`Ctrl+6`) | Danh sách chủ điểm ngữ pháp; bảng tiến độ luyện tập. Bấm « Luyện tập » ở một chủ điểm, viết một câu, gửi: có kết quả; mở lại Sổ tay (`Ctrl+6`) thì có câu đó, không cần « Làm mới ». |
| 38 | Bấm vào trong tab Đọc rồi nhấn `Ctrl+1` | Về tab Kiểm tra văn bản (phím chuyển tab chạy cả khi đang ở trong phần đọc). |
| 39 | Cài đặt → Giao diện: Tối, rồi Sáng, rồi Theo hệ thống | Ba tab Đọc, Ngữ pháp, Sổ tay đổi theo ngay, không tải lại (tài liệu đang đọc vẫn mở). |
| 40 | Cài đặt → ngôn ngữ English hoặc Français, mở tab Read / Lecture | Tên tab đổi theo ngôn ngữ; trên cùng ghi « This section is only in Vietnamese for now. » (hoặc bản tiếng Pháp). |
| 41 | Xoá tài liệu đã tải lên (nút xoá trên thẻ tài liệu) | Hỏi xác nhận; đồng ý thì tài liệu biến mất. Đóng mở lại app: tài liệu khác vẫn còn. |
| 42 | Mở một tài liệu ở tab Đọc, sang Ngữ pháp, « Chi tiết & Bảng chia » ở một chủ điểm có trong sách → « Câu thực tế từ sách ». Rồi về Đọc, quay lại danh sách, sang Ngữ pháp mở lại | Lần đầu: « Câu trích từ sách: « <tên tài liệu> » » kèm câu trong sách (như bản web). Lần sau: « Chưa chọn tài liệu đọc ». |

Lưu ý khi đọc kết quả:
- Kiểm tra văn bản dùng bộ luật offline đơn giản (AI đang tắt), chỉ bắt một số lỗi mẫu như ở bước 3. Lời giải thích viết bằng tiếng Việt kèm tiếng Pháp, như trong extension.
- Dữ liệu của app desktop tách riêng khỏi extension: sổ từ trong extension không hiện ở đây.
- Phím tắt tra từ lấy chữ bằng cách tự nhấn `Ctrl+C` rồi trả lại clipboard cũ. Vì thế chữ vừa tra vẫn hiện trong lịch sử clipboard (`Win+V`), và ứng dụng không cho copy thì không lấy được chữ.
- App chạy kèm một backend (`backend.exe`, khoảng 180 MB, giải nén mỗi lần mở nên mất khoảng 20 giây mới sẵn sàng) ở `127.0.0.1:8000`, cũng là địa chỉ mặc định của extension: khi app mở, phần ngữ pháp của extension cũng dùng được. Dữ liệu của backend ở `%APPDATA%\com.textchecker.desktop\backend.db`, nhật ký ở `%LOCALAPPDATA%\com.textchecker.desktop\logs\backend.log`.
- Khi TextChecker chạy, `Ctrl+Shift+D` của ứng dụng khác (ví dụ « Bookmark all tabs » của Chrome) không chạy nữa. Cần phím đó thì đổi phím tắt ở bước 25.

## 5. Khi không cài hoặc không mở được

| Hiện tượng | Cách xử lý |
|---|---|
| SmartScreen chỉ có nút "Don't run", không có "More info" / "Run anyway" | Máy có chính sách chặn ứng dụng chưa ký số. Thử chuột phải file → Properties → Unblock. Vẫn bị chặn thì nhờ IT cho phép, hoặc dùng bản đã ký số (khi repo có chứng chỉ, `desktop/README.md` mục "Ký số"). |
| Bấm đúp bộ cài mà không có gì xảy ra, hoặc báo "This app has been blocked by your system administrator" | Chính sách công ty (AppLocker, Intune, Defender) chặn chương trình trong thư mục người dùng. Thử file `.msi` (cài vào Program Files, cần admin). Không được thì nhờ IT. |
| Phần mềm diệt virus xoá hoặc cách ly file | Bộ cài chưa ký số nên dễ bị nghi. Khôi phục file từ khu cách ly, hoặc nhờ IT thêm ngoại lệ. |
| Bộ cài `.exe` dừng ở bước tải WebView2 | Máy không có mạng hoặc proxy chặn. Cài WebView2 Runtime từ https://developer.microsoft.com/microsoft-edge/webview2/ (chọn "Evergreen Standalone Installer", x64), rồi chạy lại bộ cài. |
| `.msi` báo cần quyền admin, hoặc UAC hỏi mật khẩu admin | Tài khoản không có quyền admin: dùng file `.exe`. |
| App mở ra cửa sổ trắng, hoặc tắt ngay | Kiểm tra WebView2: Settings → Apps → Installed apps, tìm "Microsoft Edge WebView2 Runtime". Không có thì cài như dòng trên. |
| "TextChecker is running! Please close it first" khi cài lại hoặc gỡ | Đóng app (kể cả trong Task Manager: tiến trình `textchecker.exe`) rồi thử lại. |
| Tra từ luôn báo lỗi dù có mạng | Mạng chặn wiktionary.org: mở https://fr.wiktionary.org bằng trình duyệt để kiểm tra. |
| Cài đặt ghi « Cổng 8000 đang bị ứng dụng khác dùng » | Một chương trình khác giữ cổng 8000. Đóng nó (tìm chương trình đó bằng `netstat -ano` trong PowerShell, dòng có `:8000`) rồi mở lại app. Sổ từ trong app vẫn dùng được, chỉ không đồng bộ. |
| Cài đặt ghi « Không chạy được backend đi kèm app » | Xem `%LOCALAPPDATA%\com.textchecker.desktop\logs\backend.log`; diệt virus có thể chặn `backend.exe` tự giải nén vào `%TEMP%`. |
| Đã cài cả `.exe` và `.msi` | Có hai bản riêng. Gỡ một bản (mục 6). |
| Nhấn phím tắt mà không có gì hiện ra | TextChecker phải đang chạy (đóng cửa sổ chính là thoát app). Mở tab Cài đặt: nếu có dòng « Chưa bật được phím tắt này », ứng dụng khác đang giữ tổ hợp đó: bấm « Đổi phím » và chọn tổ hợp khác. |
| Cửa sổ nhỏ hiện nhưng ô nhập trống dù đã bôi đen | Ứng dụng đó không nhận `Ctrl+C` từ app khác: thường là ứng dụng chạy bằng quyền admin (Windows chặn), hoặc ứng dụng không cho copy (tài liệu khoá, Office hết bản quyền). Gõ từ vào ô nhập. Ghi lại tên ứng dụng. |
| Clipboard bị mất nội dung cũ sau khi tra | Ghi lại ứng dụng đang dùng và loại nội dung đã copy (chữ, ảnh, ô Excel…): một số loại đặc biệt có thể không trả lại được. |

Không cài được nhưng vẫn muốn thử: trên máy đã build, chạy thẳng `desktop\src-tauri\target\release\textchecker.exe` (không cần cài, vẫn cần WebView2). Dữ liệu ghi vào cùng chỗ như bản cài.

Khi báo lỗi, gửi kèm: bản Windows (Settings → System → About), file đã dùng (`.exe` hay `.msi`), ảnh chụp thông báo lỗi.

## 6. Dữ liệu và gỡ cài đặt

- Dữ liệu: `%APPDATA%\com.textchecker.desktop\local.json` (cài đặt, sổ từ, cache tra từ), `backend.db` (tài liệu đã tải lên, lịch sử luyện tập), thư mục `data\` (file tải lên, cache phân tích câu). Cache của WebView2: `%LOCALAPPDATA%\com.textchecker.desktop\`. Mở nhanh: Win+R → dán đường dẫn → Enter.
- Gỡ: Settings → Apps → Installed apps → TextChecker → Uninstall.
  - Bản `.exe`: màn hình gỡ có ô **Delete the application data**. Tích ô này thì xoá luôn hai thư mục trên; không tích thì sổ từ được giữ cho lần cài sau.
  - Bản `.msi`: dữ liệu luôn được giữ. Muốn xoá hẳn thì xoá tay hai thư mục trên.
- Muốn thử lại từ đầu như máy mới mà không cần gỡ: đóng app, xoá `%APPDATA%\com.textchecker.desktop\local.json`.
