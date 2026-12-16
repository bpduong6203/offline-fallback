# Mebi Bank — Đặc tả triển khai cho Codex

Tách chức năng vay trong Xì Dách thành Mebi Bank dùng chung cho Mebi Games. Triển khai trên source hiện tại, giữ một ví Công Đức cho mỗi tài khoản. Công Đức là tiền ảo nội bộ, không quy đổi ra tiền thật.

**Yêu cầu cố định** gồm hạn mức tối đa 10.000 Công Đức mỗi người, lãi 10% mỗi ngày và khu vực trả nợ riêng. Các thông số còn lại dưới đây là mặc định đề xuất, cần tách khỏi mã xử lý nghiệp vụ để quản trị viên có thể điều chỉnh.

## 1. Phạm vi và thứ tự triển khai

Đọc AGENTS.md, kiểm tra luồng xác thực, ví, sổ giao dịch, tác vụ định kỳ, CMS và toàn bộ nơi Xì Dách đọc hoặc ghi nợ. Tái sử dụng kiến trúc, API client và component hiện có. Giữ nguyên luật chơi của các game.

| Giai đoạn | Phạm vi | Điều kiện hoàn thành |
|---|---|---|
| P0 | Di chuyển nợ, quỹ, tổng quan, vay, tính lãi, trả nợ, lịch sử giao dịch | Đối soát đúng số dư và dư nợ trước khi chuyển sang luồng mới |
| P1 | Trả nợ tự động, điểm tín dụng, CMS và quản lý chính sách | Có quyền quản trị, nhật ký và kiểm thử giao dịch đồng thời |
| P2 | Chuyển khoản bằng tên, ID hoặc QR, biên lai | Phân biệt được tiền vay với tiền có thể chuyển |

## 2. Giao diện người chơi

Thêm lối vào **Mebi Bank** tại sảnh chính. Dùng phong cách Soft UI, màu pastel, bo góc và icon đồng bộ với sảnh. Trong Xì Dách, bỏ form vay cũ. Nếu giữ lối tắt, chỉ điều hướng đến trang tổng quan. Không tự mở form vay sau khi thua.

| Màn hình | Nội dung và thao tác |
|---|---|
| Tổng quan | Số dư khả dụng, số được chuyển, dư nợ gốc, lãi chưa trả, tổng nợ, hạn mức còn lại, điểm tín dụng, 5 giao dịch gần nhất |
| Vay Công Đức | Nhập số nguyên, slider, chọn nhanh 500, 1.000, 2.000, 5.000 hoặc Tối đa. Ẩn hoặc vô hiệu hóa mức vượt hạn mức |
| Trả nợ | Nhập số tiền, chọn 25%, 50%, 75%, Tối đa hoặc Tất toán. Xem số tiền trả lãi, trả gốc, số dư ví và nợ còn lại trước khi xác nhận |
| Lịch sử giao dịch | Lọc theo ngày, loại và trạng thái. Xem mã giao dịch, thời gian, số tiền, số dư trước/sau và mã hợp đồng nếu có |
| Điểm tín dụng | Điểm hiện tại, xếp hạng, lý do thay đổi và tác động đến hạn mức khi bật chính sách |
| Chuyển khoản | Tìm người nhận, kiểm tra tên và ID, nhập số tiền, nội dung, xem phí, tổng trừ và xác nhận |
| Cài đặt | Bật/tắt tự động trả nợ và chọn tỷ lệ |

Trên desktop đặt số dư và khoản vay cạnh nhau. Trên mobile xếp dọc, ưu tiên tổng nợ và nút Trả nợ. Định dạng số theo vi-VN. Hiển thị thời gian theo Asia/Ho_Chi_Minh. Hỗ trợ bàn phím, trạng thái tải, lỗi, dữ liệu trống và chống bấm lặp.

Trước khi vay, hiển thị tiền thực nhận, lãi suất, thời điểm tính lãi tiếp theo, hạn trả, dự tính sau 1, 3, 7 ngày nếu chưa trả và trần phải trả. Với vay bổ sung, hiển thị cả hợp đồng sau khi vay và nhấn mạnh ngày đến hạn giữ nguyên. Người dùng xác nhận điều kiện trước khi giải ngân.

## 3. Hợp đồng và lãi suất

