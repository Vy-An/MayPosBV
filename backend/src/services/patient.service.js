import { Patient } from '../models/Patient.js';
import { Ticket } from '../models/Ticket.js';
import { HttpError } from '../utils/httpError.js';
import {
  getVietnamCurrentYear,
  getVietnamDateKey,
  getVietnamYYMM,
} from '../utils/date.util.js';
import { evaluateFollowUpEligibility } from '../utils/followup.util.js';

export function createPatientService(deps = {}) {
  const PatientModel = deps.PatientModel || Patient;
  const TicketModel = deps.TicketModel || Ticket;
  const clock = deps.clock || (() => new Date());

  async function generateUniquePatientCode() {
    const prefix = `CR${getVietnamYYMM(clock())}`;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const randomSix = String(Math.floor(100000 + Math.random() * 900000));
      const candidate = `${prefix}${randomSix}`;
      const existing = await PatientModel.findOne({ patientCode: candidate }).lean();
      if (!existing) {
        return candidate;
      }
    }
    throw new HttpError(500, 'Không thể khởi tạo mã bệnh nhân mới. Vui lòng thử lại.');
  }

  async function createPatient(payload = {}) {
    const fullName = String(payload.fullName || '').trim().replace(/\s+/g, ' ').toUpperCase();
    const birthYear = Number(payload.birthYear);
    const gender = String(payload.gender || '').trim();
    const phone = String(payload.phone || '').replace(/\D/g, '');
    const bhytNumber = String(payload.bhytNumber || '').trim().toUpperCase();
    const currentYear = getVietnamCurrentYear(clock());

    if (fullName.length < 2) {
      throw new HttpError(400, 'Vui lòng nhập đầy đủ họ và tên bệnh nhân (tối thiểu 2 ký tự).');
    }
    if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > currentYear) {
      throw new HttpError(400, `Năm sinh không hợp lệ (từ 1900 đến ${currentYear}).`);
    }
    if (!['Nam', 'Nữ'].includes(gender)) {
      throw new HttpError(400, 'Vui lòng chọn giới tính (Nam hoặc Nữ).');
    }
    if (phone.length < 9 || phone.length > 11) {
      throw new HttpError(400, 'Số điện thoại không hợp lệ (cần từ 9 đến 11 chữ số).');
    }

    const patientCode = await generateUniquePatientCode();

    const created = await PatientModel.create({
      patientCode,
      fullName,
      birthYear,
      gender,
      phone,
      bhytNumber,
      lastSpecialtyCode: '',
      caseStatus: 'NEW_VISIT',
      closedAt: null,
      closedNote: '',
      followUpAppointment: null,
    });

    return typeof created.toObject === 'function' ? created.toObject() : created;
  }

  async function lookupPatient(rawQuery) {
    const query = String(rawQuery || '').trim();
    if (!query) {
      throw new HttpError(400, 'Vui lòng nhập Mã bệnh nhân, Số điện thoại hoặc Mã phiếu cũ.');
    }

    const upper = query.toUpperCase().replace(/\s+/g, '');
    const digits = query.replace(/\D/g, '');

    let patient = await PatientModel.findOne({ patientCode: upper }).lean();

    if (!patient && digits.length >= 9 && digits.length <= 11) {
      patient = await PatientModel.findOne({ phone: digits }).lean();
    }

    if (!patient) {
      const ticketQuery = digits.length >= 6 ? { $or: [{ ticketCode: upper }, { ticketCode: digits }] } : { ticketCode: upper };
      const matchedTicket = await TicketModel.findOne(ticketQuery).lean();
      if (matchedTicket) {
        if (matchedTicket.patientId) {
          patient = await PatientModel.findById(matchedTicket.patientId).lean();
        }
        if (!patient && matchedTicket.patientSnapshot?.patientCode) {
          patient = await PatientModel.findOne({
            patientCode: matchedTicket.patientSnapshot.patientCode,
          }).lean();
        }
      }
    }

    if (!patient) {
      throw new HttpError(
        404,
        'Không tìm thấy hồ sơ bệnh nhân. Cô/chú vui lòng kiểm tra lại Mã BN, Số điện thoại hoặc chọn "Bệnh nhân mới".'
      );
    }

    const recentTickets = await TicketModel.find({ patientId: patient._id })
      .sort({ issuedAt: -1 })
      .limit(5)
      .lean();

    const todayDateKey = getVietnamDateKey(clock());
    const followUpEvaluation = evaluateFollowUpEligibility(patient, todayDateKey);

    return {
      patient,
      caseStatus: patient.caseStatus || 'NEW_VISIT',
      closedNote: patient.closedNote || '',
      followUpAppointment: patient.followUpAppointment || null,
      followUpEvaluation,
      recentTickets,
    };
  }

  return {
    createPatient,
    lookupPatient,
  };
}

const defaultPatientService = createPatientService();
export const createPatient = defaultPatientService.createPatient;
export const lookupPatient = defaultPatientService.lookupPatient;
