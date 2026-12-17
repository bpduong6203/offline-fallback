# Mebi Fishing — Hội câu cá

> Prompt cho Codex · Đặc tả gameplay, multiplayer, giao diện, kinh tế Công Đức và kiểm thử

## 1. Yêu cầu triển khai

Hãy tích hợp trực tiếp **Mebi Fishing** vào sảnh Mebi Games. Người chơi tạo phòng từ 1 đến 4 người, cùng ngồi trên một bến câu, tự thả cần theo nhịp riêng, nhận Công Đức cho từng con câu thành công, mua mồi, nâng cấp cần và sưu tập skin. Mục tiêu dài hạn là hoàn thành bộ sưu tập 48 loài, săn kỷ lục trọng lượng và mở khóa đồ trang trí cùng bạn bè.

Đọc AGENTS.md, tìm game có phòng thời gian thực, cơ chế xác thực, ví, lịch sử giao dịch, cửa hàng, kho đồ, định tuyến và UI hiện có. Dùng lại các thành phần phù hợp. Không tạo ví hoặc hệ thống tài khoản riêng. Giữ nguyên luật và giao diện các game khác. Triển khai, chạy thử, sửa lỗi và bàn giao kết quả.

**Phạm vi bắt buộc** gồm phòng 1–4 người, 6 ngư trường, 48 loài, vòng câu tương tác, tiền thưởng, shop mồi, cấp cần, skin, sổ cá, bể trưng bày, đàn cá di cư và thử thách hợp tác. Chỉ mục 12 là ý tưởng cho bản sau. Giá, xác suất, thời gian và chỉ số là mặc định đề xuất, lưu trong cấu hình có phiên bản. Các loài giả tưởng, trọng lượng và nơi xuất hiện phục vụ cân bằng game.

Nếu chỉ có frontend, làm chế độ luyện tập solo hoàn chỉnh, lưu tiến trình thử riêng, không phát Công Đức thật. Định nghĩa adapter và hợp đồng backend, ghi rõ phần thiếu. Không dùng người giả để mô phỏng phòng online đã chạy.

## 2. Trải nghiệm đầu tiên

1. Từ sảnh chọn **Mebi Fishing**. Màn cảng có “Câu một mình”, “Tạo phòng”, “Vào bằng mã”, danh sách phòng công khai, số dư, Shop, Xưởng cần, Sổ cá, Bể cá và nút Tiếp tục nếu còn phiên.
2. “Câu một mình” tạo ngay phòng riêng một chỗ tại Hồ Sen. Tài khoản mới có cần tre cấp 1, skin Tre Mộc và đúng 50 Mồi Cơm cấp một lần cho tài khoản. Mọi loài đều có thể cắn Mồi Cơm. Hết toàn bộ mồi phải mua thêm mới được câu tiếp.
3. Hướng dẫn lần đầu bằng ba gợi ý ngay trong cảnh chơi. “Chọn điểm thả”, “Chờ phao chìm rồi giật”, “Giữ để kéo, thả để dây bớt căng”. Có thể bỏ qua hoặc xem lại. Lượt hướng dẫn dùng cá thường và tiêu 1 trong 50 mồi theo cùng quy tắc. Chỉ áp dụng hướng dẫn có cá đảm bảo cắn một lần, phải kéo thành công mới được thưởng. Xem lại hướng dẫn chỉ là minh họa.
4. Sau khi bắt cá, hiện tên, hình, độ hiếm, trọng lượng, Công Đức, nhãn loài mới hoặc kỷ lục và các nút “Câu tiếp”, “Trưng bày”. Sau 3 giây thu thành thẻ nhỏ, không tự thả câu. Nếu hụt, nêu nguyên nhân và mẹo cụ thể.
5. Người chơi có thể rời bất cứ lúc nào. Màn tổng kết hiển thị số cá, loài mới, cá nặng nhất, tiền đã nhận, tiền đã chi và khoản chờ xử lý. Tổng kết chỉ đọc dữ liệu, không cộng tiền lại.

## 3. Phòng câu và đồng bộ

| Thành phần | Quy tắc |
|---|---|
| Tạo phòng | Chọn tên 2–30 ký tự sau khi trim, tối đa 1, 2, 3 hoặc 4 người tính cả chủ, công khai hoặc riêng, chọn 1 trong 6 ngư trường. Mặc định 4 chỗ, riêng tư |
| Vào phòng | Mã 6 ký tự tránh I, O, 0, 1 hoặc link mời. Hiển thị tên, vùng, số ghế trước khi vào. Phòng công khai có lọc còn chỗ. Kiểm tra ghế trống nguyên tử |
| Bắt đầu | Không đợi đủ người. Người vào sau có thể câu ngay. Mỗi người một ghế, cần, phao, mồi và lượt riêng. Không giành cá của nhau, không phải chờ lượt |
| Chủ phòng | Mời, khóa nhận thêm người, chuyển quyền, thay giới hạn không thấp hơn số ghế đang giữ. Đổi vùng theo quy trình bên dưới |
| Rời phòng | Chủ rời thì chuyển quyền cho người online vào sớm nhất. Khi không còn người hoặc ghế được giữ thì đóng phòng và vô hiệu mã |
| Kết nối | Một tài khoản chỉ giữ một ghế và một lượt câu trên toàn hệ thống. Khi tab khác tiếp quản, tab cũ chỉ xem và mất quyền gửi lệnh |
| Giao tiếp | Emoji nhanh, chúc mừng khi bắt cá hiếm, giới hạn 1 tín hiệu/2 giây. Có tùy chọn ẩn. Không phát số dư và kho riêng của người khác |

