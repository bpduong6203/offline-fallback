# Mebi Fishing

## Chạy thử

1. Dùng Node.js 24 và chạy `npm ci` nếu chưa có thư viện. Chạy `npm run dev` ở thư mục gốc.
2. Mở [Mebi Fishing](http://localhost:5173/mebi-fishing). Chọn **Câu một mình** để thử ở Hồ Sen hoặc **Tạo phòng** để chọn vùng, quyền truy cập và sức chứa.
3. Để thử 2–4 người, dùng các hồ sơ trình duyệt có kho cookie riêng. Mở liên kết mời hoặc nhập mã phòng ở mỗi hồ sơ. Hai tab cùng hồ sơ dùng chung ví và ghế. Chọn **Tiếp quản** để chuyển quyền điều khiển.
4. Chọn điểm thả trong làn, thả câu, chờ **GIẬT!**, nhấn một lần rồi nhả. Giữ để dịch khung vàng sang phải, nhả để dịch sang trái. Giữ mốc cá trong khung vàng. Khi kéo cá, giữ chuột trái hoặc chạm giữ ở bất kỳ đâu trên màn hình chơi, trừ nút **Thu cần**. Phím cách và nút chính vẫn hoạt động. Có thể bật **Chạm để đổi hướng** trong Cài đặt.

## Đàn cá và mồi

Mỗi phòng có 10 con trong vùng đang chơi. Mọi máy dùng chung thứ tự ghế, vị trí phao và quỹ đạo đàn cá. Máy chủ chọn con từ đàn lúc phao chạm nước. Cấp cần giới hạn bậc có thể câu, mồi thay đổi trọng số của từng bậc. Cá gần được ưu tiên và mỗi con chỉ bám theo một phao. Lượt đầu chỉ gặp cá Thường.

- Thả cách cá khoảng một thân. Trong bán kính 42 đơn vị trên mặt hồ chuẩn rộng 900, cá sẽ lao đi, lượn vòng rồi bình tĩnh lại sau 5,5 giây.
- Khi cá bắt đầu tiếp cận, thời gian đến lúc đớp bằng 7 giây cộng 6 ms cho mỗi đơn vị khoảng cách và thêm ngẫu nhiên dưới 3,5 giây. Nếu toàn bộ cá phù hợp đang hoảng hoặc mới bơi vào, phải chờ thêm.
- Sau khi bắt, con thay thế cùng bậc bắt đầu bơi vào từ mép hồ sau 0,85 giây và nhập đàn trong 4,6 giây. Nếu câu hụt, con cũ bơi thoát.
- Điểm cơ bản lần lượt là 8, 16, 32, 64 và 160 Công Đức từ Thường đến Huyền thoại, trước hệ số lấp lánh và thưởng hoàn hảo.

Tranh cá dùng chung cho sổ, hồ và bể cá. Khi cá bơi, trình duyệt dựng và lưu đệm 9 góc nghiêng từ tranh gốc và hình chiếu lưng, sau đó uốn các đoạn thân theo chuyển động đuôi.

## Thử nghiệm kết nối và tốc độ vẽ

Trong **Cài đặt**, bật từng tùy chọn rồi nhấn **Lưu**. Hai tùy chọn lưu riêng trong tab, mặc định tắt.

- **Kết nối trực tiếp** dành cho nhóm tin cậy, ưu tiên cùng mạng LAN. Địa chỉ mạng có thể lộ cho bạn cùng phòng. Mỗi cặp tự lập WebRTC DataChannel v1. Số cạnh đã kết nối với máy này hiện sau mã phòng, ví dụ P2P 3/3. Khi không có kết nối trực tiếp, phòng dùng HTTP. Không cấu hình STUN/TURN bên ngoài.
- **Cảnh mượt tới 60 FPS** tăng nhịp vẽ hồ khi máy đáp ứng. Nếu nhiều khung liên tiếp vượt 25 ms, game hạ nhịp 10 giây. Giảm chuyển động và nhịp riêng của cột kéo cá vẫn được ưu tiên. Canvas 2D lưu hình cầu gỗ theo độ phân giải, trình duyệt quyết định tăng tốc phần cứng.

Thông tin thiết lập kết nối đi kèm poll. Máy chủ lưu tạm SDP trong bản ghi phòng, tối đa một bản cho mỗi cặp theo từng chiều. Bản tin hết hạn sau 12 giây và được dọn khi xử lý phòng. Chỉ tab điều khiển đúng ghế, đúng phiên mới nhận được. Khi mất kênh, phía tạo đề nghị thử lại cách lần tạo trước ít nhất 20 giây. Các cặp còn lại hoạt động độc lập với chủ phòng.

Kênh trực tiếp chỉ hiển thị tín hiệu và thao tác giữ/nhả. Mỗi máy tự vẽ. Khi đủ kết nối hoặc chơi một mình, người đang rảnh lấy trạng thái sau 1.250 ms thay vì 650 ms. Thay đổi ghế, biểu quyết và trạng thái lượt của bạn câu có thể hiện chậm hơn. Lúc cắn câu và kéo cá giữ nhịp HTTP cũ. Khi mất mạng hoàn toàn vẫn cần kết nối lại máy chủ.

Máy chủ xác định kết quả và ghi ví MERIT theo cookie. Phiên đăng nhập chung không cung cấp ID tài khoản cá nhân. Hai máy dùng cookie khác nhau có ví riêng. Không tự động gộp ví theo tên hiển thị hoặc mã phòng.

Cảnh hồ dùng một worker với OffscreenCanvas khi trình duyệt hỗ trợ. Trong lúc kéo cần, worker tiếp tục vẽ đàn cá và cá mắc câu. Thanh kéo cập nhật theo nhịp trình duyệt. Nếu worker lỗi hoặc thiếu OffscreenCanvas, game vẽ cảnh trên luồng chính với khoảng cách tối thiểu 80 ms giữa hai lần cập nhật cảnh khi kéo cá. Chế độ giảm chuyển động giữ nền tĩnh trong giai đoạn này.

Chạy `npm run test:fishing:browser -- --peers` để so sánh ba khoảng 6,5 giây trong phòng bốn người rảnh, rồi kiểm tra tắt và bật lại P2P. Thêm `--gpu` để Chrome tự chọn tăng tốc hoặc `--main-render` để kiểm tra khi thiếu OffscreenCanvas. `bytes` là dung lượng phản hồi sau giải mã, `host task ms` là thời gian tác vụ trên luồng chính của tab chủ phòng. Trên localhost, F3 và `window.fishingStats` cho biết khoảng cách P95 giữa các lần cập nhật cảnh và thời gian xử lý cảnh trên luồng chính. Khi dùng worker, thời gian xử lý trên luồng chính chủ yếu là gửi trạng thái. Các số đo này không bao gồm thời gian GPU hoàn tất khung hình.

## Cột nước Mebi

- Bắt hoàn hảo nhân đôi Công Đức sau khi áp dụng hệ số lấp lánh. Màn kết quả hiển thị thưởng và phần thực nhận sau khoản trả nợ nếu có.

- Lượt mới dùng mô phỏng v7 ở 60 Hz. Cá bơi chậm hơn 6% ở tốc độ tối đa và giữ mỗi mục tiêu bơi lâu hơn khoảng 25% so với v5. Vùng bắt từ 16,8% chiều cao cột ở cấp 1 đến 26,25% ở cấp 10. Lượt đang dở dùng phiên bản đã lưu. Thời gian chuẩn bị là 200 ms sau hướng dẫn và 2 giây trong lượt hướng dẫn. Bấm và nhả trong thời gian chuẩn bị được xếp theo thứ tự.
- `reel-config.js` chứa thông số vật lý. Gia tốc nâng và hạ là 1,6 chiều cao cột/giây², còn 0,96 khi cá ở trong vùng. Giới hạn tốc độ thanh là 1,1 chiều cao cột/giây. Hệ số nảy đáy và đỉnh là 0,35 và 0,15. Cả 90 loài giữ 8 kiểu bơi. Từ bậc Thường đến Huyền thoại, tiến độ tăng từ 13 xuống 9 điểm/giây khi giữ cá trong vùng và giảm từ 9 lên 13 điểm/giây khi cá ra ngoài. Tốc độ bơi tăng theo bậc.
- `reel-input.js` theo dõi chuột, chạm và Space. `reel-client.js` mô phỏng trên máy người chơi và phát lại thao tác đang chờ xác nhận. `column.js` cập nhật thanh, cá và tiến độ qua transform. `reeling.js` dùng cùng công thức ở client và server. Server chốt mô phỏng sau 150 ms để nhận input về đúng tick. Độ trễ này áp dụng cho xác thực và kết quả trên server. Thanh kéo vẫn bắt đầu chuyển động trên máy người chơi khi nhận input. Chỉ server ghi nhận kết quả và phần thưởng.
- Chạy `node --test tests/fishing-reeling.test.mjs` để xem tỷ lệ thắng và thời gian trung bình cho các loài đã mở với cần cấp 1, 5, 10. Điều khiển trong bài thử là mô phỏng, không phản ánh tỷ lệ thắng của người thật.
- Trên localhost, nhấn **F3** hoặc dùng `?debugReel=1` để xem nhịp khung hình, độ trễ cập nhật DOM, tick, RTT, jitter, vị trí, vận tốc, gia tốc và hiệu chỉnh. Server cập nhật theo nhịp 20 Hz. Client vẫn nhận snapshot qua HTTP theo nhịp hiện có. Các phép đo DOM chưa bao gồm thời gian màn hình hiển thị khung hình.
- `?reelLab=local`, `?reelLab=still` và `?reelLab=plain` lần lượt mở mô phỏng cục bộ, cá đứng yên và chế độ bỏ hiệu ứng nền trên localhost. Lab dùng dữ liệu cố định và không gọi API Fishing. Chạy `npm run test:fishing:browser -- --lab` để kiểm tra. Dùng `--players=2` và `--rtt=200` để thử hai người với gửi và nhận chậm, có jitter. Các mức RTT hỗ trợ là 0, 50, 100, 150 và 200 ms.
- `npm run test:fishing:browser -- --soak` kiểm tra 50 lượt thả, giật, kéo và thu cần trên Chrome. Bài thử rút ngắn thời gian chờ cá trong tiến trình test cục bộ và lấy số liệu sau khi thu gom rác ở lượt 5, 25, 50.

## Cấp cần và bậc cá

Cần cấp 1 câu cá Thường. Các cấp 2, 4, 7 và 10 lần lượt mở thêm cá Khá hiếm, Hiếm, Sử thi và Huyền thoại. Máy chủ dùng cấp cần tại lúc thả câu. Tỷ lệ mồi phân bổ lại theo trọng số các bậc đã mở. Đàn cá di cư, skin và dạng lấp lánh không mở khóa bậc cá. Lượt đã thả trước phiên bản cấu hình 3 giữ cách chọn cá cũ.

Từ phiên bản cấu hình 4, skin đang trang bị lúc thả câu tăng tổng tỷ lệ lấp lánh từ mức cơ bản 18,5% lên tối đa 19,5%. Các skin không cộng dồn. Sáu dạng lấp lánh giữ nguyên tỷ trọng tương đối.

Dữ liệu ví cục bộ chỉ tồn tại trong tiến trình máy chủ thử nghiệm. Trên Worker, khách dùng phiên đăng nhập của hệ thống và danh tính ví MERIT.

## Tích hợp và lưu trữ

- `worker.js`, `src/auth.js`, `src/page/body.js` và `scripts/local-xidach.mjs` nối trang, đăng nhập, mục trong Mebi Games và máy chủ cục bộ. `api.js` nhận lệnh POST tại `/__game/mebi-fishing/api`.
- Lệnh home đồng bộ ví theo luồng đăng ký của Bank. `service.js` tự tạo ba bảng SQLite nếu chưa có trong Hub hiện tại. `fish_players` giữ kho, sổ, bể và phòng hiện tại. `fish_rooms` giữ ghế và lượt câu. `fish_log` giữ mã chống lặp, lần cấp 50 Mồi Cơm, kết quả và hoàn mồi. Không cần binding mới hoặc đặt lại dữ liệu.
- `src/bank-store.js` ghi thay đổi game và ví trong cùng giao dịch. Nếu ghi ví lỗi, giao dịch được hoàn tác và có thể thử lại với cùng mã. Khóa thưởng là `fishing:catch:{castId}`. `src/bank-page.js` hiển thị loại giao dịch.
- Khi phòng rảnh, Hub giữ heartbeat mới nhất trong bộ nhớ và lưu gộp theo phòng, cách lần ghi trước ít nhất 2 giây. Thay đổi lượt câu, ghế, chủ phòng và dữ liệu thiết lập P2P vẫn được ghi khi phát sinh. Sau khi Hub khởi động lại, ghế rảnh chưa có heartbeat mới được gia hạn phát hiện mất kết nối tối đa 2 giây.
- `catalog.js` chứa cấu hình, mã cá F01–F90 (15 loài mỗi vùng), giá và xác suất. Bảng `shines` quy định tỷ lệ trên 1.000 lượt và hệ số thưởng. Sổ cá lưu số lượng từng dạng riêng với kỷ lục cân nặng. Bể trưng bày con nặng nhất trong dạng hiếm nhất đã bắt của mỗi loài. Giữ thứ tự ID trang bị cũ và tăng `config.version` khi đổi giá. `engine.js` tính kết quả trên máy chủ theo bước 50 ms. Máy chủ cập nhật phòng theo thời gian đã trôi qua khi nhận yêu cầu. Trình duyệt lấy trạng thái qua HTTP định kỳ. Cần đo tải Hub trước khi mở nhiều phòng đồng thời.
- `index.html`, `style.css`, `main.js` và `art.js` tạo giao diện và cảnh Canvas. Chạy `node scripts/build-fishing.mjs` để tạo lại `src/page/games/mebi-fishing.generated.js` và `dist/mebi-fishing/index.html`. Bản build chung cũng chạy bước này.

## Kiểm tra

- `node --test tests/fishing.test.mjs tests/worker.test.mjs` kiểm tra luật, ví, phòng, đường dẫn và bảo vệ API.
- `npm run test:fishing:browser` chạy Chrome headless với bốn phiên riêng. Đặt biến môi trường `CHROME_PATH` nếu Chrome nằm ngoài đường dẫn mặc định trên Windows. Ảnh kiểm tra nằm trong `dist/fishing-*.png`.
- Chạy `npm run build` rồi `npm test` để kiểm tra toàn dự án.
