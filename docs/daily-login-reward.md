# FEATURE: DAILY LOGIN REWARDS – ĐIỂM DANH TÍCH LŨY 7 NGÀY

## 1. Mục tiêu

Phát triển tính năng điểm danh đăng nhập liên tiếp 7 ngày cho
hệ thống Mebi Games, sử dụng Công Đức làm đơn vị phần thưởng.

Mục tiêu:
- Khuyến khích người dùng đăng nhập mỗi ngày.
- Tăng tỷ lệ người dùng quay lại hệ thống.
- Tạo trải nghiệm nhận thưởng thú vị.
- Đảm bảo kiểm soát được lượng Công Đức phát hành.
- Không làm ảnh hưởng đến các chức năng hiện có.

Trước khi triển khai:
- Đọc AGENTS.md và các tài liệu liên quan trong source.
- Phân tích cấu trúc dự án hiện tại.
- Kiểm tra cơ chế authentication, quản lý user và ví Công Đức.
- Kiểm tra các component UI, modal, animation hiện có.
- Tái sử dụng các component và service hiện tại.
- Tuân thủ coding conventions và design system của dự án.
- Không tự ý thay đổi kiến trúc hoặc cài đặt thêm thư viện
  nếu không thực sự cần thiết.
- Không sử dụng mock data nếu hệ thống đã có backend hỗ trợ.
- Không thay đổi logic của các game hiện tại.

---

## 2. Quy tắc phần thưởng

Cấu hình phần thưởng mặc định:

| Day | Reward |
|-----|--------|
| 1   | 10     |
| 2   | 10     |
| 3   | 10     |
| 4   | 20     |
| 5   | 20     |
| 6   | 20     |
| 7   | 40     |

Phần thưởng hoàn thành chuỗi 7 ngày:
- Bonus: 100 Công Đức.

Tổng phần thưởng:
- Daily rewards: 130 Công Đức.
- Streak bonus: 100 Công Đức.
- Total: 230 Công Đức.

Ngày thứ 7 người dùng nhận được:
- 40 Công Đức điểm danh.
- 100 Công Đức thưởng chuỗi.
- Tổng cộng 140 Công Đức.

Tách cấu hình phần thưởng khỏi logic xử lý nghiệp vụ.

Ví dụ:

const DAILY_LOGIN_REWARD_CONFIG = {
  cycleLength: 7,
  timezone: "Asia/Ho_Chi_Minh",
  resetHour: 0,
  rewards: [
    { day: 1, amount: 10 },
    { day: 2, amount: 10 },
    { day: 3, amount: 10 },
    { day: 4, amount: 20 },
    { day: 5, amount: 20 },
    { day: 6, amount: 20 },
    { day: 7, amount: 40 }
  ],
  streakBonus: 100
};

Backend là nguồn dữ liệu chính xác cho cấu hình phần thưởng.
Frontend nhận thông tin hiển thị từ API.

---

## 3. Business Rules

### BR-01. Bắt đầu chuỗi điểm danh

- Người dùng đăng nhập lần đầu sẽ bắt đầu tại ngày 1.
- Không phụ thuộc vào thứ trong tuần.
- Không phụ thuộc vào ngày đầu tháng.
- Mỗi người dùng có một chu kỳ điểm danh riêng.
- Chỉ áp dụng cho tài khoản đã đăng nhập hợp lệ.

### BR-02. Ghi nhận đăng nhập

- Hệ thống tự động ghi nhận ngày đăng nhập khi người dùng
  truy cập hệ thống với phiên đăng nhập hợp lệ.
- Người dùng không cần logout và login lại mỗi ngày.
- Refresh trang hoặc mở lại ứng dụng vẫn được ghi nhận.
- Nếu người dùng đang mở ứng dụng qua 00:00, khi ứng dụng
  đang hoạt động hoặc được focus trở lại, kiểm tra ngày mới.
- Mỗi ngày chỉ ghi nhận đăng nhập một lần.
- Đăng nhập nhiều lần trong ngày không tăng tiến độ.

### BR-03. Nhận thưởng

