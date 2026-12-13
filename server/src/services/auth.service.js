
import bcrypt from 'bcrypt'

import { User } from '../models/User.js'
import { Session } from '../models/Session.js'

import { ApiError } from '../utils/ApiError.js'

import {
  createAccessToken,
  createRefreshToken,
  hashToken,
  isRefreshToken,
  verifyAccessToken,
  SESSION_TTL_MS,
} from '../utils/tokens.js'

export function publicUser(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    createdAt: user.createdAt,
  }
}

export async function registerUser(input) {
  const existingUser = await User.exists({
    email: input.email,
  })

  if (existingUser) {
    throw ApiError.conflict(
      'An account with this email already exists',
      'EMAIL_ALREADY_EXISTS'
    )
  }

  const passwordHash = await bcrypt.hash(
    input.password,
    12
  )

  try {
    const user = await User.create({
      fullName: input.fullName,
      email: input.email,
      passwordHash,
    })

    return publicUser(user)
  } catch (error) {
    if (error.code === 11000) {
      throw ApiError.conflict(
        'An account with this email already exists',
        'EMAIL_ALREADY_EXISTS'
      )
    }

    throw error
  }
}

export async function loginUser(input) {
  const user = await User.findOne({
    email: input.email,
  }).select('+passwordHash')

  // Perform comparable password work for unknown accounts.
  if (!user) {
    await bcrypt.hash(input.password, 12)

    throw ApiError.unauthorized(
      'Invalid email or password'
    )
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user.passwordHash
  )

  if (!passwordMatches || !user.isActive) {
    throw ApiError.unauthorized(
      'Invalid email or password'
    )
  }

  const refreshToken = createRefreshToken()

  const expiresAt = new Date(
    Date.now() + SESSION_TTL_MS
  )

  const session = await Session.create({
    userId: user._id,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt,
    lastUsedAt: new Date(),
  })

  return {
    user: publicUser(user),

    accessToken: createAccessToken(
      user._id,
      session._id
    ),

    refreshToken,
    expiresAt,
  }
}

export async function refreshSession(oldToken) {
  if (!isRefreshToken(oldToken)) {
    throw ApiError.unauthorized(
      'Invalid or expired session'
    )
  }

  const newToken = createRefreshToken()
  const now = new Date()

  // Compare-and-swap rotation prevents two requests
  // from successfully rotating the same token.
  const session = await Session.findOneAndUpdate(
    {
      refreshTokenHash: hashToken(oldToken),
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        refreshTokenHash: hashToken(newToken),
        lastUsedAt: now,
      },
    },
    {
      returnDocument: 'after',
    }
  )

  if (!session) {
    throw ApiError.unauthorized(
      'Invalid or expired session'
    )
  }

  const user = await User.findById(session.userId)

  if (!user || !user.isActive) {
    await Session.updateOne(
      { _id: session._id },
      { $set: { revokedAt: now } }
    )

    throw ApiError.unauthorized(
      'Invalid or expired session'
    )
  }

  return {
    user: publicUser(user),

    accessToken: createAccessToken(
      user._id,
      session._id
    ),

    refreshToken: newToken,
    expiresAt: session.expiresAt,
  }
}

export async function logoutUser(
  refreshToken,
  accessToken
) {
  const filters = []

  if (isRefreshToken(refreshToken)) {
    filters.push({
      refreshTokenHash: hashToken(refreshToken),
    })
  }

  if (accessToken) {
    try {
      const claims = verifyAccessToken(accessToken)

      filters.push({
        _id: claims.sid,
        userId: claims.sub,
      })
    } catch {
      // An expired or invalid access token is ignored.
    }
  }

  if (filters.length > 0) {
    await Session.updateMany(
      {
        $or: filters,
        revokedAt: null,
      },
      {
        $set: { revokedAt: new Date() },
      }
    )
  }
}

export async function updateProfile(userId, input) {
  const user = await User.findOneAndUpdate(
    {
      _id: userId,
      isActive: true,
    },
    {
      $set: input,
    },
    {
      returnDocument: 'after',
      runValidators: true,
    }
  )

  if (!user) {
    throw ApiError.unauthorized()
  }

  return publicUser(user)
}