**Đổi vùng.** Trong phòng solo đổi khi rảnh. Với nhóm, chủ đề xuất, bỏ phiếu 20 giây, cần quá nửa số người online tại lúc mở phiếu kể cả chủ. Khi thông qua, ngừng nhận lượt mới, đợi các lượt đang câu kết thúc rồi chuyển cả phòng. Hiển thị đếm ngược và lý do. Không mất mồi hay bỏ cá đã bắt. Giữ tiến độ thử thách phòng, cập nhật sự kiện theo vùng mới.

**Mất mạng.** Giữ ghế 60 giây. Tạm dừng lượt cá nhân tối đa 15 giây cộng dồn mỗi lượt, giữ cá đã chọn, mồi, tiến độ và thời gian còn lại. Sau 15 giây lượt chưa xong tính hụt và xử lý mồi theo mục 4. Sau 60 giây giải phóng ghế. Các người khác tiếp tục bình thường. Nếu chủ mất kết nối thì chuyển quyền khi hết giữ ghế. Nếu tất cả cùng offline thì giữ phòng đến khi ghế cuối hết hạn. Sự cố server không phục hồi được phải hoàn mồi đã trừ cho lượt chưa chốt, không đảo kết quả đã chốt.

## 4. Vòng câu và điều khiển

Dùng cùng hành động qua chuột, chạm hoặc Space. Hỗ trợ nút thay thế “Bật/tắt kéo” cho người không muốn nhấn giữ. Server dùng thời gian đơn điệu cho mô phỏng, không lấy FPS làm đồng hồ.

| Trạng thái | Tương tác và chuyển tiếp |
|---|---|
| IDLE | Chọn mồi, chọn một điểm trên mặt nước trong làn của mình. Chạm lại để đổi, điểm thả chỉ quyết định vị trí phao trong bản đầu |
| CASTING | Bấm “Thả câu”. Server kiểm tra ghế, mồi, trạng thái, giữ 1 mồi và tạo castId. Cần uốn, dây bung, phao chạm nước sau 0,6 giây |
| WAITING | Khi phao chạm nước, tiêu 1 mồi đã giữ, chốt cấu hình và kết quả chọn cá bí mật. Đợi ngẫu nhiên 4–9 giây. Phao nhấp nhẹ 0–2 lần. “Thu cần” trước khi cá cắn kết thúc lượt, không phạt thêm |
| BITE | Phao chìm, vòng nước lan, hiện “GIẬT!” và tín hiệu âm thanh. Bấm trong cửa sổ phản xạ để móc cá. Quá hạn thì cá nhả mồi. Không yêu cầu nghe âm thanh |
| REELING | Kéo và nhả theo lực giằng. Hiện tiến độ, độ căng và dấu cá sắp lao. Tách input giật khỏi input giữ, tránh tự kéo do cùng cú nhấn |
| LANDED / ESCAPED | Máy chủ chốt đúng một kết quả. Chỉ LANDED ghi sổ và phát tiền. Trả về IDLE sau 1,5 giây, người chơi tự quyết định lượt mới |

Hủy trước lúc phao chạm nước giải phóng mồi giữ. Hết giờ, thu cần sớm sau khi chạm nước, đứt dây, bỏ lượt hoặc hết thời gian nối lại đều mất đúng 1 mồi đã dùng. Không cho đổi trang bị giữa lượt. Nếu hết loại đang chọn, mở khay chọn mồi khác còn trong kho. Nếu toàn bộ kho mồi bằng 0, khóa thả câu và mở lối mua mồi. Không tự mua hoặc tự cấp thêm.

### 4.1. Mô phỏng kéo cá

