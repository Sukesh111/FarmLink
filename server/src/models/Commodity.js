import mongoose from 'mongoose'

const commoditySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    unit: { type: String, required: true, enum: ['kg', 'litre'] },
    category: { type: String, default: 'other' },
    sortOrder: { type: Number, default: 0 },
    anchors: {
      start: { type: Number, default: null }, // 26 Aug 2026 Govt value
      end: { type: Number, default: null }, // 19 Sep 2026 Govt value (verified)
      startVerified: { type: Boolean, default: false },
      endVerified: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
)

export const Commodity = mongoose.model('Commodity', commoditySchema)
