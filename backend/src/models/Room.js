import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    doctorName: {
      type: String,
      default: 'BS. TRỰC PHÒNG KHÁM',
      trim: true,
    },
    specialtyCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    maxCapacity: {
      type: Number,
      required: true,
      min: 1,
    },
    priorityOrder: {
      type: Number,
      default: 1,
      min: 1,
    },
    isFallbackRoom: {
      type: Boolean,
      default: false,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Room = mongoose.model('Room', roomSchema);
