# Phase 3 — Giao dịch (Transactions)

Mục tiêu: màn hình trung tâm của app — ghi nhận, xem, lọc, sửa, xoá giao dịch. Đây là màn hình dùng nhiều nhất
hàng ngày, ưu tiên tối ưu tốc độ nhập liệu.

## 3.1 Data layer

Port từ `lib/queries/transactions.ts`:

```ts
listTransactions(filters?: {
  startDate?, endDate?, accountId?, direction?, categoryId?, type?, search?, limit?, offset?
}): TransactionWithRelations[]
```

- Query kèm join `account`, `to_account`, `category` (chọn sẵn `id,name,type,color,icon,unit` — có `unit` để
  hiển thị đúng đơn vị hiện vật ngay trong danh sách, không cần query phụ).
- `accountId` filter: khớp nếu account đó là **bên đi HOẶC bên nhận** (`account_id.eq.X OR to_account_id.eq.X`)
  — một giao dịch transfer phải hiện ra khi lọc theo bất kỳ vế nào.
- `direction` (chỉ có tác dụng khi đi kèm `accountId`, dùng cho màn chi tiết nguồn tiền — PHASE_2 §2.2.3): thu
  hẹp còn tiền vào hoặc tiền ra của account đó, dịch thành điều kiện `or` lồng `and` của PostgREST:
  `in` → `and(type.eq.income,account_id.eq.X),and(type.eq.transfer,to_account_id.eq.X)`;
  `out` → `and(type.eq.expense,account_id.eq.X),and(type.eq.transfer,account_id.eq.X)`.
- `search`: `ilike` trên `note`.
- Sort mặc định: `transaction_date desc, created_at desc`.
- `createTransaction` / `updateTransaction` / `deleteTransaction`: CRUD chuẩn.
- **Phân trang**: khi cả `limit` và `offset` có mặt, dùng `.range(offset, offset+limit-1)` thay vì `.limit()`
  (offset-based, không phải keyset/cursor — chấp nhận được vì app single-user). Hook `useInfiniteTransactions`
  (`lib/hooks/use-transactions.ts`) bọc bằng TanStack `useInfiniteQuery`, `pageSize` mặc định 20,
  `getNextPageParam` dừng khi trang cuối trả về ít hơn `pageSize`. Hook `useTransactions` (không phân trang) vẫn
  giữ nguyên cho các nơi cần tải trọn (Overview's "gần đây" `limit:6`, Reports' xuất CSV toàn bộ range).

## 3.2 Màn hình danh sách (Transactions tab / "Sổ")

Bố cục theo thứ tự (port `today-hero.tsx` + `transaction-filter.tsx` + `transaction-list.tsx`):

1. **"Today Hero"** — card gradient đầu trang, cái đầu tiên người dùng thấy khi mở app. Ưu tiên **thu/chi HÔM
   NAY** (không phải tổng tài sản — quyết định UX có chủ đích, xem comment gốc). Gồm: lời chào theo giờ trong
   ngày (sáng <11h / trưa <14h / chiều <18h / tối), ngày hiện tại theo locale, số tiền đã chi hôm nay (to, nổi
   bật), 2 ô nhỏ: thu hôm nay + chênh lệch (thu-chi). Có nút mắt để ẩn/hiện số tiền riêng cho scope này.
2. **Bộ lọc**: một nút gọn mở bottom sheet chọn khoảng thời gian, kèm nút prev/next hai bên để lùi/tiến một
   bước theo đúng đơn vị đang chọn (xem PHASE_4 §4.3/`DateRangeFilter` — `components/shared/date-range-filter.tsx`,
   dùng chung cho cả 4 trang có filter ngày), cộng thêm nút mở rộng filter theo account/category/search theo
   note (`TransactionFilterBar`).
3. **Card "Cơ cấu theo danh mục"** gộp chung tổng thu/chi/còn lại của kỳ đang xem (3 ô nhỏ) + chart cơ cấu theo
   danh mục vào **một card duy nhất** (trước đây là 2 khối tách rời, chiếm nhiều chỗ hơn cần thiết) — có toggle
   Tab thu/chi và toggle loại chart (tròn/ngang, xem `CategoryBreakdownChart`'s `variant` prop và
   `useChartType` hook, `lib/hooks/use-chart-type.ts`). **Mặc định chart dạng ngang** ("bar" — thanh ngang có
   nhãn %, gọn hơn donut), lựa chọn lưu riêng theo từng trang (`wallio:chartType:transactions` /
   `wallio:chartType:reports`) qua localStorage, chọn 1 lần là nhớ mãi.
