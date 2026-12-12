# Asm2: Hệ Thống Kiosk Bốc Số Thứ Tự Bệnh Viện (Angular + MongoDB Atlas)

## 1. Mục tiêu & Đối tượng
- Xây dựng ứng dụng **Kiosk POS đứng (tỷ lệ dọc 9:16)** trên trình duyệt Desktop cho bệnh viện (mẫu Bệnh viện Chợ Rẫy), ưu tiên **người cao tuổi** và **trẻ nhỏ** dễ thao tác.
- Kết nối **MongoDB Atlas** qua Backend API gọn nhẹ (Node.js + Express + Mongoose).
- **Không làm Admin CRUD** theo đúng yêu cầu đề bài.

## 2. Phạm vi chức năng (In-Scope)
1. **Bệnh nhân mới:** Đăng ký thông tin cơ bản (Họ tên, Năm sinh, Giới tính, SĐT, tùy chọn BHYT) → tự sinh `patientCode` (`CR` + `YYMM` + 6 chữ số), lưu vào MongoDB Atlas.
2. **Bệnh nhân cũ (Tái khám & Trạng thái hồ sơ):**
   - Tra cứu bằng **Mã số BN**, **Số điện thoại**, hoặc **Mã phiếu cũ (Barcode)** → hiển thị hồ sơ, **Lịch hẹn tái khám** (ngày tái khám, bác sĩ khám, phòng khám, lời dặn bác sĩ) và **Lịch sử khám gần đây**.
   - **Khoảng tái khám hợp lệ:** trong vòng **±2 ngày** (1–2 ngày) so với ngày hẹn (`-2 <= diffDays <= +2`) → cho phép lấy số **Tái khám** (`visitType: 'TAI_KHAM'`).
   - **Trễ hẹn nhiều (> 2 ngày):** tự động cảnh báo và bắt buộc **Khám lại từ đầu** (`visitType: 'KHAM_MOI'`), Backend chặn cấp phiếu `TAI_KHAM`.
   - **Đóng hồ sơ khi đã khỏe (`caseStatus: 'CLOSED_RECOVERED'`):** hiển thị trạng thái đã đóng hồ sơ; không cho tái khám đợt cũ, chỉ cho mở đợt khám mới nếu bệnh nhân cần khám bệnh khác.
   - **Phiếu tái khám 80mm:** hiển thị rõ **Ngày tái khám**, **Tên bác sĩ**, và **Phòng khám** bên cạnh đầy đủ thông tin chuẩn Chợ Rẫy.
3. **Điều phối phòng khám tự động khi đầy (Auto-Overflow Routing):**
   - Mỗi phòng có `maxCapacity` theo từng ngày (`dateKey` theo giờ Việt Nam `Asia/Ho_Chi_Minh`).
   - **Tầng 1:** Cấp STT tại phòng ưu tiên (`priorityOrder: 1`) của chuyên khoa bằng thao tác nguyên tử MongoDB (`$setOnInsert` upsert + conditional `findOneAndUpdate` với `currentCount < maxCapacity`).
   - **Tầng 2 (Cùng chuyên khoa):** Nếu phòng ưu tiên đầy → tự động chuyển sang phòng khác cùng chuyên khoa còn chỗ (ưu tiên phòng ít người hơn).
   - **Tầng 3 (Phòng dự phòng / tăng cường):** Nếu toàn bộ phòng cùng chuyên khoa đầy → tự động chuyển sang phòng `isFallbackRoom: true` (`PK TĂNG CƯỜNG - ĐA KHOA`).
   - Nếu toàn bộ đều hết lượt → trả HTTP `409` kèm thông báo thân thiện.
4. **Phiếu khám nhiệt 80mm giống mẫu Bệnh viện Chợ Rẫy:**
   - Logo tròn + `CHO RAY HOSPITAL` / `BỆNH VIỆN CHỢ RẪY`
   - `SỐ THỨ TỰ PHÒNG KHÁM` + thời gian (`HH:mm, DD tháng MM năm YYYY`)
   - `LOẠI HÌNH KHÁM: BHYT (CHƯA DUYỆT)` hoặc `KHÁM DỊCH VỤ`
   - Mã vạch Code128 (`jsbarcode`) + mã phiếu (`YYMMDD` + số chạy)
   - `Mã số BN`, `Tên BN` (IN HOA đậm), `Năm sinh`, `Giới tính`, `Thẻ BHYT`
   - `Danh sách chi tiết dịch vụ`: Số thứ tự lớn đậm + Tên phòng khám + Vị trí phòng
   - `Lưu ý`: Giữ phiếu & chỉ có giá trị trong ngày
   - `QR Code` (`qrcode`) + `Quét mã để nạp tiền khám` + số tiền
   - Footer Kiosk + hỗ trợ in trực tiếp `@media print` khổ 80mm.
5. **UX/Accessibility cho người già & trẻ nhỏ:**
   - Khung máy POS dọc căn giữa trên Desktop, full-screen trên màn hình dọc.
   - Nút bấm chạm cực lớn (`>= 72px`), tương phản cao WCAG AAA.
   - Nút `A+` phóng to chữ toàn ứng dụng (+20%) và nút `🔊` đọc hướng dẫn bằng giọng nói Tiếng Việt (`Web Speech API - vi-VN`).
   - Bàn phím số cảm ứng trên màn hình (kèm phím tắt `CR`, `09`, `08`, `26`).
   - Tự động đếm ngược 30 giây quay về màn hình chính sau khi cấp phiếu để bảo vệ thông tin.

## 3. Database Schema (MongoDB Atlas — 5 Collections)
- `specialties`: Danh mục chuyên khoa (`code`, `name`, `shortDescription`, `icon`, `color`, `serviceFee`, `bhytFee`, `displayOrder`, `isActive`).
- `rooms`: Phòng khám vật lý (`roomCode`, `name`, `location`, `specialtyCode`, `maxCapacity`, `priorityOrder`, `isFallbackRoom`, `isActive`).
- `patients`: Hồ sơ bệnh nhân (`patientCode`, `fullName`, `birthYear`, `gender`, `phone`, `bhytNumber`, `lastSpecialtyCode`, `followUpAppointment`, `createdAt`).
- `daily_room_queues`: Hàng đợi theo phòng & ngày (`roomId`, `roomCode`, `dateKey`, `currentCount`, `lastTicketNumber`) — Unique Index `{ roomId: 1, dateKey: 1 }`.
- `tickets`: Phiếu STT đã cấp (`ticketCode`, `dateKey`, `issuedAt`, `queueNumber`, `examType`, `feeAmount`, `specialtyCode`, `specialtyName`, `patientId`, `patientSnapshot`, `roomId`, `roomSnapshot`, `wasRerouted`, `rerouteLevel`, `requestedRoomName`, `rerouteReason`, `kioskName`).

## 4. API Contract (5 Endpoints Kiosk + Health Check)
- `GET /api/health`
- `GET /api/kiosk/specialties`
- `GET /api/patients/lookup?q=<mã BN | SĐT | mã phiếu>`
- `POST /api/patients`
- `POST /api/tickets/issue`
- `GET /api/tickets/:ticketCode`
