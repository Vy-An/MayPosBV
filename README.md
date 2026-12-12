# Asm2: Hệ Thống Kiosk Bốc Số Thứ Tự Bệnh Viện (Angular 22 + Node.js + MongoDB Atlas)

Ứng dụng mô phỏng **máy POS Kiosk dạng dọc (9:16)** đặt tại sảnh bệnh viện (mẫu phiếu **Bệnh viện Chợ Rẫy**), ưu tiên giao diện dễ thao tác cho **người cao tuổi & trẻ nhỏ**, tích hợp **tự động chuyển phòng khám khi đầy** và **in phiếu khám nhiệt khổ 80mm**.

> **Lưu ý phạm vi đề bài:** Không xây dựng trang Admin CRUD; toàn bộ danh mục chuyên khoa, phòng khám và bệnh nhân cũ mẫu được nạp 1 lần qua script `seed.js`.

---

## 1. Công nghệ sử dụng
- **Frontend (`frontend/`):** Angular 22 (Standalone Components, Signals, Reactive Forms, SCSS), `jsbarcode` (Barcode Code128), `qrcode` (QR nạp tiền khám), Web Speech API (`vi-VN` đọc hướng dẫn), `@media print` khổ nhiệt 80mm.
- **Backend (`backend/`):** Node.js (ESM) + Express + Mongoose kết nối **MongoDB Atlas**.
- **Database:** MongoDB Atlas (5 collections: `specialties`, `rooms`, `patients`, `daily_room_queues`, `tickets`).

---

## 2. Cấu trúc thư mục
```text
hospital-kiosk-stt/
├── docs/01-prd-and-plan.md         # Tài liệu phân tích nghiệp vụ, DB Schema & API Contract
├── backend/                        # REST API kết nối MongoDB Atlas (5 endpoints Kiosk)
│   ├── .env.example                # Mẫu biến môi trường (copy thành .env)
│   ├── src/
│   │   ├── config/db.js
│   │   ├── models/                 # Specialty, Room, Patient, DailyRoomQueue, Ticket
│   │   ├── services/               # patient.service.js, ticket.service.js (Auto-Overflow)
│   │   ├── controllers/
│   │   ├── routes/index.js
│   │   ├── scripts/seed.js         # Nạp dữ liệu mẫu an toàn ($setOnInsert)
│   │   └── server.js
│   └── tests/kiosk-services.test.js
└── frontend/                       # Angular 22 POS Portrait Kiosk
    ├── proxy.conf.json             # Proxy /api -> http://localhost:3000
    └── src/app/
        ├── core/                   # Models, ApiService, KioskStateService, AccessibilityService
        ├── shared/components/      # PosShell, VirtualNumpad, TicketReceipt (80mm Chợ Rẫy)
        └── features/               # Home, NewPatient, ReturningPatient, SelectDepartment, TicketResult
```

---

## 3. Hướng dẫn cài đặt & chạy Local

### Bước 1: Cấu hình MongoDB Atlas cho Backend
1. Tạo file `backend/.env` bằng cách sao chép từ `backend/.env.example`:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
2. Mở `backend/.env` và dán chuỗi kết nối MongoDB Atlas của bạn vào `MONGODB_URI`:
   ```env
   PORT=3000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/hospital_kiosk?retryWrites=true&w=majority
   KIOSK_NAME=KIOSK NHẬN BỆNH ƯU TIÊN 1
   ```
   *(Nhớ mở IP Access List trên MongoDB Atlas, ví dụ `0.0.0.0/0` hoặc IP máy hiện tại.)*

### Bước 2: Nạp dữ liệu mẫu lên MongoDB Atlas (chạy 1 lần)
```powershell
Set-Location backend
npm run seed
```
Script nạp an toàn (`$setOnInsert`, không xóa dữ liệu đang có):
- **6 chuyên khoa:** Ngoại Tiết Niệu, Nội Tổng Quát, Nhi Khoa, Tim Mạch, Tai Mũi Họng, Cơ Xương Khớp.
- **13 phòng khám:** Mỗi chuyên khoa có 2 phòng (Phòng 1 cố tình đặt `maxCapacity: 2` để dễ demo tràn phòng ngay) + **1 phòng dự phòng** `PK TĂNG CƯỜNG - ĐA KHOA` (`maxCapacity: 20`).
- **3 bệnh nhân tái khám mẫu (đủ 3 trạng thái nghiệp vụ):**
  - `CR2510012280` — **TRẦN VĂN TÝ** (1962, Nam, SĐT `0901234567`, phiếu cũ `26102701443`) — **Đúng hẹn tái khám (±2 ngày)** → in **Phiếu tái khám** có Ngày tái khám, Tên bác sĩ (`BS.CKII NGUYỄN HOÀNG MINH`) và Phòng khám (`PK NGOẠI TIẾT NIỆU`).
  - `CR2511004512` — **NGUYỄN THỊ LAN** (1955, Nữ, SĐT `0912345678`) — **Trễ hẹn 7 ngày (> 2 ngày)** → Kiosk cảnh báo & bắt buộc **Khám lại từ đầu**.
  - `CR2601008899` — **LÊ MINH KHANG** (2018, Nam, SĐT `0987654321`) — **Đã khỏe / Đóng hồ sơ (`CLOSED_RECOVERED`)** → Kiosk báo hồ sơ đã đóng, chỉ cho mở đợt khám mới.

