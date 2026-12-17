# Bắn Tàu — Hải đội Mebi | Prompt triển khai cho Codex

**Phạm vi bắt buộc** gồm đấu bot, phòng 1v1, BO1 và BO3, thưởng Công Đức, cửa hàng, kho đồ, skin tàu và hiệu ứng chiến đấu. Một trận là một BO1 hoặc cả loạt BO3. Một ván là một lần hai bên xếp hạm đội và giao chiến. Một lượt Salvo là một loạt đạn trong ván.

## 1. Nhiệm vụ

Hãy triển khai game **Bắn Tàu** trong Mebi Games, từ ô chọn game ở sảnh đến ván chơi hoàn chỉnh, lưu kết quả và chơi lại. Đây là game suy luận theo lượt. Hai người bí mật bố trí hạm đội rồi lần lượt chọn tọa độ để tìm và đánh chìm tàu đối phương. Dùng đồ họa nguyên bản với chủ đề hải đăng, biển xanh và tàu mô hình.

Đọc AGENTS.md và khảo sát một game theo lượt cùng một game có phòng online trong repo. Tìm cách đăng ký game, xác thực, quản lý phòng, đồng bộ thời gian thực, ví Công Đức, âm thanh, i18n và test hiện có. Tái sử dụng hạ tầng đó. Không chọn lại framework, tạo ví thứ hai hoặc sửa luật các game khác. Dùng slug đề xuất `mebi-naval` nếu phù hợp.

Thực hiện trực tiếp, chạy thử và sửa lỗi. Các quy tắc dưới đây là mặc định cho phiên bản đầu. Tách cấu hình khỏi UI, cố định phiên bản luật khi tạo ván. Nếu repo chỉ có frontend, hoàn thiện chơi bot cục bộ, định nghĩa hợp đồng kết nối backend, ghi rõ phần chưa chạy được và ẩn thao tác chưa hỗ trợ. Không giả lập người chơi online hoặc tự cộng tiền ở client.

### Căn cứ và phạm vi

Đã đối chiếu tài liệu Battleship.pdf do chủ dự án cung cấp. File này chứa đủ quy tắc cần triển khai, không cần đọc lại PDF khi chạy Codex.

| Nguồn | Luật sử dụng |
|---|---|
| Trang 1, hình 2–4 | Hai bên, mỗi bên có bảng biển riêng và bảng mục tiêu, 5 tàu, đặt bí mật theo hàng/cột, được chạm nhau |
| Trang 2, hình 5–6 | Classic luân phiên từng phát. Khi trúng phải thông báo trúng tàu nào. Trúng đánh dấu đỏ, trượt đánh dấu trắng |
| Trang 3, hình 7 và phần Salvo | Báo tên tàu chìm, thắng khi diệt cả 5 tàu. Salvo trả kết quả cuối loạt, có tùy chọn giấu tên tàu trúng |

Bốc thăm, giới hạn giờ, tự xếp tàu, chống bắn lặp, phòng mạng, bot, phát lại và Công Đức là lựa chọn thiết kế cho bản số. Dùng tên, đồ họa, âm thanh và lời hướng dẫn riêng của Mebi. Không lấy hình, logo hoặc nội dung nguyên văn từ PDF.

## 2. Trải nghiệm từ sảnh tới kết quả

| Màn hình | Hành vi bắt buộc |
|---|---|
| Sảnh Mebi Games | Thêm ô “Bắn Tàu” với icon tàu mô hình đồng bộ kích thước, font và độ nổi của các game hiện tại. Không thay đổi thứ tự game cũ |
| Cảng chính | Ưu tiên “Chơi với máy”, “Tạo phòng 1v1”, “Nhập mã”. Có “Cửa hàng”, “Kho đồ”, số dư Công Đức, “Cách chơi”, lịch sử, âm thanh và “Tiếp tục trận” nếu đang chơi |
| Phòng chờ | Hiển thị hai vị trí, avatar, tên, kết nối, sao chép mã/link mời, rời phòng. Tự chuyển sang bố trí khi đủ hai người |
| Bố trí | Bàn của mình, danh sách tàu, số tàu đã đặt, thời gian, xoay, ngẫu nhiên, đặt lại, sẵn sàng |
| Giao chiến | Vùng biển đối thủ, hạm đội của mình, lượt, đồng hồ, số tàu còn nổi mỗi bên, tọa độ đang ngắm, lịch sử 5 phát gần nhất và nút đầu hàng có xác nhận |
| Kết quả | Thắng, thua hoặc hủy kèm lý do, thời lượng, phát bắn, số trúng, độ chính xác, số tàu đánh chìm, thưởng thực nhận nếu có. Cho phép xem lại hai bàn của ván đã kết thúc, chơi lại hoặc về sảnh |

Lần đầu vào game, hiển thị hướng dẫn có thể bỏ qua gồm ba bước “Xếp 5 tàu” → “Chọn ô rồi khai hỏa” → “Đánh chìm cả hạm đội để thắng”. Có ví dụ minh họa trượt, trúng, chìm. Lưu trạng thái đã xem theo tài khoản.

## 3. Luật và tọa độ

| Tàu | Mã | Số ô | Số lượng mỗi bên |
|---|---|---:|---:|
| Tàu sân bay | CARRIER | 5 | 1 |
| Thiết giáp hạm | BATTLESHIP | 4 | 1 |
| Tuần dương hạm | CRUISER | 3 | 1 |
| Tàu ngầm | SUBMARINE | 3 | 1 |
| Khu trục hạm | DESTROYER | 2 | 1 |

