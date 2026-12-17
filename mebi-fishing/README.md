# Mebi Fishing

## Chạy thử

1. Dùng Node.js 24 và chạy `npm ci` nếu chưa có thư viện. Chạy `npm run dev` ở thư mục gốc.
2. Mở [Mebi Fishing](http://localhost:5173/mebi-fishing). Chọn **Câu một mình** để thử ở Hồ Sen hoặc **Tạo phòng** để chọn vùng, quyền truy cập và sức chứa.
3. Để thử 2–4 người, dùng các hồ sơ trình duyệt có kho cookie riêng. Mở liên kết mời hoặc nhập mã phòng ở mỗi hồ sơ. Hai tab cùng hồ sơ dùng chung ví và ghế. Chọn **Tiếp quản** để chuyển quyền điều khiển.
4. Chọn điểm thả trong làn, thả câu, chờ **GIẬT!**, nhấn một lần rồi giữ và nhả để điều chỉnh độ căng. Có thể dùng phím cách, cảm ứng hoặc chuột.

Dữ liệu ví cục bộ chỉ tồn tại trong tiến trình máy chủ thử nghiệm. Trên Worker, khách dùng phiên đăng nhập của hệ thống và danh tính ví MERIT.

## Tích hợp và lưu trữ

- `worker.js`, `src/auth.js`, `src/page/body.js` và `scripts/local-xidach.mjs` nối trang, đăng nhập, mục trong Mebi Games và máy chủ cục bộ. `api.js` nhận lệnh POST tại `/__game/mebi-fishing/api`.
- Lệnh home đồng bộ ví theo luồng đăng ký của Bank. `service.js` tự tạo ba bảng SQLite nếu chưa có trong Hub hiện tại. `fish_players` giữ kho, sổ, bể và phòng hiện tại. `fish_rooms` giữ ghế và lượt câu. `fish_log` giữ mã chống lặp, lần cấp 50 Mồi Cơm, kết quả và hoàn mồi. Không cần binding mới hoặc đặt lại dữ liệu.
- `src/bank-store.js` ghi thay đổi game và ví trong cùng giao dịch. Nếu ghi ví lỗi, giao dịch được hoàn tác và có thể thử lại với cùng mã. Khóa thưởng là `fishing:catch:{castId}`. `src/bank-page.js` hiển thị loại giao dịch.
- `catalog.js` chứa cấu hình, mã cá F01–F90 (15 loài mỗi vùng), giá và xác suất. Bảng `shines` quy định tỷ lệ trên 1.000 lượt và hệ số thưởng. Sổ cá lưu số lượng từng dạng riêng với kỷ lục cân nặng. Bể trưng bày con nặng nhất trong dạng hiếm nhất đã bắt của mỗi loài. Giữ thứ tự ID trang bị cũ và tăng `config.version` khi đổi giá. `engine.js` tính kết quả trên máy chủ theo bước 50 ms. Máy chủ cập nhật phòng theo thời gian đã trôi qua khi nhận yêu cầu. Trình duyệt lấy trạng thái qua HTTP định kỳ. Cần đo tải Hub trước khi mở nhiều phòng đồng thời.
- `index.html`, `style.css`, `main.js` và `art.js` tạo giao diện và cảnh Canvas. Chạy `node scripts/build-fishing.mjs` để tạo lại `src/page/games/mebi-fishing.generated.js` và `dist/mebi-fishing/index.html`. Bản build chung cũng chạy bước này.

## Kiểm tra

- `node --test tests/fishing.test.mjs tests/worker.test.mjs` kiểm tra luật, ví, phòng, đường dẫn và bảo vệ API.
- `npm run test:fishing:browser` chạy Chrome headless với bốn phiên riêng. Đặt biến môi trường `CHROME_PATH` nếu Chrome nằm ngoài đường dẫn mặc định trên Windows. Ảnh kiểm tra nằm trong `dist/fishing-*.png`.
- Chạy `npm run build` rồi `npm test` để kiểm tra toàn dự án.
