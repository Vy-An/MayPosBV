import mongoose from 'mongoose';

const ticketSchema = new mongoose.Schema(
  {
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    dateKey: {
      type: String,
      required: true,
      index: true,
    },
    issuedAt: {
      type: Date,
      default: () => new Date(),
    },
    queueNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    examType: {
      type: String,
      required: true,
      enum: ['BHYT (CHƯA DUYỆT)', 'KHÁM DỊCH VỤ'],
    },
    visitType: {
      type: String,
      enum: ['KHAM_MOI', 'TAI_KHAM'],
      default: 'KHAM_MOI',
    },
    doctorName: {
      type: String,
      default: '',
      trim: true,
    },
    followUpDate: {
      type: String,
      default: '',
      trim: true,
    },
    feeAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    specialtyCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    specialtyName: {
      type: String,
      required: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    patientSnapshot: {
      patientCode: { type: String, required: true },
      fullName: { type: String, required: true },
      birthYear: { type: Number, required: true },
      gender: { type: String, required: true },
      bhytNumber: { type: String, default: '' },
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    roomSnapshot: {
      roomCode: { type: String, required: true },
      name: { type: String, required: true },
      location: { type: String, required: true },
    },
    wasRerouted: {
      type: Boolean,
      default: false,
    },
    rerouteLevel: {
      type: String,
      enum: ['none', 'same_specialty', 'fallback_room'],
      default: 'none',
    },
    requestedRoomName: {
      type: String,
      default: '',
    },
    rerouteReason: {
      type: String,
      default: '',
    },
    kioskName: {
      type: String,
      default: 'KIOSK NHẬN BỆNH ƯU TIÊN 1',
    },
  },
  { timestamps: true }
);

export const Ticket = mongoose.model('Ticket', ticketSchema);