- Mỗi người chỉ có một hợp đồng còn nợ, có thể gồm nhiều lần giải ngân. Mỗi lần vay tối thiểu 100 và là bội số của 100.
- Hạn mức còn lại = max(0, hạn mức áp dụng − tổng gốc còn nợ). Lãi không chiếm hạn mức. Số có thể vay còn phụ thuộc quỹ và trạng thái hợp đồng. Làm tròn xuống theo bước 100.
- Hạn trả là 7 × 24 giờ từ lần giải ngân đầu. Vay bổ sung không gia hạn. Không thu phí giải ngân, tất toán sớm hay phạt trễ. Không tự gia hạn.
- Từng lần giải ngân có mốc tính lãi riêng sau mỗi 24 giờ trọn vẹn theo đồng hồ server UTC. Không tính theo nửa đêm. Khoản trả trước mốc đầu tiên không phát sinh lãi cho phần gốc đã trả.
- Mỗi kỳ tính 10% trên gốc còn lại của lần giải ngân tại mốc đó. Không tính lãi trên lãi. Dùng số nguyên theo điểm cơ bản hoặc decimal chính xác. Giữ phần lẻ sang kỳ kế tiếp của cùng lần giải ngân, bỏ phần lẻ dưới 1 khi tất toán.
- Tổng lãi từng phát sinh của mỗi lần giải ngân tối đa bằng gốc ban đầu của lần đó, kể cả lãi đã trả. Không đặt lại trần sau khi trả bớt. Quá hạn vẫn tính lãi đến trần.
- Trước mỗi thay đổi dư nợ, xử lý đủ các kỳ đã đến hạn theo thứ tự thời gian. Nếu thanh toán đúng mốc tính lãi, ghi nhận kỳ đó trước khi phân bổ tiền. Tác vụ định kỳ chạy lại không ghi trùng.
- Lưu phiên bản chính sách trên hợp đồng. Thay đổi chính sách chỉ áp dụng cho hợp đồng mới. Luôn kiểm tra lại hạn mức 10.000 và nguồn quỹ khi giải ngân.

| Trạng thái | Điều kiện |
|---|---|
| NO_LOAN | Chưa có hợp đồng |
| ACTIVE | Còn nợ và còn hơn 24 giờ đến hạn |
| DUE_SOON | Còn nợ và còn từ trên 0 đến 24 giờ |
| OVERDUE | Còn nợ từ thời điểm đến hạn đến hết 7 ngày quá hạn |
| DEFAULTED | Còn nợ và quá hạn trên 7 ngày |
| PAID_OFF | Đã trả hết gốc và lãi, giữ hợp đồng trong lịch sử |

Chỉ cho vay bổ sung khi ACTIVE hoặc DUE_SOON. Người quá hạn vẫn được chơi miễn phí, điểm danh, nhận quà, kiếm Công Đức và thanh toán nợ. Không mở hợp đồng khác khi còn nợ.

## 4. Thanh toán và tự động trả nợ

Số trả hợp lệ là số nguyên từ 1 đến min(số dư khả dụng, tổng nợ). Nút Tối đa dùng giá trị này. Chỉ bật Tất toán khi đủ số dư. Các nút phần trăm tính trên tổng nợ, làm tròn xuống tối thiểu 1 và vô hiệu hóa nếu thiếu số dư.

Phân bổ vào lãi trước rồi đến gốc. Trong từng nhóm, xử lý khoản cũ nhất trước. Nếu có tiền vay chưa sử dụng, ưu tiên dùng tiền này để trả gốc, không biến phần tiền vay còn lại thành tiền được phép chuyển. Không tự động trừ ví khi quá hạn.

**Ví dụ** vay 10.000, sau 48 giờ có 2.000 lãi. Trả 5.000 sẽ trả hết 2.000 lãi và giảm gốc 3.000. Gốc còn 7.000, kỳ kế tiếp tính 700 nếu không có thay đổi.

Tự động trả nợ mặc định tắt. Cho phép chọn 10%, 25%, 50%, 75% hoặc 100%. Chỉ áp dụng cho thưởng game, điểm danh và nhiệm vụ. Loại trừ giải ngân, hoàn tiền và chuyển khoản. Số trích bằng min(tổng nợ, phần thu nhập theo tỷ lệ làm tròn xuống). Mỗi khoản thu chỉ xử lý một lần. Ghi riêng thu nhập và khoản trả, tự tắt khi hết nợ. Ví dụ nhận 140 ở mức 25% sẽ trả 35 và giữ 105 nếu nợ ít nhất 35.

## 5. Điểm tín dụng

