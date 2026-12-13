
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import {
  localDateKey,
  localDateTime,
  addDays,
  getDayOfWeek,
} from '../src/utils/scheduling.js'

// ==========================================
// CONFIGURATION
// ==========================================

const BASE = 'http://localhost:5000/api/v1'
const ORIGIN = 'http://localhost:5173'

const suffix = randomUUID().slice(0, 8)

// ==========================================
// API CLIENT
// ==========================================

async function api(
  path,
  {
    method = 'GET',
    body,
    cookie,
    key,
  } = {}
) {
  const headers = {
    Origin: ORIGIN,
    'Content-Type': 'application/json',
  }

  if (cookie) {
    headers.Cookie = cookie
  }

  if (key) {
    headers['Idempotency-Key'] = key
  }

  const response = await fetch(
    `${BASE}${path}`,
    {
      method,
      headers,

      body: body === undefined
        ? undefined
        : JSON.stringify(body),
    }
  )

  return {
    status: response.status,

    body: await response.json(),

    cookie: response.headers
      .getSetCookie()
      .map(value => value.split(';')[0])
      .join('; '),
  }
}

function expectStatus(result, expected) {
  assert.equal(
    result.status,
    expected,
    JSON.stringify(result.body)
  )

  return result.body.data
}

function pass(message) {
  console.log(`PASS: ${message}`)
}

// ==========================================
// CREATE DEMO ACCOUNT
// ==========================================

async function createAccount(name, prefix) {
  const email = `${prefix}.${suffix}@example.com`

  const password = randomUUID()

  const registered = expectStatus(
    await api('/auth/register', {
      method: 'POST',

      body: {
        fullName: name,
        email,
        password,
      },
    }),
    201
  )

  const login = await api('/auth/login', {
    method: 'POST',

    body: {
      email,
      password,
    },
  })

  expectStatus(login, 200)

  assert(login.cookie)

  return {
    id: registered.user.id,
    email,
    cookie: login.cookie,
  }
}

// ==========================================
// MAIN TEST RUNNER
// ==========================================

