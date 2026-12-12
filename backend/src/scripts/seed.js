import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Specialty } from '../models/Specialty.js';
import { Room } from '../models/Room.js';
import { Patient } from '../models/Patient.js';
import { Ticket } from '../models/Ticket.js';
import { addDaysToDateKey, getVietnamDateKey } from '../utils/date.util.js';

const SPECIALTIES_SEED = [
  {
    code: 'NGOAI_TIET_NIEU',
    name: 'Ngoại Tiết Niệu',
    shortDescription: 'Thận, sỏi tiết niệu, tuyến tiền liệt',
    icon: 'urology',
    color: '#0369A1',
    bhytFee: 105200,
    serviceFee: 180000,
    displayOrder: 1,
    isActive: true,
  },
  {
    code: 'NOI_TONG_QUAT',
    name: 'Nội Tổng Quát',
    shortDescription: 'Khám tổng quát, sốt, mệt mỏi, tiêu hóa',
    icon: 'stethoscope',
    color: '#0F766E',
    bhytFee: 65000,
    serviceFee: 150000,
    displayOrder: 2,
    isActive: true,
  },
  {
    code: 'NHI_KHOA',
    name: 'Nhi Khoa',
    shortDescription: 'Khám bệnh cho trẻ em dưới 16 tuổi',
    icon: 'pediatrics',
    color: '#D97706',
    bhytFee: 50000,
    serviceFee: 140000,
    displayOrder: 3,
    isActive: true,
  },
  {
    code: 'TIM_MACH',
    name: 'Tim Mạch',
    shortDescription: 'Huyết áp, đau ngực, rối loạn nhịp tim',
    icon: 'heart',
    color: '#BE123C',
    bhytFee: 105200,
    serviceFee: 200000,
    displayOrder: 4,
    isActive: true,
  },
  {
    code: 'TAI_MUI_HONG',
    name: 'Tai Mũi Họng',
    shortDescription: 'Viêm họng, viêm xoang, ù tai',
    icon: 'ent',
    color: '#7C3AED',
    bhytFee: 75000,
    serviceFee: 160000,
    displayOrder: 5,
    isActive: true,
  },
  {
    code: 'CO_XUONG_KHOP',
    name: 'Cơ Xương Khớp',
    shortDescription: 'Đau lưng, khớp gối, thoát vị, chấn thương',
    icon: 'bone',
    color: '#1D4ED8',
    bhytFee: 90000,
    serviceFee: 175000,
    displayOrder: 6,
    isActive: true,
  },
];