- Hai bàn độc lập 10×10. Hàng A–J từ trên xuống, cột 1–10 từ trái sang. API dùng chỉ số nguyên 0–9. A1 = (0,0), C7 = (2,6), J10 = (9,9). Không đảo trục khi thu nhỏ.
- Mỗi bên có đúng 5 tàu, tổng 17 ô. Hai tàu dài 3 có ID riêng. Tàu nằm ngang sang phải hoặc dọc xuống dưới từ ô gốc, liền mạch, không chéo, không vượt biên, không chồng lấn. Cho phép chạm cạnh và góc.
- Máy chủ bốc thăm người đi trước khi cả hai đã khóa đội hình. Trong Classic, mỗi lượt đúng một phát. **Trúng hoặc chìm vẫn đổi lượt**. Không bắn lại ô đã bắn, không di chuyển tàu sau khi sẵn sàng. Không tự đánh dấu vùng xung quanh tàu chìm là trượt.
- MISS khi trượt. HIT khi trúng một phần tàu còn nổi, báo tên tàu và tọa độ trúng ngay trong Classic, không lộ hướng hay ô chưa trúng. Với Salvo xem mục 3.1. SUNK khi tất cả ô của tàu đó đã trúng, công bố loại và đúng các ô của tàu chìm. Mỗi ô chỉ tính một lần. SUNK cũng là một phát trúng.
- Đánh chìm tàu cuối cùng kết thúc ngay trong cùng thao tác. Không mở lượt mới. Độ chính xác = số phát trúng / số phát hợp lệ × 100%, làm tròn 1 chữ số thập phân, chưa bắn hiển thị 0%. Lượt bị bỏ qua không tính là phát bắn.

**Đội hình mẫu cho test** gồm CARRIER A1–A5, BATTLESHIP B10–E10, CRUISER C3–C5, SUBMARINE F7–H7, DESTROYER J9–J10. Khi kiểm thử bộ xử lý phát bắn, B1 trượt, J9 trúng, J10 chìm và chỉ lộ J9–J10. Trong trận thật phải xen lượt đối phương.

### 3.1. Chọn luật cho cả hai hình thức chơi

| Luật | Số mục tiêu mỗi lượt | Thời điểm và dữ liệu trả về |
|---|---|---|
| Classic · Từng phát, mặc định | 1 | Sau mỗi lần khai hỏa. HIT báo tên tàu, SUNK báo tên và đánh dấu chìm |
| Salvo · Bắn loạt | Số tàu của bên bắn còn nổi đầu lượt | Trả cả loạt sau xác nhận, mỗi ô có tọa độ, kết quả và tên tàu nếu trúng |
| Salvo bí mật | Như Salvo | Cùng thời điểm, bỏ tên và ID tàu ở HIT. Khi chìm vẫn báo tên theo quy tắc chìm tàu |

Chọn BO1 hoặc BO3 cùng luật trước khi đấu máy hoặc khi tạo phòng. Hiển thị tóm tắt luật, thời gian và tùy chọn cho người tham gia trước khi xác nhận vào phòng. Khóa cấu hình khi đủ người. Tách độ khó bot khỏi luật chơi.

**Quy trình Salvo**

1. Server cấp số phát bằng min(số tàu bên bắn còn nổi, số ô mục tiêu chưa bắn). Phần giới hạn theo ô còn lại giúp kết thúc được ván gần kín bàn. Khi đủ hạm đội có 5 phát. Nếu đối thủ vừa đánh chìm 2 tàu của mình, lượt tới mình còn 3 phát.
2. Chọn các ô khác nhau, hiển thị số thứ tự và “Đã ngắm 3/5”. Chạm lại để bỏ, có “Xóa lựa chọn”. Chỉ bật “Khai hỏa 5 phát” khi đủ. Không gửi từng tọa độ cho đối thủ. Không trả kết quả thăm dò.
3. Gửi một lệnh duy nhất. Kiểm tra toàn bộ trước khi ghi. Sai một ô, trùng ô, sai số lượng hoặc quá giờ thì không ghi phát nào. Không cho thay tọa độ sau khi xác nhận.
4. Xử lý tất cả ô theo thứ tự trong lệnh, trả kết quả một lần. Nếu nhiều phát cùng hoàn tất một tàu thì chỉ phát cuối hoàn tất tàu mang SUNK. Tính mọi phát của loạt, kể cả khi đã đủ trúng để thắng giữa loạt. Xét thắng sau loạt và chỉ chuyển lượt một lần.
5. Salvo bí mật chỉ tô các ô đã trúng, công bố tên tàu chìm và cập nhật bộ đếm. Không cung cấp danh sách ô thuộc tàu chìm, hướng hay liên kết ngược các HIT cũ với tên tàu trong lúc chơi. Quy tắc này ưu tiên hơn hiển thị SUNK thông thường. Bot cũng chịu giới hạn đó.
6. Ví dụ theo trang 3, đặt khu trục hạm D3–E3, tuần dương hạm H2–H4. Loạt E3, F3, G3, H3, I3 cho kết quả HIT, MISS, MISS, HIT, MISS. Nếu chưa mất tàu nào thì bên vừa bị bắn vẫn còn 5 phát. Nếu loạt sau đánh trúng D3 làm chìm khu trục hạm thì bên đó còn 4 phát khi các tàu khác vẫn nổi. Với Salvo bí mật, H3 không lộ tên.

