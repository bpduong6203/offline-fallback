# Vận hành Mebi Bank

## Chạy thử

Chạy `npm.cmd run dev`, mở `http://localhost:5173/mebi-bank`. Máy chủ local dùng SQLite trong bộ nhớ và mở sẵn giải ngân. Khởi động lại sẽ mất dữ liệu thử. Ở sảnh Worker chọn **Mebi Bank**. Xì Dách chỉ mở trang tổng quan trong tab mới.

Ví được nhận diện bằng cookie Công Đức hiện tại. ID công khai trong QR được sinh độc lập với cookie. Người dùng mất cookie sẽ mất quyền truy cập ví. Người dùng có thể tạo ví mới trên thiết bị khác. Hạn mức áp dụng theo ví. Không dùng mô hình này để cam kết hạn mức theo người thật.

## Cấu hình Worker

- Dùng binding SQLite Durable Object `MERIT` hiện có. Giữ nguyên `HOME_SESSION_SECRET` để xác minh chữ ký ví. Thay bí mật làm mất hiệu lực cookie cũ.
- Đặt secret `MEBI_BANK_ADMINS` là mảng JSON. Mỗi phần tử có `name`, `hash` (SHA-256 dạng hex chữ thường của khóa ngẫu nhiên tối thiểu 32 byte) và `permissions`. Cấp `view` để đọc, thêm riêng `policy`, `fund`, `waive` để sửa chính sách, điều chỉnh quỹ, miễn giảm. Không ghi khóa thô vào repo. Trang `/mebi-bank/admin` dùng khóa thô trong bộ nhớ tab. Local đọc biến môi trường cùng tên.
- Chỉ đặt `MEBI_BANK_ENABLED=1` sau bước kiểm kê. Đây là cờ chuyển API và khóa luồng vay/trả cũ. Quỹ thật khởi tạo đóng giải ngân, tắt chuyển khoản và tắt ảnh hưởng tín dụng. Thiết lập các mục này riêng trong CMS. Chuyển khoản trên Worker cần ví có chữ ký.
- Các giá trị mặc định nằm trong `src/bank-engine.js`. Vốn đầu kỳ được ghi một lần. Chính sách đã lưu có phiên bản và hợp đồng đang mở giữ bản chụp riêng. Hạn mức 10.000 và lãi mỗi 24 giờ 10% là cố định. Mốc tính lãi do máy chủ xác định. Alarm mỗi giờ và xử lý bù khi phát sinh giao dịch.

## Kiểm kê và chuyển dữ liệu

1. Chốt thời điểm, tạm dừng ghi tiền, sao lưu đầy đủ từng Durable Object và kiểm tra khả năng phục hồi. Không đưa bản sao dữ liệu thật vào Git. Công cụ trong repo không tự liệt kê ví production.
2. Chuẩn bị bản xuất JSON là mảng các đối tượng `{source, data}`. `source` là chuỗi ID Durable Object cũ. `data` theo hàm `snapshot` trong `src/bank-store.js`, khóa là tên bảng, giá trị là mảng các dòng. Cần đủ `merit_balance`, `merit_debt`, `merit_transactions` và các bảng trò chơi đang tồn tại. Giữ bản sao đầy đủ bên ngoài để khôi phục.
3. Chạy `node scripts/bank-reconcile.mjs <file.json>`. Chương trình nhập hai lần vào SQLite tạm, kiểm tra số ví, gốc, số dư, số dòng và quỹ. Xác minh nguồn và toàn bộ nợ phải xử lý thủ công trước khi cho vay. Dữ liệu cũ chỉ xác định được gốc còn nợ và công thức thanh toán cũ. Tạm ghi lãi bằng 40% gốc còn lại làm tròn lên cho toàn khoản, gắn REVIEW, không áp lãi theo ngày, không gia hạn hoặc giải ngân lại. Cách phân bổ trả từng phần chuyển sang lãi trước. Ví có gốc vượt 10.000 ngoài ràng buộc của bảng cũ cần đối soát thủ công trước chuyển.
4. Bật cờ khi ngân hàng còn đóng giải ngân. CMS hiển thị gốc đã nhập. Nhập phần chênh giữa tổng gốc kiểm kê và gốc đã nhập vào **Gốc cũ chưa chuyển đã kiểm kê**. Đối chiếu tổng hai số với báo cáo. Quỹ ban đầu 1.000.000, không trừ giải ngân cũ lần thứ hai. Mở giải ngân sau khi đối chiếu. Khoản chuyển vào sau đó giảm gốc chờ chuyển tương ứng.
5. Mỗi ví chuyển khi vào Bank hoặc truy cập ví có nợ. Marker `bank_route` khóa nguồn cũ và chuyển tiếp qua `mebi-bank:v1`. Mã nguồn duy nhất chống nhập trùng. Bảng ví gốc được giữ làm bản đối chiếu. Giao dịch quỹ, hai đầu chuyển khoản, hợp đồng và nhật ký dùng cùng transaction SQLite. Số dư trước chuyển mặc định chưa rõ nguồn nên bị loại khỏi tiền được chuyển. Các biên nhận cũ tiếp tục được dùng để chống lặp. Lịch sử Bank bắt đầu từ bút toán chuyển dữ liệu.
6. Đối chiếu lại sau chuyển. Thử tải với số ví và kích thước snapshot thực tế trước mở rộng. Hiện sổ cái tập trung trong một Durable Object, dữ liệu trò chơi tách theo tiền tố bảng từng ví. CMS và alarm quét danh sách ví, chưa kiểm chứng ở quy mô production.

## Dừng và khôi phục

Đóng giải ngân và chuyển khoản trong CMS trước. Nếu có sự cố, dừng cả ghi ví từ trò chơi, lưu sổ hiện tại, đối chiếu các tham chiếu và biên nhận. Tắt cờ API không tự hoàn tác marker. Ví đã chuyển vẫn phải đi qua sổ mới. Không chạy bản Worker cũ trực tiếp trên số dư đóng băng. Nếu chưa phát sinh bút toán mới, phục hồi đồng bộ các bản sao cùng mốc và phiên bản Worker cũ. Nếu đã phát sinh giao dịch, phải đối soát và bù chênh bằng bút toán có tham chiếu trước khi chuyển lại. Chưa có công cụ tự động chuyển ngược.

## Kiểm thử và tệp liên quan

- `node --test tests/bank.test.mjs` kiểm tra tính lãi, thanh toán, giao dịch đồng thời, chuyển dữ liệu và rollback.
- Tệp mới gồm `src/bank-api.js`, `src/bank-engine.js`, `src/bank-store.js`, `src/bank-page.js`, `src/bank-controls.js`, `src/bank-qr.js`, `scripts/bank-reconcile.mjs`, `tests/bank.test.mjs` và tài liệu này.
- Tích hợp Worker và ví trong `worker.js`, `src/mebi-merit-api.js`, `src/mebi-merit-room.js`, `src/daily-login.js`, `tea-shop/profile.js`, `scripts/local-merit.mjs`, `scripts/local-xidach.mjs`.
- Giao diện và cược trong `src/page/body.js`, `src/page/games/chua-mebi.html`, `xi-dach/index.html`, `xi-dach/client.js`, `xi-dach/merit-wallet.js`, `xi-dach/service.js` và `src/page/games/xi-dach.generated.js`.
