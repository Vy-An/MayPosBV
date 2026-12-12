import { Specialty } from '../models/Specialty.js';
import { Room } from '../models/Room.js';
import { Patient } from '../models/Patient.js';
import { DailyRoomQueue } from '../models/DailyRoomQueue.js';
import { Ticket } from '../models/Ticket.js';
import { HttpError } from '../utils/httpError.js';
import { getVietnamDateKey, getVietnamYYMMDD } from '../utils/date.util.js';
import { evaluateFollowUpEligibility } from '../utils/followup.util.js';

const VALID_EXAM_TYPES = ['BHYT (CHƯA DUYỆT)', 'KHÁM DỊCH VỤ'];
const VALID_VISIT_TYPES = ['KHAM_MOI', 'TAI_KHAM'];

export function createTicketService(deps = {}) {
  const SpecialtyModel = deps.SpecialtyModel || Specialty;
  const RoomModel = deps.RoomModel || Room;
  const PatientModel = deps.PatientModel || Patient;
  const DailyRoomQueueModel = deps.DailyRoomQueueModel || DailyRoomQueue;
  const TicketModel = deps.TicketModel || Ticket;
  const clock = deps.clock || (() => new Date());

  async function tryReserveSlotInRoom(room, dateKey) {
    try {
      await DailyRoomQueueModel.updateOne(
        { roomId: room._id, dateKey },
        {
          $setOnInsert: {
            roomId: room._id,
            roomCode: room.roomCode,
            dateKey,
            currentCount: 0,
            lastTicketNumber: 0,
          },
        },
        { upsert: true }
      );
    } catch (error) {
      if (error?.code !== 11000) {
        throw error;
      }
    }

    const reserved = await DailyRoomQueueModel.findOneAndUpdate(
      {
        roomId: room._id,
        dateKey,
        currentCount: { $lt: room.maxCapacity },
      },
      {
        $inc: {
          currentCount: 1,
          lastTicketNumber: 1,
        },
      },
      { new: true }
    ).lean();

    return reserved || null;
  }

  async function generateUniqueTicketCode(dateKey, now) {
    const prefix = getVietnamYYMMDD(now);
    const existingCount = await TicketModel.countDocuments({ dateKey });
    for (let offset = 1; offset <= 200; offset += 1) {
      const seq = String(existingCount + offset).padStart(5, '0');
      const candidate = `${prefix}${seq}`;
      const dup = await TicketModel.findOne({ ticketCode: candidate }).lean();
      if (!dup) {
        return candidate;
      }
    }
    return `${prefix}${String(Date.now()).slice(-5)}`;
  }

  async function getSpecialtiesWithAvailability(customDate) {
    const now = customDate || clock();
    const dateKey = getVietnamDateKey(now);

    const [specialties, rooms, queues] = await Promise.all([
      SpecialtyModel.find({ isActive: true }).sort({ displayOrder: 1 }).lean(),
      RoomModel.find({ isActive: true }).sort({ priorityOrder: 1 }).lean(),
      DailyRoomQueueModel.find({ dateKey }).lean(),
    ]);

    const queueMap = new Map(queues.map((q) => [String(q.roomId), q]));

    const enrichRoom = (room) => {
      const queue = queueMap.get(String(room._id));
      const currentCount = queue ? queue.currentCount : 0;
      const remaining = Math.max(0, room.maxCapacity - currentCount);
      return {
        _id: room._id,
        roomCode: room.roomCode,
        name: room.name,
        location: room.location,
        doctorName: room.doctorName || 'BS. TRỰC PHÒNG KHÁM',
        specialtyCode: room.specialtyCode,
        maxCapacity: room.maxCapacity,
        priorityOrder: room.priorityOrder,
        isFallbackRoom: Boolean(room.isFallbackRoom),
        currentCount,
        remaining,
        isFull: remaining === 0,
      };
    };

    const fallbackRooms = rooms.filter((r) => r.isFallbackRoom).map(enrichRoom);
    const availableFallbackRoom = fallbackRooms.find((r) => !r.isFull) || null;

    const specialtyList = specialties.map((spec) => {
      const specRooms = rooms
        .filter((r) => !r.isFallbackRoom && r.specialtyCode === spec.code)
        .map(enrichRoom);

      const totalCapacity = specRooms.reduce((sum, r) => sum + r.maxCapacity, 0);
      const totalUsed = specRooms.reduce((sum, r) => sum + r.currentCount, 0);
      const availableSlots = specRooms.reduce((sum, r) => sum + r.remaining, 0);

      const primaryRoom = specRooms[0] || null;
      const primaryRoomFull = primaryRoom ? primaryRoom.isFull : true;

      let routingStatus = 'full';
      let nextAssignedRoom = null;

      if (primaryRoom && !primaryRoom.isFull) {
        routingStatus = 'normal';
        nextAssignedRoom = primaryRoom;
      } else {
        const overflowSameSpecialty = specRooms
          .slice(1)
          .filter((r) => !r.isFull)
          .sort((a, b) => a.currentCount - b.currentCount || a.priorityOrder - b.priorityOrder);

        if (overflowSameSpecialty.length > 0) {
          routingStatus = 'reroute_same_specialty';
          nextAssignedRoom = overflowSameSpecialty[0];
        } else if (availableFallbackRoom) {
          routingStatus = 'reroute_fallback';
          nextAssignedRoom = availableFallbackRoom;
        }
      }

      return {
        _id: spec._id,
        code: spec.code,
        name: spec.name,
        shortDescription: spec.shortDescription,
        icon: spec.icon,
        color: spec.color,
        serviceFee: spec.serviceFee,
        bhytFee: spec.bhytFee,
        displayOrder: spec.displayOrder,
        rooms: specRooms,
        totalCapacity,
        totalUsed,
        availableSlots,
        primaryRoomFull,
        routingStatus,
        nextAssignedRoom,
        hasFallbackAvailable: Boolean(availableFallbackRoom),
        fallbackRoom: availableFallbackRoom,
      };
    });

    return {
      dateKey,
      specialties: specialtyList,
      fallbackRooms,
    };
  }

  async function issueTicket(payload = {}) {
    const { patientId, specialtyCode, preferredRoomId, examType, visitType, kioskName } = payload;

    if (!patientId) {
      throw new HttpError(400, 'Thiếu thông tin bệnh nhân (patientId).');
    }
    if (!specialtyCode) {
      throw new HttpError(400, 'Vui lòng chọn chuyên khoa khám.');
    }

    const normalizedExamType = VALID_EXAM_TYPES.includes(examType) ? examType : 'KHÁM DỊCH VỤ';
    const normalizedVisitType = VALID_VISIT_TYPES.includes(visitType) ? visitType : 'KHAM_MOI';
    const normalizedSpecCode = String(specialtyCode).trim().toUpperCase();

    const [patient, specialty] = await Promise.all([
      PatientModel.findById(patientId).lean(),
      SpecialtyModel.findOne({ code: normalizedSpecCode, isActive: true }).lean(),
    ]);

    if (!patient) {
      throw new HttpError(404, 'Không tìm thấy hồ sơ bệnh nhân để cấp số thứ tự.');
    }
    if (!specialty) {
      throw new HttpError(404, 'Chuyên khoa không tồn tại hoặc tạm ngưng nhận bệnh.');
    }

    const now = clock();
    const dateKey = getVietnamDateKey(now);

    if (normalizedVisitType === 'TAI_KHAM') {
      const evalResult = evaluateFollowUpEligibility(patient, dateKey);
      if (!evalResult.canFollowUp) {
        throw new HttpError(400, evalResult.message);
      }
    }

    const sameSpecialtyRooms = await RoomModel.find({
      specialtyCode: specialty.code,
      isFallbackRoom: false,
      isActive: true,
    })
      .sort({ priorityOrder: 1 })
      .lean();

    if (preferredRoomId) {
      const preferredIdx = sameSpecialtyRooms.findIndex(
        (r) => String(r._id) === String(preferredRoomId)
      );
      if (preferredIdx > 0) {
        const [picked] = sameSpecialtyRooms.splice(preferredIdx, 1);
        sameSpecialtyRooms.unshift(picked);
      }
    } else if (
      normalizedVisitType === 'TAI_KHAM' &&
      patient.followUpAppointment?.roomCode
    ) {
      const apptRoomIdx = sameSpecialtyRooms.findIndex(
        (r) => r.roomCode === patient.followUpAppointment.roomCode
      );
      if (apptRoomIdx > 0) {
        const [picked] = sameSpecialtyRooms.splice(apptRoomIdx, 1);
        sameSpecialtyRooms.unshift(picked);
      }
    }

    const primaryRoom = sameSpecialtyRooms[0] || null;
    let assignedRoom = null;
    let reservedQueue = null;
    let wasRerouted = false;
    let rerouteLevel = 'none';
    let requestedRoomName = primaryRoom ? primaryRoom.name : specialty.name;
    let rerouteReason = '';

    // 1) Try primary room first
    if (primaryRoom) {
      const primaryReserved = await tryReserveSlotInRoom(primaryRoom, dateKey);
      if (primaryReserved) {
        assignedRoom = primaryRoom;
        reservedQueue = primaryReserved;
      }
    }

    // 2) Level 1 Overflow: another room in the same specialty (least-loaded first)
    if (!assignedRoom && sameSpecialtyRooms.length > 1) {
      const remainingCandidates = sameSpecialtyRooms.slice(1);
      const todayQueues = await DailyRoomQueueModel.find({ dateKey }).lean();
      const countByRoomId = new Map(todayQueues.map((q) => [String(q.roomId), q.currentCount]));

      remainingCandidates.sort((a, b) => {
        const loadA = countByRoomId.get(String(a._id)) || 0;
        const loadB = countByRoomId.get(String(b._id)) || 0;
        return loadA - loadB || a.priorityOrder - b.priorityOrder;
      });

      for (const candidate of remainingCandidates) {
        const reserved = await tryReserveSlotInRoom(candidate, dateKey);
        if (reserved) {
          assignedRoom = candidate;
          reservedQueue = reserved;
          wasRerouted = true;
          rerouteLevel = 'same_specialty';
          rerouteReason = `Phòng ${primaryRoom.name} đã đủ lượt hôm nay (${primaryRoom.maxCapacity}/${primaryRoom.maxCapacity}). Hệ thống đã tự động chuyển cô/chú sang ${candidate.name} (${candidate.location}).`;
          break;
        }
      }
    }

    // 3) Level 2 Overflow: fallback / general overflow clinic room
    if (!assignedRoom) {
      const fallbackRooms = await RoomModel.find({
        isFallbackRoom: true,
        isActive: true,
      })
        .sort({ priorityOrder: 1 })
        .lean();

      for (const fallback of fallbackRooms) {
        const reserved = await tryReserveSlotInRoom(fallback, dateKey);
        if (reserved) {
          assignedRoom = fallback;
          reservedQueue = reserved;
          wasRerouted = true;
          rerouteLevel = 'fallback_room';
          rerouteReason = `Tất cả các phòng khoa ${specialty.name} đã đủ lượt trong ngày. Hệ thống đã tự động chuyển cô/chú sang ${fallback.name} (${fallback.location}).`;
          break;
        }
      }
    }

    if (!assignedRoom || !reservedQueue) {
      throw new HttpError(
        409,
        `Hiện tại tất cả phòng khám khoa ${specialty.name} và phòng khám tăng cường đều đã hết lượt hôm nay. Vui lòng chọn chuyên khoa khác hoặc liên hệ quầy hướng dẫn.`
      );
    }

    const ticketCode = await generateUniqueTicketCode(dateKey, now);
    const feeAmount =
      normalizedExamType === 'BHYT (CHƯA DUYỆT)' ? specialty.bhytFee : specialty.serviceFee;

    const assignedDoctorName =
      normalizedVisitType === 'TAI_KHAM' && !wasRerouted && patient.followUpAppointment?.doctorName
        ? patient.followUpAppointment.doctorName
        : assignedRoom.doctorName || 'BS. TRỰC PHÒNG KHÁM';

    const followUpDate =
      normalizedVisitType === 'TAI_KHAM'
        ? patient.followUpAppointment?.scheduledDate || dateKey
        : '';

    const createdTicket = await TicketModel.create({
      ticketCode,
      dateKey,
      issuedAt: now,
      queueNumber: reservedQueue.lastTicketNumber,
      examType: normalizedExamType,
      visitType: normalizedVisitType,
      doctorName: assignedDoctorName,
      followUpDate,
      feeAmount,
      specialtyCode: specialty.code,
      specialtyName: specialty.name,
      patientId: patient._id,
      patientSnapshot: {
        patientCode: patient.patientCode,
        fullName: patient.fullName,
        birthYear: patient.birthYear,
        gender: patient.gender,
        bhytNumber: patient.bhytNumber || '',
      },
      roomId: assignedRoom._id,
      roomSnapshot: {
        roomCode: assignedRoom.roomCode,
        name: assignedRoom.name,
        location: assignedRoom.location,
      },
      wasRerouted,
      rerouteLevel,
      requestedRoomName: wasRerouted ? requestedRoomName : '',
      rerouteReason,
      kioskName: kioskName || process.env.KIOSK_NAME || 'KIOSK NHẬN BỆNH ƯU TIÊN 1',
    });

    const patientUpdate = { lastSpecialtyCode: specialty.code };
    if (normalizedVisitType === 'KHAM_MOI') {
      patientUpdate.caseStatus = 'NEW_VISIT';
      patientUpdate.closedAt = null;
      patientUpdate.closedNote = '';
      patientUpdate.followUpAppointment = null;
    }

    await PatientModel.updateOne({ _id: patient._id }, { $set: patientUpdate });

    const ticketObj =
      typeof createdTicket.toObject === 'function' ? createdTicket.toObject() : createdTicket;

    return {
      ticket: ticketObj,
      meta: {
        wasRerouted,
        rerouteLevel,
        requestedRoomName: wasRerouted ? requestedRoomName : '',
        rerouteReason,
      },
    };
  }

  async function issueTicketsBatch(payload = {}) {
    const { patientId, specialtyCodes, examType, visitType, kioskName } = payload;

    if (!patientId) {
      throw new HttpError(400, 'Thiếu thông tin bệnh nhân (patientId).');
    }
    if (!Array.isArray(specialtyCodes) || specialtyCodes.length === 0) {
      throw new HttpError(400, 'Vui lòng chọn ít nhất một chuyên khoa khám.');
    }

    const uniqueCodes = [
      ...new Set(
        specialtyCodes
          .map((code) => String(code || '').trim().toUpperCase())
          .filter(Boolean)
      ),
    ];

    if (uniqueCodes.length === 0) {
      throw new HttpError(400, 'Vui lòng chọn ít nhất một chuyên khoa khám hợp lệ.');
    }

    const patient = await PatientModel.findById(patientId).lean();
    const followUpSpecCode = patient?.followUpAppointment?.specialtyCode || '';

    const tickets = [];
    const metas = [];
    const failed = [];
    let firstError = null;

    for (const code of uniqueCodes) {
      const effectiveVisitType =
        visitType === 'TAI_KHAM' && (!followUpSpecCode || followUpSpecCode === code)
          ? 'TAI_KHAM'
          : 'KHAM_MOI';
      try {
        const { ticket, meta } = await issueTicket({
          patientId,
          specialtyCode: code,
          examType,
          visitType: effectiveVisitType,
          kioskName,
        });
        tickets.push(ticket);
        metas.push(meta);
      } catch (err) {
        if (!firstError) {
          firstError = err;
        }
        failed.push({
          specialtyCode: code,
          message: err?.message || 'Không thể cấp số thứ tự cho chuyên khoa này.',
        });
      }
    }

    if (tickets.length === 0) {
      throw firstError || new HttpError(409, 'Không thể cấp phiếu khám cho các chuyên khoa đã chọn.');
    }

    return {
      tickets,
      metas,
      failed,
    };
  }

  async function getTicketByCode(ticketCode) {
    const normalized = String(ticketCode || '').trim().toUpperCase();
    if (!normalized) {
      throw new HttpError(400, 'Thiếu mã phiếu khám.');
    }

    const ticket = await TicketModel.findOne({ ticketCode: normalized }).lean();
    if (!ticket) {
      throw new HttpError(404, 'Không tìm thấy phiếu số thứ tự này.');
    }
    return ticket;
  }

  return {
    getSpecialtiesWithAvailability,
    issueTicket,
    issueTicketsBatch,
    getTicketByCode,
    tryReserveSlotInRoom,
  };
}

const defaultTicketService = createTicketService();
export const getSpecialtiesWithAvailability = defaultTicketService.getSpecialtiesWithAvailability;
export const issueTicket = defaultTicketService.issueTicket;
export const issueTicketsBatch = defaultTicketService.issueTicketsBatch;
export const getTicketByCode = defaultTicketService.getTicketByCode;