4. **Danh sách giao dịch**, nhóm theo ngày là hợp lý (web hiện list phẳng sort theo ngày, nhưng nhóm theo ngày là
   cải tiến UX tự nhiên cho mobile). Mỗi dòng compact (icon 36px, padding vừa phải — không dùng icon 44px như
   card giới thiệu): icon category (hoặc icon "chuyển khoản" nếu type=transfer), tên category/mô tả transfer
   (`"Momo → Tiền mặt"`), note rút gọn, số tiền màu theo loại (xanh income / đỏ expense / xanh dương-tím
   transfer), định dạng theo đơn vị account (dùng `formatAccountAmount`, không phải luôn VNĐ).
   **Phân trang kiểu "Xem thêm"**: tải 20 giao dịch/trang qua `useInfiniteTransactions`, nút "Xem thêm" ở cuối
   danh sách gọi `fetchNextPage()` — chọn nút bấm rõ ràng thay vì infinite-scroll tự động (không cần
   IntersectionObserver, tránh tải dư khi cuộn nhanh).
   `TransactionList` có thêm cờ `grouped` (mặc định `true`): đặt `false` để hiện **danh sách phẳng**, bỏ tiêu đề
   ngày và cho mỗi dòng tự hiện ngày của nó — dùng ở màn chi tiết nguồn tiền, nơi cuộn vô tận (PHASE_2 §2.2.3).
5. Tap vào 1 dòng → dialog/bottom-sheet chi tiết (`TransactionDetailDialog`) với nút Sửa/Xoá. Port qua
   `useTransactionRowActions()` + `TransactionActionDialogs` (PHASE_2 §2.2.3) — cặp hook/component dùng chung
   cho mọi màn có danh sách giao dịch cần sửa/xoá tại chỗ, Sổ chỉ là 1 trong 4 nơi dùng nó.
6. Nút icon (`CalendarRange`) cạnh tiêu đề "Các khoản đã ghi" mở modal **"Báo cáo theo ngày"** — xem §3.2b.

## 3.2b Báo cáo theo ngày (modal, mở từ nút ở Sổ) — ⚠️ đã chuyển từ tab Báo cáo sang đây

Trước đây đây là 1 card cố định trong tab Báo cáo (PHASE_4 §4.3); đã chuyển hẳn sang Sổ thu chi vì đây là
thứ người dùng cần tra cứu nhanh lúc đang xem sổ, không phải một phần cố định của báo cáo tổng hợp. Toàn bộ nội
dung nằm trong 1 component dùng lại được (`DailyReportContent`, `components/reports/daily-report-content.tsx`)
— không tự bọc Card/Dialog, nơi gọi tự quyết định hiển thị inline hay trong modal. Ở Sổ, nút `CalendarRange`
(§3.2 mục 6) mở nó bên trong 1 dialog full nội dung.

`DailyReportContent` tự quản lý **date range riêng** (mặc định preset "Tháng", độc lập với bộ lọc ngày đang
active ở Sổ) qua chính `DateRangeFilter` dùng chung (PHASE_4 §4.3). Bố cục xếp dọc thành **4 hàng riêng biệt**
(không nhét nhiều control chung 1 hàng — từng gây bóp/tràn chữ trên màn hình hẹp khi `DateRangeFilter` phải chia
chỗ với control khác):

1. `DateRangeFilter` — rộng hết hàng, không có gì chung hàng.
2. Tab con **Chi / Thu / Cả hai** (`view` prop, mặc định "Cả hai") + toggle 2 chế độ hiển thị
   (`DailyChartModeToggle`) trên cùng 1 hàng, đẩy về 2 đầu — cả 2 đều gọn nên đủ chỗ, giống khuôn card "Theo
   danh mục" (tiêu đề + `ChartTypeToggle` + tab Chi/Thu chung 1 hàng, PHASE_4 §4.3).
