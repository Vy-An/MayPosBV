export type Gender = 'Nam' | 'Nữ';
export type ExamType = 'BHYT (CHƯA DUYỆT)' | 'KHÁM DỊCH VỤ';
export type VisitType = 'KHAM_MOI' | 'TAI_KHAM';
export type CaseStatus = 'NEW_VISIT' | 'OPEN_FOLLOW_UP' | 'CLOSED_RECOVERED';
export type FollowUpEvalStatus =
  | 'ELIGIBLE'
  | 'OVERDUE_RESTART'
  | 'TOO_EARLY'
  | 'CLOSED_RECOVERED'
  | 'NO_APPOINTMENT';
export type RerouteLevel = 'none' | 'same_specialty' | 'fallback_room';
export type RoutingStatus = 'normal' | 'reroute_same_specialty' | 'reroute_fallback' | 'full';

export interface FollowUpAppointment {
  specialtyCode: string;
  specialtyName: string;
  scheduledDate: string;
  doctorName?: string;
  roomCode?: string;
  roomName?: string;
  roomLocation?: string;
  doctorNote: string;
}

export interface FollowUpEvaluation {
  status: FollowUpEvalStatus;
  canFollowUp: boolean;
  requiresFreshExam: boolean;
  diffDays: number | null;
  windowDays: number;
  message: string;
}

export interface Patient {
  _id: string;
  patientCode: string;
  fullName: string;
  birthYear: number;
  gender: Gender;
  phone: string;
  bhytNumber: string;
  lastSpecialtyCode?: string;
  caseStatus?: CaseStatus;
  closedAt?: string | null;
  closedNote?: string;
  followUpAppointment?: FollowUpAppointment | null;
}

export interface CreatePatientPayload {
  fullName: string;
  birthYear: number;
  gender: Gender;
  phone: string;
  bhytNumber?: string;
}

export interface RoomAvailability {
  _id: string;
  roomCode: string;
  name: string;
  location: string;
  doctorName?: string;
  specialtyCode: string;
  maxCapacity: number;
  priorityOrder: number;
  isFallbackRoom: boolean;
  currentCount: number;
  remaining: number;
  isFull: boolean;
}

export interface SpecialtyAvailability {
  _id: string;
  code: string;
  name: string;
  shortDescription: string;
  icon: string;
  color: string;
  serviceFee: number;
  bhytFee: number;
  displayOrder: number;
  rooms: RoomAvailability[];
  totalCapacity: number;
  totalUsed: number;
  availableSlots: number;
  primaryRoomFull: boolean;
  routingStatus: RoutingStatus;
  nextAssignedRoom: RoomAvailability | null;
  hasFallbackAvailable: boolean;
  fallbackRoom: RoomAvailability | null;
}

export interface SpecialtiesResponseData {
  dateKey: string;
  specialties: SpecialtyAvailability[];
  fallbackRooms: RoomAvailability[];
}

export interface Ticket {
  _id?: string;
  ticketCode: string;
  dateKey: string;
  issuedAt: string;
  queueNumber: number;
  examType: ExamType;
  visitType?: VisitType;
  doctorName?: string;
  followUpDate?: string;
  feeAmount: number;
  specialtyCode: string;
  specialtyName: string;
  patientId: string;
  patientSnapshot: {
    patientCode: string;
    fullName: string;
    birthYear: number;
    gender: Gender;
    bhytNumber: string;
  };
  roomId: string;
  roomSnapshot: {
    roomCode: string;
    name: string;
    location: string;
  };
  wasRerouted: boolean;
  rerouteLevel: RerouteLevel;
  requestedRoomName: string;
  rerouteReason: string;
  kioskName: string;
}

export interface RerouteMeta {
  wasRerouted: boolean;
  rerouteLevel: RerouteLevel;
  requestedRoomName: string;
  rerouteReason: string;
}

export interface PatientLookupResult {
  patient: Patient;
  caseStatus: CaseStatus;
  closedNote: string;
  followUpAppointment: FollowUpAppointment | null;
  followUpEvaluation: FollowUpEvaluation;
  recentTickets: Ticket[];
}

export interface IssueTicketPayload {
  patientId: string;
  specialtyCode: string;
  preferredRoomId?: string;
  examType: ExamType;
  visitType?: VisitType;
}

export interface IssueBatchTicketsPayload {
  patientId: string;
  specialtyCodes: string[];
  examType: ExamType;
  visitType?: VisitType;
}

export interface BatchTicketFailure {
  specialtyCode: string;
  message: string;
}

export interface BatchTicketsResponseData {
  tickets: Ticket[];
  failed: BatchTicketFailure[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: RerouteMeta;
}
