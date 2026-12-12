import mongoose from 'mongoose';

const dailyRoomQueueSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    roomCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    dateKey: {
      type: String,
      required: true,
      trim: true,
    },
    currentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastTicketNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

dailyRoomQueueSchema.index({ roomId: 1, dateKey: 1 }, { unique: true });

export const DailyRoomQueue = mongoose.model('DailyRoomQueue', dailyRoomQueueSchema);
