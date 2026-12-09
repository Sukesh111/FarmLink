import mongoose from 'mongoose'

const dashboardMetaSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    windowStart: { type: String, required: true },
    windowEnd: { type: String, required: true },
    windowDays: { type: Number, required: true },
    generatedAt: { type: String, required: true },
    generatedAtIso: { type: Date, required: true },
    anchorsVerified: { type: Boolean, default: true },
    anchorDates: [{ type: String }],
    commodityCount: { type: Number, default: 0 },
    sourceCount: { type: Number, default: 0 },
    dailyPriceCount: { type: Number, default: 0 },
    title: { type: String, default: 'Commodity Price Trend – 25 Days' },
    subtitle: { type: String, default: '' },
    disclaimer: { type: String, default: '' },
    generatedNote: { type: String, default: '' },
    methodologyNotes: { type: [String], default: [] },
    confidence: { type: mongoose.Schema.Types.Mixed, default: {} },
    knownDistortions: { type: [String], default: [] },
    sourceSnapshots: { type: mongoose.Schema.Types.Mixed, default: [] },
    seededAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

export const DashboardMeta = mongoose.model('DashboardMeta', dashboardMetaSchema)