3. Nút lọc `DailyChartFilterControl` — rộng hết hàng riêng (xem chi tiết bên dưới).
4. Chart/lịch (`DailyTotalsChart` hoặc `DailyCalendarChart`).

`DailyChartModeToggle` **mặc định "Dạng lịch"** (không phải "Dạng biểu đồ" như bản đầu) — state cục bộ, không
lưu:
   - **Dạng biểu đồ** (`DailyTotalsChart`) — Recharts `BarChart`: một cột thu (`var(--income)`) + một cột chi
     (`var(--expense)`) mỗi ngày. Khoảng dài (preset Năm ≈ 365 ngày) cuộn ngang, mỗi ngày tối thiểu ~28px.
     **⚠️ Chiều cao cột không ẩn theo tuỳ chọn "ẩn số tiền"** — chỉ nhãn trục Y/tooltip bị che thành "••••••".
   - **Dạng lịch** (`DailyCalendarChart`) — lịch heatmap: mỗi tháng có dữ liệu vẽ 1 khối lưới 7 cột (Thứ 2 → Chủ
     nhật), mỗi ô là 1 ngày, tô đậm/nhạt theo độ lớn số tiền so với ngày lớn nhất trong kỳ (1 tông cho
     income/expense riêng, 2 tông phân cực quanh 0 khi view=both) + số tiền rút gọn (`formatCompact`) hiện giữa
     ô. **Bấm vào 1 ô mở modal `DayTransactionsDialog`** liệt kê giao dịch đúng ngày đó (tái dùng
     `TransactionList` + `useTransactionRowActions`/`TransactionActionDialogs`, PHASE_2 §2.2.3 — **sửa/xoá ngay
     tại chỗ**, không điều hướng sang Sổ). Ẩn số tiền vẫn giữ màu theo cường độ thực, chỉ chữ số bị che thành
     "••••".

**Nút lọc** (`DailyChartFilterControl`) — rộng hết chiều ngang trên hàng riêng, dựng theo khuôn "hàng cài đặt"
dùng ở Hồ sơ (`InfoRow`, PHASE_5 §5.1): icon chip vuông bo góc bên trái (đổi màu brand khi đang có lọc), tiêu đề
+ dòng phụ tóm tắt ("Tất cả" hoặc "Đã ẩn N mục") ở giữa, chevron bên phải — thay cho pill 1 dòng chữ nhỏ dồn cục
của thiết kế đầu. Bấm mở **modal riêng** (Sheet, không phải popover). Model lọc (`DailyTotalsFilter`, xem PHASE_4
§4.1) là **2 mảng id bị loại** — `excludedCategoryIds`/`excludedAccountIds` — thay vì phải chọn 1 trong nhiều
"chế độ" như bản đầu: **mặc định coi MỌI danh mục và nguồn tiền đều đang được tính** (2 mảng rỗng), trong modal
hiện 2 lưới ô (`MultiOptionGrid`, `components/shared/option-grid.tsx` — biến thể multi-select của `OptionGrid`
dùng trong form ghi giao dịch, cùng kiểu icon-grid 4 cột/6 cột chứ không phải list dọc) — 1 lưới "Danh mục", 1
lưới "Nguồn tiền", mỗi lưới có dòng tiêu đề dạng "Danh mục (x/y)" + nút chữ "Chọn tất cả"/"Bỏ chọn tất cả" (bật
tắt cả lưới cùng lúc, tiện khi muốn lọc gần hết chỉ giữ lại 1-2 mục). **Mọi ô đều hiện ở trạng thái "đang chọn"**
(viền sáng, tên tô màu) ngay từ đầu; bấm vào 1 ô để BỎ riêng ô đó (mờ đi, hết viền) — bấm lại để tính lại. Nhờ
vậy lọc được **đồng thời cả danh mục lẫn nguồn tiền cùng lúc** (khác thiết kế cũ chỉ chọn được 1 trong 2 loại),
vd bỏ category "Lương" VÀ account "Tiền mặt" cùng một lần lọc. **Sửa trên draft nội bộ, chỉ có hiệu lực khi bấm
"Áp dụng"** — đóng modal giữa chừng = huỷ thay đổi, cùng khuôn với `DateRangeFilter`.
   **⚠️ Bộ lọc này lưu localStorage** (`useDailyChartFilter`, khoá `wallio:dailyChartFilter`, dùng chung khắp
   nơi mount `DailyReportContent`) — khác hẳn phần lớn filter khác trong app vốn chỉ là state phiên làm việc;
   đây là lựa chọn có chủ đích để người dùng không phải chọn lại "bỏ lương ra khỏi chart" mỗi lần mở. Đọc/ghi
   qua `useSyncExternalStore`, tự cache theo raw string để tránh tạo object mới mỗi lần đọc (tránh vòng lặp vô
   hạn của React khi state không thực sự đổi) — cùng khuôn `useChartType`/`useAmountVisibility`
   (`lib/hooks/use-chart-type.ts`, `use-amount-visibility.ts`) nhưng đây là filter duy nhất trong app lưu cả
   object (không phải string/boolean đơn).

