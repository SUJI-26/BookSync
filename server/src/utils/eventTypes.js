export const EVENTS = Object.freeze({
  APPOINTMENT_CREATED: 'APPOINTMENT_CREATED',
  APPOINTMENT_CANCELLED: 'APPOINTMENT_CANCELLED',
  APPOINTMENT_RESCHEDULED: 'APPOINTMENT_RESCHEDULED',
  APPOINTMENT_COMPLETED: 'APPOINTMENT_COMPLETED',
  APPOINTMENT_NO_SHOW: 'APPOINTMENT_NO_SHOW',

  WAITLIST_JOINED: 'WAITLIST_JOINED',
  WAITLIST_WITHDRAWN: 'WAITLIST_WITHDRAWN',

  OFFER_CREATED: 'OFFER_CREATED',
  OFFER_ACCEPTED: 'OFFER_ACCEPTED',
  OFFER_DECLINED: 'OFFER_DECLINED',
  OFFER_EXPIRED: 'OFFER_EXPIRED',
})

export const EVENT_MESSAGES = Object.freeze({
  APPOINTMENT_CREATED: {
    title: 'Appointment confirmed',
    message: 'Your appointment has been booked.',
  },

  APPOINTMENT_CANCELLED: {
    title: 'Appointment cancelled',
    message: 'Your appointment has been cancelled.',
  },

  APPOINTMENT_RESCHEDULED: {
    title: 'Appointment rescheduled',
    message: 'Your appointment time has been updated.',
  },

  APPOINTMENT_COMPLETED: {
    title: 'Appointment completed',
    message: 'Your appointment has been marked as completed.',
  },

  APPOINTMENT_NO_SHOW: {
    title: 'Appointment missed',
    message: 'Your appointment has been marked as no-show.',
  },

  WAITLIST_JOINED: {
    title: 'Waitlist registration successful',
    message: 'You have joined the appointment waitlist.',
  },

  WAITLIST_WITHDRAWN: {
    title: 'Waitlist withdrawn',
    message: 'You have left the appointment waitlist.',
  },

  OFFER_CREATED: {
    title: 'An appointment is available!',
    message: 'Accept your time-limited appointment offer before it expires.',
  },

  OFFER_ACCEPTED: {
    title: 'Waitlist appointment confirmed',
    message: 'Your appointment offer has been accepted.',
  },

  OFFER_DECLINED: {
    title: 'Appointment offer declined',
    message: 'You have declined the appointment offer.',
  },

  OFFER_EXPIRED: {
    title: 'Appointment offer expired',
    message: 'Your appointment offer is no longer available.',
  },
})