
import mongoose from 'mongoose'
import { env } from './env.js'

mongoose.set('bufferCommands', false)

export async function connectDB() {
  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  })

  console.log('MongoDB connected successfully')
  console.log(`Database: ${mongoose.connection.name}`)
}

export async function disconnectDB() {
  await mongoose.disconnect()
  console.log('MongoDB disconnected')
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1
}
