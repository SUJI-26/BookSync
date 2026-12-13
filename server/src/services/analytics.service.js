
import mongoose from 'mongoose'

import { Appointment } from '../models/Appointment.js'
import { WaitlistEntry } from '../models/WaitlistEntry.js'
import { AppointmentOffer } from '../models/AppointmentOffer.js'

import {
  analyticsDateRange,
  summarizeAppointments,
  percentage,
} from '../utils/analytics.js'

export async function getBusinessAnalytics(
  businessId,
  input
) {
  const { from, to } = input

  const { startAt, endAt } =
    analyticsDateRange(from, to)

  // Mongoose aggregation does not automatically
  // cast pipeline identifiers to ObjectId.
  const tenantId = new mongoose.Types.ObjectId(
    businessId
  )

  const appointmentFilter = {
    businessId: tenantId,

    startAt: {
      $gte: startAt,
      $lt: endAt,
    },
  }

  const offerFilter = {
    businessId: tenantId,

    createdAt: {
      $gte: startAt,
      $lt: endAt,
    },
  }

  const [
    statusRows,
    daily,
    popularServices,
    offers,
    waitingCount,
    offeredCount,
  ] = await Promise.all([
    // Appointment status summary.

    Appointment.aggregate([
      { $match: appointmentFilter },

      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          valueMinor: { $sum: '$priceMinor' },
        },
      },
    ]),

    // Daily appointment chart.

    Appointment.aggregate([
      {
        $match: {
          ...appointmentFilter,

          status: {
            $in: [
              'CONFIRMED',
              'COMPLETED',
              'CANCELLED',
              'NO_SHOW',
            ],
          },
        },
      },

      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$startAt',
              timezone: 'Asia/Kolkata',
            },
          },

          total: { $sum: 1 },

          completed: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'COMPLETED'] },
                1,
                0,
              ],
            },
          },

          cancelled: {
            $sum: {
              $cond: [
                { $eq: ['$status', 'CANCELLED'] },
                1,
                0,
              ],
            },
          },
        },
      },

      { $sort: { _id: 1 } },

      {
        $project: {
          _id: 0,
          date: '$_id',
          total: 1,
          completed: 1,
          cancelled: 1,
        },
      },
    ]),

    // Top five booked services.

    Appointment.aggregate([
      {
        $match: {
          ...appointmentFilter,
          status: {
            $in: ['CONFIRMED', 'COMPLETED'],
          },
        },
      },

      { $sort: { startAt: -1, _id: -1 } },

      {
        $group: {
          _id: '$serviceId',
          name: { $first: '$serviceName' },
          bookings: { $sum: 1 },
        },
      },

      { $sort: { bookings: -1, _id: 1 } },

      { $limit: 5 },

      {
        $project: {
          _id: 0,
          serviceId: { $toString: '$_id' },
          name: 1,
          bookings: 1,
        },
      },
    ]),

    // Waitlist offer conversion summary.

    AppointmentOffer.aggregate([
      { $match: offerFilter },

      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),

    WaitlistEntry.countDocuments({
      businessId,
      status: 'WAITING',
      active: true,
      latestStartAt: { $gt: new Date() },
    }),

    WaitlistEntry.countDocuments({
      businessId,
      status: 'OFFERED',
      active: true,
    }),
  ])

  const offerCounts = {
    PENDING: 0,
    ACCEPTED: 0,
    DECLINED: 0,
    EXPIRED: 0,
  }

  for (const item of offers) {
    offerCounts[item._id] = item.count
  }

  const resolvedOffers =
    offerCounts.ACCEPTED +
    offerCounts.DECLINED +
    offerCounts.EXPIRED

  return {
    businessId,
    from,
    to,
    timezone: 'Asia/Kolkata',
    currency: 'INR',

    appointments: summarizeAppointments(
      statusRows
    ),

    daily,
    popularServices,

    waitlist: {
      waitingNow: waitingCount,
      offeredNow: offeredCount,

      pending: offerCounts.PENDING,
      accepted: offerCounts.ACCEPTED,
      declined: offerCounts.DECLINED,
      expired: offerCounts.EXPIRED,

      totalOffers:
        resolvedOffers + offerCounts.PENDING,

      acceptanceRate: percentage(
        offerCounts.ACCEPTED,
        resolvedOffers
      ),
    },
  }
}