- Mỗi bước server dài 50 ms. Khởi tạo lực căng T = 30 và tiến độ P = 10, giới hạn cả hai trong 0–100. Các tốc độ dưới đây tính theo giây, nhân với thời gian bước. Client nội suy hình ảnh và sửa theo snapshot.
- Cá bơi bình thường rồi lao trong 1 giây. Lần lao đầu ở giây 3, tiếp theo ở giây 7, 11, 15… Báo trước 0,6 giây bằng đường sóng và biểu tượng mũi tên. Mỗi lần lao đổi hướng thân cá. Hướng dùng cho hình ảnh, không yêu cầu quét chuột.
- Giữ kéo tăng T theo bảng mục 5, thêm 23 đơn vị/giây khi cá lao. Nhả giảm T 28/giây, khi cá lao chỉ giảm 12/giây. Áp dụng hệ số cần vào tốc độ tăng T khi giữ.
- Khi giữ và T trong đoạn 15–80, P tăng theo bảng nhân hệ số kéo của cần. Giữ ngoài vùng này chỉ tăng P bằng 25% tốc độ. Nhả thì P giảm 2/giây. T trên 80 cảnh báo đỏ, T dưới 15 cảnh báo dây chùng.
- T = 100 liên tục 0,6 giây làm đứt dây. T = 0 liên tục 1,5 giây làm tuột cá. Đặt lại bộ đếm tương ứng khi rời ngưỡng. Tối đa 45 giây kéo. Trong mỗi bước xét đứt/tuột trước, sau đó P ≥ 100 là thắng, cuối cùng mới xét hết giờ. Không dùng xác suất thất bại bổ sung sau khi đạt 100.
- Khi mất focus hoặc nhận pointercancel, gửi nhả kéo. Nếu server không nhận heartbeat điều khiển trong 0,5 giây khi đang giữ, tự nhả để tránh kẹt. Không tự động hóa thao tác giật hoặc kéo.

## 5. Danh mục 48 loài và tiền thưởng

Mỗi vùng có 8 loài, gồm 3 Thường, 2 Khá hiếm, 1 Hiếm, 1 Sử thi và 1 Huyền thoại. Tất cả vùng mở ngay để bạn bè chơi chung. Dùng các ID cố định khi seed dữ liệu. Không thay ID khi đổi tên hiển thị.

| Ngư trường | Dấu hiệu nhận diện |
|---|---|
| Hồ Sen | Lá sen, cầu tre, cá quẫy sát bờ |
| Suối Trúc | Đá cuội, bóng trúc và dòng nước xiết |
| Rừng Đước | Rễ cây đan nhau, đom đóm và sương mỏng |
| Vịnh San Hô | Nước trong, thuyền thúng, rạn san hô nhiều tầng |
| Biển Giông | Mây tím, phao đèn, sóng bạc và hải đăng |
| Vực Ánh Trăng | Nước chàm, sinh vật phát sáng và tàn tích chìm |

| Bậc cá | Công Đức/con | Giật trong | Tăng T/giây | Tăng P/giây |
|---|---:|---:|---:|---:|
| Thường | 2 | 2,4 giây | 11 | 20 |
| Khá hiếm | 4 | 2,1 giây | 13 | 18 |
| Hiếm | 8 | 1,9 giây | 15 | 16 |
| Sử thi | 16 | 1,7 giây | 17 | 14 |
| Huyền thoại | 40 | 1,5 giây | 19 | 12 |

### 5.1. Bảng seed

