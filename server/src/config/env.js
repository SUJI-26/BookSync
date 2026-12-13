import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),

  NODE_ENV: z.enum([
    'development',
    'production',
    'test',
  ]),

  CLIENT_URL: z.url({
    protocol: /^https?$/,
  }),

  MONGODB_URI: z.string().regex(
    /^mongodb(\+srv)?:\/\//
  ),

  MONGODB_DB_NAME: z.string().min(1),

  JWT_SECRET: z.string().regex(/^[a-fA-F0-9]{128}$/),
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  console.error('Invalid environment configuration:')

  for (const issue of result.error.issues) {
    console.error(`- ${issue.path.join('.')}: invalid value`)
  }

  process.exit(1)
}

export const env = Object.freeze(result.data)