## 4. Bố trí tàu

1. Bắt đầu với đội hình ngẫu nhiên hợp lệ để người mới có thể chơi ngay. “Đặt lại” đưa cả 5 tàu về khay. “Ngẫu nhiên” xếp lại toàn bộ.
2. Desktop hỗ trợ kéo thả, chọn tàu rồi chọn ô gốc, phím R để xoay quanh gốc. Mobile dùng chạm chọn, chạm đặt và nút Xoay. Cho phép đưa tàu đã đặt về khay.
3. Hiển thị trước toàn bộ thân tàu theo lưới. Dùng dấu ✓ hoặc × kèm màu. Khi di chuyển, bỏ qua vị trí cũ của chính tàu đó khi kiểm tra va chạm. Nếu thao tác sai, giữ vị trí cũ và nêu rõ “Tàu vượt mép biển” hoặc “Vị trí đã có tàu”.
4. Bộ xếp ngẫu nhiên duyệt các vị trí hợp lệ theo thứ tự đã trộn, đặt tàu dài trước, quay lui khi bế tắc. Không dùng vòng lặp vô hạn. Cho phép seed cố định trong test.
5. Chỉ bật “Sẵn sàng” khi hợp lệ đủ 17 ô. Server tự dựng tập ô từ mã, gốc và hướng, xác thực lại rồi khóa. Đối phương chỉ biết trạng thái sẵn sàng. Khi tải lại, khôi phục đội hình của chính mình từ bản nháp đã lưu riêng theo ván.
6. PvP có 90 giây bố trí kể từ lúc đủ người. Hết giờ, server giữ các tàu hợp lệ đã lưu và xếp nốt phần còn thiếu. Nếu bế tắc, xếp lại toàn bộ phần chưa khóa. Không thay đổi bàn đã khóa. Đấu máy không giới hạn thời gian bố trí.

## 5. Phòng, lượt và gián đoạn

| Chế độ | Quy tắc |
|---|---|
| Đấu máy | Chọn Dễ, Vừa hoặc Khó. Không giới hạn thời gian suy nghĩ. Có thể lưu và tiếp tục ván dở. Không tác động xếp hạng PvP |
| Phòng riêng | Hai người, mã 6 ký tự không gây nhầm lẫn, hết hạn sau 10 phút chưa đủ người hoặc khi chủ rời phòng chờ. Cho nhập mã không phân biệt hoa thường. Không cho khán giả |

- Vòng đời là WAITING → PLACING → PLAYING → FINISHED. CANCELLED là trạng thái cuối khi hủy trước trận, cả hai mất kết nối hết hạn hoặc lỗi không khôi phục được. Một tài khoản chỉ có một phiên PvP đang hoạt động. Không ghép trận công khai trong phiên bản đầu.
- Mặc định mỗi lượt PvP dài 30 giây ở Classic và 60 giây ở Salvo theo server. Cảnh báo trực quan khi còn 5 giây. Tại hoặc sau deadline, không nhận phát bắn. Lần hết giờ thứ nhất hủy lựa chọn chưa gửi và bỏ lượt. Hết giờ hai lượt cá nhân liên tiếp thì thua. Chỉ lượt bắn hợp lệ của chính người đó mới xóa chuỗi bỏ lượt.
- Khi mất kết nối trong PLACING hoặc PLAYING, tạm dừng đồng hồ chung, hiển thị trạng thái và giữ chỗ. Mỗi bên có tổng cộng 60 giây mất kết nối mỗi ván. Trừ đúng thời gian ngoại tuyến, không cấp lại khi kết nối lại. Nếu một bên hết quỹ và bên kia đang online, bên mất kết nối thua khi đã PLAYING, hủy nếu đang PLACING. Nếu cả hai offline, chờ một bên trở lại hoặc cả hai hết quỹ để hủy.
- Khi cả hai online lại, khôi phục thời gian còn lại, lượt và dữ liệu đúng góc nhìn. Tab mới cùng tài khoản thay thế quyền điều khiển của tab cũ. Sự kiện đóng từ tab cũ không được đánh dấu người mới offline.
- Đầu hàng khi PLAYING cần xác nhận và xử thua ngay. Rời trước khi giao chiến hủy ván. Sau khi kết thúc cả trận, khi chơi lại PvP, cả hai đồng ý trong 30 giây, tạo ID mới, đổi bên đi trước, xóa toàn bộ dữ liệu bàn cũ. Hết hạn quay về sảnh. Đấu máy chơi lại ngay.
- Phân xử bắn, đầu hàng, hết giờ và mất kết nối bằng cùng cơ chế tuần tự trên mỗi ván. Chỉ chuyển sang trạng thái cuối một lần. Không xử thua vì sự cố toàn máy chủ.

### 5.1. BO3 — Thắng hai ván trước