| ID | Vùng | Tên trong game | Bậc | Trọng lượng (g) | Công Đức |
|---|---|---|---|---:|---:|
| F01 | Hồ Sen | Rô đồng | Thường | 50-350 | 2 |
| F02 | Hồ Sen | Diếc bạc | Thường | 80-450 | 2 |
| F03 | Hồ Sen | Sặc bướm | Thường | 20-90 | 2 |
| F04 | Hồ Sen | Chép đỏ | Khá hiếm | 450-2800 | 4 |
| F05 | Hồ Sen | Trê vàng | Khá hiếm | 500-3200 | 4 |
| F06 | Hồ Sen | Lóc bông | Hiếm | 900-6500 | 8 |
| F07 | Hồ Sen | Koi gấm | Sử thi | 1500-8000 | 16 |
| F08 | Hồ Sen | Long ngư sen ngọc | Huyền thoại | 3000-15000 | 40 |
| F09 | Suối Trúc | Cá suối sọc | Thường | 25-150 | 2 |
| F10 | Suối Trúc | Cá lòng tong | Thường | 10-60 | 2 |
| F11 | Suối Trúc | Cá bống đá | Thường | 30-180 | 2 |
| F12 | Suối Trúc | Cá chày | Khá hiếm | 200-1200 | 4 |
| F13 | Suối Trúc | Cá niên | Khá hiếm | 150-900 | 4 |
| F14 | Suối Trúc | Cá hồi vân | Hiếm | 600-4000 | 8 |
| F15 | Suối Trúc | Cá tầm bạc | Sử thi | 2000-12000 | 16 |
| F16 | Suối Trúc | Cá chép vượt thác | Huyền thoại | 2500-14000 | 40 |
| F17 | Rừng Đước | Cá kèo | Thường | 20-100 | 2 |
| F18 | Rừng Đước | Cá đối | Thường | 120-750 | 2 |
| F19 | Rừng Đước | Cá thòi lòi | Thường | 30-220 | 2 |
| F20 | Rừng Đước | Cá nâu | Khá hiếm | 100-650 | 4 |
| F21 | Rừng Đước | Cá dìa | Khá hiếm | 250-1300 | 4 |
| F22 | Rừng Đước | Cá chẽm | Hiếm | 800-6500 | 8 |
| F23 | Rừng Đước | Cá mang rổ hoàng gia | Sử thi | 250-900 | 16 |
| F24 | Rừng Đước | Cá sấu hỏa tiễn rêu phong | Huyền thoại | 3500-18000 | 40 |
| F25 | Vịnh San Hô | Cá hề | Thường | 15-100 | 2 |
| F26 | Vịnh San Hô | Cá thia xanh | Thường | 20-130 | 2 |
| F27 | Vịnh San Hô | Cá bướm sọc | Thường | 60-280 | 2 |
| F28 | Vịnh San Hô | Cá mó | Khá hiếm | 350-1900 | 4 |
| F29 | Vịnh San Hô | Cá đuôi gai lam | Khá hiếm | 150-700 | 4 |
| F30 | Vịnh San Hô | Cá mú sao | Hiếm | 900-7000 | 8 |
| F31 | Vịnh San Hô | Cá mao tiên đỏ | Sử thi | 350-1500 | 16 |
| F32 | Vịnh San Hô | Cá đuối cầu vồng | Huyền thoại | 4000-25000 | 40 |
| F33 | Biển Giông | Cá cơm | Thường | 10-45 | 2 |
| F34 | Biển Giông | Cá trích | Thường | 80-330 | 2 |
| F35 | Biển Giông | Cá nục | Thường | 100-600 | 2 |
| F36 | Biển Giông | Cá chuồn | Khá hiếm | 180-800 | 4 |
| F37 | Biển Giông | Cá thu | Khá hiếm | 800-5000 | 4 |
| F38 | Biển Giông | Cá ngừ vây vàng | Hiếm | 5000-40000 | 8 |
| F39 | Biển Giông | Cá kiếm | Sử thi | 15000-80000 | 16 |
| F40 | Biển Giông | Cá buồm lôi điện | Huyền thoại | 20000-110000 | 40 |
| F41 | Vực Ánh Trăng | Cá đèn lồng | Thường | 25-170 | 2 |
| F42 | Vực Ánh Trăng | Cá rìu bạc | Thường | 20-140 | 2 |
| F43 | Vực Ánh Trăng | Cá mắt kính | Thường | 80-350 | 2 |
| F44 | Vực Ánh Trăng | Cá chình dải lụa | Khá hiếm | 400-1800 | 4 |
| F45 | Vực Ánh Trăng | Cá nóc sao | Khá hiếm | 300-1600 | 4 |
| F46 | Vực Ánh Trăng | Cá cần câu biển sâu | Hiếm | 650-3800 | 8 |
| F47 | Vực Ánh Trăng | Cá mái chèo ánh bạc | Sử thi | 6000-35000 | 16 |
| F48 | Vực Ánh Trăng | Hải long nguyệt thực | Huyền thoại | 25000-150000 | 40 |

Sau khi chọn loài, server sinh trọng lượng nguyên theo gram bằng min + floor((max − min + 1) × u²), u là số ngẫu nhiên đều thuộc [0,1). Hiển thị dưới 1.000 g bằng gram, còn lại bằng kg tối đa 3 số lẻ. Trọng lượng dùng cho kỷ lục, không nhân tiền. Cá đạt ít nhất 95% khoảng từ min đến max có huy hiệu “Khổng lồ”.

## 6. Mồi câu và cửa hàng

### 6.1. Quy tắc bắt buộc về 50 mồi ban đầu

- Khi tài khoản khởi tạo hồ sơ Mebi Fishing lần đầu, server cấp **đúng 50 Mồi Cơm một lần duy nhất**. Ghi kho và bản ghi cấp phát nguyên tử với khóa duy nhất fishing:starter:{userId}. Không thu Công Đức lúc khởi tạo. Hồ sơ cũ chưa từng được cấp thì cấp đúng một lần, không ghi đè số đã mua.
- Kho dùng chung giữa các phòng và thiết bị của cùng tài khoản. Không cấp lại khi kho bằng 0, đổi vùng, tạo phòng mới, bỏ hướng dẫn, tải lại, sang ngày mới, cài lại app hay đăng nhập lại. Không dùng localStorage làm bằng chứng đã nhận.
- Mỗi lượt có phao chạm nước tiêu đúng một mồi dù thành công hay hụt. Khi còn 1 mồi vẫn được hoàn thành lượt cuối. Kho bằng 0 không hủy lượt đang kéo. Từ lượt tiếp theo, **phải mua thêm mồi bằng Công Đức mới được thả câu**. Không có mồi vô hạn, mồi tặng hằng ngày, quảng cáo nhận mồi, chuyển mồi, thay mồi bằng điểm hoặc nút câu miễn phí. Hoàn mồi do lỗi hệ thống chỉ khôi phục đúng mồi đã trừ.
- HUD hiển thị loại đang dùng, số còn lại và tổng kho. Khi còn 5 mồi, nhắc nhẹ tại khay. Khi hết, hiển thị “Bạn đã hết mồi. Mua thêm để tiếp tục câu nhé!” cùng nút “Mua mồi”. Server từ chối lệnh thả với BAIT_EMPTY kể cả khi client cũ còn hiện số dư. Vẫn cho xem bạn bè, đổi phòng, xem kho và sổ cá.
- Nếu thiếu tiền mua gói nhỏ nhất, hiển thị số thiếu và đường dẫn đến điểm danh hoặc nhiệm vụ kiếm Công Đức hiện có. Nếu chưa có các luồng này thì cho về sảnh. Không tự vay, không cho mua chịu. Mua thành công cập nhật kho ngay trong phòng, cho chọn mồi vừa mua, không tự thả câu.