- Người dùng chủ động nhấn nút "Nhận thưởng".
- Mỗi ngày chỉ được nhận thưởng một lần.
- Sau khi nhận thành công:
  + Cộng Công Đức vào ví.
  + Cập nhật số dư trên giao diện.
  + Cập nhật trạng thái ngày đã nhận.
  + Ghi nhận lịch sử giao dịch.
  + Hiển thị animation nhận thưởng.
- Không cho phép nhận thưởng trước ngày.
- Không cho phép nhận lại phần thưởng đã nhận.

### BR-04. Đăng nhập liên tiếp

Nếu ngày đăng nhập gần nhất là ngày hôm qua:
- Tăng tiến độ chuỗi thêm 1 ngày.

Ví dụ:

01/01: Ngày 1
02/01: Ngày 2
03/01: Ngày 3
04/01: Ngày 4

Tiến độ chuỗi được tính dựa trên ngày đăng nhập hợp lệ,
không phụ thuộc vào việc người dùng đã bấm nhận thưởng hay chưa.

### BR-05. Bỏ lỡ ngày đăng nhập

Nếu người dùng không đăng nhập ít nhất một ngày:
- Reset chuỗi hiện tại về ngày 1 khi đăng nhập trở lại.
- Không thu hồi Công Đức đã nhận trước đó.
- Không cho phép nhận bù phần thưởng bị bỏ lỡ.
- Giữ lại lịch sử các chuỗi trước.
- Hiển thị thông báo nhẹ nhàng khi chuỗi bị gián đoạn.

Ví dụ:

01/01: Ngày 1
02/01: Ngày 2
03/01: Không đăng nhập
04/01: Bắt đầu lại ngày 1

Nội dung thông báo:

"Chuỗi điểm danh đã gián đoạn. Cùng bắt đầu hành trình mới nhé!"

### BR-06. Đăng nhập nhưng chưa nhận thưởng

Nếu người dùng đã đăng nhập nhưng chưa nhận thưởng
trước khi kết thúc ngày:
- Vẫn ghi nhận ngày đăng nhập liên tiếp.
- Phần thưởng ngày đó hết hạn sau 00:00.
- Không được nhận bù vào ngày hôm sau.
- Hiển thị trạng thái "Đã bỏ lỡ" tại ngày tương ứng.

Ví dụ:

Ngày 1: Đăng nhập, đã nhận 10 Công Đức.
Ngày 2: Đăng nhập, chưa nhận.
Ngày 3: Đăng nhập, có thể nhận 10 Công Đức của ngày 3.

Chuỗi vẫn được tính là 3 ngày liên tiếp.

### BR-07. Hoàn thành chuỗi 7 ngày

Khi người dùng đăng nhập đủ 7 ngày liên tiếp:
- Mở khóa phần thưởng ngày 7.
- Mở khóa quà hoàn thành chuỗi 7 ngày.
- Người dùng chỉ cần nhấn một nút để nhận cả hai phần thưởng.
- Cộng tổng cộng 140 Công Đức vào ví.
- Ghi nhận riêng hai giao dịch để phục vụ thống kê:
  + DAILY_LOGIN_REWARD: 40
  + DAILY_LOGIN_STREAK_BONUS: 100
- Hai giao dịch phải được xử lý trong cùng một database transaction.
- Không cho phép nhận riêng từng phần thưởng.
- Nếu người dùng không nhận trước khi kết thúc ngày 7,
  cả hai phần thưởng đều hết hạn.

### BR-08. Bắt đầu chu kỳ mới

Sau khi hoàn thành ngày thứ 7:
- Giữ nguyên giao diện chuỗi đã hoàn thành trong ngày.
- Không reset ngay sau khi nhận thưởng.
- Ngày đăng nhập tiếp theo sẽ bắt đầu chu kỳ mới từ ngày 1.
- Tạo cycleId mới.
- Không ảnh hưởng đến lịch sử chu kỳ trước.
- Nếu tiếp tục đăng nhập liên tiếp, vẫn tăng tổng số ngày
  đăng nhập liên tục của người dùng.

Ví dụ:

Ngày 7: Nhận 140 Công Đức.
Ngày 8: Chu kỳ mới, ngày 1, nhận 10 Công Đức.
Ngày 9: Chu kỳ mới, ngày 2, nhận 10 Công Đức.