// Room 1 of each specialty intentionally uses maxCapacity: 2 so overflow to Room 2
// and then to PK TANG CUONG can be demonstrated quickly during grading.
const ROOMS_SEED = [
  {
    roomCode: 'PK-NTN-01',
    name: 'PK NGOẠI TIẾT NIỆU',
    location: 'Lầu 1 - Khu phòng khám C',
    doctorName: 'BS.CKII NGUYỄN HOÀNG MINH',
    specialtyCode: 'NGOAI_TIET_NIEU',
    maxCapacity: 2,
    priorityOrder: 1,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-NTN-02',
    name: 'PK NGOẠI TIẾT NIỆU 2',
    location: 'Lầu 1 - Khu phòng khám C (Phòng C08)',
    doctorName: 'BS.CKI PHẠM QUỐC BẢO',
    specialtyCode: 'NGOAI_TIET_NIEU',
    maxCapacity: 3,
    priorityOrder: 2,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-NTQ-01',
    name: 'PK NỘI TỔNG QUÁT 1',
    location: 'Tầng trệt - Khu phòng khám A',
    doctorName: 'BS.CKII LÊ THỊ THU HÀ',
    specialtyCode: 'NOI_TONG_QUAT',
    maxCapacity: 2,
    priorityOrder: 1,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-NTQ-02',
    name: 'PK NỘI TỔNG QUÁT 2',
    location: 'Tầng trệt - Khu phòng khám A (Phòng A05)',
    doctorName: 'BS. TRẦN ĐỨC THỊNH',
    specialtyCode: 'NOI_TONG_QUAT',
    maxCapacity: 4,
    priorityOrder: 2,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-NHI-01',
    name: 'PK NHI KHOA 1',
    location: 'Tầng trệt - Khu Nhi thân thiện',
    doctorName: 'BS.CKI VÕ NGỌC MAI',
    specialtyCode: 'NHI_KHOA',
    maxCapacity: 2,
    priorityOrder: 1,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-NHI-02',
    name: 'PK NHI KHOA 2',
    location: 'Tầng trệt - Khu Nhi thân thiện (Phòng N02)',
    doctorName: 'BS. NGUYỄN THANH TÂM',
    specialtyCode: 'NHI_KHOA',
    maxCapacity: 4,
    priorityOrder: 2,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-TM-01',
    name: 'PK TIM MẠCH 1',
    location: 'Lầu 1 - Khu phòng khám B',
    doctorName: 'TS.BS ĐẶNG VĂN HÙNG',
    specialtyCode: 'TIM_MACH',
    maxCapacity: 2,
    priorityOrder: 1,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-TM-02',
    name: 'PK TIM MẠCH 2',
    location: 'Lầu 1 - Khu phòng khám B (Phòng B06)',
    doctorName: 'BS.CKII HOÀNG THỊ KIM OANH',
    specialtyCode: 'TIM_MACH',
    maxCapacity: 4,
    priorityOrder: 2,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-TMH-01',
    name: 'PK TAI MŨI HỌNG 1',
    location: 'Lầu 2 - Khu phòng khám D',
    doctorName: 'BS.CKI TRỊNH QUANG VINH',
    specialtyCode: 'TAI_MUI_HONG',
    maxCapacity: 2,
    priorityOrder: 1,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-TMH-02',
    name: 'PK TAI MŨI HỌNG 2',
    location: 'Lầu 2 - Khu phòng khám D (Phòng D04)',
    doctorName: 'BS. PHAN MINH CHÂU',
    specialtyCode: 'TAI_MUI_HONG',
    maxCapacity: 4,
    priorityOrder: 2,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-CXK-01',
    name: 'PK CƠ XƯƠNG KHỚP 1',
    location: 'Lầu 2 - Khu phòng khám E',
    doctorName: 'BS.CKII BÙI THANH SƠN',
    specialtyCode: 'CO_XUONG_KHOP',
    maxCapacity: 2,
    priorityOrder: 1,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-CXK-02',
    name: 'PK CƠ XƯƠNG KHỚP 2',
    location: 'Lầu 2 - Khu phòng khám E (Phòng E03)',
    doctorName: 'BS. LÝ GIA HUY',
    specialtyCode: 'CO_XUONG_KHOP',
    maxCapacity: 4,
    priorityOrder: 2,
    isFallbackRoom: false,
    isActive: true,
  },
  {
    roomCode: 'PK-TC-01',
    name: 'PK TĂNG CƯỜNG - ĐA KHOA',
    location: 'Lầu 1 - Khu tiếp nhận ưu tiên',
    doctorName: 'BS.CKI NGUYỄN HỮU PHƯỚC',
    specialtyCode: 'DA_KHOA_DU_PHONG',
    maxCapacity: 20,
    priorityOrder: 1,
    isFallbackRoom: true,
    isActive: true,
  },
];