## 3.3 Màn hình Thêm/Sửa giao dịch — quan trọng nhất

Port từ `components/transactions/transaction-form.tsx`. Đây là form phức tạp nhất trong app, đọc kỹ.

### Chọn loại giao dịch

**Segmented control**: một khối bo tròn nền `muted` chia đều 3 phần như radio — **Chi (expense)**, **Thu
(income)**, **Chuyển khoản (transfer)** — phần đang chọn tô màu riêng của loại (`var(--expense)` đỏ,
`var(--income)` xanh, `var(--transfer)` xanh dương/tím) và chữ trắng. Icon xếp **trên** nhãn (không phải cạnh
nhãn) để nhãn được trọn bề ngang ô — "Chuyển khoản" là nhãn dài nhất và **không được cắt bằng "..."** trên máy
hẹp. Đổi loại reset field không còn
phù hợp: rời `transfer` → xoá `to_account_id`, chọn lại category đầu tiên hợp `kind` mới; vào `transfer` → xoá
`category_id`. **Chỉ reset khi type thực sự đổi**, không reset khi mở form sửa lần đầu (tránh mất dữ liệu có sẵn
khi edit).

### Số tiền — có 2 trường hợp

- **Trường hợp thường** (income/expense, hoặc transfer cùng đơn vị VNĐ): 1 ô nhập `amount`, input dạng bàn phím số
  lớn (auto focus), hiện đơn vị phù hợp (mặc định "đ").
- **Trường hợp "dual amount"** ⚠️ (chỉ xảy ra khi `type === 'transfer'` VÀ ít nhất 1 trong 2 account là
  `in_kind`): hiện **2 ô riêng** — "Số tiền từ [tên account nguồn]" (đơn vị của account nguồn: "đ" hoặc `unit`
  của nó) và "Số nhận vào [tên account đích]" (đơn vị của account đích). Đây là cách xử lý chuyển đổi hiện vật
  khác đơn vị (vd rút 5.000.000đ Momo → nhận 2 chỉ vàng). Nếu rời khỏi trường hợp dual-amount, tự xoá `to_amount`
  (coi 2 vế lại bằng nhau).
- Validate: `amount` phải dương; nếu là dual-amount thì `to_amount` cũng bắt buộc dương (validate riêng lúc
  submit, không chỉ ở schema, vì field này ẩn/hiện động).

### Danh mục (chỉ hiện khi type ≠ transfer)

Lưới ô chọn gọn 4 cột (6 cột từ breakpoint `sm`), mỗi ô = icon tròn màu (36px) + tên category. Tên **xuống tối
đa 2 dòng** (`line-clamp-2`, cỡ chữ 10px) chứ không cắt bằng "..." — tên tiếng Việt như "Điều chỉnh số dư"
thường dài hơn bề ngang một ô. Ô đang chọn: nền là màu category pha loãng + viền sáng quanh icon; bấm lại ô đang
chọn để bỏ chọn. Lọc theo `kind` khớp với `type` đang chọn (income→income, expense→expense). Nếu không có
category nào thuộc loại đó, hiện gợi ý tạo mới thay vì để trống.