Phân biệt hai chỉ số:
- currentCycleDay: Ngày hiện tại trong chu kỳ từ 1 đến 7.
- currentStreak: Tổng số ngày đăng nhập liên tiếp, không giới hạn.

### BR-09. Thời gian hệ thống

- Sử dụng timezone Asia/Ho_Chi_Minh (UTC+7).
- Reset ngày tại 00:00:00 mỗi ngày.
- Sử dụng thời gian server để xác định ngày hợp lệ.
- Không sử dụng thời gian thiết bị người dùng để quyết định
  điều kiện nhận thưởng.
- Không tính theo khoảng cách đủ 24 giờ.

Ví dụ:

23:59 ngày 01/01: Nhận thưởng ngày 1.
00:01 ngày 02/01: Có thể nhận thưởng ngày 2.

### BR-10. Chống nhận thưởng trùng lặp

Phải đảm bảo không thể nhận thưởng nhiều lần thông qua:
- Double click.
- Refresh trang.
- Mở nhiều tab.
- Đăng nhập nhiều thiết bị.
- Gửi nhiều API request đồng thời.
- Retry request khi gặp lỗi mạng.

Sử dụng:
- Database transaction.
- Unique constraint.
- Idempotency key.
- Row locking hoặc optimistic concurrency nếu phù hợp.

Không chỉ dựa vào việc disable button ở frontend.

---

## 4. Thiết kế UI/UX

### 4.1. Vị trí entry point

Thêm nút "Điểm danh" tại khu vực chức năng chính của
trang chọn game hoặc header hiện tại.

Yêu cầu:
- Sử dụng icon lịch kết hợp hộp quà hoặc hoa sen.
- Có notification dot màu đỏ khi có phần thưởng chưa nhận.
- Có hiệu ứng pulse nhẹ khi có thể nhận thưởng.
- Sau khi nhận thưởng, notification dot biến mất.
- Không làm thay đổi bố cục danh sách game hiện tại.
- Đảm bảo responsive.

### 4.2. Tự động mở modal

Tự động hiển thị modal điểm danh khi:
- Người dùng truy cập lần đầu trong ngày.
- Có phần thưởng chưa nhận.
- Người dùng đang ở màn hình chính.

Không tự động hiển thị khi:
- Đang trong trận game.
- Đang ở phòng chờ có hoạt động quan trọng.
- Đã nhận thưởng hôm nay.
- Đã đóng modal trong ngày.

Người dùng vẫn có thể mở lại modal từ nút Điểm danh.

Có thể sử dụng localStorage để lưu trạng thái đã đóng modal
theo userId và businessDate.

Không sử dụng localStorage làm nguồn xác thực phần thưởng
hoặc số dư Công Đức.

### 4.3. Modal điểm danh

Tên modal:
"Điểm danh mỗi ngày"

Subtitle:
"Đăng nhập 7 ngày liên tiếp để nhận đến 230 Công Đức!"

Phong cách thiết kế:
- Đồng bộ với Soft UI / Neumorphism hiện tại.
- Background sáng với gradient xanh pastel nhẹ.
- Border radius mềm mại.
- Shadow nhẹ.
- Icon 3D hoặc emoji đồng nhất với các game hiện có.
- Sử dụng hoa sen làm biểu tượng Công Đức.
- Thiết kế hiện đại, dễ thương và dễ sử dụng.
- Không sử dụng quá nhiều màu sắc gây rối mắt.
- Hỗ trợ dark mode nếu dự án đang có.

Kích thước đề xuất:
- Desktop: max-width 720px.
- Tablet: width 90%.
- Mobile: width calc(100% - 32px).
- Border radius: 24px.
- Padding desktop: 24–32px.
- Padding mobile: 16px.

Modal bao gồm:
1. Header và nút đóng.
2. Thông tin chuỗi đăng nhập.
3. Danh sách 7 ô phần thưởng.
4. Thanh tiến trình.
5. Khu vực quà hoàn thành chuỗi.
6. Nút nhận thưởng.
7. Thời gian đếm ngược.
8. Nút xem thể lệ.

### 4.4. Thông tin chuỗi

Hiển thị:

🔥 Chuỗi hiện tại: 5 ngày
🏆 Kỷ lục: 14 ngày

