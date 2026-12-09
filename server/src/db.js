import mongoose from 'mongoose'
import { config } from './config.js'

let memoryServer = null

export async function connect(uri = config.mongoUri) {
  if (uri) {
    await mongoose.connect(uri)
    return { uri, memory: false }
  }

  if (!config.useMemoryMongo) {
    throw new Error('MONGODB_URI is not set and USE_MEMORY_MONGO is off.')
  }

  // Fallback for machines without MongoDB installed.
  const { MongoMemoryServer } = await import('mongodb-memory-server')
  memoryServer = await MongoMemoryServer.create()
  const memoryUri = memoryServer.getUri('farmlink')
  await mongoose.connect(memoryUri)
  return { uri: memoryUri, memory: true }
}

export async function disconnect() {
  await mongoose.disconnect()
  if (memoryServer) {
    await memoryServer.stop()
    memoryServer = null
  }
}

export function isConnected() {
  return mongoose.connection.readyState === 1
}
