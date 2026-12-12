import mongoose from 'mongoose';

const followUpAppointmentSchema = new mongoose.Schema(
  {
    specialtyCode: { type: String, uppercase: true, trim: true, default: '' },
    specialtyName: { type: String, trim: true, default: '' },
    scheduledDate: { type: String, trim: true, default: '' }, // YYYY-MM-DD
    doctorName: { type: String, trim: true, default: '' },
    roomCode: { type: String, uppercase: true, trim: true, default: '' },
    roomName: { type: String, trim: true, default: '' },
    roomLocation: { type: String, trim: true, default: '' },
    doctorNote: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const patientSchema = new mongoose.Schema(
  {
    patientCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    birthYear: {
      type: Number,
      required: true,
      min: 1900,
    },
    gender: {
      type: String,
      required: true,
      enum: ['Nam', 'Nữ'],
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    bhytNumber: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
    },
    lastSpecialtyCode: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
    },
    caseStatus: {
      type: String,
      enum: ['NEW_VISIT', 'OPEN_FOLLOW_UP', 'CLOSED_RECOVERED'],
      default: 'NEW_VISIT',
    },
    closedAt: {
      type: Date,
      default: null,
    },
    closedNote: {
      type: String,
      default: '',
      trim: true,
    },
    followUpAppointment: {
      type: followUpAppointmentSchema,
      default: null,
    },
  },
  { timestamps: true }
);

export const Patient = mongoose.model('Patient', patientSchema);
