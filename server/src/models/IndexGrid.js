import mongoose from 'mongoose'

const indexGridSchema = new mongoose.Schema(
  {
    commodity: { type: String, required: true, unique: true },
    unit: { type: String, required: true },
    multipliers: {
      swiggy: { type: Number, required: true },
      jiomart: { type: Number, required: true },
      zepto: { type: Number, required: true },
      bigbasket: { type: Number, required: true },
      local: { type: Number, required: true },
    },
    grounding: { type: String, default: '' },
    govtAnchors: {
      start: { type: Number, default: null },
      end: { type: Number, default: null },
      startVerified: { type: Boolean, default: false },
      endVerified: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
)

export const IndexGrid = mongoose.model('IndexGrid', indexGridSchema)