Component dùng chung cho cả danh mục và nguồn tiền: `OptionGrid` (`components/shared/option-grid.tsx`).

### Chọn nguồn tiền

Dùng **cùng kiểu lưới ô chọn với danh mục** (`AccountPicker`, `components/accounts/account-picker.tsx`) chứ
không phải dropdown — thấy hết lựa chọn ngay, chạm một lần là xong. Khác danh mục ở chỗ nguồn tiền là **bắt
buộc**, nên chạm lại ô đang chọn không bỏ chọn.

- income/expense: 1 lưới "Nguồn tiền" — **loại trừ account `in_kind`** khỏi danh sách chọn (hiện vật không
  dùng cho thu/chi trực tiếp, chỉ dùng qua transfer).
- transfer: 2 lưới "Từ" / "Đến", lưới "Đến" loại trừ chính account đã chọn ở "Từ" (không tự chuyển cho
  chính mình) — validate thêm ở schema: `to_account_id !== account_id`.

### Giá trị chọn sẵn (default) khi ghi khoản mới — ⚠️ mới

Form tự chọn sẵn account/category user đã đánh dấu mặc định (PHASE_2 §2.2.2 và §2.5). Lưu ý khi port:

- Áp trong effect chứ không ở `defaultValues`, vì danh sách accounts/categories thường về **sau** khi form đã
  mount; dùng cờ ref để chỉ áp **một lần**.
- Chỉ điền vào ô form **chưa có giá trị** — mở form sửa (kể cả sửa khoản offline đang chờ đồng bộ) luôn đã có
  `account_id`/`category_id` nên không bị đè.
- Không chọn sẵn account `in_kind` cho thu/chi (cùng lý do loại trừ ở trên).
- Khi đổi loại giao dịch, category chọn lại = danh mục mặc định của `kind` mới, không có thì lấy danh mục đầu tiên.

### Ngày & ghi chú

Date picker + 2 nút tắt "Hôm nay"/"Hôm qua". Ghi chú tự do (textarea), optional.

### Validate tổng thể (zod schema tương đương cần port)

```
type: enum(income, expense, transfer)
amount: number > 0
to_amount: number > 0, optional
account_id: string, required
to_account_id: required nếu type=transfer, và phải khác account_id
category_id: optional
transaction_date: required
+ validate riêng lúc submit: nếu dual-amount mà thiếu to_amount → báo lỗi field đó
```

## 3.4 Quick-add FAB

Nút "+" nổi cố định (xem PHASE_1 §1.4) dẫn thẳng vào màn Thêm giao dịch mới — ẩn đi khi đang đứng chính trên màn
đó (tránh nút thừa). Đây là entry point chính để ghi giao dịch hàng ngày, cần mở nhanh nhất có thể (tránh nhiều
bước trung gian).

## 3.5 Checklist cuối phase 3

- [ ] Ghi expense/income cơ bản, đúng account/category, hiện đúng trong danh sách
- [ ] Transfer thường (cùng đơn vị) hoạt động đúng, cả 2 account cập nhật số dư
- [ ] Transfer dual-amount (vd Momo → vàng): 2 ô nhập tách biệt, đúng đơn vị từng bên, lưu đúng `to_amount`
- [ ] Sửa giao dịch có sẵn: mở form không bị mất `category_id`/`to_account_id` do reset nhầm
- [ ] Xoá giao dịch, số dư account cập nhật lại đúng
- [ ] Filter theo ngày/account/category/loại/search hoạt động đúng, đặc biệt filter theo account phải bắt được cả 2 vế của transfer
- [ ] FAB "+" hoạt động ở mọi màn, ẩn đúng khi đang ở màn thêm mới
- [ ] "Xem thêm" tải đúng trang tiếp theo, không trùng/thiếu giao dịch khi filter thay đổi
- [ ] Toggle chart tròn/ngang ở card cơ cấu theo danh mục, chọn xong load lại app vẫn nhớ lựa chọn
- [ ] 3 nút loại giao dịch và tên danh mục/nguồn tiền hiển thị đủ chữ trên máy hẹp, không bị cắt "..."
- [ ] Mở form ghi khoản mới: account/category mặc định được chọn sẵn; mở form sửa: không bị đè lựa chọn cũ