- Cho chọn BO1 hoặc BO3 khi đấu máy và tạo phòng, áp dụng cho cả ba bộ luật. Mặc định đề xuất BO3. Hiển thị thể thức, luật, độ khó bot và cách tính thưởng trước khi bắt đầu. Cố định trong cả trận.
- Dùng seriesId cho trận, matchId riêng cho mỗi ván như các API bên dưới. BO1 cần 1 ván thắng, BO3 cần 2. Ghi điểm đúng một lần theo matchId. Dừng ngay ở 2–0 hoặc 2–1, không có ván thứ tư tính điểm.
- Giữ mã phòng và hai người. Bốc thăm ván đầu, luân phiên quyền đi trước theo ván tính điểm. Mỗi ván tạo đội hình mới, xóa dấu bắn, lượt, ghi chú, suy luận bot và bộ đếm hết giờ. Không xóa tỷ số, thống kê hay tiền thưởng đã ghi.
- Header hiện “Ván 2/3 · Bạn 1–0 Đối thủ”, mỗi bên có hai huy hiệu thắng. Màn giữa ván hiển thị kết quả và số tàu đã phá riêng ván đó. PvP tự chuyển sang bố trí sau 15 giây hoặc khi cả hai bấm “Ván tiếp theo”. Bot chờ người chơi bấm tiếp tục. Chỉ mở “Đấu lại” sau khi kết thúc trận.
- Đầu hàng ván đang chơi hoặc hết hai lượt cá nhân liên tiếp tính thua ván. Thoát cả trận cần xác nhận riêng. Khi một người chủ động bỏ cả BO3 sau khi đã giao chiến hoặc hết thời gian nối lại lúc đang chơi, xử thắng trận cho người còn lại, không tự tạo phát bắn hay tàu chìm. Quy tắc này ưu tiên hơn xử lý một ván ở mục 5.
- Khi hủy ván do sự cố chung, không tính điểm, không thưởng ván đó. Nếu còn tiếp tục được thì thay ván hủy bằng ID mới, giữ thứ tự đi trước. Nếu hủy cả trận, giữ tiền từ ván đã hoàn thành, không cấp thưởng thắng trận. Khôi phục sau reload bằng seriesId, tỷ số, trạng thái và thời điểm chuyển ván của server.

## 6. Bot công bằng

Tách hàm chọn mục tiêu khỏi bộ xử lý kết quả. Đầu vào chỉ có các phát bắn và tên tàu được phép biết theo luật của bot, tàu đã chìm, kích thước còn lại và bộ sinh số ngẫu nhiên. Bot xếp đội hình độc lập. Không truyền bàn bí mật của người chơi vào thuật toán chọn ô.

| Mức | Chiến thuật |
|---|---|
| Dễ | Chọn đều từ tập ô chưa bắn |
| Vừa | Khi chưa có manh mối, tìm theo ô xen kẽ. Sau HIT, ưu tiên bốn ô kề. Nếu có chuỗi thẳng, thử hai đầu. Khi chìm chỉ bỏ các ô đã xác định thuộc tàu đó |
| Khó | Liệt kê cách đặt của từng tàu còn lại tránh MISS và SUNK. Cộng điểm cho ô chưa bắn theo số cách phủ, ưu tiên cách đi qua HIT chưa giải quyết. Tính cả hai tàu dài 3 nếu còn. Chọn ngẫu nhiên trong các ô cao điểm nhất |

Không giả định hai HIT liền nhau luôn thuộc một tàu. Khi hết ứng viên ưu tiên, chọn trong toàn bộ ô chưa bắn. Bot chờ 450–900 ms để người chơi đọc kết quả và hủy tác vụ cũ khi ván kết thúc.

Ở Classic và Salvo thường, nhóm các HIT theo loại tàu được công bố. Ở Salvo bí mật, giữ mọi giả thuyết hợp lệ khi hai tàu chạm nhau. Không dùng danh sách ô của tàu chìm nếu chưa công bố. Bot Salvo chọn đủ ô khác nhau từ một ảnh chụp trạng thái đầu lượt, tuyệt đối không đọc kết quả giữa loạt. Với cùng dữ liệu quan sát và seed, hai bàn bí mật khác nhau phải cho cùng quyết định.

## 7. Thiết kế và điều khiển

- **Desktop từ 1024 px** dùng hai lưới cạnh nhau. Biển nhà bên trái, mục tiêu bên phải lớn hơn. Dòng trên cùng hiển thị hai người, số tàu, lượt và thời gian. Dưới bảng mục tiêu có tọa độ và nút khai hỏa cố định. Không để nhật ký đẩy lưới xuống sau mỗi phát.
- **Tablet và mobile** ưu tiên bảng mục tiêu vừa trọn chiều ngang. Biển nhà hiển thị dạng thu nhỏ có nút phóng to. Cho xem phát vừa nhận mà không tự đổi bàn khi đang chọn. Giữ lựa chọn khi đổi bàn hoặc xoay máy. Không để footer che hàng J. Ở màn hình hẹp cho phóng to vùng ngắm và xác nhận bằng nút riêng.
- **Mỹ thuật** dùng nền biển xanh ngọc nhạt, đường lưới đủ tương phản, tàu mô hình nhìn từ trên xuống với mũi, boong và đuôi nối liên tục. Tàu sân bay có đường băng, tàu ngầm có tháp nhỏ. Dùng SVG tự vẽ hoặc tài nguyên được phép sử dụng. Không ghép dãy emoji thay thân tàu.
- **Ký hiệu** ô chưa biết là mặt nước, đang chọn là tâm ngắm vàng có số, MISS là vòng trắng có viền, HIT là dấu × đỏ, SUNK là biểu tượng tàu vỡ trong danh sách. Bàn nhà hiện vết trúng, có thể ẩn dấu trượt của đối thủ. Mọi trạng thái có ký hiệu và nhãn đọc màn hình.
- **Điều khiển** chạm hoặc click để chọn, bấm “Khai hỏa” để gửi. Mũi tên di chuyển, Space chọn, Escape bỏ chọn, Enter xác nhận khi đang ở vùng chơi và đủ mục tiêu. Tắt phím tắt khi nhập mã hoặc mở hộp thoại. Không bắn bằng thao tác rê chuột.
- **Phản hồi** hiện “D4 · Trúng tuần dương hạm”, “F4 · Trượt” hoặc “H3 · Trúng mục tiêu” khi giấu tên. Âm thanh sóng, tiếng nước và tiếng va chạm tách biệt. Chỉ chạy hiệu ứng sau khi nhận kết quả. Phát lại theo thứ tự loạt trong tối đa 1,2 giây, bỏ qua được, không cản lượt kế. Tôn trọng giảm chuyển động và tắt âm. Không phát lại hiệu ứng cũ khi nối lại.

