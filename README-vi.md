# Senior FE Interview Prep

**Ôn FDE:** Khi có `fde/fde-prep.json` trong dữ liệu được kéo lúc build, trang `/study-pages/fde` cho tìm nhanh cả tiếng Việt lẫn tiếng Anh, lọc theo JD, xem câu trả lời ngắn rồi mở giải thích. Trang `/study-pages/fde/cheat-sheet` gói phần giới thiệu, câu gỡ bí và câu hỏi dành cho người phỏng vấn. Hai trang có `noindex`, dùng chế độ sáng/tối sẵn có. Trang đã tải vẫn tìm được khi mất mạng, nhưng tải lại khi hoàn toàn offline chưa được hỗ trợ. Phải gộp PR dữ liệu trước PR ứng dụng, chỉ sau khi Parker duyệt; không tự gộp hay triển khai.

> 🌍 **Language / Ngôn ngữ:** [🇬🇧 English](./README.md) | [🇻🇳 Tiếng Việt](./README-vi.md)

App Nuxt để **ôn phỏng vấn Senior Frontend**: knowledge base song ngữ, kế hoạch 30 ngày, lộ trình thực hành tuỳ chọn, và ngân hàng Q&A khoá PIN.

**Live:** [parker-interview-senior-fe.vercel.app](https://parker-interview-senior-fe.vercel.app)

## Bắt đầu tại đây (agent)

| Tài liệu | Mục đích |
| --- | --- |
| [AGENTS.md](./AGENTS.md) | Quy tắc, kiểm tra và quy trình chuẩn |
| [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) | Sự thật dự án, cấm, mục mở, changelog |
| [STRUCTURE.md](./STRUCTURE.md) | Bố cục và đặt tên module |
| [docs/README.md](./docs/README.md) | Mục lục thư mục `docs/` |
| [docs/LESSONS.md](./docs/LESSONS.md) | Nhật ký bài học |
| [docs/specs/](./docs/specs/) | Spec tính năng |
| [Spec nội dung phẳng](./docs/specs/2026-12-30-study-content-flatten.md) | Quy tắc cần đạt cho nội dung phẳng bên trong các mục ôn tập |

Skill cho agent: xem [.agents/skills/](.agents/skills/) (mỗi skill một `SKILL.md`).

## Tính năng

- **Knowledge base** — 23 chủ đề vi/en (gồm giáo trình backend), sidebar, tìm full-text, TOC lồng heading
- **Kế hoạch 30 ngày** — checkpoint theo ngày, thuật toán, xem / sửa tiến độ
- **Lộ trình thực hành** — các bước theo milestone (`/practice`) từ thư mục `practice/` tuỳ chọn trong data repo
- **Practice Design** — gallery màn hình + spec đánh số (`/practice/design`); ẩn khi thiếu `practice/design/`
- **Interview Q&A** — câu trả lời mẫu sau mã 6 số
- **Ôn FDE:** trang `/study-pages/fde` tìm nhanh nội dung song ngữ ngay trên trình duyệt, lọc theo JD, mở giải thích chi tiết và xem `/study-pages/fde/cheat-sheet`; chỉ hiện khi dữ liệu kéo về có `fde/fde-prep.json`. Trên Vercel, địa chỉ cũ `/fde` và `/fde/cheat-sheet` chuyển hướng 301 sang đây; `npm run dev` không áp dụng chuyển hướng này. Hai trang có `noindex`, dùng giao diện sáng/tối sẵn có. Trang đã tải vẫn tìm được khi mất mạng, nhưng chưa hỗ trợ tải lại hoàn toàn offline.
- **Tóm tắt vị trí FDE:** `src/modules/fde/utils/fde-jd-summary.util.ts` dựng phần vai trò, sáu yêu cầu và mục đích từ các câu chung do dự án tự viết trong file ngôn ngữ, theo ngôn ngữ giao diện hiện tại. Cả hai trang FDE hiển thị phần này ở gần đầu trang qua khung trang dùng chung, đóng cho đến khi được mở. Được kiểm tra bởi `tests/fde-jd-summary.test.ts`.
- **Ba nhóm của cheat sheet FDE** — trên `/study-pages/fde/cheat-sheet`, ba nhóm (`pitch`, `rescue`, `ask`) dùng mục đóng/mở chung. Ba nhóm mở sẵn, đóng được từng nhóm, địa chỉ `#pitch`, `#rescue` hoặc `#ask` trỏ tới từng nhóm, và trạng thái không được lưu. Khối tóm tắt vị trí phía trên vẫn đóng sẵn. Được kiểm tra bởi `tests/study-cheat-sections.test.ts`.
- **Module theo JD:** `/jd` liệt kê các bộ ôn tập đang dùng cùng với FDE; `/jd/<slug>` hiển thị câu trả lời ngắn trước phần giải thích, còn `/search` tìm nội dung song ngữ. Ví dụ giả định về điểm focus không chứa JD thật. Khi chưa có `modules/`, FDE vẫn hiện. Trong chế độ sửa, nút Xóa xuất hiện trên thẻ và trang module (trừ FDE); bộ lọc Đã lưu trữ cho biết hạn khôi phục và có nút Khôi phục. Website không tự xóa dữ liệu: hãy sao chép lệnh hiển thị rồi gửi trong chat riêng với bot. Bot yêu cầu xác nhận trước khi lưu trữ; lệnh khôi phục hiện được bot xử lý trực tiếp. Nếu đã cấu hình tên bot, liên kết chỉ mở chat, không đính kèm lệnh hoặc thông tin riêng tư. Bot chưa nhận deep link cho thao tác lưu trữ/khôi phục; token `jd_` hiện chỉ mở lượt duyệt công việc. Khách không xem được danh sách đã lưu trữ, và đường dẫn của module đã lưu trữ hoạt động như module không tồn tại. Tính năng so sánh sẽ làm sau.
- **Ôn phỏng vấn FE** — trang ôn tĩnh song ngữ tại `/page/fe-interview.html` (phục vụ từ `public/page/`, không qua route Vue); có tóm tắt vị trí (vi/en, theo brief không chính thức) ngay dưới tiêu đề trang; trang không nêu tên khách hàng hay công ty
- **Bộ ôn tập** — Một bộ ôn tập đã xuất bản, được liệt kê trên `/study-pages`, và mở bằng mã PIN phỏng vấn.
- **Trang ôn tập khoá PIN** — trang bộ ôn tập tại `/study-pages/<slug>` mở bằng cùng mã PIN 6 số với Interview Q&A. Màn hình PIN của trang có tiêu đề, gợi ý và thông báo sai mã riêng, và bộ không tồn tại có thông báo không tìm thấy riêng, trong `en.json` và `vi.json`; `/interview` giữ nguyên chữ. Trên trang này, ô nhập PIN nằm ngay trong trang, dưới thanh trên cùng, nên khi đang khoá vẫn quay lại, về trang chủ, đổi ngôn ngữ và giao diện được, còn dòng báo lỗi dùng màu đỏ sáng hơn ở giao diện tối; `/interview` vẫn dùng hộp thoại che toàn màn hình. Được kiểm tra bằng `tests/study-page-route.test.ts`.
- **Kiểm tra khoá trang ôn tập** — `node scripts/check-study-lock.mjs` build ứng dụng trong một bản sao tạm, thêm vài bộ ôn tập giả làm mồi vào nội dung, và báo lỗi nếu chữ của bộ lọt vào file công khai, hoặc vào phản hồi của server đã build cho người chưa nhập PIN, kể cả metadata của trang và thông báo lỗi; cũng báo lỗi nếu trang ôn tập bị prerender, mã của trang ôn tập dùng bộ nhớ trình duyệt, hoặc repo có server middleware hay handler khai trong cấu hình. Script đăng nhập bằng PIN giả, báo lỗi nếu bộ mồi cùng chủ đề của nó không hiện ra, rồi hỏi lại khi không còn phiên. `--content <dir>` để kiểm tra một thư mục nội dung khác. Được kiểm tra bằng `tests/study-lock-script.test.ts`. Ngoại lệ duy nhất của quy tắc bộ nhớ là file lưu checklist: file phải đúng từng byte với mã băm ghi trong script. Script còn chạy file đó trong một tiến trình riêng với trình duyệt giả, đưa từng đoạn chữ của bộ mà nó đang tìm vào làm slug, mục đánh dấu, id được đánh dấu và đối số thừa, rồi báo lỗi nếu file export gì ngoài hai hàm của nó, gọi `setItem` với bất cứ gì ngoài đúng một id thử đã đánh dấu, đọc một biến toàn cục của trình duyệt có trong danh sách của script như `window` hay `document`, hoặc đọc, gán hay xoá thành phần nào khác của `localStorage` ngoài `getItem`, `setItem` và `removeItem`. Lần chạy này không cho biết file làm gì trong những điều kiện mà nó không tạo ra (cần Node 22.18 trở lên).
- **Script trang tĩnh cho các mục đóng** — trang ôn tĩnh mở chủ đề đang đóng khi có kết quả tìm kiếm bên trong, vẫn hoạt động khi địa chỉ có đoạn fragment sai định dạng, bỏ qua các mục đang ẩn khi làm nổi bật mục lục và giữ bộ lọc ở vị trí cũ; được kiểm tra bởi `tests/static-page-collapse.test.ts`.
- **Mục đóng/mở trên trang ôn tĩnh** — khối tóm tắt vị trí và 15 mục đánh số mở và đóng được, tất cả đóng sẵn; liên kết tới một khối, kết quả tìm kiếm và nút mở hết mục sẽ mở khối đó, và kiểu in bao gồm cả nội dung đang đóng; được kiểm tra bởi `tests/static-page-collapse.test.ts` và `tests/static-page-jd-summary.test.ts`.
- **Nội dung phẳng trên trang ôn tĩnh** — nội dung trong các mục đánh số được nhóm bằng kiểu chữ, khoảng cách và đường kẻ thay cho các khung lồng nhau; khối code, bảng cuộn ngang và các nút bấm và bộ lọc vẫn giữ khung; các quy tắc CSS được kiểm tra bởi `tests/static-page-flat-content.test.ts`.
- **Ô bảng xếp dọc trên trang ôn tĩnh** — trên màn hình rộng từ 640 px trở xuống, mỗi ô của bảng xếp dọc giữ chữ và code đi liền nhau bên cạnh nhãn cột; các quy tắc CSS được kiểm tra bởi `tests/static-page-flat-content.test.ts`.
- **Nội dung phẳng trên trang bộ ôn tập** — bên trong một mục, không khối bọc nào tự vẽ khung; khối code, hộp cuộn của bảng, nút bấm, ô đánh dấu và hộp thoại đặt lại vẫn giữ khung. `tests/study-flat-content.test.ts` đọc mã nguồn của view và các component khối để kiểm tra việc này.
- **Markdown của trang ôn tập** — `src/modules/study-pages/utils/study-markdown.util.ts` chứa `renderFdeDetail` (đổi markdown thành HTML an toàn) và `plainStudyText`; trang ôn theo JD (`/jd/<slug>`) lấy `renderFdeDetail` từ đây; được kiểm tra bằng `tests/fde-markdown.test.ts` và `tests/markdown-escaping.test.ts`.
- **Menu trang ôn tập** — `/study-pages` liệt kê trang ôn tĩnh, trang ôn FDE (`/study-pages/fde`), rồi đến các bộ ôn tập đã xuất bản; mỗi mục có nút Mở, thẻ của bộ ghi Đã khóa. Khi danh sách bộ đang tải hoặc tải lỗi, hai thẻ đầu vẫn còn và bên dưới hiện thông báo, kèm nút Thử lại khi lỗi. Mục FDE vẫn hiện khi dữ liệu kéo về không có nội dung FDE. `tests/study-pages-menu.test.ts` từ chối mục Vue không có file trang riêng trong `pages/study-pages/`. Được kiểm tra bởi `tests/study-pages-menu-packs.test.ts`.
- **Nhãn menu cho bộ ôn tập** — `en.json` và `vi.json` có các nhãn `studyPages` `locked`, `listLoading` và `listError` cho danh sách bộ ôn tập trong menu.
- **Danh sách trong menu trang ôn tập** — `src/modules/study-pages/utils/study-pages-merge.util.ts` đổi kết quả của API danh sách thành thẻ menu và xếp sau trang tĩnh và trang FDE, theo thứ tự của bộ rồi đến slug. Được kiểm tra bởi `tests/study-pages-merge.test.ts`. Menu trang ôn tập dùng phần này.
- **API bộ ôn tập** — `GET /api/study-pages/<slug>` chỉ trả một bộ ôn tập đã xuất bản cho phiên Interview hợp lệ. Không có phiên thì trả 401, hoặc 503 khi chưa cấu hình mã PIN; bản nháp và slug lạ trả 404. Được kiểm tra bởi `tests/study-pages-api.test.ts`. Trang bộ ôn tập dùng API này.
- **Chủ đề dùng chung trong bộ ôn tập** — `GET /api/study-pages/<slug>` thêm từng chủ đề khai trong `sharedTopicRefs` (`study-topics/<id>.json`) vào cuối `sections` của bộ, theo đúng thứ tự khai báo, và chỉ sau khi đã qua cùng các bước kiểm tra phiên đăng nhập và bộ đã xuất bản. Chủ đề không đọc được thì trả 500. `knowledgeBaseRefs` được trả về y như đã viết, và không mục nào trong ngân hàng Q&A được đọc. Được kiểm tra bởi `tests/study-pages-refs.test.ts`.
- **Soạn bộ ôn tập** — [docs/study-pack-template.md](./docs/study-pack-template.md) là mẫu và checklist khi thêm bộ mới; mỗi bộ là một `pack.json` và file lạ trong `study-packs/` hoặc `study-topics/` sẽ chặn mọi lần deploy; `tests/study-pack-template.test.ts` giữ ví dụ trong template hợp lệ.
- **Mô hình mục lục của bộ ôn tập** — `src/modules/study-pages/utils/study-toc-model.util.ts` liệt kê các phần của bộ, gồm cả chủ đề dùng chung, rồi đến câu hỏi phỏng vấn, câu hỏi hỏi lại, checklist và nguồn. Danh sách cuối trang nào rỗng thì bỏ qua, và mục có id được truyền vào được đánh dấu là đang đọc. Id của các khối cuối trang có `_`, nên không id phần hay chủ đề nào trùng được. Được kiểm tra bởi `tests/study-toc-model.test.ts`. Trang bộ ôn tập dùng mô hình này.
- **Lưu checklist của bộ ôn tập** — `src/modules/study-pages/utils/study-checklist-storage.util.ts` lưu mục checklist nào của một bộ đã được đánh dấu, trong `localStorage` với khoá `study-checklist:<slug>`, dạng `{"v":1,"checked":[id mục]}`: không có chữ của bộ, mã PIN hay token. Dữ liệu vẫn còn khi phiên PIN kết thúc, nên trên trình duyệt đó có thể đọc slug và các id đã đánh dấu mà không cần PIN. Giá trị không đọc được, hoặc bộ nhớ bị chặn, được đọc là chưa đánh dấu gì, và lưu vào bộ nhớ bị chặn hay đã đầy thì không thành công; id mà bộ không còn thì bị bỏ qua, và khi không còn đánh dấu nào thì dữ liệu bị xoá. Được kiểm tra bởi `tests/study-checklist-storage.test.ts`. Các ô checklist dùng phần này.
- **Ô đánh dấu checklist của bộ ôn tập** — `src/modules/study-pages/components/StudyChecklist/StudyChecklist.vue` vẽ các mục checklist của một bộ thành ô đánh dấu. Server gửi các ô chưa đánh dấu và đang khoá; sau khi được gắn vào trang, component mới đọc mục nào đã đánh dấu, và lưu mỗi lần bấm qua tiện ích lưu trữ, chỉ component này import tiện ích đó. Ô vẫn được đánh dấu khi trình duyệt không lưu được. Nút **Đặt lại checklist** hỏi lại trong một hộp thoại, rồi bỏ mọi đánh dấu và cho **Hoàn tác** tới khi bấm một ô hoặc danh sách rời màn hình. Được kiểm tra bởi `tests/study-checklist-ui.test.ts`. Trang bộ ôn tập hiển thị phần này trong khối checklist.
- **Chuyển bộ ôn tập thành dữ liệu hiển thị** — `src/modules/study-pages/utils/study-pack-mapping.util.ts` đổi một bộ thành dữ liệu mà phần bài học, phần tóm tắt vị trí và thẻ câu hỏi cần. Các bài học được lấy theo một ngôn ngữ, đúng thứ tự trong bộ: mức ưu tiên, tiêu đề, tóm tắt, giải thích, điểm chính, lỗi thường gặp, bảng, sơ đồ, ví dụ mã và tự kiểm tra. Phần đầu tiên tên `jd-summary` không nằm trong các bài học mà thành phần tóm tắt vị trí, còn câu hỏi phỏng vấn thành các thẻ `iq_1`, `iq_2` trở đi; cả hai giữ đủ hai ngôn ngữ. Danh sách hoặc đoạn chữ nào của một phần hay một câu hỏi không có thì trả về rỗng, còn phần vai trò không có thì vẫn để trống; điều này không áp dụng cho giá trị `null` hay bảng không có hàng, còn mức ưu tiên thiếu thì vẫn để trống. Văn bản giữ nguyên như đã viết, chưa đổi thành HTML. Phần này cũng lấy câu hỏi hỏi lại, checklist và nguồn theo một ngôn ngữ; một nguồn chỉ có liên kết khi địa chỉ là `https:` không kèm tên đăng nhập hay mật khẩu, hoặc là đường dẫn nằm trong `/docs/`. Được kiểm tra bởi `tests/study-pack-mapping.test.ts` với một bộ ôn tập hư cấu thứ hai. Trang bộ ôn tập dùng phần bài học, phần tóm tắt vị trí, thẻ câu hỏi và ba danh sách cuối bài.
- **Mục bài học của trang ôn tập** — `src/modules/study-pages/components/StudySection/StudySection.vue` hiện phần tóm tắt, phần giải thích, các điểm chính và các lỗi thường gặp của một bài học dưới tiêu đề riêng, trong đó `components/KeyPoints/KeyPoints.vue` và `components/CommonMistakes/CommonMistakes.vue` liệt kê mỗi điểm và mỗi lỗi thành một mục, tất cả qua `renderFdeDetail`: HTML viết trong nội dung bộ hiện thành chữ, còn liên kết và ảnh không thành phần tử. Bên dưới đoạn giải thích, `components/StudyTable/StudyTable.vue` vẽ mỗi bảng trong một khung riêng, cuộn ngang được và nhận tiêu điểm bàn phím, mỗi ô hiện đúng chữ đã viết. Tiếp theo, mỗi sơ đồ hiện thành chữ giữ nguyên cách trình bày trong khung giống khối mã, không có gì được chạy. Sau đó, mỗi ví dụ mã hiện thành chữ trong khung cùng kiểu, bằng `components/CodeExample/CodeExample.vue`, không có tiêu đề và không ghi tên ngôn ngữ. Khi in, dòng dài trong khối mã và sơ đồ được xuống dòng. Cuối cùng, dưới tiêu đề tự kiểm tra, `components/SelfCheck/SelfCheck.vue` hiện mỗi câu hỏi của bài học kèm một nút để hiện và ẩn đáp án. Phần nào bộ để trống thì không có tiêu đề. Trang bộ ôn tập dùng thành phần này và không vẽ khung quanh mỗi mục; được kiểm tra bằng `tests/study-page-route.test.ts`, `tests/study-pack-mapping.test.ts`, `tests/study-table.test.ts` và `tests/study-code.test.ts`.
- **Ví dụ mã của trang ôn tập** — `src/modules/study-pages/components/CodeExample/CodeExample.vue` hiện một ví dụ mã thành chữ giữ nguyên cách trình bày, trong một vùng cuộn ngang được và nhận tiêu điểm bàn phím. Mã không được chạy hay tô màu cú pháp, và `lang` của bộ không được hiện. Được kiểm tra bởi `tests/study-code.test.ts` và `tests/study-pack-mapping.test.ts`. Trang bộ ôn tập dùng thành phần này.
- **Tự kiểm tra của trang ôn tập** — `src/modules/study-pages/components/SelfCheck/SelfCheck.vue` hiện một câu tự kiểm tra kèm một nút để hiện và ẩn đáp án. Đáp án ẩn sẵn và chỉ được đưa vào trang khi bấm nút. Đáp án được vẽ bằng `renderFdeDetail`, còn câu hỏi hiện đúng chữ đã viết. Khi in thì không có nút, và chỉ đáp án đang mở được in. Được kiểm tra bởi `tests/study-self-check.test.ts`. Trang bộ ôn tập dùng thành phần này.
- **Nhãn hiển thị của trang ôn tập** — `en.json` và `vi.json` có các nhãn `studyPages` cho mục lục (`toc`, `currentSection`, `openToc`), các phần trong một mục (`summary`, `explanation`, `keyPoints`, `commonMistakes`) và tiêu đề các khối cuối trang (`interviewQuestions`, `askInterviewer`, `checklist`, `sources`). Được kiểm tra bởi `tests/study-renderer-locales.test.ts`. Trang bộ ôn tập dùng các nhãn mục lục và tất cả tiêu đề này.
- **Nhãn của các phần tương tác trên trang ôn tập** — `en.json` và `vi.json` có các nhãn `studyPages` cho phần tự kiểm tra (`selfCheck`, `showAnswer`, `hideAnswer`), câu trả lời phỏng vấn chi tiết (`showDetail`, `hideDetail`) và việc đặt lại checklist (`resetChecklist`, `resetConfirm`, `resetWarning`, `resetDone`, `resetCancel`, `resetUndo`). Được kiểm tra bởi `tests/study-component-locales.test.ts`. Trang bộ ôn tập dùng tất cả các nhãn này.
- **Danh sách mục lục của trang ôn tập** — `src/modules/study-pages/components/StudyToc/StudyToc.vue` hiện các mục được truyền vào thành danh sách điều hướng gồm liên kết `#id` và đánh dấu mục đang đọc. Từ `md` trở lên là danh sách bên cạnh; màn hình nhỏ hơn có một thanh nằm dưới header, ghi tên mục đang đọc và mở danh sách. Chọn một mục thì khối đó được mở, cuộn tới và nhận focus. Trang bộ ôn tập dùng danh sách này cho các mục của bộ: dấu mục đang đọc đi theo khi cuộn, tới cuối trang thì đánh dấu mục cuối; mục vừa chọn hoặc có tên trên địa chỉ giữ dấu cho tới khi nó dịch chuyển. Khi chọn, mục đó được ghi vào địa chỉ mà không thêm bước mới vào lịch sử trình duyệt. Danh sách tự giữ mục được đánh dấu trong tầm nhìn, và bấm ra ngoài danh sách đang mở trên điện thoại thì danh sách đóng lại. Sau các mục của bộ là câu hỏi phỏng vấn, câu hỏi hỏi lại, checklist và nguồn; khối nào bộ để trống thì không được liệt kê. Được kiểm tra bởi `tests/study-toc-chrome.test.ts` và `tests/study-page-route.test.ts`.
- **API danh sách bộ ôn tập** — `GET /api/study-pages` không cần phiên đăng nhập và chỉ trả các trường cho menu của những bộ ôn tập đã xuất bản: slug, tiêu đề, mô tả, thẻ chủ đề, thứ tự và `locked`. Nội dung bộ vẫn nằm sau `GET /api/study-pages/<slug>`. Được kiểm tra bởi `tests/study-pages-list-api.test.ts`. Menu trang ôn tập dùng API này.
- **Phiên PIN dùng chung** — `src/modules/interview-qa/composables/use-interview-session.composable.ts` giữ các bước mở khoá và khoá lại bằng mã PIN mà `/interview` đang dùng, còn `InterviewPinGate` nhận thêm tiêu đề, gợi ý và id của thẻ tiêu đề tuỳ chọn; được kiểm tra bằng `tests/interview-unlock-regression.test.ts`. Trang bộ ôn tập dùng cả hai.
- **Kiểm tra yêu cầu đăng nhập** — `server/utils/signInCheck.ts` giữ một bước kiểm tra phía server cho yêu cầu đăng nhập. Cả hai route đăng nhập dùng bước này. Được kiểm tra bằng `tests/auth-signin-check.test.ts` và `tests/auth-signin-routes.test.ts`.
- **Bộ nạp bộ ôn tập** — `src/modules/study-pages/composables/use-study-pack.composable.ts` nạp một bộ ôn tập cùng trạng thái khoá, hỏi lại một lần bằng token dự phòng khi câu trả lời đầu tiên là bị khoá, và mở khoá qua phiên PIN dùng chung mà không tải ngân hàng câu hỏi. Bộ nạp hỏi lại khi tab hiện trở lại hoặc trang được khôi phục từ bộ nhớ đệm quay lại/tiến tới, và ẩn bộ ôn tập đang mở khi phiên đã hết hoặc token đã lưu bị xoá ở tab khác; được kiểm tra bằng `tests/study-pack-session.test.ts`. Trang bộ ôn tập dùng nó.
- **Trang bộ ôn tập** — `/study-pages/<slug>` hiển thị `src/modules/study-pages/views/StudyPackView.vue`: cổng PIN, tiêu đề bộ, khối tóm tắt vị trí lấy từ phần `jd-summary` đứng đầu, mỗi phần còn lại là một mục đóng sẵn có mức ưu tiên, tóm tắt, giải thích, bảng, sơ đồ, ví dụ mã, điểm chính, lỗi thường gặp và câu tự kiểm tra, rồi đến một mục đóng sẵn gồm một thẻ cho mỗi câu hỏi phỏng vấn khi bộ có câu hỏi, tiếp theo là các mục đóng sẵn cho câu hỏi hỏi lại, checklist và nguồn khi bộ có nội dung, do `src/modules/study-pages/components/StudyClosing/StudyClosing.vue` vẽ, và các màn hết phiên, không tìm thấy, chưa cấu hình mã PIN và tải lỗi. Checklist là danh sách ô đánh dấu; trình duyệt này giữ các đánh dấu, kể cả sau khi phiên PIN kết thúc, và có nút đặt lại hoàn tác được. Nguồn có địa chỉ được phép liên kết sẽ mở trong tab mới với `noopener noreferrer`; nguồn khác chỉ hiện tiêu đề. Liên kết tới một mục trên địa chỉ sẽ mở và đưa tiêu điểm vào mục đó. Khi in, các mục dùng hết chiều rộng. Trang được gửi với `private, no-store` và `noindex`, trả 404 cho bộ không tồn tại hoặc còn là bản nháp khi cookie phiên hợp lệ. Được kiểm tra bằng `tests/study-page-route.test.ts`. Menu trang ôn tập dẫn tới các bộ đã xuất bản.
- **Mở hết và thu gọn hết mục của bộ ôn tập** — `src/modules/study-pages/views/StudyPackView.vue` có hai nút **Mở hết mục** và **Thu gọn hết mục** (`studyPages.openAll`, `studyPages.closeAll`) dưới khối tóm tắt vị trí. Hai nút mở hoặc đóng mọi mục của bộ, gồm cả khối tóm tắt và các khối cuối, và không mở đáp án nào. Sau khi bấm, trang cuộn để giữ nút vừa bấm ở chỗ cũ, trong mức trang còn cuộn được. Hai nút không được in và không lưu gì. Được kiểm tra bởi `tests/study-open-all.test.ts`.
- **Mở mục trên trang ôn tập** — `src/modules/study-pages/utils/study-reveal.util.ts` mở phần đang che một đích, cuộn tới đích theo id, và mở hoặc đóng tất cả mục ôn; mục đóng/mở dùng chung gọi nó, trên hai trang FDE qua khối tóm tắt vị trí; được kiểm tra bằng `tests/study-collapsible.test.ts`.
- **Mục đóng/mở dùng chung của trang ôn tập** — `src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue` là mục đóng/mở dùng thẻ sẵn có của trình duyệt, đóng sẵn, tự mở khi có liên kết tới nó hoặc vào bên trong, và có quy tắc in cho nội dung đang đóng; hai trang FDE dùng qua khối tóm tắt vị trí; được kiểm tra bằng `tests/study-collapsible.test.ts`.
- **Ánh xạ nội dung ôn FDE** — `src/modules/fde/utils/fde-study-view.util.ts` chuyển một mục FDE sang thẻ hỏi đáp dùng chung và một kết quả tìm kiếm sang đoạn trích dùng chung; trang ôn FDE đang dùng; được kiểm tra bằng `tests/fde-study-view.test.ts`.
- **Thẻ hỏi đáp của trang ôn tập** — `src/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue` là thẻ câu hỏi dùng chung, có nút mở đáp án, markdown an toàn và đoạn trích tìm kiếm tuỳ chọn; `variant="flat"` thay khung thẻ bằng đường kẻ, câu hỏi là `h3`, không chữ nào lớn hơn 16 px (kể cả tiêu đề viết trong nội dung bộ) và markdown của bộ không tự thêm đường kẻ hay vạch dọc; trang bộ ôn tập dùng kiểu phẳng này cho câu hỏi phỏng vấn, đáp án chi tiết đóng sẵn cho tới khi bấm và khi in không có nút; trang ôn FDE dùng thẻ này cho danh sách mục, giữ kiểu thẻ mặc định; được kiểm tra bằng `tests/study-qa-card.test.ts`.
- **Khung trang và tóm tắt vị trí của trang ôn tập** — `src/modules/study-pages/components/StudyShell/StudyShell.vue` là thanh trên cùng có nút đổi ngôn ngữ và giao diện, `components/StudyJdSummary/StudyJdSummary.vue` là khối tóm tắt vị trí dạng phẳng, mặc định đóng, còn `utils/study-class.util.ts` giữ class của tiêu đề; hai trang FDE và trang bộ ôn tập đang dùng; được kiểm tra bằng `tests/study-core-shell.test.ts`.
- **i18n** — `vi` / `en`, không prefix URL; cookie locale
- **Theme** sáng / tối

![Hub](./docs/readme/hub.png)
![Knowledge base](./docs/readme/knowledge-base.png)
![Kế hoạch 30 ngày](./docs/readme/plan.png)

## Stack

Nuxt 3 + Nitro · Vue 3 · TypeScript · Tailwind CSS · `@nuxtjs/i18n` (vi/en, `no_prefix`) · Vercel (preset Nitro `vercel`) · Vercel Blob private cho tiến độ plan

## Kiến trúc

```text
pages/                         # route mỏng → view của module
src/modules/
  hub/  knowledge-base/  study-plan/  practice/  interview-qa/
  content/                     # block Localized + BlockRenderer
  core/                        # chrome, theme, locale, session
server/api/                    # endpoint Nitro
server/utils/                  # content store, auth, search, progress
scripts/                       # pull-data, export, validate
schema/                        # JSON Schema cho content Localized
i18n/locales/                  # en.json / vi.json
.data/content/                 # gitignore — kéo lúc build
```

Quy ước UI module (đặt tên, scaffold module mới): [STRUCTURE.md](./STRUCTURE.md).

### Mô hình nội dung

KB / plan / Q&A / practice tuỳ chọn nằm ở repo private `<private-content-repo>`. Mọi chuỗi user-facing là `Localized`:

```ts
type Localized<T = string> = { en: T; vi: T }
```

Doc: `{ sections: { id, title, blocks }[] }`. Kiểu block: `heading`, `paragraph`, `list`, `callout`, `code`, `table`, `senior-answer`, `key-takeaways`, `markdown`, `thematic-break`.

Build (`predev` / `prebuild`) chạy `scripts/pull-data.mjs` → `.data/content`, rồi `scripts/validate-study-packs.mjs` kiểm tra study pack và ghi index, rồi Nitro copy vào server assets. Client không import file JSON.

Giáo trình backend là chủ đề Infrastructure thứ 23 tại `/docs/vi/backend-learning` và `/docs/en/backend-learning`, gồm tám chương cốt lõi EN/VI và phần học thêm. Sidebar, tìm kiếm và mục lục heading dùng chung cơ chế tài liệu hiện có. Chương 5 phân biệt kết quả lab Prisma/MySQL local đã chạy với hoạt động production. PR app #43 phụ thuộc bản nội dung PR #65; không merge/deploy riêng. Giáo trình không thay thế kế hoạch frontend 30 ngày hay bổ sung backend vào app này.

### API

| Method | Path | Auth |
|---|---|---|
| `GET` | `/api/knowledge-base/docs` | public |
| `GET` | `/api/knowledge-base/docs/:slug` | public |
| `GET` | `/api/knowledge-base/search?q=&lang=vi\|en&limit=` | public |
| `GET` | `/api/plan/days` | public |
| `GET` | `/api/plan/days/:n` | public |
| `GET` | `/api/plan/resources/:id` | public |
| `GET` | `/api/practice` | public (404 nếu thiếu `practice/`) |
| `GET` | `/api/practice/steps` | public (mọi bước, phục vụ search) |
| `GET` | `/api/practice/step/:id` | public (`^p\\d{2}$`, không khớp thì 404) |
| `GET` | `/api/practice/progress` | đọc public (Blob `practice-progress.json`) |
| `PUT` / `POST` | `/api/practice/progress` | phiên edit |
| `GET` | `/api/interview/questions` | phiên interview |
| `GET` | `/api/study-pages` | public (chỉ trường menu của bộ đã xuất bản) |
| `GET` | `/api/study-pages/:slug` | phiên interview (chỉ bộ đã xuất bản) |
| `POST` | `/api/auth/interview` | body `{ passcode }` → cookie HttpOnly |
| `POST` | `/api/auth/edit` | body `{ passcode }` → cookie HttpOnly |
| `GET` | `/api/auth/session` | báo scope interview + edit |
| `DELETE` | `/api/auth/session?scope=interview\|edit\|all` | xoá cookie |
| `GET` | `/api/progress` | đọc public (Blob) |
| `PUT` / `POST` | `/api/progress` | phiên edit |
| static | `/page/fe-interview.html` | `public/page/` tại gốc site |

### Auth

Cookie HttpOnly, 12 giờ. **`INTERVIEW_PASSCODE` ≠ `EDIT_PASSCODE`** — một PIN không mở cả hai.

- Cookie interview mở `GET /api/interview/questions` và `GET /api/study-pages/<slug>`
- Cookie edit mở ghi tiến độ plan
- Tuỳ chọn `PROGRESS_WRITE_TOKEN` / `x-edit-token` để ghi progress
- Secret HMAC: `INTERVIEW_TOKEN_SECRET`, `EDIT_TOKEN_SECRET`

### i18n

`@nuxtjs/i18n`, mặc định `vi`, `no_prefix`, cookie `sf_locale`. Route KB: `/docs/:lang/:slug`. Chrome UI lấy từ file locale; thân tài liệu lấy từ JSON Localized.

## Luồng dữ liệu

```mermaid
flowchart LR
  editor[Editor] --> dataRepo["private <private-content-repo>"]
  dataRepo --> ci[CI validate Localized JSON]
  ci --> main[merge to main]
  main --> hook[GitHub Action deploy hook]
  hook --> vercel[Vercel build]
  vercel --> pull["pull-data + CONTENT_REPO_TOKEN"]
  pull --> nitro[Nitro server assets]
  nitro --> apis[Content APIs]
  apis --> pages[Nuxt pages]
```

## Luồng request của một trang

```mermaid
sequenceDiagram
  participant Browser
  participant Page as Nuxt page
  participant API as Nitro API
  participant Store as content store
  Browser->>Page: GET /docs/vi/javascript
  Page->>API: useAsyncData GET /api/knowledge-base/docs/javascript
  API->>Store: readKnowledgeDoc
  Store-->>API: Localized JSON
  API-->>Page: document
  Page-->>Browser: SSR HTML
  Note over Browser,Page: Client navigation giữ cùng fetch và hiện skeleton khi pending
```

## Mở khoá PIN

```mermaid
sequenceDiagram
  participant UI
  participant Auth as POST /api/auth/interview
  participant Session as GET /api/auth/session
  participant Bank as GET /api/interview/questions
  UI->>Auth: JSON passcode
  Auth-->>UI: Set-Cookie HttpOnly
  UI->>Session: cookie
  Session-->>UI: interview valid
  UI->>Bank: cookie
  Bank-->>UI: questions
```

Chế độ sửa plan cùng chuỗi với `POST /api/auth/edit` và `PUT /api/progress`.

## Chạy local

**Cần:** Node 22+, npm, và checkout local của `<private-content-repo>` hoặc PAT đọc được repo private đó.

```bash
cp .env.example .env          # điền PIN local; không commit secret
# Cách A — data repo local
CONTENT_LOCAL_PATH="/path/to/<private-content-repo>" npm run dev
# Cách B — kéo bằng token
CONTENT_REPO_TOKEN=… npm run dev
```

| Script | Việc làm |
|---|---|
| `npm run dev` | `data:pull`, kiểm tra study pack, rồi `nuxt dev` |
| `npm run build` | `data:pull`, kiểm tra study pack, rồi `nuxt build` (preset Vercel) |
| `npm run data:pull` | Copy `CONTENT_LOCAL_PATH` hoặc tải data repo → `.data/content` |
| `npm run data:export` | Dựng lại JSON từ markdown (maintainer / seed) |
| `npm run data:validate` | Kiểm schema JSON Localized |
| `npm run preview` | Không dùng với preset Vercel khi chạy local |

### Biến môi trường

Không để giá trị secret trong git. Copy `.env.example` rồi điền local / trên Vercel.

| Biến | Ở đâu | Mục đích |
|---|---|---|
| `CONTENT_REPO_TOKEN` | Vercel + tuỳ chọn local | PAT fine-grained, **Contents: Read** trên `<private-content-repo>` |
| `CONTENT_REPO_REF` | tuỳ chọn | Git ref để kéo (mặc định `main`) |
| `CONTENT_REPO_OWNER` / `CONTENT_REPO_NAME` | tuỳ chọn | Đổi toạ độ data repo |
| `CONTENT_LOCAL_PATH` | local | Checkout hoặc export data repo; bỏ qua GitHub |
| `INTERVIEW_PASSCODE` | Vercel + local | PIN 6 số cho Q&A và bộ ôn tập; dùng `EDIT_PASSCODE` khi chưa đặt |
| `EDIT_PASSCODE` | Vercel + local | PIN 6 số sửa plan (phải khác) |
| `INTERVIEW_TOKEN_SECRET` / `EDIT_TOKEN_SECRET` | Vercel; local không bắt buộc | Ký phiên đăng nhập; trên Vercel dùng chuỗi ngẫu nhiên từ 32 ký tự để giữ đăng nhập |
| `PROGRESS_WRITE_TOKEN` | tuỳ chọn | Auth ghi progress thay thế |
| `BLOB_READ_WRITE_TOKEN` | Vercel | Blob private cho `/api/progress` |
| `VERCEL_DEPLOY_HOOK_URL` | secret **data repo** | Action trên `main` kích hoạt rebuild site |

## Deploy và cập nhật nội dung

1. Sửa JSON trong **`<private-content-repo>`**.
2. CI trên PR validate JSON Localized.
3. Merge `main` → Action `POST` deploy hook Vercel.
4. Build Vercel chạy `data:pull` với `CONTENT_REPO_TOKEN`, kiểm tra study pack, copy content vào Nitro, deploy.

Push repo app cũng rebuild trên Vercel. Content **không** nằm trong repo này.

**Backup / toàn vẹn:** nguồn sự thật là git trên data repo private. Vercel chỉ serve bản build thành công gần nhất. Build fail thì deployment cũ vẫn chạy. JSON tiến độ nằm ở Blob private, tách khỏi content.

## Quy tắc cho trợ lý

[Quy tắc toàn quyền quyết định theo nhiệm vụ](./AGENTS.md#full-decision-authority) chỉ áp dụng khi Parker giao quyền; các bước duyệt, bảo mật, CI và triển khai hiện có vẫn bắt buộc.

## License

Dùng miễn phí để ôn phỏng vấn cá nhân. Ghi nguồn nếu chia sẻ công khai.
