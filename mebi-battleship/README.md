# MebiBattleShip

Trong sảnh Mebi Games, chọn **MebiBattleShip**. Với dev server của repo, dùng Node có `node:sqlite`, chạy `npm run dev` và mở [cảng](http://localhost:5173/mebi-battleship). Trang gốc của dev server mở Bomb Arena.

- Đấu máy hoặc tạo phòng sau khi chọn luật và BO1/BO3. Bắn trúng hoặc đánh chìm tàu thì được bắn tiếp. Với Salvo và Salvo bí mật, chỉ cần một phát trúng để được bắn thêm một loạt. Sau ba phát trượt liên tiếp, nút Hải đăng gợi ý mục tiêu bằng dữ liệu người chơi đã thấy.
- Để thử 1v1 trên cùng máy, mở liên kết mời trong hồ sơ trình duyệt khác hoặc cửa sổ ẩn danh. Hai tab dùng chung cookie được coi là một người. Phiên mới tiếp tục trận sẽ thay phiên cũ.
- Chọn tàu trong khay rồi chọn ô gốc, nhấn R để xoay. Khi giao chiến dùng mũi tên, Space, Esc và Enter trên lưới mục tiêu.
- Cả hai chế độ cần kết nối máy chủ. Dữ liệu local dùng SQLite trong bộ nhớ, mất khi tắt server.

## Cược 1v1

Chủ phòng nhập số Công Đức nguyên dương. Khách xác nhận cùng mức cược. Mebi Bank trừ cả hai ví trong một giao dịch khi đủ người. Mỗi trận BO1 hoặc BO3 chỉ cược một lần. Đấu lại cần cả hai xác nhận cược mới.

Người thắng nhận tổng cược trừ 20% phí chuyển vào quỹ Mebi Bank, làm tròn phí đến Công Đức gần nhất. Ví dụ mỗi người đặt 100 thì quỹ nhận 40, người thắng nhận 160, lãi 60 trước khi trả nợ tự động. Trận hủy hoàn đủ cho cả hai. Đấu máy miễn phí. Cả hai chế độ vẫn thưởng 10 mỗi tàu chìm và đã bỏ thưởng thắng cố định.

Cần bật `MEBI_BANK_ENABLED=1` cho cược 1v1. Bank Hub tự tạo bảng `bank_naval_pots` khi xử lý cược. Không cần binding mới cho tính năng cược.

## Mã nguồn và vận hành

- `rules.js` xử lý lưới, đội hình, loạt đạn và bot. `game.js` quản lý các ván, thời hạn và dữ liệu riêng từng bên.
- `server.js` nhận lệnh tại `/__game/mebi-battleship/api`. Client lấy trạng thái mỗi 650 ms khi cần. Worker dùng một Durable Object SQLite tên `harbor-v1` để tuần tự hóa thao tác, quản lý mã phòng, trận đang chơi, lịch sử và yêu cầu trả thưởng. Chưa đo tải đồng thời ở production.
- Khi triển khai Worker cần binding `NAVAL` và migration `v18` trong `wrangler.toml`, cùng `MERIT` hiện có. Hai bảng `naval_inventory` và `naval_receipts` được tạo theo ví và đi cùng dữ liệu khi chuyển sang Mebi Bank. Không chạy SQL ngoài.
- `profile.js` mua và cấp đồ trong cùng giao dịch. `catalog.js` giữ giá và phiên bản. Khi đổi giá, tăng phiên bản SKU và build lại. Tiền thưởng được ghi theo mã ván hoặc mã trận, tự thử lại sau lỗi ví.
- `main.js`, `art.js`, `style.css` và `index.html` tạo giao diện. Chạy `node scripts/build-battleship.mjs` để cập nhật riêng bundle của game.

## Kiểm thử

- `node --test tests/battleship.test.mjs tests/worker.test.mjs` kiểm tra luật, API, ví và route.
- `npm run test:battleship:browser` dùng Chrome headless, hỗ trợ biến `CHROME_PATH`. Ảnh kiểm tra ở `dist/naval-*.png`.
- Để chạy toàn bộ, dùng `npm run build` rồi `npm test`. Script build chung cũng đồng bộ các bản HTML của game khác.