Theo dõi điểm từ 0 đến 1.000, mặc định 500. Mặc định **tắt tác động của điểm lên hạn mức** để mọi người đủ điều kiện đều có trần 10.000. Khi CMS bật chính sách, dùng bảng dưới. Giảm hạn mức không làm phát sinh yêu cầu trả ngay phần vượt mức.

| Điểm | Xếp hạng | Hạn mức khi bật |
|---|---|---:|
| 0–199 | Rất thấp | 0 |
| 200–399 | Thấp | 1.000 |
| 400–599 | Trung bình | 3.000 |
| 600–749 | Tốt | 5.000 |
| 750–899 | Rất tốt | 8.000 |
| 900–1.000 | Xuất sắc | 10.000 |

Tất toán trước hạn cộng 30, đúng hạn cộng 20, chỉ áp dụng một mức mỗi hợp đồng. Mỗi 30 ngày liên tiếp không quá hạn cộng 10, mỗi chuỗi điểm danh đủ 7 ngày cộng 5. Mỗi 24 giờ quá hạn trừ 10, chuyển sang DEFAULTED trừ thêm 50 một lần. Giới hạn điểm cộng từ tất toán mặc định 60 mỗi tháng. Lưu mã sự kiện duy nhất và lý do thay đổi.

## 6. Chuyển khoản

- Từ 10 đến 5.000 mỗi giao dịch, tối đa 20.000 tiền gửi thành công mỗi ngày theo giờ Việt Nam, chưa gồm phí. Nội dung tối đa 200 ký tự.
- Phí người gửi chịu = max(1, làm tròn lên 2% số gửi). Gửi 1.000 thì trừ 1.020, người nhận được 1.000, thu hồi 20 khỏi lưu thông.
- Không tự chuyển cho chính mình. Tổng trừ phải nằm trong số dư được phép chuyển. Tiền vay không dùng để chuyển, trả phí chuyển hoặc đặt cược. Theo dõi nguồn tiền trong cùng ví, kể cả khi hoàn tiền. Nếu chưa xác định được nguồn tiền, chưa bật chuyển khoản.
- QR chỉ định danh người nhận. Server tra cứu lại tài khoản trước khi xác nhận. Không tự gửi tiền khi quét QR. Sau thành công cho phép lưu biên lai gồm mã, thời gian, người gửi, người nhận, số tiền và phí.

## 7. Quỹ và CMS

Quỹ dùng tài khoản hệ thống riêng trong sổ cái. Chỉ khởi tạo một lần bằng bút toán có nguồn rõ ràng. Mặc định vốn 1.000.000, dự phòng 200.000, trần tổng dư nợ gốc 800.000. Từ chối giải ngân nếu vượt một trong hai giới hạn. Không tự tạo tiền khi quỹ thiếu.

Giải ngân chuyển từ quỹ sang ví. Gốc thu về trả lại quỹ. Chỉ phân bổ lãi đã thu, không phân bổ lãi mới ghi nhận. Thu hồi 80% lãi khỏi lưu thông, phần còn lại vào quỹ. Tính tỷ lệ trên tổng lãi đã thu lũy kế từng hợp đồng và trừ phần đã phân bổ để tránh sai lệch khi trả nhiều lần. Thu 12.000 gồm 10.000 gốc và 2.000 lãi sẽ hoàn quỹ 10.400 và thu hồi 1.600.

CMS cần có tổng quan quỹ, dư nợ, lãi đã thu và chưa thu, danh sách hợp đồng, khoản quá hạn, các lần giải ngân, thanh toán, điểm tín dụng, cấu hình chính sách, điều chỉnh nợ và nhật ký quản trị. Phân quyền xem, sửa cấu hình, điều chỉnh quỹ và miễn giảm nợ riêng biệt. Mọi điều chỉnh phải có lý do, người thực hiện, giá trị trước/sau và bút toán đối ứng khi thay đổi số tiền.

## 8. Dữ liệu, API và tính nhất quán

Ánh xạ vào cấu trúc hiện có. Lưu hợp đồng, từng lần giải ngân, kỳ lãi, phân bổ trả nợ, thiết lập tự động, sự kiện điểm tín dụng, chuyển khoản và phiên bản chính sách. Dùng số nguyên cho số dư và giao dịch. Mỗi giao dịch có mã tham chiếu, thời điểm UTC, loại, số tiền và số dư trước/sau.