### 6.2. Giá và xác suất theo một lượt đã dùng mồi

| Mồi | Giá 1 viên | Giá 10 viên | Giá 50 viên | Thường | Khá hiếm | Hiếm | Sử thi | Huyền thoại |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mồi Cơm | 1 | 10 | 50 | 60% | 25% | 10% | 4% | 1% |
| Trùn Quế | 2 | 20 | 100 | 39% | 34% | 18% | 7% | 2% |
| Tôm Tươi | 3 | 30 | 150 | 22% | 32% | 29% | 13% | 4% |
| Mực Phát Sáng | 5 | 50 | 250 | 10% | 20% | 35% | 25% | 10% |

Các tỷ lệ trên là xác suất **cá cắn câu** theo bậc, không đảm bảo người chơi kéo được cá. Server chọn bậc theo hàng mồi, sau đó chọn đều giữa các loài cùng bậc ở vùng hiện tại, trừ sự kiện mục 9. Không cộng xác suất từ skin hoặc cấp cần. Hiển thị tỷ lệ trước khi mua. Mỗi loài đều có thể gặp với mồi cơ bản.

### 6.3. Kiểm tra kinh tế ban đầu

| Loại mồi | Thưởng kỳ vọng nếu kéo thành công 100% | Lãi kỳ vọng nếu thành công 80% |
|---|---:|---:|
| Mồi Cơm | 4,04 | 2,23 |
| Trùn Quế | 5,50 | 2,40 |
| Tôm Tươi | 7,72 | 3,18 |
| Mực Phát Sáng | 11,80 | 4,44 |

Đây là mô hình minh họa ngoài sự kiện, chưa phải số liệu người chơi thực tế. Giả sử tỷ lệ kéo thành công đồng đều 80% ở mọi bậc. Lãi kỳ vọng mỗi lượt = 0,8 × tổng(xác suất bậc × thưởng bậc) − giá một viên. 50 mồi ban đầu được tặng nên chi phí mua ban đầu bằng 0. Khi có dữ liệu, theo dõi tỷ lệ thành công từng bậc, tiền phát hành theo giờ, tiền tiêu ở shop, số tài khoản hết mồi và tỷ lệ mua lại. Không áp trần khiến cá đã bắt không nhận tiền.

## 7. Nâng cấp cần và skin

### 7.1. Xưởng cần

Một cấp cần chung cho mọi skin. Phải lên tuần tự, mua vĩnh viễn từng cấp bằng Công Đức. Không hỏng cần hay mất cấp khi đổi trang bị. Chỉ nâng khi IDLE. Xem trước chỉ số trước/sau và số dư còn lại.

| Cấp | Giá lên cấp này | Hệ số tăng P khi kéo | Hệ số tăng T khi giữ | Cộng thời gian giật |
|---|---:|---:|---:|---:|
| 1 | 0 | 1,00 | 1,00 | 0 |
| 2 | 50 | 1,04 | 0,97 | 0,05 giây |
| 3 | 100 | 1,08 | 0,94 | 0,10 giây |
| 4 | 200 | 1,12 | 0,91 | 0,15 giây |
| 5 | 350 | 1,16 | 0,88 | 0,20 giây |
| 6 | 550 | 1,20 | 0,85 | 0,25 giây |
| 7 | 800 | 1,24 | 0,82 | 0,30 giây |
| 8 | 1.100 | 1,28 | 0,79 | 0,35 giây |
| 9 | 1.500 | 1,32 | 0,76 | 0,40 giây |
| 10 | 2.000 | 1,36 | 0,73 | 0,45 giây |

Dùng đúng thông số của cấp hiện tại, không nhân dồn qua các cấp. Cấp 10 hiện “Đã tối đa”. Cấp 1 vẫn câu được cá Huyền thoại nếu canh đúng nhịp.

### 7.2. Bộ sưu tập skin cần