## 8. Dữ liệu, API và thời gian thực

Dùng giao thức hiện tại. Các tên bên dưới mô tả hành vi, có thể ánh xạ sang REST, WebSocket hoặc SignalR. Server quyết định mọi kết quả PvP và mọi ván có thưởng.

| Lệnh | Nội dung | Kiểm tra chính |
|---|---|---|
| createRoom / startBot | ruleSet, difficulty nếu đấu bot | Luật hợp lệ, tài khoản từ phiên |
| previewRoom / joinRoom | code | Chỉ trả cấu hình công khai trước khi vào. Giới hạn thử mã, kiểm tra chỗ trống nguyên tử |
| savePlacement / ready | matchId, danh sách type, row, col, direction | Đúng chủ bàn, đúng giai đoạn, đúng phiên bản bản nháp |
| fire | matchId, turnId, commandId, targets | Đúng người, hạn giờ, đủ số ô hợp lệ, chưa bắn |
| resume | matchId, lastSeq | Xác thực thành viên, trả trạng thái riêng và thời gian còn lại |
| surrender / rematch / leave | matchId, commandId | Kiểm tra giai đoạn, chống xử lý lặp |
| history / replay | matchId hoặc con trỏ phân trang | Chỉ người tham gia, chỉ mở hai bàn sau FINISHED |

Ví dụ lệnh Classic bắn D4, dùng cùng cấu trúc với Salvo.

```json
{
  "matchId": "m42",
  "turnId": 7,
  "commandId": "9c77a2cf-29d0-445d-a335-786128294fcd",
  "targets": [{"row": 3, "col": 3}]
}
```

- Lưu phòng, người tham gia, phiên bản luật, trạng thái, lượt, deadline, thời gian nối lại còn lại, đội hình riêng, lệnh, các phát bắn, kết quả và tham chiếu giao dịch thưởng. Có thể tái dựng từ sự kiện hoặc snapshot bền vững. Tách bộ luật thuần khỏi UI, network và bot.
- Sự kiện chính gồm roomUpdated, placementStarted, playerReady, turnStarted, volleyResolved, connectionChanged, matchEnded và rematchRequested. Đính kèm matchId, seq tăng dần theo luồng của từng người và serverTime. Bỏ trùng, nếu thiếu seq thì đồng bộ lại. Không gửi dữ liệu riêng của cả phòng rồi ẩn bằng CSS.
- Giao dịch ghi lượt khóa theo ván hoặc so sánh phiên bản. Khóa duy nhất theo ván, người và commandId. Gửi lại cùng lệnh trả kết quả cũ, cùng ID khác payload phải bị từ chối. Hai lệnh khác nhau cùng lượt chỉ một lệnh được chấp nhận. Mỗi tọa độ chỉ được ghi một lần theo ván và người bắn.
- Thông tin đối thủ chỉ gồm danh tính công khai, trạng thái, các phát bắn được biết và số tàu còn nổi. Không rò bàn qua HTML, state client, log, lỗi, seed, sự kiện phòng, lịch sử đang chơi hay API reconnect. Với bot offline chỉ lưu cục bộ và không cấp thưởng.
- Lỗi cần có thông điệp tiếng Việt cho phòng không tồn tại, phòng đầy, mã hết hạn, sai lượt, tọa độ trùng, thiếu mục tiêu, đội hình sai, phiên cũ, mất mạng và trận đã kết thúc. Khi mất phản hồi, dùng lại commandId và đồng bộ trạng thái. Không tự suy đoán trúng/trượt.

## 9. Kinh tế Công Đức — Bắt buộc

### 9.1. Quy tắc trả thưởng

Chơi miễn phí. Không trừ tiền khi thua, không đặt cược. Áp dụng cùng mức cho PvP phòng riêng và bot mọi độ khó do máy chủ điều khiển. Bot offline chỉ luyện tập, ghi rõ trước khi chơi. Sử dụng ví và lịch sử giao dịch chung của Mebi Games.

