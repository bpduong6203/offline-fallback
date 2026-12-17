# Mebi Fishing · Cập nhật minigame giữ cá trong vùng bắt

**Prompt cho Codex** — Đọc AGENTS.md, đặc tả Mebi-Fishing.md nếu có và mã hiện hành. Triển khai thay thế giai đoạn REELING của Mebi Fishing. Tài liệu này được ưu tiên khi hai bản khác nhau về thao tác kéo cá. Giữ nguyên các hệ thống khác. Hoàn thành cả giao diện, mô phỏng, đồng bộ và kiểm thử.

## 1. Cảm giác chơi cần đạt

Trong [minigame câu cá của Stardew Valley](https://stardewvalleywiki.com/Fishing#Fishing_Mini-Game), người chơi điều khiển một vùng xanh chạy dọc theo đường bơi của cá. Giữ nút khiến vùng xanh tăng tốc đi lên. Nhả nút để vùng hạ xuống. Nhấp ngắn liên tiếp giúp giữ độ cao. Quán tính khiến người chơi phải hãm trước khi đến vị trí mong muốn. Thanh tiến độ bên phải đầy dần khi giữ được cá trong vùng và vơi đi khi mất dấu. Đầy thì bắt được cá, cạn thì cá thoát.

Áp dụng nguyên lý điều khiển này vào **Cột nước Mebi**. Dùng kính trong màu biển, vùng bắt xanh ngọc, bóng cá và họa tiết riêng của Mebi. Các con số, hoạt ảnh và luật cân bằng bên dưới là đề xuất riêng cho Mebi, không phải thông số trích từ game tham khảo.

**Ví dụ một lượt.** Cá đang ở giữa cột rồi bơi lên. Người chơi giữ nút để vùng bắt đuổi theo. Khi vùng gần chạm cá, nhả sớm một nhịp để quán tính đưa vùng tới đúng độ cao. Cá lơ lửng thì nhấp ngắn. Cá lao xuống đáy thì nhả cho vùng rơi, nhấn nhẹ trước đáy để giảm nảy. Nếu lỡ mất cá, vẫn có thể cứu lượt khi tiến độ còn trên 0%.

## 2. Phạm vi thay đổi so với bản cũ

| Phần của Mebi Fishing | Thay đổi cần thực hiện |
|---|---|
| Mục 2 · Hướng dẫn | Thay lời nhắc cũ bằng “Giữ để nâng · Nhả để hạ · Giữ cá trong vùng xanh” |
| Mục 4 và 4.1 · REELING | Bỏ biến lực căng T, vùng 15–80, đứt dây và dây chùng. Chỉ còn vùng bắt, cá và tiến độ. Giữ giới hạn 45 giây |
| Mục 5 · Bậc cá | Giữ 48 ID, 6 vùng, khối lượng, cửa sổ giật và thưởng. Thay hai cột tăng T/P cũ bằng bảng chuyển động và tiến độ ở mục 5 dưới đây |
| Mục 7.1 · Nâng cấp | Giữ giá và thời gian giật cộng thêm. Thay cả hai hệ số T/P cũ bằng chiều cao vùng bắt. Không nhân chồng chỉ số cũ |
| Mục 8 · Giao diện | Thay hai thanh kéo ngang bằng cụm điều khiển dọc. Độ cong cần và dây chỉ là phản hồi hình ảnh |
| Mục 10–11 · Mạng và kiểm thử | Thay tensionUpdate bằng reelSnapshot cho lượt mới. Cập nhật test, nội dung hướng dẫn, lỗi và mô tả cửa hàng liên quan |

Giữ phòng 1–4 người, mồi, giá, skin, kho, ví, sổ cá, bể cá và sự kiện. Không tự thêm thưởng hoặc phí. Nếu hệ thống đang chạy, gắn phiên bản luật cho từng castId. Lượt cũ đang kéo dùng luật cũ đến khi kết thúc, lượt mới dùng V2. Không reset cấp cần, kho, lịch sử hay kỷ lục.

## 3. Luồng tương tác

1. Giữ nguyên IDLE → CASTING → WAITING → BITE. Người chơi chọn điểm, thả phao, chờ phao chìm và bấm “GIẬT!” trong thời gian quy định. Quá hạn ở BITE vẫn tính hụt.
2. Khi server chấp nhận giật, vào REELING. Cột nước mở trong 180 ms. Hiển thị cá và vùng bắt ở cùng độ cao. Có 0,8 giây chuẩn bị trước khi bắt đầu tính tiến độ và thời gian 45 giây. Trong khoảng này cá và vùng đứng yên. Lượt hướng dẫn đầu tiên kéo dài chuẩn bị lên 2 giây.
3. Tách cú giật khỏi thao tác nâng. Nút đang giữ từ BITE phải nhả ra trước. Sau khi nhả, chấp nhận lần nhấn mới kể cả trong lúc chuẩn bị, áp dụng trạng thái nút khi bắt đầu mô phỏng.
4. Trong REELING, cá tự bơi. Người chơi chỉ điều khiển vùng bắt. Không cho kéo trực tiếp vùng đến tọa độ chuột, chạm vào cá để bắt hoặc tự động bám cá.
5. Tiến độ đạt 100% thì LANDED. Về 0% hoặc hết 45 giây thì ESCAPED. Đạt 100% đúng bước cuối được ưu tiên thắng. Thành công không qua lần quay xác suất khác.
6. Hiện kết quả theo luồng cũ. Khi hụt, dùng “Cá thoát rồi! Thử nhấp nhẹ để giữ vùng xanh ngang cá.” hoặc “Hết thời gian kéo cá.” Không còn thông báo đứt dây.

## 4. Giao diện và điều khiển

| Thành phần | Thiết kế |
|---|---|
| Cột nước | Ống kính bo tròn, lòng cột gợi ý 64 × 360 px trên desktop. Mặt nước ở trên, đáy có sỏi và bọt khí nhẹ. Có vạch 25%, 50%, 75% giúp ước lượng độ cao |
| Vùng bắt | Khung xanh ngọc bán trong suốt phủ ngang lòng cột, viền sáng, có vạch giữa. Khi chứa cá, sáng lên và hiện dấu ✓. Khi cá ra ngoài, chuyển viền hổ phách và hiện mũi tên ↑ hoặc ↓ chỉ hướng cá |
| Cá | Biểu tượng bóng cá tương phản khoảng 24 px, vẽ trên vùng bắt. Dấu chấm sáng giữa thân biểu thị điểm xét trúng. Không lộ tên, độ hiếm hoặc cân nặng trước kết quả |
| Tiến độ | Thanh riêng rộng 14 px ở bên phải, cách cột 8 px, cùng chiều cao, đầy từ dưới lên. Hiện số % và trạng thái “Đang bắt” hoặc “Cá thoát vùng”. Dưới 20% có cảnh báo. Không hiển thị 100% khi server chưa chốt |
| Nút chính | “Giữ để nâng”, khi đang giữ đổi thành “Nhả để hạ”. Vùng chạm tối thiểu 56 px chiều cao. Không đặt ngón tay lên vị trí che cá |
| Đồng hồ | Đếm ngược, chỉ nhấn mạnh 5 giây cuối. Tiến độ và thời gian là hai chỉ số khác nhau |

- Desktop đặt cụm cạnh điểm câu của mình, lật sang bên còn trống nếu sát mép. Trên điện thoại đặt cột giữa phần trống phía trên nút chính. Chiều cao co theo vùng hiển thị, ưu tiên 240–380 px, cho phép nhỏ hơn khi xoay ngang. Luôn nhìn thấy cả đáy lẫn đỉnh. Không để tin nhắn, shop hoặc thẻ cá của bạn bè che cột.
- Chuột trái hoặc chạm giữ trên nút hoặc cột, hoặc giữ Space. Dùng pointer capture, xử lý pointerup, pointercancel, lostpointercapture, keyup, blur và đổi tab. Bỏ qua key repeat, không đăng ký thêm click làm nhân đôi lệnh. Chỉ chặn cuộn trên vùng chơi. Tùy chọn trợ năng “Chạm để đổi hướng” chuyển giữa trạng thái giữ và nhả, cùng vật lý.
- Âm báo ngắn khi bắt lại được cá sau ít nhất 0,3 giây mất dấu. Không lặp âm mỗi khung hình. Có thể tắt rung, tắt tiếng, giảm chuyển động trang trí. Không dùng màu làm tín hiệu duy nhất.
- Chỉ hiển thị cột điều khiển của chính mình. Ba người còn lại thấy cần cong, bóng nước và biểu tượng “Đang kéo” trên nhân vật. Không tạm dừng phòng.

## 5. Mô phỏng đề xuất cho Mebi

### 5.1. Tọa độ, quán tính và độ nảy

Dùng hệ tọa độ chuẩn hóa từ 0 ở đáy đến 1 ở đỉnh, độc lập pixel và FPS. H là chiều cao vùng bắt, y là tâm vùng, f là tâm cá, v là vận tốc vùng tính theo chiều cao cột mỗi giây. Ban đầu y = f = 0,28, v = 0, P = 35. Khi render, tọa độ CSS của tâm tính từ trên bằng (1 − y) × chiều cao lòng cột.

Giữ bước mạng hiện tại 50 ms. Mỗi bước mạng chạy 3 bước vật lý 1/60 giây và xử lý chuyển trạng thái nút theo thứ tự. Client dùng cùng bước cố định và nội suy khi vẽ. Không dùng số khung hình làm thời gian.

```text
dt = 1 / 60
a = held ? 3.2 : -2.6
v = clamp(v + a * dt, -1.10, 1.10)
y = y + v * dt
if y < H/2:
    y = H/2
    v = abs(v) > 0.35 ? abs(v) * 0.26 : 0
if y > 1 - H/2:
    y = 1 - H/2
    v = 0

f = advanceFish(dt)
inside = abs(f - y) <= H/2 + 0.000001
P = clamp(P + (inside ? gain : -loss) * dt, 0, 100)
elapsedTicks += 1
if P >= 100: finishOnce(LANDED)
else if P <= 0: finishOnce(ESCAPED, LOST_TRACK)
else if elapsedTicks >= 2700: finishOnce(ESCAPED, TIMEOUT)
```

Chỉ dùng tâm cá để xét. Chạm đúng biên vẫn tính trong vùng. Với H = 0,24 và y = 0,50, tâm cá trong đoạn 0,38–0,62 đều hợp lệ. Không dùng kích thước ảnh cá làm hitbox. Nhả ở đáy không gây rung liên tục. Không có điểm phạt khi chạm đỉnh hoặc đáy.

### 5.2. Hành vi cá và độ khó

| Bậc | Giật cơ bản | Vận tốc tối đa | Khoảng đổi đích | P tăng/giây | P giảm/giây | Công Đức |
|---|---:|---:|---:|---:|---:|---:|
| Thường | 2,4 s | 0,20 | 1,6–2,4 s | 14 | 8 | 2 |
| Khá hiếm | 2,1 s | 0,29 | 1,3–2,0 s | 13 | 9 | 4 |
| Hiếm | 1,9 s | 0,38 | 1,1–1,7 s | 12 | 10 | 8 |
| Sử thi | 1,7 s | 0,49 | 0,9–1,5 s | 11 | 11 | 16 |
| Huyền thoại | 1,5 s | 0,60 | 0,8–1,3 s | 10 | 12 | 40 |

Mỗi lần đổi đích, server chọn khoảng thời gian đều trong dải tương ứng và một đích mới. Di chuyển liên tục về đích, tối đa speed × dt mỗi bước, không đi quá đích. Khi đến sớm, đứng chờ đến lần đổi đích kế tiếp. Không đổi đích theo thao tác của người chơi. Dùng seed riêng cho chuyển động, tách khỏi RNG chọn loài, cân nặng và tiền thưởng.

Ánh xạ theo số của ID F01–F48. Trong mỗi nhóm 8 loài của một vùng, lấy vị trí k = (số ID − 1) mod 8 + 1.

| k | Kiểu bơi | Cách chọn đích |
|---|---|---|
| 1, 4 | Lượn nhẹ | Bước ngẫu nhiên 0,12–0,26 lên hoặc xuống |
| 2, 6 | Sát đáy | Đích ngẫu nhiên 0,06–0,48, cứ lần thứ 3 chuyển lên 0,52–0,70 |
| 3, 5 | Nổi mặt | Đích ngẫu nhiên 0,52–0,94, cứ lần thứ 3 chuyển xuống 0,30–0,48 |
| 7 | Đổi tầng | Luân phiên chọn vùng thấp 0,10–0,35 và vùng cao 0,65–0,90, bắt đầu ở vùng cao |
| 8 | Lao nhanh | Hai bước nhẹ 0,12–0,22 rồi một bước 0,38–0,56 về phía còn nhiều khoảng trống. Trước bước lao có tín hiệu 0,25 giây |

Giới hạn đích 0,06–0,94. Nếu sau khi giới hạn mà đích cách cá dưới 0,10, đổi sang phía còn nhiều chỗ thêm 0,15. Trong 0,25 giây báo lao, cá giữ vị trí, sau đó mới tính thời gian di chuyển. Mỗi lượt phải thực sự cần thao tác. Nếu kiểm thử cho thấy bỏ tay vẫn thường xuyên thắng, điều chỉnh đường bơi và chạy lại test, không trừ điểm ngầm.

### 5.3. Cấp cần

Chiều cao vùng bắt = 24% + 1,5 điểm phần trăm × (cấp − 1). Thời gian giật cộng thêm 0,05 giây × (cấp − 1). Tính trực tiếp theo cấp đang sở hữu, không cộng dồn. Không tăng tốc độ thanh theo cấp để người chơi duy trì cảm giác điều khiển.

| Cấp | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Vùng bắt (%) | 24 | 25,5 | 27 | 28,5 | 30 | 31,5 | 33 | 34,5 | 36 | 37,5 |
| Giá nâng (Công Đức) | 0 | 50 | 100 | 200 | 350 | 550 | 800 | 1.100 | 1.500 | 2.000 |

Xưởng cần hiển thị hai vùng bắt trước và sau cạnh nhau trên cùng chiều cao cột. Skin không đổi hitbox. Mồi chỉ tác động xác suất chọn bậc như bản gốc. Không áp dụng thêm hệ số giảm độ khó theo mồi.

## 6. Server, mạng và ví

- Server giữ trạng thái có thẩm quyền. Client gửi reelInput gồm castId, seq, held và tick ước tính để sắp thứ tự. Lấy danh tính từ phiên. Loại lệnh trùng, sai chủ, sai lượt hoặc đã chốt. Không tin P, tọa độ hay kết quả do client khai.
- Ghi nhận cả nhấn và nhả ngắn nằm trong cùng một nhịp mạng. Cho tối thiểu một bước giữ nếu hai cạnh rơi cùng tick. Không gộp thành một biến held cuối gói. Không cho backdate để đảo kết quả đã chốt.
- reelSnapshot gửi riêng cho chủ lượt gồm castId, version, tick, ackSeq, y, v, H, f, vận tốc cá hiện tại, P, thời gian còn lại, trạng thái chuẩn bị và cảnh báo lao. Không gửi seed, đích tương lai, tên cá hoặc trọng lượng. Client dự đoán chuyển động vùng của mình ngay, sửa nhẹ theo server rồi áp lại input chưa xác nhận. Chỉ hiện kết quả khi server xác nhận.
- Giữ heartbeat 0,5 giây, quỹ tạm dừng mất mạng 15 giây cộng dồn mỗi lượt và giữ ghế 60 giây như bản gốc. Khi tạm dừng, đóng băng cả cá, quán tính, tiến độ và đồng hồ. Khôi phục đúng castId, không quay cá mới. Khi nối lại mặc định nhả, chờ input mới.
- Giữ **50 mồi ban đầu một lần mỗi tài khoản**. Chỉ trừ 1 mồi lúc phao chạm nước. Vào minigame, thoát, mất cá hoặc nối lại không trừ lần hai. Mồi cuối vẫn cho hoàn thành lượt. Kho hết phải mua thêm trước lượt mới. Giữ quy tắc hoàn mồi do lỗi server từ bản gốc.
- Chỉ LANDED ghi sổ, tiến độ thử thách và thưởng theo khóa fishing:catch:{castId}. Timeout, LOST_TRACK hoặc nhận lại cùng snapshot không tạo thưởng. Trạng thái kết thúc bất biến. Tách thời gian mô phỏng khỏi thời gian ví phản hồi.

## 7. Điểm nhấn riêng của Mebi

**Bắt hoàn hảo** là huy hiệu trên thẻ kết quả nếu từ bước đầu tiên sau chuẩn bị đến lúc thắng, tâm cá chưa từng rời vùng. Dùng cờ perfect khởi tạo true, chuyển false vĩnh viễn ngay lần ra ngoài đầu tiên của lượt. Không cộng thêm tiền, mồi hoặc xác suất. Hiện vòng sóng vàng và lưu số lần đạt trong sổ cá.

**Tùy chọn cho bản sau, mặc định tắt** — Đôi khi có một mảnh bản đồ nổi ở độ cao khác. Người chơi có thể rời cá để giữ mảnh trong vùng 1,2 giây cộng dồn. Tiến độ cá vẫn tuân theo vị trí thật. Chỉ giữ được mảnh nếu kéo cá thành công. Dùng để mở hình nền sổ cá. Tách khỏi mục tiêu bắt hoàn hảo và không yêu cầu tính năng này để phát hành bản đầu.

## 8. Kiểm thử và bàn giao

| Ca kiểm thử | Mong đợi |
|---|---|
| Giữ, nhả và nhấp ngắn | Thanh tăng tốc, hãm rồi đảo hướng. Không dịch chuyển tức thời. Nhấp ngắn dưới 50 ms vẫn có hiệu lực |
| Biên | Tâm cá đúng mép tính trong. Rơi mạnh nảy nhẹ, nằm ở đáy không rung, giữ ở đỉnh không tích thêm vận tốc |
| Tiến độ | Với cá Thường và P = 35, ở trong 1 giây lên 49, ra ngoài 1 giây còn 41. Ra ngoài không làm thua ngay |
| Thắng và thua | Bắt đúng bước 2700 được tính thắng. Tiến độ 0 là thua. Không còn logic đứt dây hay chùng dây |
| Cấp cần | Cấp 1 và 10 lần lượt 24% và 37,5%. Cùng cấp, đổi skin không thay đổi kết quả với cùng input và seed |
| Chống lỗi thao tác | Giữ nút giật qua chuyển cảnh không tự nâng. Thả ngoài nút, xoay máy, đổi tab hoặc mất mạng không kẹt nút |
| Độ khó | Chạy các seed cố định cho 48 loài ở cấp 1, 5, 10. Ghi thời gian, tỷ lệ thắng khi bỏ tay, giữ liên tục và có điều khiển. Xác minh cần cấp 1 vẫn có thể thắng mọi kiểu bơi |
| Đồng bộ | Cùng seed và cùng chuỗi input theo tick cho kết quả giống nhau ở 30/60/120 FPS. Thử độ trễ 50/150 ms và 4 người kéo đồng thời |
| Kinh tế | Mồi thứ 50 và lượt 51, hụt cá, hoàn hảo, timeout ví và retry. Không cấp trùng cá, tiền hoặc mồi |
| Hiển thị | Kiểm tra 360×800, 390×844, ngang 844×390 và 1440×900. Cột, nút và tiến độ không bị cắt |

Cập nhật tooltip, hướng dẫn đầu game, bảng nâng cấp và tên lỗi. Tách hàm mô phỏng thuần để test mà không cần render. Chạy lint, build, unit test và kiểm thử hai phiên trở lên nếu repo hỗ trợ. Bàn giao danh sách file sửa, cấu hình cân bằng, ảnh hoặc video thao tác, kết quả đã kiểm tra và giới hạn còn lại.
