import dotenv from 'dotenv'

// .env wins over inherited shell variables (some terminals export PORT=0).
dotenv.config({ override: true })

const bool = (v, fallback = false) => {
  if (v === undefined || v === '') return fallback
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase())
}

export const config = {
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || '',
  // Local-only fallback so the API can run without a MongoDB install.
  // Data lives in memory and is seeded on start. Never use in production.
  useMemoryMongo: bool(process.env.USE_MEMORY_MONGO, !process.env.MONGODB_URI),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  nim: {
    apiKey: process.env.NVIDIA_NIM_API_KEY || '',
    baseUrl: process.env.NVIDIA_NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1',
    model: process.env.NVIDIA_NIM_MODEL || 'moonshotai/kimi-k3.1-pro',
    temperature: Number(process.env.NVIDIA_NIM_TEMPERATURE || 0.4),
    maxTokens: Number(process.env.NVIDIA_NIM_MAX_TOKENS || 600),
    timeoutMs: Number(process.env.NVIDIA_NIM_TIMEOUT_MS || 45000),
    // Tried in order when the main model is overloaded or too slow.
    fallbackModels: (process.env.NVIDIA_NIM_FALLBACK_MODELS ||
      'nvidia/nemotron-3-ultra-550b-a55b,mistralai/mistral-large-4-1t-a52b')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  },

  // Secret used to sign login tokens. Set AUTH_SECRET in production.
  authSecret: process.env.AUTH_SECRET || 'farmlink-dev-secret-change-me',

  // Google sign-in. Leave empty to hide the Google button.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',

  // Optional. Only needed if you later proxy Google Cloud Translation.
  // The website translator widget itself needs no key.
  googleTranslateApiKey: process.env.GOOGLE_TRANSLATE_API_KEY || '',

  chat: {
    historyLimit: Number(process.env.CHAT_HISTORY_LIMIT || 12),
    rateWindowMs: Number(process.env.CHAT_RATE_WINDOW_MS || 60000),
    rateMax: Number(process.env.CHAT_RATE_MAX || 15),
  },

  seedFile: process.env.SEED_FILE || '',
}