- **+100 Công Đức cho người thắng trận**. BO1 trả khi thắng ván duy nhất. BO3 trả đúng một lần khi thắng cả loạt. Không cộng 100 cho từng ván con. Tách quy tắc này thành cấu hình `winRewardScope = SERIES`.
- **+10 Công Đức cho mỗi tàu đối phương đánh chìm**, kể cả khi thua ván hoặc thua trận. Chỉ SUNK được tính. Không tính HIT, sát thương từng ô, tàu của mình hay tàu còn lại khi đối thủ đầu hàng. Cùng loại tàu ở hai ván khác nhau vẫn tính riêng.
- Trong trận, hiện “+10 Công Đức tạm tính” khi tàu chìm. Chốt tiền tàu cho từng người khi ván FINISHED. Nếu kết thúc bằng đầu hàng hoặc hết giờ thì giữ các tàu thực sự đã phá. Nếu bỏ cả trận khi đang giao chiến, chốt ván hiện tại theo số tàu thực tế trước khi xử thắng trận. Ván CANCELLED không trả tiền. Không cộng thưởng cho bot.
- Thắng do đối phương bỏ cuộc sau khi đã giao chiến vẫn nhận 100. Phòng chưa khai hỏa bị hủy không có thưởng. Nếu đã có ván hợp lệ mà đối phương rời giữa hai ván, xử thắng cả trận cho người ở lại. Không cấp hai lần khi cả sự kiện kết thúc ván và kết thúc trận cùng đến.
- Không áp trần 20 Công Đức/ngày, điều kiện thắng lần đầu hoặc mức thưởng bot cũ. Không nhân theo độ khó, độ hiếm, skin hay hiệu ứng. Không tự bật giới hạn khác. Ghi nhận các cặp tài khoản thường xuyên bỏ cuộc bất thường để quản trị viên kiểm tra.
- Công thức cho mỗi người là **10 × tổng số tàu đã đánh chìm trong các ván hợp lệ + 100 nếu thắng trận**. Đây là tổng tiền kiếm được, không phải số tiền phải cộng lại ở màn cuối.

| Tình huống | Tàu phá từng ván | Tiền phá tàu | Tiền thắng | Tổng Công Đức |
|---|---|---:|---:|---:|
| BO1 thắng đủ 5 tàu | 5 | 50 | 100 | 150 |
| BO1 thua | 3 | 30 | 0 | 30 |
| BO3 thắng 2–0 | 5 + 5 | 100 | 100 | 200 |
| BO3 thắng 2–1 | 5 + 4 + 5 | 140 | 100 | 240 |
| BO3 thua 1–2 | 3 + 5 + 2 | 100 | 0 | 100 |
| BO1 thắng do đối thủ đầu hàng sau khi đã phá 2 tàu | 2 | 20 | 100 | 120 |

Không dùng 250 làm mức thưởng tối đa BO3. Người thắng tối đa phá 14 tàu trong 3 ván vì ở ván thua chỉ phá được tối đa 4. Người thua tối đa phá 13 tàu, nhận 130.

### 9.2. Ghi ví và hiển thị

- Server xác thực từng SUNK từ bộ luật. Khóa duy nhất theo matchId, người bắn và ID tàu bị chìm. Một lệnh Salvo chìm hai tàu tạo hai bản ghi, tổng 20. Gộp trả tiền tàu một lần mỗi ván với khóa `naval:sunk:{matchId}:{userId}`. Tiền thắng có khóa `naval:win:{seriesId}:{userId}`.
- Ghi kết quả và yêu cầu phát thưởng bền vững cùng giao dịch. Nếu ví là dịch vụ riêng, dùng outbox và khóa chống lặp. Khi timeout, truy vấn lại trước khi thử lại. Hiển thị “Đang xử lý” cho đến khi ví xác nhận. Refresh, xem replay, chuyển tab và bấm đấu lại không kích hoạt trả thưởng.
- Màn cuối hiển thị tiền từng ván, tiền thắng, tổng kiếm được, đã cộng và còn chờ. Nếu hệ thống tự động trả nợ đang bật, ghi thu nhập gộp đúng một lần qua luồng thu nhập chung, hiển thị riêng tiền trích và tiền thực vào ví. Không tính lại tự động trả nợ từ dòng tổng kết.

### 9.3. Cửa hàng và bậc hiếm

Dùng hai tab **Skin hạm đội** và **Hiệu ứng chiến đấu**. Rank ở đây là độ hiếm vật phẩm, độc lập với trình độ người chơi. Mặc định đề xuất bán một bộ skin dùng cho cả 5 loại tàu. Người chơi có thể áp dụng cả bộ hoặc phối riêng từng tàu đã sở hữu. Một gói hiệu ứng gồm các hiệu ứng đồng bộ cho một chủ đề. Skin và hiệu ứng bán riêng, mua một lần dùng vĩnh viễn.

| Bậc | Màu nhãn | Bộ skin | Giá skin | Gói hiệu ứng | Giá hiệu ứng |
|---|---|---|---:|---|---:|
| Mặc định | Trung tính | Hải đội Mebi | 0 | Sóng biển | 0 |
| Common · Thường | Xám | Tuần duyên | 300 | Bọt sóng | 150 |
| Uncommon · Không phổ biến | Xanh lá | Rạn san hô | 600 | Vệt ngọc | 300 |
| Rare · Hiếm | Xanh dương | Hải quân Bắc Cực | 1.200 | Băng vỡ | 600 |
| Epic · Sử thi | Tím | Bóng đêm | 2.500 | Sấm tím | 1.200 |
| Legendary · Huyền thoại | Cam vàng | Kim long | 5.000 | Hỏa long | 2.500 |
| Mythic · Thần thoại | Đỏ hồng gradient | Tinh vân | 10.000 | Siêu tân tinh | 5.000 |

