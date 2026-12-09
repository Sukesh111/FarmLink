import mongoose from 'mongoose'

const chatMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
)

const chatSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    language: { type: String, default: 'kn' },
    messages: { type: [chatMessageSchema], default: [] },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

chatSessionSchema.index({ lastActiveAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 })

export const ChatSession = mongoose.model('ChatSession', chatSessionSchema)
