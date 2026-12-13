
import express from 'express'
import request from 'supertest'
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest'

import { z } from 'zod'

vi.mock('../config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    CLIENT_URL: 'http://localhost:5173',
  },
}))

vi.mock('../config/db.js', () => ({
  isDatabaseConnected: vi.fn(),
}))

import { createApp } from '../app.js'
import { isDatabaseConnected } from '../config/db.js'

import { ApiError } from '../utils/ApiError.js'
import { ApiResponse } from '../utils/ApiResponse.js'

import { requestId } from '../middleware/requestId.js'
import { validate } from '../middleware/validate.js'
import { errorHandler } from '../middleware/errorHandler.js'

beforeEach(() => {
  vi.mocked(isDatabaseConnected).mockReturnValue(true)
})

function fixture() {
  const app = express()

  app.use(requestId)
  app.use(express.json())

  app.post(
    '/validate',
    validate({
      body: z.object({
        name: z.string().min(2),
      }).strict(),

      query: z.object({
        page: z.coerce.number().int().positive().default(1),
      }),
    }),

    (req, res) => {
      return ApiResponse.created(res, req.validated)
    }
  )

  app.get('/conflict', () => {
    throw ApiError.conflict(
      'Slot unavailable',
      'SLOT_UNAVAILABLE'
    )
  })

  app.get('/unexpected', () => {
    throw new Error('private test detail')
  })

  app.use(errorHandler)

  return app
}

describe('BookSync HTTP foundation', () => {

  it('preserves the root response', async () => {
    const res = await request(createApp())
      .get('/')
      .expect(200)

    expect(res.body.message)
      .toBe('Welcome to BookSync API')
  })

  it('returns health and request ID', async () => {
    const res = await request(createApp())
      .get('/api/v1/health')
      .expect(200)

    expect(res.body.data.status).toBe('healthy')

    expect(res.headers['x-request-id'])
      .toMatch(/^[0-9a-f-]{36}$/i)
  })

  it('returns ready when database is connected', async () => {
    const res = await request(createApp())
      .get('/api/v1/ready')
      .expect(200)

    expect(res.body.data.database).toBe('connected')
  })

  it('returns 503 when database is disconnected', async () => {
    vi.mocked(isDatabaseConnected).mockReturnValue(false)

    const res = await request(createApp())
      .get('/api/v1/ready')
      .expect(503)

    expect(res.body.success).toBe(false)

    expect(res.body.data.database).toBe('disconnected')
  })

  it('returns standardized 404', async () => {
    const res = await request(createApp())
      .get('/api/v1/unknown')
      .expect(404)

    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND')

    expect(res.body.requestId)
      .toBe(res.headers['x-request-id'])
  })

  it('rejects malformed JSON', async () => {
    const res = await request(createApp())
      .post('/api/v1/unknown')
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_JSON')
  })

  it('rejects oversized JSON', async () => {
    const res = await request(createApp())
      .post('/api/v1/unknown')
      .send({
        payload: 'a'.repeat(110000),
      })
      .expect(413)

    expect(res.body.error.code)
      .toBe('PAYLOAD_TOO_LARGE')
  })

  it('applies rate limit and exempts readiness', async () => {
    const app = createApp({
      rateLimitMax: 2,
    })

    await request(app)
      .get('/api/v1/unknown')
      .expect(404)

    await request(app)
      .get('/api/v1/unknown')
      .expect(404)

    const res = await request(app)
      .get('/api/v1/unknown')
      .expect(429)

    expect(res.body.error.code)
      .toBe('RATE_LIMIT_EXCEEDED')

    await request(app)
      .get('/api/v1/ready')
      .expect(200)
  })

  it('validates and parses body and query', async () => {
    const res = await request(fixture())
      .post('/validate?page=2')
      .send({ name: 'Suji' })
      .expect(201)

    expect(res.body.data).toEqual({
      body: { name: 'Suji' },
      query: { page: 2 },
    })
  })

  it('rejects invalid input', async () => {
    const res = await request(fixture())
      .post('/validate')
      .send({ name: '' })
      .expect(422)

    expect(res.body.error.code)
      .toBe('VALIDATION_ERROR')

    expect(res.body.error.details[0].path)
      .toBe('name')
  })

  it('preserves business conflict codes', async () => {
    const res = await request(fixture())
      .get('/conflict')
      .expect(409)

    expect(res.body.error.code)
      .toBe('SLOT_UNAVAILABLE')
  })

  it('sanitizes unexpected errors', async () => {
    const res = await request(fixture())
      .get('/unexpected')
      .expect(500)

    expect(res.body.error.message)
      .toBe('Something went wrong')

    expect(JSON.stringify(res.body))
      .not.toContain('private test detail')
  })

})