async function main() {
  const { env } = await import(
    '../src/config/env.js'
  )

  assert.equal(
    env.NODE_ENV,
    'development',
    'Smoke tests require a development environment'
  )

  console.log('===================================')
  console.log('BOOKSYNC LIVE INTEGRATION TESTS')
  console.log('===================================')

  // ========================================
  // PHASE 1: DEMO DATA
  // ========================================

  const owner = await createAccount(
    'Booking Test Owner',
    'owner'
  )

  const staff = await createAccount(
    'Booking Test Staff',
    'staff'
  )

  const customerA = await createAccount(
    'Customer A',
    'customer-a'
  )

  const customerB = await createAccount(
    'Customer B',
    'customer-b'
  )

  const customerC = await createAccount(
    'Customer C',
    'customer-c'
  )

  pass('Demo accounts created')

  // Create business.

  const business = expectStatus(
    await api('/businesses', {
      method: 'POST',

      cookie: owner.cookie,

      body: {
        name: 'Booking Test Salon',

        slug: `booking-test-${suffix}`,

        category: 'SALON',

        address: {
          line1: 'Demo Street',
          city: 'Chennai',
          state: 'Tamil Nadu',
          postalCode: '600001',
        },
      },
    }),
    201
  ).business

  const path = `/businesses/${business.id}`

  // Create services.

  async function createService(
    name,
    duration,
    price
  ) {
    return expectStatus(
      await api(`${path}/services`, {
        method: 'POST',

        cookie: owner.cookie,

        body: {
          name,
          durationMinutes: duration,
          priceMinor: price,
        },
      }),
      201
    )
  }

  const shortService = await createService(
    'Haircut',
    30,
    50000
  )

  const longService = await createService(
    'Hair Spa',
    60,
    120000
  )

  // Add staff membership.

  expectStatus(
    await api(`${path}/memberships`, {
      method: 'POST',

      cookie: owner.cookie,

      body: {
        email: staff.email,
      },
    }),
    201
  )

  // Create staff profile.

  const profile = expectStatus(
    await api(`${path}/staff`, {
      method: 'POST',

      cookie: owner.cookie,

      body: {
        userId: staff.id,

        designation: 'Stylist',

        serviceIds: [
          shortService.id,
          longService.id,
        ],
      },
    }),
    201
  )

  pass('Business, services and staff created')

  // Choose a future working day.

  let date = addDays(localDateKey(), 2)

  while (getDayOfWeek(date) === 0) {
    date = addDays(date, 1)
  }

  function at(hour, minute = 0) {
    return localDateTime(
      date,
      hour * 60 + minute
    ).toISOString()
  }

  const startAt = at(9)

  const availabilityPath =
    `${path}/availability` +
    `?serviceId=${shortService.id}` +
    `&staffId=${profile.id}` +
    `&date=${date}`

  const bookingPath = `${path}/appointments`

  const bookingBody = {
    serviceId: shortService.id,
    staffId: profile.id,
    startAt,
  }

  async function getAvailability() {
    return expectStatus(
      await api(availabilityPath),
      200
    )
  }

  async function book(
    customer,
    body = bookingBody,
    key = randomUUID()
  ) {
    return api(bookingPath, {
      method: 'POST',
      cookie: customer.cookie,
      key,
      body,
    })
  }

  async function cancel(
    customer,
    appointmentId,
    reason,
    key = randomUUID()
  ) {
    return api(
      `${bookingPath}/${appointmentId}/cancel`,
      {
        method: 'POST',
        cookie: customer.cookie,
        key,
        body: { reason },
      }
    )
  }

  // ========================================
  // PHASE 2: BOOKING ENGINE
  // ========================================

  console.log('\n--- BOOKING ENGINE ---')

  const availability = await getAvailability()

  assert(
    availability.slots.some(
      slot => slot.startAt === startAt
    )
  )

  pass('Available appointment slots generated')

  // TEST 1: Concurrent identical bookings.

  const customers = [
    customerA,
    customerB,
  ]

  const keys = [
    randomUUID(),
    randomUUID(),
  ]

  const results = await Promise.all(
    customers.map((customer, index) =>
      book(
        customer,
        bookingBody,
        keys[index]
      )
    )
  )

  assert.deepEqual(
    results
      .map(result => result.status)
      .sort((a, b) => a - b),

    [201, 409],

    JSON.stringify(
      results.map(result => result.body)
    )
  )

  const winnerIndex = results.findIndex(
    result => result.status === 201
  )

  const winner = customers[winnerIndex]

  const loser = customers[1 - winnerIndex]

  const appointment =
    results[winnerIndex].body.data

  pass('Concurrent identical bookings prevented')

  // TEST 2: Idempotent booking retry.

  const replay = expectStatus(
    await book(
      winner,
      bookingBody,
      keys[winnerIndex]
    ),
    201
  )

  assert.equal(
    replay.id,
    appointment.id
  )

  pass('Idempotent booking returned original appointment')

  // TEST 3: Idempotency key misuse.

  const misuse = await book(
    winner,
    {
      ...bookingBody,
      startAt: at(10),
    },
    keys[winnerIndex]
  )

  assert.equal(misuse.status, 409)

  assert.equal(
    misuse.body.error.code,
    'IDEMPOTENCY_KEY_REUSED'
  )

  pass('Idempotency key misuse rejected')

  // TEST 4: Different-duration overlapping bookings.

  const overlappingResults = await Promise.all([
    book(customerA, {
      serviceId: longService.id,
      staffId: profile.id,
      startAt: at(11),
    }),

    book(customerB, {
      serviceId: shortService.id,
      staffId: profile.id,
      startAt: at(11, 15),
    }),
  ])

  assert.deepEqual(
    overlappingResults
      .map(result => result.status)
      .sort((a, b) => a - b),

    [201, 409],

    JSON.stringify(
      overlappingResults.map(
        result => result.body
      )
    )
  )

  pass('Different-duration overlapping bookings prevented')

  // TEST 5: Booked slot disappears from availability.

  const updatedAvailability =
    await getAvailability()

  assert(
    !updatedAvailability.slots.some(
      slot => slot.startAt === startAt
    )
  )

  pass('Booked slot excluded from availability')

  // TEST 6: Customer booking history.

  const history = expectStatus(
    await api('/me/appointments', {
      cookie: winner.cookie,
    }),
    200
  )

  assert(
    history.some(
      item => item.id === appointment.id
    )
  )

  pass('Customer appointment history verified')

  // TEST 7: Unauthorized appointment access.

  const appointmentPath =
    `${bookingPath}/${appointment.id}`

  expectStatus(
    await api(appointmentPath, {
      cookie: loser.cookie,
    }),
    404
  )

  pass('Unauthorized appointment access rejected')

  // TEST 8: Staff leave cannot overlap a booking.

  const blocked = await api(
    `${path}/staff/${profile.id}/blocks`,
    {
      method: 'POST',

      cookie: staff.cookie,

      body: {
        startAt,

        endAt: appointment.endAt,

        type: 'LEAVE',

        reason: 'Concurrency test',
      },
    }
  )

  assert.equal(blocked.status, 409)

  assert.equal(
    blocked.body.error.code,
    'BLOCK_BOOKING_CONFLICT'
  )

  pass('Conflicting staff leave rejected')

  // TEST 9: Admin appointment listing.

  const adminBookings = expectStatus(
    await api(bookingPath, {
      cookie: owner.cookie,
    }),
    200
  )

  assert.equal(adminBookings.length, 2)

  pass('Admin sees exactly two successful bookings')

  console.log('\nALL BOOKING ENGINE CHECKS PASSED')

  // ========================================
  // PHASE 3: APPOINTMENT LIFECYCLE
  // ========================================

  console.log('\n--- APPOINTMENT LIFECYCLE ---')

  // TEST 10: Unauthorized cancellation.

  expectStatus(
    await cancel(
      loser,
      appointment.id,
      'Unauthorized cancellation'
    ),
    404
  )

  pass('Unauthorized cancellation rejected')

  // TEST 11: Assigned staff cannot cancel.

  expectStatus(
    await cancel(
      staff,
      appointment.id,
      'Staff cancellation attempt'
    ),
    403
  )

  pass('Staff cancellation permission enforced')

  // TEST 12: Early completion rejection.

  const earlyCompletion = await api(
    `${appointmentPath}/status`,
    {
      method: 'PATCH',

      cookie: owner.cookie,

      key: randomUUID(),

      body: {
        status: 'COMPLETED',
      },
    }
  )

  assert.equal(earlyCompletion.status, 409)

  assert.equal(
    earlyCompletion.body.error.code,
    'APPOINTMENT_NOT_ENDED'
  )

  pass('Early completion rejected')

  // TEST 13: Rescheduling to an occupied slot.

  const failedReschedule = await api(
    `${appointmentPath}/reschedule`,
    {
      method: 'POST',

      cookie: winner.cookie,

      key: randomUUID(),

      body: {
        staffId: profile.id,

        startAt: at(11, 15),
      },
    }
  )

  assert.equal(failedReschedule.status, 409)

  const originalBooking = expectStatus(
    await api(appointmentPath, {
      cookie: winner.cookie,
    }),
    200
  )

  assert.equal(
    originalBooking.status,
    'CONFIRMED'
  )

  assert.equal(
    originalBooking.startAt,
    appointment.startAt
  )

  pass('Failed reschedule preserves original booking')

  // TEST 14: Overlapping block rescheduling.

  const newStartAt = at(9, 15)

  const rescheduleKey = randomUUID()

  const rescheduleBody = {
    staffId: profile.id,
    startAt: newStartAt,
  }

  const reschedule = expectStatus(
    await api(
      `${appointmentPath}/reschedule`,
      {
        method: 'POST',

        cookie: winner.cookie,

        key: rescheduleKey,

        body: rescheduleBody,
      }
    ),
    200
  )

  assert.equal(
    reschedule.previousAppointment.status,
    'RESCHEDULED'
  )

  const replacement =
    reschedule.appointment

  assert.equal(
    replacement.status,
    'CONFIRMED'
  )

  assert.equal(
    replacement.startAt,
    newStartAt
  )

  assert.equal(
    replacement.previousAppointmentId,
    appointment.id
  )

  assert.equal(
    replacement.priceMinor,
    appointment.priceMinor
  )

  assert.equal(
    replacement.durationMinutes,
    appointment.durationMinutes
  )

  pass('Atomic rescheduling with overlapping blocks')

  // TEST 15: Rescheduling retry.

  const repeatedReschedule = expectStatus(
    await api(
      `${appointmentPath}/reschedule`,
      {
        method: 'POST',

        cookie: winner.cookie,

        key: rescheduleKey,

        body: rescheduleBody,
      }
    ),
    200
  )

  assert.equal(
    repeatedReschedule.appointment.id,
    replacement.id
  )

  pass('Reschedule idempotency verified')

  // TEST 16: Cancel replacement appointment.

  const cancelKey = randomUUID()

  const cancelReason =
    'Live cancellation test'

  const cancelled = expectStatus(
    await cancel(
      winner,
      replacement.id,
      cancelReason,
      cancelKey
    ),
    200
  )

  assert.equal(
    cancelled.status,
    'CANCELLED'
  )

  pass('Appointment cancellation successful')

  // TEST 17: Cancellation retry.

  const repeatedCancellation = expectStatus(
    await cancel(
      winner,
      replacement.id,
      cancelReason,
      cancelKey
    ),
    200
  )

  assert.deepEqual(
    repeatedCancellation,
    cancelled
  )

  pass('Cancellation idempotency verified')

  // TEST 18: Released slots become available.

  const releasedAvailability =
    await getAvailability()

  assert(
    releasedAvailability.slots.some(
      slot => slot.startAt === startAt
    )
  )

  assert(
    releasedAvailability.slots.some(
      slot => slot.startAt === newStartAt
    )
  )

  pass('Cancelled reservation blocks released')

  // TEST 19: Another customer books released slot.

  const recoveredBooking = expectStatus(
    await book(loser),
    201
  )

  assert.equal(
    recoveredBooking.status,
    'CONFIRMED'
  )

  pass('Released slot successfully rebooked')

  console.log('\nALL LIFECYCLE CHECKS PASSED')

  // ========================================
  // PHASE 4: WAITLIST ENGINE
  // ========================================

  console.log('\n--- AUTOMATED WAITLIST ---')

  const waitlistBody = {
    serviceId: shortService.id,

    staffId: profile.id,

    earliestStartAt: startAt,

    latestStartAt: startAt,
  }

  async function joinQueue(customer) {
    return expectStatus(
      await api(`${path}/waitlist`, {
        method: 'POST',

        cookie: customer.cookie,

        body: waitlistBody,
      }),
      201
    )
  }

  async function getOffers(customer) {
    return expectStatus(
      await api('/me/offers', {
        cookie: customer.cookie,
      }),
      200
    )
  }

  async function getPendingOffer(customer) {
    const offers = await getOffers(customer)

    return offers.find(
      item =>
        item.businessId === business.id &&
        item.status === 'PENDING'
    )
  }

  async function respondToOffer(
    customer,
    offerId,
    action
  ) {
    return api(
      `${path}/offers/${offerId}/${action}`,
      {
        method: 'POST',

        cookie: customer.cookie,
      }
    )
  }

  // TEST 20: Join FIFO queue.

  const firstEntry =
    await joinQueue(winner)

  const secondEntry =
    await joinQueue(customerC)

  assert.equal(firstEntry.status, 'WAITING')

  assert.equal(secondEntry.status, 'WAITING')

  pass('Waitlist customers registered')

  // TEST 21: Duplicate active entry rejection.

  const duplicateEntry = await api(
    `${path}/waitlist`,
    {
      method: 'POST',

      cookie: winner.cookie,

      body: waitlistBody,
    }
  )

  assert.equal(duplicateEntry.status, 409)

  assert.equal(
    duplicateEntry.body.error.code,
    'WAITLIST_ALREADY_JOINED'
  )

  pass('Duplicate waitlist entry rejected')

  // TEST 22: Cancellation triggers FIFO offer.

  expectStatus(
    await cancel(
      loser,
      recoveredBooking.id,
      'Waitlist recovery test'
    ),
    200
  )

  const firstOffer =
    await getPendingOffer(winner)

  assert(firstOffer)

  assert.equal(
    firstOffer.waitlistEntryId,
    firstEntry.id
  )

  assert.equal(
    firstOffer.startAt,
    startAt
  )

  assert.equal(
    await getPendingOffer(customerC),
    undefined
  )

  pass('First eligible customer received FIFO offer')

  // TEST 23: Held slots cannot be publicly booked.

  const heldBooking = await book(owner)

  assert.equal(heldBooking.status, 409)

  assert.equal(
    heldBooking.body.error.code,
    'SLOT_UNAVAILABLE'
  )

  const heldAvailability =
    await getAvailability()

  assert(
    !heldAvailability.slots.some(
      slot => slot.startAt === startAt
    )
  )

  pass('Waitlist hold prevents public booking')

  // TEST 24: Unauthorized offer acceptance.

  expectStatus(
    await respondToOffer(
      loser,
      firstOffer.id,
      'accept'
    ),
    404
  )

  pass('Unauthorized offer acceptance rejected')

  // TEST 25: Decline transfers offer to next customer.

  const declined = expectStatus(
    await respondToOffer(
      winner,
      firstOffer.id,
      'decline'
    ),
    200
  )

  assert.equal(
    declined.offer.status,
    'DECLINED'
  )

  assert.equal(
    declined.transferredToNextCustomer,
    true
  )

  const secondOffer =
    await getPendingOffer(customerC)

  assert(secondOffer)

  assert.equal(
    secondOffer.waitlistEntryId,
    secondEntry.id
  )

  assert.equal(
    secondOffer.startAt,
    startAt
  )

  pass('Declined offer transferred to next customer')

  // TEST 26: Accept offer.

  const accepted = expectStatus(
    await respondToOffer(
      customerC,
      secondOffer.id,
      'accept'
    ),
    200
  )

  assert.equal(
    accepted.status,
    'CONFIRMED'
  )

  assert.equal(
    accepted.source,
    'WAITLIST'
  )

  assert.equal(
    accepted.startAt,
    startAt
  )

  assert.equal(
    accepted.customerId,
    customerC.id
  )

  pass('Hold converted into confirmed appointment')

  // TEST 27: Repeated offer acceptance.

  const repeatedAcceptance = expectStatus(
    await respondToOffer(
      customerC,
      secondOffer.id,
      'accept'
    ),
    200
  )

  assert.equal(
    repeatedAcceptance.id,
    accepted.id
  )

  pass('Repeated acceptance creates no duplicate booking')

  // TEST 28: Verify waitlist status.

  const finalEntries = expectStatus(
    await api('/me/waitlist', {
      cookie: customerC.cookie,
    }),
    200
  )

  const completedEntry = finalEntries.find(
    item => item.id === secondEntry.id
  )

  assert(completedEntry)

  assert.equal(
    completedEntry.status,
    'BOOKED'
  )

  pass('Waitlist entry marked as booked')

  // TEST 29: Empty waitlist releases slot.

  expectStatus(
    await cancel(
      customerC,
      accepted.id,
      'Final waitlist release test'
    ),
    200
  )

  const finalAvailability =
    await getAvailability()

  assert(
    finalAvailability.slots.some(
      slot => slot.startAt === startAt
    )
  )

  pass('Slot released when waitlist is empty')

  console.log('\nALL WAITLIST CHECKS PASSED')

  // ========================================
  // PHASE 5: OFFER EXPIRATION AND RECOVERY
  // ========================================

  if (process.argv.includes('--test-expiry')) {
    console.log('\n--- OFFER EXPIRY RECOVERY ---')

    const expiryBooking = expectStatus(
      await book(loser),
      201
    )

    await joinQueue(winner)

    await joinQueue(owner)

    expectStatus(
      await cancel(
        loser,
        expiryBooking.id,
        'Expiry recovery test'
      ),
      200
    )

    const expiringOffer =
      await getPendingOffer(winner)

    assert(expiringOffer)

    const { default: mongoose } =
      await import('mongoose')

    const {
      connectDB,
      disconnectDB,
    } = await import('../src/config/db.js')

    const {
      AppointmentOffer,
    } = await import(
      '../src/models/AppointmentOffer.js'
    )

    const {
      SlotReservation,
    } = await import(
      '../src/models/SlotReservation.js'
    )

    const {
      SchedulingGuard,
    } = await import(
      '../src/models/SchedulingGuard.js'
    )

    const {
      expireOffer,
    } = await import(
      '../src/services/waitlist.service.js'
    )

    await connectDB()

    try {
      // Force only this newly created demo offer
      // to expire without waiting 15 minutes.

      await mongoose.connection.transaction(
        async session => {
          const guard =
            await SchedulingGuard.updateOne(
              {
                businessId: business.id,
              },

              {
                $inc: { version: 1 },
              },

              { session }
            )

          assert.equal(
            guard.matchedCount,
            1
          )

          const expiredAt = new Date(
            Date.now() - 1000
          )

          const changed =
            await AppointmentOffer.updateOne(
              {
                _id: expiringOffer.id,

                businessId: business.id,

                customerId: winner.id,

                status: 'PENDING',
              },

              {
                $set: {
                  expiresAt: expiredAt,
                },
              },

              { session }
            )

          assert.equal(
            changed.matchedCount,
            1
          )

          const holds =
            await SlotReservation.updateMany(
              {
                businessId: business.id,

                offerId: expiringOffer.id,

                reservationType: 'HOLD',
              },

              {
                $set: {
                  expiresAt: expiredAt,
                },
              },

              { session }
            )

          assert.equal(
            holds.matchedCount,
            expiryBooking.durationMinutes / 15
          )
        }
      )

      // Execute the background worker's
      // expiry recovery function.

      await expireOffer(
        business.id,
        expiringOffer.id
      )

    } finally {
      await disconnectDB()
    }

    // TEST 30: Expired offer transferred.

    const oldOffers =
      await getOffers(winner)

    const expired = oldOffers.find(
      item => item.id === expiringOffer.id
    )

    assert(expired)

    assert.equal(
      expired.status,
      'EXPIRED'
    )

    const nextOffer =
      await getPendingOffer(owner)

    assert(nextOffer)

    assert.equal(
      nextOffer.startAt,
      startAt
    )

    pass('Expired offer recovered to next customer')

    // TEST 31: Expired offer cannot be accepted.

    expectStatus(
      await respondToOffer(
        winner,
        expiringOffer.id,
        'accept'
      ),
      409
    )

    pass('Expired offer cannot be accepted')

    // TEST 32: Final offer release.

    expectStatus(
      await respondToOffer(
        owner,
        nextOffer.id,
        'decline'
      ),
      200
    )

    const recoveredAvailability =
      await getAvailability()

    assert(
      recoveredAvailability.slots.some(
        slot => slot.startAt === startAt
      )
    )

    pass('Final expired-offer recovery released slot')

    console.log(
      '\nALL EXPIRY RECOVERY CHECKS PASSED'
    )

  } else {
    console.log(
      '\nExpiry tests skipped. Use --test-expiry to enable them.'
    )
  }

  // ========================================
  // FINAL SUMMARY
  // ========================================

  console.log('\n===================================')
  console.log('ALL LIVE BOOKING CHECKS PASSED')
  console.log('===================================')

  console.log(`Business ID: ${business.id}`)

  console.log(`Staff ID: ${profile.id}`)

  console.log(`Service ID: ${shortService.id}`)

  console.log(
    `Booking reference: ${appointment.bookingReference}`
  )

  console.log('===================================')
}

// ==========================================
// EXECUTE TEST RUNNER
// ==========================================

main().catch(error => {
  console.error(
    '\nLIVE TEST FAILED:',
    error.message
  )

  process.exitCode = 1
})
