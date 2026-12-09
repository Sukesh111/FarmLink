import mongoose from 'mongoose'

const dailyPriceSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // YYYY-MM-DD
    commodityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Commodity', required: true },
    commodity: { type: String, required: true },
    unit: { type: String, required: true },
    sourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Source', required: true },
    sourceKey: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    isModelled: { type: Boolean, default: true },
  },
  { timestamps: true }
)

// One price per commodity, source and date. Makes the seed idempotent.
dailyPriceSchema.index({ commodity: 1, sourceKey: 1, date: 1 }, { unique: true })
dailyPriceSchema.index({ date: 1 })
dailyPriceSchema.index({ commodity: 1, date: 1 })

export const DailyPrice = mongoose.model('DailyPrice', dailyPriceSchema)