async function runSeed() {
  await connectDB();
  const todayKey = getVietnamDateKey();

  console.log('[Seed] Đang nạp dữ liệu mẫu an toàn ($setOnInsert — không xóa dữ liệu hiện có)...');

  for (const spec of SPECIALTIES_SEED) {
    await Specialty.updateOne({ code: spec.code }, { $setOnInsert: spec }, { upsert: true });
  }

  for (const room of ROOMS_SEED) {
    await Room.updateOne({ roomCode: room.roomCode }, { $setOnInsert: room }, { upsert: true });
  }

  const overdueDateKey = addDaysToDateKey(todayKey, -7);

  const patientsSeed = [
    {
      // Case 1: Đúng hạn tái khám (trong khoảng ±1-2 ngày)
      patientCode: 'CR2510012280',
      fullName: 'TRẦN VĂN TÝ',
      birthYear: 1962,
      gender: 'Nam',
      phone: '0901234567',
      bhytNumber: '',
      lastSpecialtyCode: 'NGOAI_TIET_NIEU',
      caseStatus: 'OPEN_FOLLOW_UP',
      closedAt: null,
      closedNote: '',
      followUpAppointment: {
        specialtyCode: 'NGOAI_TIET_NIEU',
        specialtyName: 'Ngoại Tiết Niệu',
        scheduledDate: todayKey,
        doctorName: 'BS.CKII NGUYỄN HOÀNG MINH',
        roomCode: 'PK-NTN-01',
        roomName: 'PK NGOẠI TIẾT NIỆU',
        roomLocation: 'Lầu 1 - Khu phòng khám C',
        doctorNote: 'Tái khám đúng hẹn. Cô/chú vui lòng mang theo kết quả siêu âm thận lần trước.',
      },
    },
    {
      // Case 2: Trễ hẹn nhiều (trễ 7 ngày > 2 ngày cho phép -> phải khám lại từ đầu)
      patientCode: 'CR2511004512',
      fullName: 'NGUYỄN THỊ LAN',
      birthYear: 1955,
      gender: 'Nữ',
      phone: '0912345678',
      bhytNumber: 'HT3792511004512',
      lastSpecialtyCode: 'TIM_MACH',
      caseStatus: 'OPEN_FOLLOW_UP',
      closedAt: null,
      closedNote: '',
      followUpAppointment: {
        specialtyCode: 'TIM_MACH',
        specialtyName: 'Tim Mạch',
        scheduledDate: overdueDateKey,
        doctorName: 'TS.BS ĐẶNG VĂN HÙNG',
        roomCode: 'PK-TM-01',
        roomName: 'PK TIM MẠCH 1',
        roomLocation: 'Lầu 1 - Khu phòng khám B',
        doctorNote: 'Đo huyết áp và kiểm tra đơn thuốc tim mạch buổi sáng.',
      },
    },
    {
      // Case 3: Khám xong hết, đã khỏe -> Đóng hồ sơ (CLOSED_RECOVERED)
      patientCode: 'CR2601008899',
      fullName: 'LÊ MINH KHANG',
      birthYear: 2018,
      gender: 'Nam',
      phone: '0987654321',
      bhytNumber: 'TE1792601008899',
      lastSpecialtyCode: 'NHI_KHOA',
      caseStatus: 'CLOSED_RECOVERED',
      closedAt: new Date(),
      closedNote: 'Bé đã khỏi viêm họng hoàn toàn, sức khỏe ổn định — Đã đóng hồ sơ điều trị.',
      followUpAppointment: null,
    },
  ];

  for (const p of patientsSeed) {
    await Patient.updateOne({ patientCode: p.patientCode }, { $setOnInsert: p }, { upsert: true });
  }

  // Seed 1 historical sample ticket matching the Chợ Rẫy sample photo so lookup by old ticketCode works
  const tranVanTy = await Patient.findOne({ patientCode: 'CR2510012280' }).lean();
  const urologyRoom = await Room.findOne({ roomCode: 'PK-NTN-01' }).lean();

  if (tranVanTy && urologyRoom) {
    await Ticket.updateOne(
      { ticketCode: '26102701443' },
      {
        $setOnInsert: {
          ticketCode: '26102701443',
          dateKey: '2026-10-27',
          issuedAt: new Date('2026-10-27T00:11:25+07:00'),
          queueNumber: 4,
          examType: 'BHYT (CHƯA DUYỆT)',
          visitType: 'TAI_KHAM',
          doctorName: 'BS.CKII NGUYỄN HOÀNG MINH',
          followUpDate: '2026-10-27',
          feeAmount: 105200,
          specialtyCode: 'NGOAI_TIET_NIEU',
          specialtyName: 'Ngoại Tiết Niệu',
          patientId: tranVanTy._id,
          patientSnapshot: {
            patientCode: tranVanTy.patientCode,
            fullName: tranVanTy.fullName,
            birthYear: tranVanTy.birthYear,
            gender: tranVanTy.gender,
            bhytNumber: tranVanTy.bhytNumber || '',
          },
          roomId: urologyRoom._id,
          roomSnapshot: {
            roomCode: urologyRoom.roomCode,
            name: urologyRoom.name,
            location: urologyRoom.location,
          },
          wasRerouted: false,
          rerouteLevel: 'none',
          requestedRoomName: '',
          rerouteReason: '',
          kioskName: 'KIOSK NHẬN BỆNH ƯU TIÊN 4',
        },
      },
      { upsert: true }
    );
  }

  console.log('[Seed] Hoàn tất nạp 6 chuyên khoa, 13 phòng khám (12 phòng khoa + 1 phòng tăng cường), 3 bệnh nhân mẫu và 1 phiếu mẫu.');
  await mongoose.disconnect();
}

runSeed().catch(async (error) => {
  console.error('[Seed Failed]', error.message);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore disconnect errors
  }
  process.exit(1);
});