| Độ hiếm | Skin | Giá Công Đức | Điểm nhận diện |
|---|---|---:|---|
| Mặc định | Tre Mộc | 0 | Trúc tự nhiên, phao gỗ |
| Thường | Nắng Hạ | 150 | Tay cầm quấn dây, phao quả cam |
| Thường | Lá Non | 150 | Thân đốt trúc, phao lá |
| Khá hiếm | Thủy Thủ | 350 | Cuộn dây đồng, phao neo tàu |
| Khá hiếm | Kẹo Dâu | 350 | Thân xoắn, phao dâu |
| Hiếm | Băng Lam | 750 | Khoen băng, vệt tuyết |
| Hiếm | Đèn Hoa | 750 | Tay cầm sơn mài, phao đèn lồng |
| Sử thi | Hồ Ly | 1.500 | Chuôi đuôi cáo, lửa xanh nhỏ |
| Sử thi | Lôi Vũ | 1.500 | Khoen điện, tia chớp khi quăng |
| Huyền thoại | Kim Long | 3.000 | Vảy nổi, chuôi đầu rồng, vòng nước vàng |
| Huyền thoại | Phượng Hỏa | 3.000 | Lông đỏ, đuôi lửa khi kéo |
| Thần thoại | Dải Ngân Hà | 6.000 | Thân trong suốt, dây sao và phao hành tinh |
| Thần thoại | Hải Thần | 6.000 | Đinh ba, lõi ngọc, sóng xoắn khi bắt cá |

Skin chỉ thay đổi hình dáng, hoạt ảnh, phao và dây. Không thay đổi vùng bấm, độ hiếm, thưởng hay thông số. Mua một lần, xem thử miễn phí cả động tác quăng, uốn cần và lên cá. Bấm “Trang bị” để dùng hoặc “Dùng mặc định” để tháo. Mọi người trong phòng nhìn thấy skin, có thể giảm hiệu ứng người khác.

## 8. Giao diện và cảm giác câu cá

- Giữ giao diện Soft UI của sảnh Mebi. Trong ván, dành phần lớn màn hình cho cảnh nước góc nhìn chéo từ trên xuống. Tiền cảnh có cầu gỗ và 1–4 nhân vật, trung cảnh là phao và các vòng nước, hậu cảnh có chuyển động riêng theo vùng. Không dùng một ảnh phẳng kéo giãn hoặc emoji làm toàn bộ cá.
- Cần có điểm tựa ở bàn tay. Khi quăng, vai xoay, đầu cần cong ngược rồi bật tới, phao bay theo cung và tạo gợn tròn khi chạm nước. Dây võng theo độ chùng, duỗi khi căng. Khi cá lao, đầu cần hướng theo lực kéo, nước bắn ở vị trí phao. Hiển thị bóng cá trước khi bắt, chỉ lộ loài và cân nặng khi lên cá.
- Mỗi loài có hình riêng dễ phân biệt qua thân, vây, đuôi hoặc hoa văn. Tạo asset nguyên bản hoặc dùng asset có quyền sử dụng. Dùng cùng hình trong thẻ kết quả, sổ và bể. Tải trước asset vùng hiện tại, tải vùng khác khi cần.
- Trên desktop, góc trái là vùng, mã và số ghế. Góc phải là ví, shop, thiết lập và thoát. Góc dưới trái hiện người chơi, dưới giữa là nút thao tác thay đổi theo trạng thái, cạnh nút hiện mồi. Khi kéo, đặt thanh căng và tiến độ sát nhau, luôn có cảnh báo bằng chữ lẫn màu.
- Trên mobile, đặt người chơi chính ở trung tâm và giữ vị trí logic của ghế trên server. Nút chính tối thiểu 48 px, có khoảng an toàn với mép màn. Khay phụ cuộn được, không che nút giật. Thu gọn thông báo bắt cá của bạn bè khi mình đang kéo.
- Không tự bật âm thanh trước tương tác. Có tùy chọn giảm chuyển động, tắt rung và âm thanh. Tín hiệu quan trọng có chữ, icon và âm thanh riêng. Vẫn điều khiển được khi tắt mọi hiệu ứng.

## 9. Bốn tính năng tạo động lực chơi lâu dài

### 9.1. Sổ cá 48 loài

Hiện tổng số loài đã mở và tiến độ từng vùng trên 8. Loài chưa bắt hiện bóng, khu vực và gợi ý mồi theo xác suất. Mỗi loài lưu ngày đầu tiên, số lần bắt, kỷ lục trọng lượng, vùng và skin cần khi lập kỷ lục. Hòa kỷ lục thì giữ lần đạt đầu tiên. Đủ 8 loài một vùng mở huy hiệu vùng, đủ 48 loài mở danh hiệu “Huyền thoại sáu vùng nước”. Cấp mỗi mốc một lần.

### 9.2. Bể cá cá nhân

Trưng bày tối đa 6 loài đã mở. Mỗi loài dùng bản ghi cá nặng nhất, tự cập nhật khi phá kỷ lục. Chạm cá để xem tên, trọng lượng và ngày bắt. Cho phép bạn cùng phòng ghé xem nếu chủ bể bật chia sẻ. Thả vào bể hoặc gỡ khỏi bể không thay đổi Công Đức. Cá đã được thưởng khi bắt nên không bán lại lấy tiền lần hai.