| API gợi ý | Chức năng |
|---|---|
| GET /bank/overview | Số dư, nguồn tiền, hợp đồng, điểm và hạn mức |
| POST /bank/loans/preview, POST /bank/loans | Tính thử và giải ngân |
| POST /bank/repayments/preview, POST /bank/repayments | Xem phân bổ và trả nợ |
| PUT /bank/auto-repayment | Cập nhật tỷ lệ |
| GET /bank/transactions, GET /bank/credit-score | Lịch sử phân trang và điểm |
| POST /bank/transfers/preview, POST /bank/transfers | Xác minh người nhận, phí và chuyển tiền |

Lấy danh tính từ phiên đăng nhập. Server tính lại mọi số tiền. Nếu dữ liệu thay đổi làm sai bản xem trước, yêu cầu xác nhận lại. Dùng khóa chống lặp cho mỗi thao tác ghi tiền, khóa duy nhất theo lần giải ngân và số kỳ cho lãi. Cập nhật ví, quỹ, khoản nợ và sổ cái trong một giao dịch nguyên tử. Khi lỗi phải hoàn tác toàn bộ. Không xóa giao dịch đã ghi, sửa bằng bút toán đảo có tham chiếu.

## 9. Di chuyển dữ liệu Xì Dách

1. Kiểm kê khoản vay cũ theo người dùng, mã nguồn, gốc, lãi, mốc thời gian, chính sách và giao dịch đã ghi. Chạy thử trên bản sao, lập bảng đối chiếu.
2. Chặn ghi đồng thời từ luồng cũ trong lúc chuyển. Dùng mã khoản vay nguồn làm khóa duy nhất. Không giải ngân lại, không cộng lại số dư và không tính lãi hồi tố theo chính sách mới.
3. Giữ điều kiện cũ đã xác định. Nếu thiếu dữ liệu, giữ nguyên số đã xác minh và đưa vào danh sách cần đối soát trước khi áp dụng lãi mới. Nếu gốc cũ vượt 10.000, giữ nguyên nợ và khóa vay bổ sung đến khi đủ hạn mức.
4. Đối chiếu số dư từng ví, tổng gốc, lãi, số bản ghi và số dư quỹ. Ghi nhận gốc chuyển sang khi kiểm tra trần dư nợ, tránh trừ quỹ hai lần. Có phương án khôi phục trước khi chuyển luồng.
5. Khi đối soát khớp, chuyển toàn bộ điểm đọc/ghi sang Mebi Bank. Không để tác vụ cũ tiếp tục tính lãi.

## 10. Kiểm thử nghiệm thu

| Tình huống | Kết quả mong đợi |
|---|---|
| Vay 10.000 lúc 23:59 | Sau 1 phút lãi 0, sau 24 giờ lãi 1.000 |
| Không trả trong 7, 10 và 11 ngày | Tổng nợ lần lượt 17.000, 20.000, 20.000 |
| Vay 6.000 rồi thêm 4.000 sau 12 giờ | Tại giờ 24 lãi 600, tại giờ 36 tổng lãi 1.000, hạn trả giữ nguyên |
| Hai yêu cầu đồng thời mỗi lần 6.000 | Tổng gốc không vượt 10.000 |
| Trả một phần hoặc trả đúng mốc lãi | Đúng thứ tự tính lãi, phân bổ và số dư |
| Trả hết trước 24 giờ đầu | Không phát sinh lãi, tắt tự động trả nợ |
| Thu nhập 140, tỷ lệ 25%, nợ 12 | Trả 12, giữ 128, không trích lại khi nhận sự kiện trùng |
| Quỹ còn đúng mức dự phòng | Từ chối vay, vẫn cho trả nợ |
| Chuyển vượt hạn mức ngày hoặc dùng tiền vay | Từ chối, không thu phí |
| Gửi lại yêu cầu sau timeout, chạy lại tác vụ lãi | Không nhân đôi tiền hoặc lãi |
| Chạy migration hai lần | Không tạo trùng nợ, không thay đổi ví |
| Đổi chính sách hoặc gặp lỗi giữa giao dịch | Hợp đồng cũ giữ điều kiện, giao dịch lỗi được hoàn tác |

Chạy lint, kiểm tra kiểu, build, kiểm thử nghiệp vụ và tích hợp theo công cụ của dự án. Kiểm tra màn hình desktop và mobile. Khi bàn giao, liệt kê file đã sửa, migration, cách khôi phục, cấu hình, kết quả kiểm thử và phần chưa xác minh.