Thông tin chuỗi và kỷ lục được lấy từ backend.

### 4.5. Danh sách phần thưởng

Desktop:
- Hiển thị 7 reward cards trên cùng một hàng.
- Các card có kích thước đồng đều.
- Ngày 7 nổi bật hơn bằng màu sắc và hiệu ứng.

Mobile:
- Grid 4 cột ở hàng đầu.
- Hàng tiếp theo gồm ngày 5, ngày 6 và ngày 7.
- Ngày 7 có thể chiếm 2 cột.
- Không tạo horizontal scrollbar.

Mỗi reward card bao gồm:
- Label ngày.
- Icon phần thưởng.
- Số lượng Công Đức.
- Trạng thái.
- Icon check hoặc lock khi phù hợp.

Icon gợi ý:
- Ngày 1–3: Một đóa hoa sen.
- Ngày 4–6: Cụm hoa sen hoặc hoa sen có ánh sáng.
- Ngày 7: Rương quà vàng.

### 4.6. Trạng thái reward card

CLAIMED – Đã nhận:
- Background xanh lá pastel.
- Icon check.
- Hiển thị "Đã nhận".
- Không cho phép click.
- Vẫn hiển thị số lượng phần thưởng.

AVAILABLE – Có thể nhận:
- Border nổi bật.
- Background gradient nhẹ.
- Hiệu ứng glow hoặc pulse.
- Badge "Hôm nay".
- Có thể click để nhận thưởng.

LOCKED – Chưa mở khóa:
- Background trung tính.
- Icon khóa nhỏ.
- Giảm độ nổi bật.
- Vẫn đảm bảo dễ đọc số lượng Công Đức.

MISSED – Đã bỏ lỡ:
- Background xám nhạt.
- Icon đồng hồ hoặc dấu gạch.
- Hiển thị "Đã bỏ lỡ".
- Không cho phép nhận lại.

### 4.7. Thanh tiến trình

Hiển thị progress bar với tiến độ:

"Đã đăng nhập 5/7 ngày"

Quy tắc:
- Tiến độ dựa trên currentCycleDay.
- Có animation fill khi tăng tiến độ.
- Hiển thị icon hộp quà ở cuối thanh tiến trình.
- Khi đạt ngày 7, hộp quà phát sáng.

### 4.8. Quà hoàn thành chuỗi

Thiết kế một reward banner riêng biệt bên dưới danh sách
7 ngày để làm nổi bật phần thưởng 100 Công Đức.

Nội dung:

🎁 Quà chuỗi 7 ngày
+100 Công Đức

Khi chưa hoàn thành:
"Còn 2 ngày nữa để mở khóa phần thưởng!"

Khi đã mở khóa:
"Chúc mừng! Bạn đã hoàn thành chuỗi 7 ngày."

Khi đã nhận:
"Đã nhận thưởng chuỗi 7 ngày!"

Sử dụng gradient vàng cam pastel, icon rương quà,
sparkle và hiệu ứng ánh sáng nhẹ.

### 4.9. Nút nhận thưởng

Khi có thể nhận thưởng:
"Nhận 10 Công Đức"
"Nhận 20 Công Đức"

Khi đến ngày 7:
"Nhận tất cả · 140 Công Đức"

Khi đang xử lý:
"Đang nhận thưởng..."

Khi đã nhận:
"Đã nhận thưởng hôm nay"

Sau khi nhận:
- Disable button nhận thưởng.
- Hiển thị countdown đến 00:00 ngày tiếp theo.

Ví dụ:
"Phần thưởng tiếp theo sau 08:32:15"

Countdown phải đồng bộ theo thời gian server.
Khi countdown kết thúc, fetch lại trạng thái từ backend.

### 4.10. Thể lệ điểm danh

Thêm icon thông tin hoặc nút "Thể lệ".

Nội dung:

- Đăng nhập mỗi ngày để tích lũy chuỗi điểm danh.
- Mỗi ngày được nhận thưởng một lần.
- Đăng nhập đủ 7 ngày liên tiếp nhận thêm 100 Công Đức.
- Bỏ lỡ một ngày đăng nhập sẽ bắt đầu lại từ ngày 1.
- Phần thưởng chưa nhận sẽ hết hạn lúc 00:00.
- Đăng nhập nhưng chưa nhận thưởng vẫn được tính tiến độ.
- Chu kỳ mới bắt đầu sau ngày thứ 7.