### 9.3. Đàn cá di cư

Mỗi 10 phút theo thời gian server, trong 90 giây đầu có một loài Thường hoặc Khá hiếm được chọn tại mỗi vùng. Khi đã quay ra đúng bậc, loài đó có trọng số 3, những loài khác cùng bậc có trọng số 1. Ví dụ nhóm 3 loài có tỷ lệ 60%/20%/20% trong nhóm. Không đổi tỷ lệ bậc hay tiền thưởng. Hiển thị bóng đàn cá, tên loài và thời gian còn lại. Chốt sự kiện lúc phao chạm nước. Tạo lại phòng không quay lại sự kiện.

### 9.4. Chung sức thắp hải đăng

Người chơi chủ động bắt đầu thử thách kéo dài 5 phút. Server chốt N người đang online trong phòng lúc bắt đầu, kể cả solo. Mục tiêu cả nhóm bắt 3 × N con, mỗi thành viên ban đầu đóng góp tối thiểu 1 con. Mỗi cá hợp lệ tính một lần. Người vào sau vẫn câu bình thường và tham gia từ thử thách sau. Người rời không làm giảm mục tiêu. Hiện từng nấc sáng trên tháp theo tiến độ, sáng toàn bộ khi hoàn thành.

Thành công lần đầu mở khung ảnh “Ngọn đèn chung” cho người đủ điều kiện, những lần sau ghi kỷ lục thời gian. Không tặng mồi hoặc nhân thưởng tiền. Hết giờ không phạt. Chỉ có một thử thách đang chạy mỗi phòng. Kết quả xử lý theo thời điểm LANDED phía server, kể cả nếu ví phản hồi chậm.

## 10. Backend, lưu trữ và đối soát

### 10.1. Dữ liệu và giao tiếp

| Thành phần | Dữ liệu tối thiểu |
|---|---|
| Hồ sơ | userId, rodLevel, equippedSkinId, selectedBaitId, starterGrantedAt, cài đặt |
| Kho | userId, SKU, số đang có, số giữ, phiên bản. Khả dụng = đang có − đang giữ. Skin duy nhất theo userId và SKU |
| Phòng | roomId, mã, chủ, sức chứa, vùng, quyền riêng tư, trạng thái ghế, hạn nối lại, phiếu đổi vùng, thử thách |
| Lượt | castId, userId, roomId, zoneId, mồi, cấp, skin, cấu hình, thời gian, trạng thái, dữ liệu cá bí mật, kết quả |
| Cá đã bắt | catchId, castId duy nhất, loài, gram, người bắt, tiền và trạng thái ghi ví |
| Sổ và bể | userId, speciesId, số lần, đầu tiên, kỷ lục, vị trí trưng bày, huy hiệu |
| Giao dịch | mã lệnh, loại, tham chiếu, số lượng, giá, Công Đức, trạng thái, thời gian và bản ghi đối ứng |

| API hoặc lệnh gợi ý | Xử lý |
|---|---|
| getProfile, getCatalog, getAlbum, saveAquarium | Khởi tạo một lần, xem kho, giá, sổ, xác nhận quyền trưng bày |
| createRoom, listRooms, joinRoom, leaveRoom, resumeRoom | Quản lý ghế, mã, quyền, nối lại |
| updateRoom, voteZone, startChallenge | Kiểm tra chủ, phiếu và thời hạn |
| buyBait, buySkin, equipSkin, upgradeRod, selectBait | Kiểm tra số lượng gói, phiên bản giá, quyền, cấp và trạng thái |
| cast, hook, reelInput, cancelCast | Nhận hành động kèm castId khi có, số thứ tự và mã lệnh. Không nhận kết quả cá tự khai |
| roomSnapshot, castState, bite, tensionUpdate, fishLanded, fishEscaped, challengeProgress, walletSettled | Sự kiện đồng bộ có số thứ tự. Khi thiếu sự kiện thì lấy snapshot theo quyền |

Chỉ phát thông tin công khai của người cùng phòng gồm ghế, tên, skin, vị trí phao, hoạt ảnh và kết quả cá đã lên. Dữ liệu ví, giao dịch, lượng mồi, seed và dự đoán cá chưa lên không gửi cho người khác. Lọc theo phiên, không tin userId tự gửi. Không dùng dữ liệu client để xác nhận giờ cắn, trọng lượng hoặc tiền.

### 10.2. Giao dịch an toàn