Giá tính bằng Công Đức, lưu số nguyên trong catalog phía server và cho phép điều chỉnh từng SKU. Đây là giá đề xuất để thử nghiệm. Một trận BO1 thắng đủ 5 tàu mua được hiệu ứng Thường, hai trận mua được bộ skin Thường. Không bán vật phẩm ngẫu nhiên. Không tăng sát thương, thêm đạn, kéo dài lượt hay mở thông tin ẩn.

### 9.4. Yêu cầu hình ảnh và hiệu ứng

- Mỗi bộ có hình cho cả 5 tàu, dùng được ở hai hướng. Giữ đúng kích thước và vị trí ô. Phân biệt chủ đề bằng hình dáng boong, chất liệu, hoa văn, cờ và vệt nước. Từ Epic thêm chuyển động nhẹ, Legendary và Mythic có chi tiết riêng như vảy rồng hoặc tinh vân động. Không dùng màu nhãn làm khác biệt duy nhất.
- Mỗi gói có 5 trạng thái gồm khai hỏa, trượt, trúng, chìm và chiến thắng. Ví dụ Băng vỡ tạo vệt sáng lạnh, nước bắn thành tinh thể và tan khi chìm. Hỏa long có đường đạn uốn lượn, tàn lửa và vòng lửa khi phá tàu. Có bản xem trước chạy trên bàn mô phỏng độc lập với ván thật.
- Hiệu ứng phát bắn dùng gói của bên bắn, chiến thắng dùng gói người thắng. Đối thủ chỉ nhìn thấy thân tàu đã được phép công bố. Salvo bí mật chỉ chạy hiệu ứng tại ô bắn và trên bộ đếm tàu chìm, không lộ hình dạng, hướng, ô lân cận hoặc tên tàu khi HIT. Sau trận có thể xem cả hai hạm đội.
- Không kéo dài đồng hồ, che ký hiệu chiến thuật hoặc chặn input. Giữ giới hạn 1,2 giây cho cả loạt. Giảm hạt trên mobile, hỗ trợ tắt hiệu ứng đối thủ, giảm chuyển động và tắt tiếng. Nếu asset lỗi, dùng bộ mặc định và giữ quyền sở hữu.

### 9.5. Mua, sở hữu và trang bị

1. Hiện số dư, lọc theo bậc hiếm, giá, đã sở hữu và đang dùng. Mỗi ô sản phẩm có ảnh xem trước, tên, nhãn bậc, giá và nút phù hợp. Phân biệt rõ bộ 5 tàu với gói hiệu ứng.
2. “Xem thử” mở mô hình xoay ngang/dọc hoặc phát thử từng hiệu ứng. “Mua” hiển thị tên, nội dung, giá, số dư trước/sau. Thiếu tiền ghi “Còn thiếu X Công Đức”. Không tự vay. Giá thay đổi thì yêu cầu xác nhận lại.
3. Client chỉ gửi SKU, phiên bản giá đã xem và mã yêu cầu. Server lấy tài khoản từ phiên, kiểm tra sản phẩm đang bán, giá, quyền sở hữu và số dư khả dụng. Trừ tiền và cấp quyền nguyên tử. Nếu tách dịch vụ, đặt giữ tiền, hoàn tất cấp quyền rồi chốt hoặc hoàn tác khi lỗi. Không cho phép số dư âm hoặc mua trùng qua hai tab.
4. Ghi giao dịch NAVAL_SKIN_PURCHASE hoặc NAVAL_EFFECT_PURCHASE. Tiền mua được thu hồi khỏi lưu thông theo chính sách shop hệ thống. Không trừ tiền lần nữa khi đổi bộ. Sau thành công có “Trang bị ngay” và “Để sau”.
5. Trong “Kho đồ”, chọn từng tàu hoặc “Áp dụng cả đội”, chọn một gói hiệu ứng, lưu và khôi phục mặc định miễn phí. Đồng bộ theo tài khoản. Cố định trang bị khi bắt đầu mỗi ván, thay đổi trong ván có hiệu lực từ ván sau. Lưu phiên bản hình ảnh cho replay. Ngừng bán không làm mất vật phẩm đã mua.

### 9.6. Dữ liệu và API bổ sung

| Thành phần | Dữ liệu hoặc hành vi |
|---|---|
| Series | seriesId, format, ruleSet, hai bên, tỷ số, ván hiện tại, trạng thái, người thắng, lý do kết thúc, phiên bản |
| Kết quả ván | matchId, seriesId, số thứ tự, người đi trước, kết quả, các SUNK duy nhất, trang bị từng bên |
| Catalog | SKU, loại, bậc hiếm, giá, phiên bản, tên, asset, trạng thái bán. Seed đầy đủ bảng trên, chạy lại không tạo bản sao |
| Kho và trang bị | Duy nhất theo userId + SKU, ngày mua, mã giao dịch, skin theo từng loại tàu và gói hiệu ứng. Kiểm tra sở hữu phía server |
| API cửa hàng | GET catalog, GET inventory, POST purchase, PUT loadout. Tái sử dụng API hệ thống nếu có |
| Đồng bộ trận | Thêm format vào lệnh tạo phòng và đấu máy. Sự kiện roundEnded, seriesUpdated, seriesEnded, rewardSettled. Khi nối lại trả đúng tỷ số, tiền đã ghi và trạng thái chờ |

## 10. Cải tiến nên ưu tiên

Các tính năng sau là gợi ý mở rộng. Giữ độc lập với luật cốt lõi, không chặn việc bàn giao phiên bản chơi được.

