import mongoose from 'mongoose'

const cropSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['kg', 'quintal', 'tonne'], default: 'kg' },
    price: { type: Number, required: true, min: 0 },
    location: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Available', 'Pending', 'Sold'], default: 'Available' },
  },
  { timestamps: true }
)

export const Crop = mongoose.model('Crop', cropSchema)
