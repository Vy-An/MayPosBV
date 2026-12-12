import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createPatientService } from '../src/services/patient.service.js';
import { createTicketService } from '../src/services/ticket.service.js';

/**
 * Lightweight in-memory Mongoose-like collection wrapper so we can deterministically
 * test all business rules (patient lookup, atomic room queue cap, Level 1 & Level 2
 * overflow, daily reset) without mutating or requiring a live MongoDB Atlas cluster.
 */
class MemoryModel {
  constructor(initialDocs = []) {
    this.docs = initialDocs.map((doc) => structuredClone(doc));
    this.seq = initialDocs.length + 1;
  }

  _matches(doc, filter = {}) {
    for (const [key, cond] of Object.entries(filter)) {
      if (key === '$or') {
        if (!cond.some((sub) => this._matches(doc, sub))) return false;
        continue;
      }
      const val = doc[key];
      if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
        if ('$lt' in cond && !(val < cond.$lt)) return false;
      } else if (String(val) !== String(cond)) {
        return false;
      }
    }
    return true;
  }

  _wrapQuery(resultsPromise) {
    let sortSpec = null;
    let limitCount = null;
    const exec = async () => {
      let data = await resultsPromise();
      if (Array.isArray(data)) {
        if (sortSpec) {
          const entries = Object.entries(sortSpec);
          data = [...data].sort((a, b) => {
            for (const [field, dir] of entries) {
              const av = a[field] instanceof Date ? a[field].getTime() : a[field];
              const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
              if (av < bv) return dir < 0 ? 1 : -1;
              if (av > bv) return dir < 0 ? -1 : 1;
            }
            return 0;
          });
        }
        if (limitCount !== null) {
          data = data.slice(0, limitCount);
        }
        return data.map((d) => structuredClone(d));
      }
      return data ? structuredClone(data) : null;
    };

    const query = {
      sort(spec) {
        sortSpec = spec;
        return query;
      },
      limit(n) {
        limitCount = n;
        return query;
      },
      lean() {
        return exec();
      },
      then(resolve, reject) {
        return exec().then(resolve, reject);
      },
    };
    return query;
  }

  find(filter = {}) {
    return this._wrapQuery(async () => this.docs.filter((d) => this._matches(d, filter)));
  }

  findOne(filter = {}) {
    return this._wrapQuery(async () => this.docs.find((d) => this._matches(d, filter)) || null);
  }

  findById(id) {
    return this.findOne({ _id: id });
  }

  async countDocuments(filter = {}) {
    return this.docs.filter((d) => this._matches(d, filter)).length;
  }

  async create(doc) {
    const inserted = {
      _id: doc._id || `id_${this.seq++}`,
      ...structuredClone(doc),
    };
    this.docs.push(inserted);
    return {
      ...structuredClone(inserted),
      toObject: () => structuredClone(inserted),
    };
  }

  async updateOne(filter, update, options = {}) {
    let target = this.docs.find((d) => this._matches(d, filter));
    if (!target) {
      if (options.upsert) {
        target = {
          _id: `id_${this.seq++}`,
          ...structuredClone(update.$setOnInsert || {}),
          ...structuredClone(update.$set || {}),
        };
        this.docs.push(target);
      }
      return { acknowledged: true };
    }
    if (update.$set) {
      Object.assign(target, structuredClone(update.$set));
    }
    return { acknowledged: true };
  }

  findOneAndUpdate(filter, update) {
    return this._wrapQuery(async () => {
      const target = this.docs.find((d) => this._matches(d, filter));
      if (!target) return null;
      if (update.$inc) {
        for (const [k, delta] of Object.entries(update.$inc)) {
          target[k] = (target[k] || 0) + delta;
        }
      }
      if (update.$set) {
        Object.assign(target, structuredClone(update.$set));
      }
      return target;
    });
  }
}