| Ưu tiên | Tính năng | Cách triển khai và giá trị |
|---|---|---|
| 1 | Bút đánh dấu chiến thuật | Nhấn giữ để ghi chú ô nghi ngờ, gạch bỏ hoặc xóa. Chỉ lưu riêng trên máy theo tài khoản và ván. Không tiêu lượt, không làm ô bị khóa |
| 2 | Phát lại với góc nhìn từng người | Thanh kéo theo lượt, dừng ở lúc chìm tàu, chuyển giữa “Lúc đó tôi biết gì?” và “Mở cả hai bàn” sau trận. Giúp người chơi hiểu quyết định sai |
| 3 | Huấn luyện viên đấu máy | Sau trận tô bản đồ xác suất từ thông tin đã biết trước từng lượt. So sánh ô đã chọn với 3 ô đáng thử, giải thích vì sao. Không dùng vị trí thật để tính gợi ý |
| 4 | Thử thách hải đồ mỗi ngày | Cùng thế cờ đã chơi dở cho mọi người, tìm tàu còn lại với ít phát nhất. Dùng đội hình và lịch sử hợp lệ, bảng thành tích riêng, không ảnh hưởng PvP |
| 5 | Tín hiệu cờ | Tin nhanh “Chúc may mắn”, “Hay lắm”, “Đấu lại nhé”, giới hạn tần suất |

## 11. Kiểm thử bắt buộc

| Nhóm | Điều kiện nghiệm thu |
|---|---|
| Đội hình | Xếp ngẫu nhiên 1.000 seed đều hợp lệ. Kiểm tra hai tàu dài 3, tàu chạm cạnh, xoay sát biên, đặt chéo, trùng mã, thiếu tàu, sửa sau khóa |
| Classic | Kiểm tra D4, J10, tọa độ ngoài bàn, báo đúng tên từ HIT đầu tiên, đổi lượt sau trúng, chìm và trượt. Phát trúng thứ 17 kết thúc đúng một lần |
| Salvo | Kiểm tra ví dụ mục 3.1, số phát giảm theo tàu bên bắn, còn ít ô hơn số tàu, hai tàu chìm cùng loạt, sai một ô không ghi cả loạt |
| Bí mật | Kiểm tra dữ liệu thật trong network của hai tài khoản, bao gồm reconnect và lịch sử. Không gửi tên tàu khi HIT bí mật hay vị trí chưa bị bắn |
| Bot | Chạy tự động cả 3 mức × 3 luật, mỗi tổ hợp ít nhất 20 seed. Không bắn trùng, không đọc bàn, không lặp vô hạn. Đối chiếu hai bàn bí mật có cùng thông tin công khai |
| Phòng | Hai trình duyệt độc lập tạo và vào bằng mã hoặc link. Chặn người thứ ba, trùng tài khoản, hai người tranh ghế, mã hết hạn. Kiểm tra tải lại và đổi tab |
| Đồng thời | Gửi lệnh trùng, sát deadline, mất mạng giữa loạt, nhận sự kiện sai thứ tự, hết giờ hai lần, đầu hàng cùng lúc bắn, khởi động lại dịch vụ |
| Kết quả | Đếm đúng phát trúng, chính xác, tàu chìm, lý do kết thúc. Đấu lại đổi người đi trước, không còn dấu bắn cũ |
| BO3 | Kiểm tra 2–0, 2–1, hủy và thay ván, đổi bên đi trước, đầu hàng một ván, bỏ cả trận, nối lại giữa hai ván. Không sinh ván dư |
| Thưởng | Kiểm tra mọi ví dụ mục 9.1, BO3 thua tối đa 130, 2 tàu chìm cùng loạt, lặp SUNK, trận hủy, bot offline, timeout ví và retry. Tổng màn cuối không cộng lại |
| Shop | Đủ 6 bậc bán và bộ miễn phí mỗi loại. Ví 300 mua skin 300 còn 0, ví 299 bị từ chối. Hai tab mua cùng SKU chỉ trừ một lần. Lỗi cấp quyền không mất tiền |
| Trang bị | Chặn SKU chưa sở hữu, thay giá, đổi bộ, tải lại, áp dụng cho 5 tàu và từng tàu, 5 hiệu ứng mỗi gói, không lộ thông tin Salvo bí mật, thử chế độ giảm chuyển động |
| UI | Kiểm tra màn hình 360×800, 390×844, 768×1024 và 1440×900. Không tràn ngang, chọn được J10, nhìn rõ lượt và đủ nút bằng chuột, chạm, bàn phím |

## 12. Thứ tự triển khai và bàn giao

1. Hoàn thành luật thuần, dữ liệu mẫu và unit test cho Classic, Salvo và Salvo bí mật.
2. Hoàn thiện vòng chơi với bot, bố trí, giao chiến, kết quả, hướng dẫn và lịch sử.
3. Kết nối phòng 1v1, đồng bộ riêng từng bên, xử lý mất kết nối, đấu lại và kiểm thử hai phiên thật.
4. Hoàn thiện BO1/BO3, thưởng, cửa hàng, bộ skin, hiệu ứng, kho và trang bị. Kiểm tra responsive, giao dịch và bảo mật.
5. Chạy lint, typecheck, build, unit/integration/E2E theo lệnh repo. Báo cáo file thay đổi, migration, cấu hình, cách chạy hai người, kết quả thực tế, phần còn thiếu và các giới hạn chưa kiểm chứng. Không tuyên bố hoàn thành mục chưa chạy được.