---

## 5. Animation và trải nghiệm nhận thưởng

### Khi mở modal
- Fade in kết hợp scale từ 0.95 đến 1.
- Reward cards xuất hiện lần lượt.
- Stagger delay khoảng 40–60ms.
- Tổng thời gian animation ngắn, không gây chờ đợi.

### Khi nhận thưởng ngày thường
- Icon hoa sen bật nhẹ.
- Hiển thị floating text "+10 Công Đức".
- Các icon hoa sen bay về vị trí ví Công Đức trên header.
- Số dư ví có hiệu ứng count-up.
- Reward card chuyển sang trạng thái CLAIMED.
- Hiển thị check animation.

### Khi hoàn thành ngày 7
- Rương quà mở ra.
- Hiệu ứng ánh sáng vàng.
- Confetti hoặc cánh hoa sen rơi nhẹ.
- Hiển thị nội dung:

"Hoàn thành chuỗi 7 ngày!"

+40 Công Đức điểm danh
+100 Công Đức thưởng chuỗi

Tổng cộng: +140 Công Đức

- Hiệu ứng kéo dài khoảng 1.5–2 giây.
- Cho phép bỏ qua animation.
- Không chặn thao tác người dùng quá lâu.

Yêu cầu:
- Chỉ chạy animation sau khi API nhận thưởng thành công.
- Không chạy lại animation khi refresh.
- Không tạo quá nhiều DOM elements.
- Cleanup animation và timer khi component unmount.
- Hỗ trợ prefers-reduced-motion.
- Không tự phát âm thanh nếu hệ thống chưa có cài đặt âm thanh.

---

## 6. Backend và Database

Tận dụng cấu trúc dữ liệu hiện tại nếu phù hợp.

Không tạo ví Công Đức thứ hai.

Đề xuất các bảng sau nếu hệ thống chưa có cấu trúc tương đương.

### UserLoginStreak

- id
- userId
- currentCycleId
- currentCycleDay
- currentStreak
- longestStreak
- lastLoginDate
- totalLoginDays
- totalCompletedCycles
- createdAt
- updatedAt

Unique:
- userId

### DailyLoginRecord

- id
- userId
- cycleId
- cycleDay
- businessDate
- rewardAmount
- bonusAmount
- rewardConfigVersion
- status
- claimedAt
- createdAt
- updatedAt

Unique constraints:
- userId + businessDate
- userId + cycleId + cycleDay

Status:
- AVAILABLE
- CLAIMED
- MISSED

LOCKED là trạng thái hiển thị cho những ngày chưa đến,
không bắt buộc lưu trong database.

### WalletTransaction

Tái sử dụng bảng lịch sử giao dịch Công Đức hiện tại.

Bổ sung transaction type nếu chưa tồn tại:

- DAILY_LOGIN_REWARD
- DAILY_LOGIN_STREAK_BONUS

Mỗi giao dịch cần có:
- userId
- amount
- transactionType
- referenceId
- idempotencyKey
- balanceBefore
- balanceAfter
- createdAt

Unique:
- idempotencyKey

Đề xuất idempotency key:
- daily-login:{userId}:{businessDate}:daily
- daily-login:{userId}:{businessDate}:bonus

Lưu thời gian giao dịch theo UTC.
Tính businessDate theo timezone Asia/Ho_Chi_Minh.

Nếu có migration:
- Không xóa dữ liệu hiện tại.
- Không reset số dư người dùng.
- Đảm bảo migration tương thích với dữ liệu cũ.

---

## 7. API Specification

Điều chỉnh endpoint theo convention hiện tại của dự án.

### POST /api/daily-login/check-in

Mục đích:
- Ghi nhận ngày đăng nhập hợp lệ.
- Khởi tạo hoặc cập nhật tiến độ chuỗi.
- Không cộng Công Đức.
- Có tính idempotent theo userId và businessDate.

Gọi sau khi xác thực phiên đăng nhập thành công.

### GET /api/daily-login/status