describe('Hospital POS Kiosk Services', () => {
  let SpecialtyModel;
  let RoomModel;
  let PatientModel;
  let DailyRoomQueueModel;
  let TicketModel;
  let nowDate;
  let patientService;
  let ticketService;

  beforeEach(() => {
    nowDate = new Date('2026-12-12T08:30:00+07:00');

    SpecialtyModel = new MemoryModel([
      {
        _id: 'spec_ntn',
        code: 'NGOAI_TIET_NIEU',
        name: 'Ngoại Tiết Niệu',
        shortDescription: 'Thận, tiết niệu',
        icon: 'urology',
        color: '#0369A1',
        bhytFee: 105200,
        serviceFee: 180000,
        displayOrder: 1,
        isActive: true,
      },
    ]);

    RoomModel = new MemoryModel([
      {
        _id: 'room_ntn_1',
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
        _id: 'room_ntn_2',
        roomCode: 'PK-NTN-02',
        name: 'PK NGOẠI TIẾT NIỆU 2',
        location: 'Lầu 1 - Khu phòng khám C (Phòng C08)',
        doctorName: 'BS.CKI PHẠM QUỐC BẢO',
        specialtyCode: 'NGOAI_TIET_NIEU',
        maxCapacity: 1,
        priorityOrder: 2,
        isFallbackRoom: false,
        isActive: true,
      },
      {
        _id: 'room_fallback',
        roomCode: 'PK-TC-01',
        name: 'PK TĂNG CƯỜNG - ĐA KHOA',
        location: 'Lầu 1 - Khu tiếp nhận ưu tiên',
        doctorName: 'BS.CKI NGUYỄN HỮU PHƯỚC',
        specialtyCode: 'DA_KHOA_DU_PHONG',
        maxCapacity: 1,
        priorityOrder: 1,
        isFallbackRoom: true,
        isActive: true,
      },
    ]);

    PatientModel = new MemoryModel([
      {
        _id: 'pat_ty',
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
          scheduledDate: '2026-12-11',
          doctorName: 'BS.CKII NGUYỄN HOÀNG MINH',
          roomCode: 'PK-NTN-01',
          roomName: 'PK NGOẠI TIẾT NIỆU',
          roomLocation: 'Lầu 1 - Khu phòng khám C',
          doctorNote: 'Mang theo kết quả siêu âm thận',
        },
      },
      {
        _id: 'pat_overdue',
        patientCode: 'CR2511004512',
        fullName: 'NGUYỄN THỊ LAN',
        birthYear: 1955,
        gender: 'Nữ',
        phone: '0912345678',
        bhytNumber: 'HT3792511004512',
        lastSpecialtyCode: 'NGOAI_TIET_NIEU',
        caseStatus: 'OPEN_FOLLOW_UP',
        closedAt: null,
        closedNote: '',
        followUpAppointment: {
          specialtyCode: 'NGOAI_TIET_NIEU',
          specialtyName: 'Ngoại Tiết Niệu',
          scheduledDate: '2026-12-05',
          doctorName: 'BS.CKII NGUYỄN HOÀNG MINH',
          roomCode: 'PK-NTN-01',
          roomName: 'PK NGOẠI TIẾT NIỆU',
          roomLocation: 'Lầu 1 - Khu phòng khám C',
          doctorNote: 'Tái khám định kỳ',
        },
      },
      {
        _id: 'pat_closed',
        patientCode: 'CR2601008899',
        fullName: 'LÊ MINH KHANG',
        birthYear: 2018,
        gender: 'Nam',
        phone: '0987654321',
        bhytNumber: 'TE1792601008899',
        lastSpecialtyCode: 'NGOAI_TIET_NIEU',
        caseStatus: 'CLOSED_RECOVERED',
        closedAt: new Date('2026-12-01T10:00:00+07:00'),
        closedNote: 'Đã khỏe hoàn toàn, đóng hồ sơ.',
        followUpAppointment: null,
      },
    ]);

    DailyRoomQueueModel = new MemoryModel([]);

    TicketModel = new MemoryModel([
      {
        _id: 'tk_old',
        ticketCode: '26102701443',
        dateKey: '2026-10-27',
        issuedAt: new Date('2026-10-27T00:11:25+07:00'),
        queueNumber: 4,
        examType: 'BHYT (CHƯA DUYỆT)',
        feeAmount: 105200,
        specialtyCode: 'NGOAI_TIET_NIEU',
        specialtyName: 'Ngoại Tiết Niệu',
        patientId: 'pat_ty',
        patientSnapshot: {
          patientCode: 'CR2510012280',
          fullName: 'TRẦN VĂN TÝ',
          birthYear: 1962,
          gender: 'Nam',
          bhytNumber: '',
        },
        roomId: 'room_ntn_1',
        roomSnapshot: {
          roomCode: 'PK-NTN-01',
          name: 'PK NGOẠI TIẾT NIỆU',
          location: 'Lầu 1 - Khu phòng khám C',
        },
        wasRerouted: false,
        rerouteLevel: 'none',
        requestedRoomName: '',
        rerouteReason: '',
        kioskName: 'KIOSK NHẬN BỆNH ƯU TIÊN 4',
      },
    ]);

    const clock = () => nowDate;
    patientService = createPatientService({ PatientModel, TicketModel, clock });
    ticketService = createTicketService({
      SpecialtyModel,
      RoomModel,
      PatientModel,
      DailyRoomQueueModel,
      TicketModel,
      clock,
    });
  });

  it('creates a new patient with uppercase name and valid CR code', async () => {
    const created = await patientService.createPatient({
      fullName: 'nguyễn văn an',
      birthYear: 1958,
      gender: 'Nam',
      phone: '0909 111 222',
      bhytNumber: 'dn479000111222',
    });

    assert.equal(created.fullName, 'NGUYỄN VĂN AN');
    assert.equal(created.phone, '0909111222');
    assert.equal(created.bhytNumber, 'DN479000111222');
    assert.match(created.patientCode, /^CR2612\d{6}$/);
  });

  it('rejects invalid new patient payload with 400 error', async () => {
    await assert.rejects(
      () =>
        patientService.createPatient({
          fullName: 'A',
          birthYear: 1800,
          gender: 'Nam',
          phone: '123',
        }),
      (err) => err.statusCode === 400
    );
  });

  it('looks up returning patient by patientCode, phone, and old ticketCode with follow-up info', async () => {
    const byCode = await patientService.lookupPatient('cr2510012280');
    assert.equal(byCode.patient.fullName, 'TRẦN VĂN TÝ');
    assert.equal(byCode.followUpAppointment.specialtyCode, 'NGOAI_TIET_NIEU');
    assert.equal(byCode.recentTickets.length, 1);

    const byPhone = await patientService.lookupPatient('0901 234 567');
    assert.equal(byPhone.patient.patientCode, 'CR2510012280');

    const byTicket = await patientService.lookupPatient('26102701443');
    assert.equal(byTicket.patient.patientCode, 'CR2510012280');
  });

  it('routes tickets normally -> Level 1 same-specialty overflow -> Level 2 fallback -> 409 when all full', async () => {
    // Ticket 1 & 2 fill Room 1 (maxCapacity = 2)
    const r1 = await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
    });
    assert.equal(r1.ticket.roomSnapshot.roomCode, 'PK-NTN-01');
    assert.equal(r1.ticket.queueNumber, 1);
    assert.equal(r1.meta.wasRerouted, false);
    assert.equal(r1.ticket.feeAmount, 105200);

    const r2 = await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'KHÁM DỊCH VỤ',
    });
    assert.equal(r2.ticket.roomSnapshot.roomCode, 'PK-NTN-01');
    assert.equal(r2.ticket.queueNumber, 2);
    assert.equal(r2.meta.wasRerouted, false);
    assert.equal(r2.ticket.feeAmount, 180000);

    // Check specialty preview now shows reroute_same_specialty
    const availabilityMid = await ticketService.getSpecialtiesWithAvailability();
    assert.equal(availabilityMid.specialties[0].routingStatus, 'reroute_same_specialty');
    assert.equal(availabilityMid.specialties[0].nextAssignedRoom.roomCode, 'PK-NTN-02');

    // Ticket 3 overflows to Room 2 in same specialty (Level 1)
    const r3 = await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
    });
    assert.equal(r3.ticket.roomSnapshot.roomCode, 'PK-NTN-02');
    assert.equal(r3.ticket.queueNumber, 1);
    assert.equal(r3.meta.wasRerouted, true);
    assert.equal(r3.meta.rerouteLevel, 'same_specialty');

    // Check specialty preview now shows reroute_fallback
    const availabilityFallback = await ticketService.getSpecialtiesWithAvailability();
    assert.equal(availabilityFallback.specialties[0].routingStatus, 'reroute_fallback');
    assert.equal(availabilityFallback.specialties[0].nextAssignedRoom.roomCode, 'PK-TC-01');

    // Ticket 4 overflows to Fallback room (Level 2) because all NGOAI_TIET_NIEU rooms are full
    const r4 = await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
    });
    assert.equal(r4.ticket.roomSnapshot.roomCode, 'PK-TC-01');
    assert.equal(r4.ticket.queueNumber, 1);
    assert.equal(r4.meta.wasRerouted, true);
    assert.equal(r4.meta.rerouteLevel, 'fallback_room');

    // Ticket 5 fails with 409 because even fallback room is full
    await assert.rejects(
      () =>
        ticketService.issueTicket({
          patientId: 'pat_ty',
          specialtyCode: 'NGOAI_TIET_NIEU',
          examType: 'BHYT (CHƯA DUYỆT)',
        }),
      (err) => err.statusCode === 409
    );
  });

  it('resets daily room queues automatically on a new Vietnam dateKey', async () => {
    await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
    });
    await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
    });

    // Advance clock to next day
    nowDate = new Date('2026-12-13T07:00:00+07:00');
    const nextDayTicket = await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
    });

    assert.equal(nextDayTicket.ticket.roomSnapshot.roomCode, 'PK-NTN-01');
    assert.equal(nextDayTicket.ticket.queueNumber, 1);
    assert.equal(nextDayTicket.meta.wasRerouted, false);
    assert.equal(nextDayTicket.ticket.dateKey, '2026-12-13');
  });

  it('issues separate tickets for multiple selected specialties in a batch and deduplicates codes', async () => {
    await SpecialtyModel.create({
      _id: 'spec_tm',
      code: 'TIM_MACH',
      name: 'Tim Mạch',
      shortDescription: 'Huyết áp, tim mạch',
      icon: 'heart',
      color: '#BE123C',
      bhytFee: 105200,
      serviceFee: 200000,
      displayOrder: 2,
      isActive: true,
    });
    await RoomModel.create({
      _id: 'room_tm_1',
      roomCode: 'PK-TM-01',
      name: 'PK TIM MẠCH 1',
      location: 'Lầu 1 - Khu phòng khám B',
      specialtyCode: 'TIM_MACH',
      maxCapacity: 2,
      priorityOrder: 1,
      isFallbackRoom: false,
      isActive: true,
    });

    const batch = await ticketService.issueTicketsBatch({
      patientId: 'pat_ty',
      specialtyCodes: ['NGOAI_TIET_NIEU', 'TIM_MACH', 'NGOAI_TIET_NIEU'],
      examType: 'KHÁM DỊCH VỤ',
    });

    assert.equal(batch.failed.length, 0);
    assert.equal(batch.tickets.length, 2);
    assert.notEqual(batch.tickets[0].ticketCode, batch.tickets[1].ticketCode);
    assert.equal(batch.tickets[0].specialtyCode, 'NGOAI_TIET_NIEU');
    assert.equal(batch.tickets[0].roomSnapshot.roomCode, 'PK-NTN-01');
    assert.equal(batch.tickets[0].feeAmount, 180000);
    assert.equal(batch.tickets[1].specialtyCode, 'TIM_MACH');
    assert.equal(batch.tickets[1].roomSnapshot.roomCode, 'PK-TM-01');
    assert.equal(batch.tickets[1].feeAmount, 200000);
  });

  it('allows follow-up within +-2 days with doctorName, followUpDate, and room on ticket', async () => {
    const lookup = await patientService.lookupPatient('CR2510012280');
    assert.equal(lookup.followUpEvaluation.status, 'ELIGIBLE');
    assert.equal(lookup.followUpEvaluation.canFollowUp, true);
    assert.equal(lookup.followUpEvaluation.diffDays, 1);

    const issued = await ticketService.issueTicket({
      patientId: 'pat_ty',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
      visitType: 'TAI_KHAM',
    });

    assert.equal(issued.ticket.visitType, 'TAI_KHAM');
    assert.equal(issued.ticket.doctorName, 'BS.CKII NGUYỄN HOÀNG MINH');
    assert.equal(issued.ticket.followUpDate, '2026-12-11');
    assert.equal(issued.ticket.roomSnapshot.name, 'PK NGOẠI TIẾT NIỆU');
  });

  it('forces fresh exam when follow-up is overdue by more than 2 days', async () => {
    const lookup = await patientService.lookupPatient('CR2511004512');
    assert.equal(lookup.followUpEvaluation.status, 'OVERDUE_RESTART');
    assert.equal(lookup.followUpEvaluation.canFollowUp, false);
    assert.equal(lookup.followUpEvaluation.requiresFreshExam, true);
    assert.equal(lookup.followUpEvaluation.diffDays, 7);

    await assert.rejects(
      () =>
        ticketService.issueTicket({
          patientId: 'pat_overdue',
          specialtyCode: 'NGOAI_TIET_NIEU',
          examType: 'BHYT (CHƯA DUYỆT)',
          visitType: 'TAI_KHAM',
        }),
      (err) => err.statusCode === 400
    );

    const fresh = await ticketService.issueTicket({
      patientId: 'pat_overdue',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'BHYT (CHƯA DUYỆT)',
      visitType: 'KHAM_MOI',
    });
    assert.equal(fresh.ticket.visitType, 'KHAM_MOI');
    assert.equal(fresh.ticket.followUpDate, '');
  });

  it('marks recovered patients as CLOSED_RECOVERED and blocks TAI_KHAM until fresh exam', async () => {
    const lookup = await patientService.lookupPatient('CR2601008899');
    assert.equal(lookup.caseStatus, 'CLOSED_RECOVERED');
    assert.equal(lookup.followUpEvaluation.status, 'CLOSED_RECOVERED');
    assert.equal(lookup.followUpEvaluation.canFollowUp, false);

    await assert.rejects(
      () =>
        ticketService.issueTicket({
          patientId: 'pat_closed',
          specialtyCode: 'NGOAI_TIET_NIEU',
          examType: 'BHYT (CHƯA DUYỆT)',
          visitType: 'TAI_KHAM',
        }),
      (err) => err.statusCode === 400
    );

    const reopened = await ticketService.issueTicket({
      patientId: 'pat_closed',
      specialtyCode: 'NGOAI_TIET_NIEU',
      examType: 'KHÁM DỊCH VỤ',
      visitType: 'KHAM_MOI',
    });
    assert.equal(reopened.ticket.visitType, 'KHAM_MOI');
  });
});
