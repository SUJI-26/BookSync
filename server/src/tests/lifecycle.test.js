
import { describe, it, expect } from 'vitest'

import {
  assertConfirmed,
  assertBookingChangeAllowed,
  assertFinalStatusAllowed,
} from '../utils/appointmentPolicy.js'

import {
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
  finalStatusSchema,
} from '../validators/lifecycle.validator.js'

const settings = {
  cancellationNoticeMinutes: 120,
}

const appointment = {
  status: 'CONFIRMED',

  startAt: new Date(
    '2030-01-07T10:00:00Z'
  ),

  endAt: new Date(
    '2030-01-07T10:30:00Z'
  ),
}

const STAFF_ID = '507f1f77bcf86cd799439013'

describe('Appointment lifecycle policies', () => {
  it('allows cancellation before notice deadline', () => {
    expect(() =>
      assertBookingChangeAllowed({
        appointment,
        settings,
        now: new Date('2030-01-07T07:00:00Z'),
      })
    ).not.toThrow()
  })

  it('rejects cancellation after notice deadline', () => {
    expect(() =>
      assertBookingChangeAllowed({
        appointment,
        settings,
        now: new Date('2030-01-07T09:00:00Z'),
      })
    ).toThrow('notice period')
  })

  it('allows admin to override notice policy', () => {
    expect(() =>
      assertBookingChangeAllowed({
        appointment,
        settings,
        isAdmin: true,
        now: new Date('2030-01-07T09:00:00Z'),
      })
    ).not.toThrow()
  })

  it('prevents changes to started appointments', () => {
    expect(() =>
      assertBookingChangeAllowed({
        appointment,
        settings,
        isAdmin: true,
        now: new Date('2030-01-07T10:15:00Z'),
      })
    ).toThrow('already started')
  })

  it('prevents modifying cancelled appointments', () => {
    expect(() =>
      assertConfirmed({
        ...appointment,
        status: 'CANCELLED',
      })
    ).toThrow('Only confirmed')
  })

  it('prevents completing an appointment too early', () => {
    expect(() =>
      assertFinalStatusAllowed({
        appointment,
        status: 'COMPLETED',
        now: new Date('2030-01-07T10:15:00Z'),
      })
    ).toThrow('Appointment must end')
  })

  it('allows completion after appointment ends', () => {
    expect(() =>
      assertFinalStatusAllowed({
        appointment,
        status: 'COMPLETED',
        now: new Date('2030-01-07T10:30:00Z'),
      })
    ).not.toThrow()
  })

  it('allows no-show status after appointment ends', () => {
    expect(() =>
      assertFinalStatusAllowed({
        appointment,
        status: 'NO_SHOW',
        now: new Date('2030-01-07T11:00:00Z'),
      })
    ).not.toThrow()
  })
})

describe('Lifecycle input validation', () => {
  it('accepts a cancellation reason', () => {
    expect(
      cancelAppointmentSchema.safeParse({
        reason: 'Personal reasons',
      }).success
    ).toBe(true)
  })

  it('rejects invalid reschedule times', () => {
    expect(
      rescheduleAppointmentSchema.safeParse({
        staffId: STAFF_ID,
        startAt: '2030-01-07T10:07:00Z',
      }).success
    ).toBe(false)
  })

  it('accepts aligned reschedule times', () => {
    expect(
      rescheduleAppointmentSchema.safeParse({
        staffId: STAFF_ID,
        startAt: '2030-01-07T10:15:00Z',
      }).success
    ).toBe(true)
  })

  it('rejects invalid final status', () => {
    expect(
      finalStatusSchema.safeParse({
        status: 'CONFIRMED',
      }).success
    ).toBe(false)
  })
})