Mục đích:
- Lấy trạng thái điểm danh hiện tại.
- Không thay đổi dữ liệu.

Ví dụ response:

{
  "currentCycleDay": 5,
  "currentStreak": 12,
  "longestStreak": 21,
  "totalLoginDays": 45,
  "totalCompletedCycles": 4,
  "canClaim": true,
  "claimedToday": false,
  "todayReward": 20,
  "streakBonus": 100,
  "bonusUnlocked": false,
  "bonusClaimed": false,
  "totalClaimable": 20,
  "cycleTotalReward": 230,
  "businessDate": "2026-12-16",
  "serverTime": "2026-12-16T09:00:00+07:00",
  "nextResetAt": "2026-12-17T00:00:00+07:00",
  "rewards": [
    {
      "day": 1,
      "amount": 10,
      "status": "CLAIMED"
    },
    {
      "day": 2,
      "amount": 10,
      "status": "CLAIMED"
    },
    {
      "day": 3,
      "amount": 10,
      "status": "CLAIMED"
    },
    {
      "day": 4,
      "amount": 20,
      "status": "CLAIMED"
    },
    {
      "day": 5,
      "amount": 20,
      "status": "AVAILABLE"
    },
    {
      "day": 6,
      "amount": 20,
      "status": "LOCKED"
    },
    {
      "day": 7,
      "amount": 40,
      "status": "LOCKED"
    }
  ]
}

### POST /api/daily-login/claim

Request body:
- Không cần truyền số tiền.
- Không cần truyền userId.
- Không cần truyền ngày muốn nhận thưởng.

Backend tự xác định user từ authentication context.
Backend tự xác định ngày và số tiền được nhận.

Ví dụ response ngày 7:

{
  "success": true,
  "cycleDay": 7,
  "dailyReward": 40,
  "streakBonus": 100,
  "totalReward": 140,
  "balanceBefore": 1000,
  "balanceAfter": 1140,
  "currentStreak": 7,
  "cycleCompleted": true,
  "claimedToday": true,
  "message": "Hoàn thành chuỗi điểm danh 7 ngày!"
}

Logic xử lý:
1. Xác thực người dùng.
2. Xác định businessDate từ server.
3. Bắt đầu database transaction.
4. Khóa hoặc kiểm soát concurrent update.
5. Kiểm tra login record hợp lệ.
6. Kiểm tra trạng thái đã nhận.
7. Tính daily reward.
8. Tính streak bonus nếu là ngày 7.
9. Cập nhật số dư ví.
10. Ghi lịch sử giao dịch tương ứng.
11. Cập nhật trạng thái CLAIMED.
12. Commit transaction.
13. Trả về kết quả và số dư mới.

Nếu bất kỳ bước nào thất bại:
- Rollback toàn bộ transaction.
- Không cộng một phần phần thưởng.
- Không đánh dấu đã nhận nếu cộng tiền thất bại.

---

## 8. Error Handling

ALREADY_CLAIMED:
"Bạn đã nhận thưởng hôm nay rồi!"

REWARD_NOT_AVAILABLE:
"Phần thưởng chưa được mở khóa."

REWARD_EXPIRED:
"Phần thưởng đã hết hạn."

UNAUTHORIZED:
"Vui lòng đăng nhập để nhận thưởng."

NETWORK_ERROR:
"Không thể kết nối. Vui lòng thử lại."

INTERNAL_ERROR:
"Chưa thể nhận thưởng lúc này. Vui lòng thử lại sau."

Nếu request timeout hoặc mất kết nối:
- Kiểm tra lại trạng thái từ server.
- Không tự cộng tiền tại frontend.
- Không tự kết luận rằng giao dịch thất bại khi chưa xác minh.

---

## 9. Component Structure

Đề xuất tách component theo cấu trúc hiện tại của dự án:

DailyLogin/
  DailyLoginButton
  DailyLoginModal
  DailyRewardCard
  DailyLoginProgress
  StreakBonusBanner
  RewardClaimButton
  RewardCountdown
  RewardAnimation
  DailyLoginRules
  hooks/
  services/
  types/
  constants/

