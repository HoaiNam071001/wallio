# Phase 2 — Nguồn tiền (Accounts) & Danh mục (Categories)

Mục tiêu: CRUD đầy đủ 2 loại dữ liệu nền tảng mà mọi giao dịch phụ thuộc vào. Làm trước Transactions vì form giao
dịch cần chọn account/category có sẵn.

## 2.1 Data layer (port nguyên hàm, đổi Supabase JS → SDK tương ứng)

Từ `lib/queries/accounts.ts` — port các hàm:

- `listAccounts()` — tất cả account của user, sort theo `sort_order` rồi `created_at` (⚠️ đổi từ chỉ
  `created_at` — xem `sort_order` ở [DATA_MODEL.md](./DATA_MODEL.md#1-bảng-accounts-nguồn-tiền)).
- `reorderAccounts(orderedIds)` — ghi lại `sort_order` (0, 1, 2...) theo thứ tự mới sau khi kéo-thả; mỗi id một
  `update` riêng chạy song song qua `Promise.all` (số account thường nhỏ nên không cần RPC/bulk update).
- `listAccountBalances()` — đọc view `account_balances`.
- `listAccountsWithBalance()` — **ghép 3 nguồn song song**: `listAccounts` + `listAccountBalances` +
  `listLastActivityDates` (tự tính `max(transaction_date)` theo từng account từ toàn bộ transactions, vì cột này
  không có sẵn trong DB) → trả về `AccountWithBalance[]` đầy đủ để hiển thị.
- `getAccountBalanceAsOf(accountId, date)` — số dư tính đến hết một ngày (dùng cho cân đối số dư, xem 2.4).
- `createAccount` / `updateAccount` / `deleteAccount` — CRUD chuẩn qua Supabase, RLS tự lọc theo `user_id`.
- `setDefaultAccount(userId, id | null)` — đánh dấu nguồn tiền mặc định (xem 2.2.2). Luôn chạy 2 bước: gỡ cờ ở
  mọi bản ghi cũ của user trước, rồi mới gắn cờ cho `id` (bỏ qua bước 2 nếu `id = null`).
- `getAccountFlowTotals(accountId, start, end)` — tổng tiền vào/ra của một nguồn trong khoảng ngày, cho màn chi
  tiết nguồn tiền (2.2.3). Vế nhận của transfer lấy `to_amount ?? amount` vì hai vế có thể khác đơn vị.

Từ `lib/queries/categories.ts` — CRUD chuẩn tương tự, thêm `setDefaultCategory(userId, kind, id | null)` (cùng
quy tắc 2 bước, nhưng phạm vi "tối đa 1" là theo từng `kind`).

Nếu dùng React Query (RN) / Riverpod `AsyncNotifier` (Flutter), giữ đúng pattern hook hiện có:
`use-accounts.ts`, `use-categories.ts` — mutation nào cũng nên `invalidate` query liên quan (accounts, account
balances, và cả transactions nếu ảnh hưởng số dư).

## 2.2 Màn hình Accounts

Danh sách account dạng card, mỗi card hiện: icon (nền màu nhạt của màu account), tên, loại (nhãn theo
`accountTypeOptions(t)`), số dư hiện tại định dạng theo đơn vị (xem 2.3), và **cảnh báo nếu `last_activity_date`
quá cũ** (gợi ý người dùng cân đối lại số dư — đây là lý do tồn tại của field này).

Form thêm/sửa account (`AccountForm`):

- Chọn `type` từ 7 loại (`accountTypeOptions`, xem bảng ở [DATA_MODEL.md](./DATA_MODEL.md#1-bảng-accounts-nguồn-tiền)) — icon/màu mặc định tự điền theo `ACCOUNT_TYPE_META`, người dùng có thể ghi đè bằng icon/color picker riêng (list icon ở PHASE_1 §1.7, màu ở PHASE_1 §1.5).
- `name`, `initial_balance` (số dư ban đầu tại thời điểm tạo — không đổi được sau khi đã có giao dịch, chỉ nên
  sửa qua "cân đối số dư" để không phá lịch sử).
- **Nếu `type === 'in_kind'`**: hiện thêm field `unit` (text tự do, vd "chỉ", "lượng", "cổ phiếu") — bắt buộc để
  hiển thị số lượng có ý nghĩa (`formatAccountAmount`, xem 2.3).
- `is_active`: ẩn account khỏi các danh sách chọn mới nhưng giữ lại lịch sử giao dịch cũ (soft toggle, không xoá).
- Xoá account: `on delete restrict` ở FK — **không xoá được nếu còn giao dịch tham chiếu**; UI cần báo lỗi rõ
  ràng thay vì crash, gợi ý xoá/chuyển giao dịch trước.

### 2.2.1 Sắp xếp lại thứ tự (reorder) — ⚠️ mới, không có trong spec gốc

Nút "Sắp xếp" ở header (chỉ hiện khi có ≥ 2 account) chuyển màn hình từ grid card sang **list gọn kiểu ví điện
tử** (mỗi dòng chỉ có icon nhỏ, tên, số dư, tay cầm kéo bên phải) để kéo-thả đổi thứ tự — xem
`AccountReorderList` (`components/accounts/account-reorder-list.tsx`, dùng `@dnd-kit/core` +
`@dnd-kit/sortable`). Chỉ kéo được qua tay cầm (grip icon), không phải cả dòng, để không xung đột với việc cuộn
trang trên mobile.

Mỗi lần thả (drop) gọi `useReorderAccounts()` ngay — không đợi bấm "Xong": mutation update lạc quan
(optimistic) cache `["accounts", "with-balance"]` trước, rollback nếu request lỗi. Bấm "Xong" chỉ đổi UI về lại
dạng card, thứ tự đã lưu từ trước đó rồi. Danh sách account ở mọi nơi khác trong app (grid, dropdown chọn
account...) tự động theo `sort_order` vì đều dùng chung `listAccounts` / `listAccountsWithBalance`.

### 2.2.2 Nguồn tiền mặc định — ⚠️ mới, không có trong spec gốc

Mỗi user đánh dấu tối đa 1 account làm mặc định (cột `accounts.is_default`, xem
[DATA_MODEL.md §1](./DATA_MODEL.md#1-bảng-accounts-nguồn-tiền)). Bật/tắt từ menu ba chấm của account card
("Đặt làm mặc định" / "Bỏ mặc định"); card đang mặc định hiện badge sao cạnh nhãn loại. Form ghi khoản mới chọn
sẵn account này (xem PHASE_3 §3.2). Bấm lại đúng account đang mặc định = bỏ mặc định (gửi `id = null`).

### 2.2.3 Màn hình chi tiết nguồn tiền — ⚠️ mới, không có trong spec gốc

Route `/accounts/[id]`. Vào được từ **mọi nơi hiện danh sách nguồn tiền**: card ở màn Accounts (bấm bất kỳ đâu
trên card trừ menu ba chấm), danh sách "Số dư theo nguồn tiền" và "Tiền tệ khác" ở Tổng quan, widget nguồn tiền
ở Hồ sơ.

Nội dung:

- Header trang: tên account làm tiêu đề + nút **"Cân đối số dư"** (icon `Scale`) mở cùng dialog cân đối số dư
  như ở account card (§2.4) — tiện chỉnh ngay khi đang xem chi tiết một nguồn tiền, không phải quay lại màn
  Accounts.
- Thẻ đầu trang: icon + số dư hiện tại (account `debt` hiện trị tuyệt đối kèm dấu trừ như mọi nơi khác), kèm
  **tổng tiền vào / tổng tiền ra trong kỳ đang lọc** (`getAccountFlowTotals`).
- Bộ lọc khoảng thời gian dùng chung `DateRangeFilter` (mặc định "Tháng này") — có nút prev/next hai bên,
  xem §4.3.
- 3 tab chiều tiền: **Tất cả / Tiền vào / Tiền ra**. Ánh xạ sang filter query (`direction` trong
  `listTransactions`):
  - `in`  → `income` ghi vào account này, **hoặc** `transfer` có `to_account_id` = account này
  - `out` → `expense` từ account này, **hoặc** `transfer` có `account_id` = account này
  - `all` → `account_id` hoặc `to_account_id` = account này
- Danh sách giao dịch **để phẳng, không gom theo ngày** (mỗi dòng tự hiện ngày của nó) vì trang dùng **cuộn vô
  tận**: tải thêm trang kế khi ô đánh dấu cuối danh sách sắp lọt vào khung nhìn (web dùng
  `IntersectionObserver`; mobile dùng `onEndReached` của FlatList / `NotificationListener` của ListView).
- Bấm một dòng mở dialog xem chi tiết — **sửa/xoá ngay tại dialog này** (nút Sửa mở form sửa, nút Xoá mở xác
  nhận xoá), không còn điều hướng sang Sổ thu chi để sửa như thiết kế đầu tiên. Dùng chung
  `useTransactionRowActions()` + `TransactionActionDialogs` (`lib/hooks/use-transaction-row-actions.ts`,
  `components/transactions/transaction-action-dialogs.tsx`) — gộp state xem/sửa/xoá + 2 mutation + form sửa +
  alert xoá thành 1 cặp hook/component dùng chung cho **mọi** màn có danh sách giao dịch muốn sửa/xoá tại chỗ:
  Sổ thu chi (PHASE_3 §3.2), modal báo cáo theo ngày (PHASE_3 §3.2b), chi tiết nguồn tiền, chi tiết danh mục
  (§2.2.4). Trước đây các màn "chỉ xem" (chi tiết nguồn tiền, Dashboard) dùng `editHref` để điều hướng sang Sổ —
  giờ bỏ hẳn `editHref`, mọi nơi sửa/xoá tại chỗ đồng nhất.

### 2.2.4 Màn hình chi tiết danh mục — ⚠️ mới, không có trong spec gốc

Route `/categories/[id]`, cùng khuôn với chi tiết nguồn tiền (§2.2.3) nhưng đơn giản hơn — một danh mục chỉ
gắn với **một loại giao dịch cố định** (`categories.kind`: income hoặc expense, không bao giờ transfer vì
transfer luôn có `category_id = null`), nên không cần 3 tab "Tất cả/Vào/Ra" như account. Vào được từ màn
Categories — bấm vào phần icon + tên của 1 dòng (menu sao/sửa/xoá vẫn là nút riêng, không nằm trong vùng bấm mở
chi tiết).

Nội dung:

- Header trang: tên danh mục + nhãn loại (Thu nhập/Chi tiêu).
- Thẻ đầu trang: icon + **tổng thu (hoặc tổng chi) trong kỳ đang lọc** (`getCategoryFlowTotal`,
  `lib/queries/categories.ts` — chỉ 1 số, không tách vào/ra như account vì category vốn đã 1 chiều), tô màu
  theo `kind` (xanh income / đỏ expense).
- Bộ lọc khoảng thời gian dùng chung `DateRangeFilter` (mặc định "Tháng này").
- Danh sách giao dịch để phẳng, cuộn vô tận — cùng cách làm với chi tiết nguồn tiền (`categoryId` filter có sẵn
  trong `listTransactions`/`useInfiniteTransactions`, không cần query mới).
- Bấm một dòng mở dialog xem chi tiết, sửa/xoá tại chỗ — dùng chung `useTransactionRowActions` +
  `TransactionActionDialogs` như §2.2.3.

## 2.3 Hiển thị số tiền theo loại account

Port hàm `formatAccountAmount` (`lib/utils/currency.ts`):

```
nếu account.type !== 'in_kind':  format kiểu VNĐ, vd "1.250.000 ₫"
nếu account.type === 'in_kind':  format số + đơn vị tự khai, vd "2 chỉ" (không có ký hiệu tiền tệ)
```

Account `type = 'debt'` hiển thị số dư **trị tuyệt đối kèm dấu trừ thủ công** ở UI (số dư lưu trong DB có thể âm
về mặt kế toán nhưng cách trình bày cho người dùng là "đang nợ bao nhiêu", không phải số âm khó đọc).

## 2.4 Cân đối số dư thực tế (Balance Adjustment)

Tính năng độc lập, cùng một dialog (`components/accounts/balance-adjust-dialog.tsx`) mở được từ 2 nơi: mỗi
account card ở màn Accounts (icon cân `Scale`, trong menu ba chấm hoặc nút nhắc khi lâu ngày không ghi) **và**
nút "Cân đối số dư" ở header màn chi tiết nguồn tiền (§2.2.3). Port từ `lib/queries/balance-adjustment.ts`.
Flow UI:

1. Chọn ngày cần chốt (mặc định hôm nay, max = hôm nay).
2. App tự tính và hiện **số dư app đang tính** tại ngày đó (`getAccountBalanceAsOf`, xem
   [DATA_MODEL.md §9](./DATA_MODEL.md#9-tính-số-dư-tính-đến-một-ngày-dùng-cho-cân-đối-số-dư)) — chỉ đọc, không sửa.
3. Người dùng nhập **số tiền thực tế đang có** (cho phép âm, vd account nợ).
4. App preview ngay: nếu = 0 → "khớp rồi, không cần ghi gì"; nếu dương → sẽ ghi thêm 1 khoản **thu**; nếu âm →
   sẽ ghi thêm 1 khoản **chi**, đúng bằng phần chênh lệch, vào category tự động **"Điều chỉnh số dư"** (icon
   `Scale`, màu `#64748b`, tự tìm-hoặc-tạo theo `kind`).
5. Có ô note tuỳ chọn (mặc định "Cân đối số dư thực tế").
6. Submit → gọi `adjustAccountBalance` (logic đầy đủ ở [DATA_MODEL.md §10](./DATA_MODEL.md#10-cân-đối-số-dư-thực-tế-balance-adjustment)).

## 2.5 Màn hình Categories

CRUD đơn giản hơn account: `name`, `kind` (income/expense — quyết định category chỉ xuất hiện khi chọn đúng loại
giao dịch tương ứng ở form transaction), icon, color. Mỗi dòng có thêm **nút sao đánh dấu danh mục mặc định**
(`categories.is_default`) — tối đa 1 cho mỗi `kind`, form ghi khoản mới chọn sẵn danh mục này theo loại đang
chọn; bấm lại nút sao của danh mục đang mặc định để bỏ. Danh sách nên nhóm/tab theo `kind` để dễ quản lý khi nhiều
danh mục. Không có khái niệm "is_active" hay xoá bị chặn kiểu account — `category_id` trên transaction dùng
`on delete set null`, nên xoá category không xoá mất giao dịch, chỉ làm giao dịch cũ mất phân loại (hiển thị
"Không phân loại"). Bấm vào phần icon + tên của 1 dòng (không phải menu sao/sửa/xoá) mở **màn chi tiết danh
mục** — xem §2.2.4.

## 2.6 Vị trí truy cập trên mobile

Không có tab riêng — cả 2 màn hình này nằm trong tab "Ví" (`wallet`) của màn Profile (2 widget card:
`AccountsWidgetCard` hiện tối đa 4 account + link "Xem tất cả" sang màn Accounts đầy đủ; `CategoriesWidgetCard`
tương tự hiện tối đa 8 category). Xem chi tiết bố cục ở PHASE_5.

## 2.7 Checklist cuối phase 2

- [ ] Tạo/sửa/xoá account đủ 7 loại, số dư hiển thị đúng đơn vị từng loại
- [ ] Tạo account `in_kind` với `unit` tuỳ ý, số dư hiện đúng "2 chỉ" thay vì "2 ₫"
- [ ] Cân đối số dư: preview đúng chênh lệch, ghi đúng 1 giao dịch, category tự tạo đúng 1 lần (không nhân bản)
- [ ] Tạo/sửa/xoá category, lọc đúng theo income/expense
- [ ] Xoá account đang có giao dịch → báo lỗi rõ ràng, không crash
- [ ] Đánh dấu mặc định: chỉ 1 account và 1 category mỗi kind giữ cờ, đổi qua lại không lỗi unique index
- [ ] Màn chi tiết nguồn tiền: 3 tab lọc đúng chiều tiền, đổi khoảng ngày đổi cả tổng vào/ra, cuộn vô tận tải thêm
