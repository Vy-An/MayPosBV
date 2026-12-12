import mongoose from 'mongoose';

const specialtySchema = new mongoose.Schema(
  {
    code: {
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
    shortDescription: {
      type: String,
      default: '',
      trim: true,
    },
    icon: {
      type: String,
      default: 'stethoscope',
      trim: true,
    },
    color: {
      type: String,
      default: '#0F766E',
      trim: true,
    },
    serviceFee: {
      type: Number,
      required: true,
      min: 0,
    },
    bhytFee: {
      type: Number,
      required: true,
      min: 0,
    },
    displayOrder: {
      type: Number,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Specialty = mongoose.model('Specialty', specialtySchema);