Yêu cầu:
- Không viết toàn bộ logic trong một component.
- Tách business logic khỏi presentation.
- Tái sử dụng state management và API client hiện tại.
- Đồng bộ dữ liệu ví sau khi nhận thưởng.
- Không gọi API status liên tục mỗi giây.
- Countdown chỉ cập nhật giao diện tại client.
- Đồng bộ trạng thái giữa các tab khi có thể.
- Đảm bảo modal hỗ trợ keyboard navigation và đóng bằng ESC.

---

## 10. Acceptance Criteria

Phải kiểm tra đầy đủ các trường hợp sau:

TC01:
Người dùng đăng nhập lần đầu.
Expected: Ngày 1, có thể nhận 10 Công Đức.

TC02:
Đăng nhập nhiều lần trong cùng một ngày.
Expected: Không tăng tiến độ.

TC03:
Nhận thưởng ngày 1 thành công.
Expected: Ví tăng đúng 10 Công Đức.

TC04:
Nhấn nhận thưởng lần thứ hai.
Expected: Không cộng thêm tiền.

TC05:
Đăng nhập liên tiếp đến ngày 4.
Expected: Nhận được 20 Công Đức.

TC06:
Đăng nhập đủ ngày 7.
Expected: Nhận đúng 140 Công Đức trong một lần nhận.

TC07:
Nhận đầy đủ cả chu kỳ.
Expected: Tổng ví tăng đúng 230 Công Đức.

TC08:
Đăng nhập ngày thứ 8 liên tiếp.
Expected: currentCycleDay = 1, currentStreak = 8.

TC09:
Bỏ lỡ một ngày đăng nhập.
Expected: Chuỗi mới bắt đầu từ ngày 1.

TC10:
Đăng nhập nhưng quên nhận thưởng.
Expected: Giữ chuỗi, phần thưởng cũ hết hạn.

TC11:
Đăng nhập lúc 23:59 và tiếp tục lúc 00:01.
Expected: Ghi nhận hai ngày khác nhau.

TC12:
Mở đồng thời hai tab và nhận thưởng.
Expected: Chỉ cộng tiền một lần.

TC13:
Gửi đồng thời nhiều request nhận thưởng ngày 7.
Expected: Tổng cộng tối đa 140 Công Đức.

TC14:
Thay đổi thời gian trên thiết bị.
Expected: Không ảnh hưởng đến kết quả nhận thưởng.

TC15:
Backend gặp lỗi trong quá trình cộng tiền.
Expected: Rollback toàn bộ giao dịch.

TC16:
Refresh sau khi đã nhận thưởng.
Expected: Giữ trạng thái CLAIMED.

TC17:
Đang chơi game khi sang ngày mới.
Expected: Không tự động mở modal làm gián đoạn trận đấu.

TC18:
Hoàn thành ngày 7 nhưng không nhận thưởng.
Expected: Khi sang ngày tiếp theo, phần thưởng ngày 7
và bonus hết hạn, bắt đầu chu kỳ mới.

TC19:
Đăng nhập qua tháng mới hoặc năm mới.
Expected: Chuỗi vẫn tiếp tục nếu không bỏ lỡ ngày.

TC20:
Đổi tài khoản trên cùng thiết bị.
Expected: Hiển thị đúng trạng thái riêng của từng tài khoản.

---

## 11. Yêu cầu hoàn thành

Sau khi triển khai:
- Chạy lint.
- Chạy type check.
- Chạy build.
- Viết và chạy unit test cho logic chuỗi đăng nhập.
- Viết integration test cho API nhận thưởng và chống nhận trùng.
- Kiểm tra giao diện desktop, tablet và mobile.
- Kiểm tra light mode và dark mode nếu có.
- Không để lại console.log hoặc debug code không cần thiết.
- Không làm thay đổi những tính năng ngoài phạm vi yêu cầu.

Báo cáo sau khi hoàn thành:
1. Danh sách file đã tạo.
2. Danh sách file đã chỉnh sửa.
3. Database migration nếu có.
4. API đã bổ sung.
5. Cách cấu hình phần thưởng.
6. Kết quả kiểm thử.
7. Các vấn đề còn tồn tại nếu có.

Hãy trực tiếp triển khai tính năng vào source code hiện tại,
không chỉ dừng lại ở việc phân tích hoặc đề xuất kế hoạch.