1. Mọi lệnh kinh tế có mã chống lặp. Cùng mã và nội dung trả kết quả cũ, cùng mã khác nội dung từ chối. Giữ mồi và kiểm tra duy nhất một lượt đang chạy trong một giao dịch. Không trừ lại khi nhận sự kiện phao chạm nước lần hai.
2. Khi LANDED, ghi cá, cập nhật sổ, kỷ lục, tiến độ và yêu cầu ghi ví bền vững một lần. Khóa thưởng fishing:catch:{castId}. Loại FISHING_CATCH_REWARD. Ví lỗi tạm thời hiện “Đang cộng Công Đức”, thử lại an toàn, không bắt người chơi câu lại. Không trả thưởng khi chỉ xem lại hoặc trưng bày.
3. Nếu có trích trả nợ tự động trong hệ thống chung, đi qua luồng thu nhập hiện có một lần. Phân biệt thưởng gộp, tiền trích và thực nhận. Không tự mở khoản vay để mua mồi.
4. Mua mồi, mua skin, nâng cấp dùng lần lượt FISHING_BAIT_PURCHASE, FISHING_SKIN_PURCHASE, FISHING_ROD_UPGRADE. Hiện xác nhận giá, số dư trước và sau. Nếu giá thay đổi yêu cầu xác nhận lại. Trừ tiền và cấp hàng nguyên tử. Nếu khác dịch vụ, giữ tiền, chốt sau khi cấp, hoàn tác an toàn khi lỗi. Không nhận giá client. Khóa đồng thời để tránh mua vượt tiền, nhảy cấp hoặc mua trùng skin.
5. Cấu hình và tài nguyên được seed theo ID ổn định. Chạy migration lại không đặt lại kho hoặc kỷ lục. Tách số liệu phát hành, chi tiêu và hoàn tiền. Mỗi thay đổi cấu hình chỉ áp dụng cho lượt mới.

## 11. Nghiệm thu và bàn giao

| Kiểm thử | Kết quả bắt buộc |
|---|---|
| Tạo tài khoản đồng thời trên 2 tab | Tổng 50 Mồi Cơm, đúng một lần cấp. Chơi hướng dẫn đến lúc phao chạm nước còn 49 |
| Hết 50 viên | Lượt cuối vẫn kéo được. Lượt 51 bị chặn cả UI và server. Đổi phòng, đổi thiết bị và sang ngày mới vẫn 0 |
| Mua lại | Ví 1 Công Đức mua 1 mồi, ví về 0, thả được 1 lượt. Ví 0 và kho 0 chỉ có thể xem, về sảnh hoặc mua sau khi kiếm đủ tiền |
| Kho nhiều loại | Hết mồi đang chọn yêu cầu chọn loại còn lại. Không tiêu nhầm, không mua tự động |
| Lỗi kết nối | Hủy trước và sau lúc phao chạm nước, mất mạng 10/20/65 giây, server lỗi, heartbeat mất. Không hoàn hoặc trừ hai lần |
| Phòng | Thử riêng sức chứa 1, 2, 3, 4. Hai người tranh ghế cuối chỉ một người vào. Người thứ năm bị chặn. Chủ rời chuyển quyền đúng |
| Cùng chơi | 4 phiên thả đồng thời, người thứ nhất kéo đúng lúc người thứ hai hụt. Không trộn kết quả, kho, tiền hay vị trí phao |
| Gameplay | Kiểm tra thời điểm giật sát biên, dây căng/chùng, hết 45 giây. Cần cấp 1 có thể bắt mọi bậc. Thay FPS không làm thay đổi kết quả |
| Danh mục | Đúng 48 ID và tên riêng, 8 loài mỗi vùng. Xác suất từng hàng đủ 100%. Kiểm tra seed cố định, biên kích thước và phân bố trên mẫu lớn |
| Kinh tế | Mỗi cá đúng một khoản, ví lỗi rồi phục hồi, retry nhiều lần, không tiền âm, không nhận lại từ bể. Test nâng cấp cuối và mua cùng skin từ 2 tab |
| Sự kiện | Đổi vùng khi đang kéo, di cư qua mốc giờ, thử thách solo và nhóm, vào muộn, rời sớm, đồng hạng và cấp huy hiệu một lần |
| Giao diện | Kiểm tra 360×800, 390×844, 768×1024, 1440×900. Chơi bằng cảm ứng, chuột và phím. Không che phao, nút kéo hoặc cảnh báo hết mồi |

Triển khai lần lượt theo vòng câu solo, dữ liệu và giao dịch, phòng online, shop và nâng cấp, tính năng sưu tập và sự kiện. Chạy lint, typecheck, build, unit test, integration test và E2E theo repo. Bàn giao danh sách file, migration, seed, cách chạy 1–4 phiên, kết quả thực tế, ảnh màn hình nếu có và phần chưa xác minh. Không đánh dấu multiplayer hoàn tất khi mới kiểm tra trên một cửa sổ.

## 12. Ý tưởng cho phiên bản sau

- **Săn cá khổng lồ** cho nhóm cùng giữ nhịp kéo một mục tiêu lớn. Thiết kế riêng cách chia thưởng trước khi bật.
- **Cuộc thi theo cân nặng tương đối** so tỷ lệ kích thước so với ngưỡng của từng loài để cá nhỏ cũng có cơ hội thắng.
- **Bưu thiếp ngư trường** ghép ảnh nhân vật, cần đang dùng và con cá kỷ lục để người chơi lưu hoặc chủ động chia sẻ.