### Bước 3: Khởi động Backend & Frontend (2 cửa sổ terminal)
**Terminal 1 — Backend API (`http://localhost:3000`):**
```powershell
Set-Location backend
npm run dev
```

**Terminal 2 — Frontend Angular Kiosk (`http://localhost:4200`):**
```powershell
Set-Location frontend
npm start
```
Mở trình duyệt tại `http://localhost:4200` để trải nghiệm giao diện máy POS dọc.

---

## 4. Kịch bản Demo nộp bài cho Giảng viên

1. **Tính năng hỗ trợ Người già & Trẻ nhỏ:**
   - Bấm nút **A+ Chữ to** trên thanh đầu máy POS để phóng to toàn bộ chữ.
   - Bấm **🔊 Nghe hướng dẫn bằng giọng nói** để nghe máy đọc hướng dẫn Tiếng Việt.
2. **Luồng Bệnh nhân cũ — Nhập mã coi tái khám:**
   - Chọn **TÁI KHÁM (ĐÃ CÓ MÃ)** → bấm thử mã mẫu `CR2510012280` (hoặc nhập bằng bàn phím số cảm ứng / nhập SĐT `0901234567` / nhập mã phiếu cũ `26102701443`).
   - Xem **Hồ sơ bệnh nhân**, **Lịch hẹn tái khám + lời dặn bác sĩ**, **Lịch sử phiếu cũ** (bấm *Xem phiếu* để coi lại phiếu `26102701443`).
   - Bấm **LẤY SỐ TÁI KHÁM (Ngoại Tiết Niệu)** → chọn loại khám → bấm **LẤY SỐ THỨ TỰ NGAY**.
3. **Luồng Bệnh nhân mới:**
   - Chọn **BỆNH NHÂN MỚI** → điền họ tên, chọn giới tính, chọn năm sinh bằng nút `+/-` hoặc nút nhanh (tự tính tuổi), nhập SĐT → hệ thống tự sinh `Mã BN` (`CR...`) và lưu vào MongoDB Atlas.
4. **Demo tự động chuyển phòng khi phòng đầy (Auto-Overflow):**
   - Khoa **Ngoại Tiết Niệu** có Phòng 1 (`PK NGOẠI TIẾT NIỆU`, tối đa **2 lượt**) và Phòng 2 (`PK NGOẠI TIẾT NIỆU 2`, tối đa **3 lượt**).
   - Bốc **2 phiếu liên tiếp** vào khoa Ngoại Tiết Niệu → cả 2 phiếu vào `PK NGOẠI TIẾT NIỆU` (STT `1`, `2`).
   - Bốc **phiếu thứ 3** vào khoa Ngoại Tiết Niệu → trên màn hình chọn khoa sẽ hiện cảnh báo cam *"Phòng 1 đầy → Tự chuyển PK NGOẠI TIẾT NIỆU 2"*; khi cấp phiếu sẽ tự đẩy sang `PK NGOẠI TIẾT NIỆU 2` (STT `1`) kèm banner thông báo chuyển phòng.
   - Tiếp tục bốc thêm 3 phiếu nữa cho đầy cả Phòng 2 → **phiếu thứ 6** sẽ tự động đẩy sang tầng dự phòng `PK TĂNG CƯỜNG - ĐA KHOA`.
5. **Demo In phiếu khám nhiệt 80mm:**
   - Tại màn hình kết quả, bấm **🖨️ IN PHIẾU KHÁM NGAY** → hộp thoại Print của trình duyệt sẽ tự động ẩn toàn bộ giao diện POS và chỉ in đúng khổ phiếu **80mm** giống mẫu Bệnh viện Chợ Rẫy (có đầy đủ Logo, Barcode Code128, STT, Phòng khám và QR nạp tiền).

---

## 5. Lệnh kiểm thử tự động
```powershell
# Kiểm thử logic Backend (đăng ký, tra cứu tái khám, tràn phòng Tầng 1 & Tầng 2, reset ngày mới)
Set-Location backend
npm test

# Kiểm thử build & unit test Frontend Angular 22
Set-Location frontend
npx ng build
npx ng test --watch=false
```
