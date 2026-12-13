
import request from 'supertest'
import bcrypt from 'bcrypt'

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
} from 'vitest'

vi.mock('../config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    CLIENT_URL: 'http://localhost:5173',
    JWT_SECRET: 'a'.repeat(128),
  },
}))

vi.mock('../config/db.js', () => ({
  isDatabaseConnected: vi.fn(() => true),
}))

vi.mock('../models/User.js', () => ({
  User: {
    exists: vi.fn(),
    create: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}))

vi.mock('../models/Session.js', () => ({
  Session: {
    create: vi.fn(),
    exists: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
    updateMany: vi.fn(),
  },
}))

import { createApp } from '../app.js'
import { User } from '../models/User.js'
import { Session } from '../models/Session.js'

import { hashToken } from '../utils/tokens.js'

const ORIGIN = 'http://localhost:5173'
const PASSWORD = 'DemoPassword123!'

const user = {
  _id: '507f1f77bcf86cd799439011',
  fullName: 'Demo User',
  email: 'demo@example.com',
  phone: '',
  isActive: true,
}

const session = {
  _id: '507f1f77bcf86cd799439012',
  userId: user._id,
  expiresAt: new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  ),
}

beforeAll(async () => {
  user.passwordHash = await bcrypt.hash(
    PASSWORD,
    4
  )
})

beforeEach(() => {
  vi.resetAllMocks()

  User.exists.mockResolvedValue(null)

  User.create.mockResolvedValue(user)

  User.findOne.mockReturnValue({
    select: vi.fn().mockResolvedValue(user),
  })

  User.findById.mockResolvedValue(user)

  User.findOneAndUpdate.mockResolvedValue({
    ...user,
    fullName: 'Updated User',
  })

  Session.create.mockResolvedValue(session)

  Session.exists.mockResolvedValue({
    _id: session._id,
  })

  Session.findOneAndUpdate.mockResolvedValue(
    session
  )

  Session.updateMany.mockResolvedValue({
    modifiedCount: 1,
  })
})

function login(client, password = PASSWORD) {
  return client
    .post('/api/v1/auth/login')
    .set('Origin', ORIGIN)
    .send({
      email: user.email,
      password,
    })
}

describe('BookSync authentication', () => {
  it('registers a user with a hashed password', async () => {
    const res = await request(createApp())
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        fullName: user.fullName,
        email: user.email,
        password: PASSWORD,
      })
      .expect(201)

    const savedUser = User.create.mock.calls[0][0]

    expect(savedUser.passwordHash)
      .not.toBe(PASSWORD)

    expect(
      await bcrypt.compare(
        PASSWORD,
        savedUser.passwordHash
      )
    ).toBe(true)

    expect(res.body.data.user)
      .not.toHaveProperty('passwordHash')
  }, 20000)

  it('rejects unauthorized registration fields', async () => {
    await request(createApp())
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        fullName: user.fullName,
        email: user.email,
        password: PASSWORD,
        role: 'BUSINESS_ADMIN',
      })
      .expect(422)

    expect(User.create).not.toHaveBeenCalled()
  })

  it('rejects an untrusted request origin', async () => {
    await request(createApp())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://untrusted.example')
      .send({
        email: user.email,
        password: PASSWORD,
      })
      .expect(403)
  })

  it('logs in and accesses a protected endpoint', async () => {
    const agent = request.agent(createApp())

    const res = await login(agent).expect(200)

    const cookies = res.headers['set-cookie']

    expect(cookies.join(';')).toContain('HttpOnly')
    expect(cookies.join(';')).toContain('SameSite=Lax')

    expect(res.body.data)
      .not.toHaveProperty('accessToken')

    const profile = await agent
      .get('/api/v1/auth/me')
      .expect(200)

    expect(profile.body.data.user.email)
      .toBe(user.email)
  })

  it('rejects an incorrect password', async () => {
    await login(
      request(createApp()),
      'WrongPassword'
    ).expect(401)

    expect(Session.create)
      .not.toHaveBeenCalled()
  })

  it('rejects unauthenticated access', async () => {
    await request(createApp())
      .get('/api/v1/auth/me')
      .expect(401)
  })

  it('rotates refresh tokens and rejects reuse', async () => {
    const app = createApp()

    const agent = request.agent(app)

    const loggedIn = await login(agent)
      .expect(200)

    const oldCookie = loggedIn.headers[
      'set-cookie'
    ].find(cookie =>
      cookie.startsWith('booksync_refresh=')
    ).split(';')[0]

    const oldToken = oldCookie.split('=')[1]

    const refreshed = await agent
      .post('/api/v1/auth/refresh')
      .set('Origin', ORIGIN)
      .expect(200)

    const newCookie = refreshed.headers[
      'set-cookie'
    ].find(cookie =>
      cookie.startsWith('booksync_refresh=')
    ).split(';')[0]

    expect(newCookie).not.toBe(oldCookie)

    expect(
      Session.findOneAndUpdate.mock.calls[0][0]
        .refreshTokenHash
    ).toBe(hashToken(oldToken))

    Session.findOneAndUpdate
      .mockResolvedValueOnce(null)

    await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', oldCookie)
      .expect(401)
  })

  it('revokes the session during logout', async () => {
    const app = createApp()

    const agent = request.agent(app)

    const loggedIn = await login(agent)
      .expect(200)

    const accessCookie = loggedIn.headers[
      'set-cookie'
    ].find(cookie =>
      cookie.startsWith('booksync_access=')
    ).split(';')[0]

    await agent
      .post('/api/v1/auth/logout')
      .set('Origin', ORIGIN)
      .expect(200)

    expect(Session.updateMany)
      .toHaveBeenCalled()

    Session.exists.mockResolvedValue(null)

    await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', accessCookie)
      .expect(401)
  })

  it('updates the authenticated user profile', async () => {
    const agent = request.agent(createApp())

    await login(agent).expect(200)

    const res = await agent
      .patch('/api/v1/users/me')
      .set('Origin', ORIGIN)
      .send({
        fullName: 'Updated User',
      })
      .expect(200)

    expect(res.body.data.user.fullName)
      .toBe('Updated User')

    expect(User.findOneAndUpdate.mock.calls[0][0]._id)
      .toBe(user._id)
  })
})
