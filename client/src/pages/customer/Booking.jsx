
import { useRef, useState } from 'react'

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'

import {
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  UserRound,
  ListOrdered,
  LoaderCircle,
  MapPin,
} from 'lucide-react'

import {
  getBusiness,
  listServices,
  listStaff,
  getAvailability,
  createBooking,
  getAppointment,
  rescheduleBooking,
  joinWaitlist,
} from '../../services/customer.js'

import {
  getId,
  todayIST,
  addDays,
  toUTC,
  formatPrice,
  formatTime,
  formatDateTime,
} from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

export default function Booking({ user }) {
  const { businessId } = useParams()

  const [params] = useSearchParams()

  const appointmentId = params.get('reschedule')
  const isReschedule = Boolean(appointmentId)

  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [serviceChoice, setServiceChoice] = useState('')
  const [staffId, setStaffId] = useState('')
  const [date, setDate] = useState(todayIST)
  const [selectedSlot, setSelectedSlot] = useState(null)

  const [earliest, setEarliest] = useState('09:00')
  const [latest, setLatest] = useState('17:00')
  const [anyStaff, setAnyStaff] = useState(false)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const requestKey = useRef(null)

  const business = useQuery({
    queryKey: ['business', businessId],
    queryFn: () => getBusiness(businessId),
  })

  const original = useQuery({
    queryKey: [
      'appointments',
      user.id,
      businessId,
      appointmentId,
    ],

    queryFn: () =>
      getAppointment(businessId, appointmentId),

    enabled: isReschedule,
  })

  const services = useQuery({
    queryKey: ['services', businessId],

    queryFn: () => listServices(businessId),
  })

  const serviceId = isReschedule
    ? original.data?.serviceId ?? ''
    : serviceChoice

  const service = services.data?.find(
    item => getId(item) === serviceId
  )

  const staff = useQuery({
    queryKey: ['staff', businessId, serviceId],

    queryFn: () => listStaff(businessId, serviceId),

    enabled: Boolean(serviceId),
  })

  const selectedStaff = staff.data?.find(
    item => getId(item) === staffId
  )

  const availability = useQuery({
    queryKey: [
      'availability',
      businessId,
      serviceId,
      staffId,
      date,
    ],

    queryFn: () =>
      getAvailability(businessId, {
        serviceId,
        staffId,
        date,
      }),

    enabled: Boolean(
      serviceId && staffId && date
    ),

    staleTime: 0,
  })

  const slots = availability.data?.slots ?? []

  const currentSlot = slots.find(
    item =>
      item.startAt === selectedSlot?.startAt
  )

  const duration = isReschedule
    ? original.data?.durationMinutes
    : service?.durationMinutes

  const price = isReschedule
    ? original.data?.priceMinor
    : service?.priceMinor

  function changeService(id) {
    setServiceChoice(id)
    setStaffId('')
    setSelectedSlot(null)
    setError(null)
  }

  function changeStaff(id) {
    setStaffId(id)
    setSelectedSlot(null)
    setError(null)
  }

  function changeDate(value) {
    setDate(value)
    setSelectedSlot(null)
    setError(null)
  }

  function getRequestKey(payload) {
    const fingerprint = JSON.stringify(payload)

    if (
      !requestKey.current ||
      requestKey.current.fingerprint !== fingerprint
    ) {
      requestKey.current = {
        fingerprint,
        key: crypto.randomUUID(),
      }
    }

    return requestKey.current.key
  }

  async function invalidateCustomerData() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['appointments'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['availability'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['waitlist'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['notifications'],
      }),
    ])
  }

  async function handleBooking() {
    if (busy || !currentSlot || !selectedStaff) return

    setBusy(true)
    setError(null)

    try {
      const input = {
        staffId,
        startAt: currentSlot.startAt,

        ...(!isReschedule ? { serviceId } : {}),
      }

      const key = getRequestKey({
        businessId,
        appointmentId,
        input,
      })

      if (isReschedule) {
        await rescheduleBooking(
          businessId,
          appointmentId,
          input,
          key
        )

      } else {
        await createBooking(
          businessId,
          input,
          key
        )
      }

      await invalidateCustomerData()

      navigate('/appointments', {
        replace: true,

        state: {
          message: isReschedule
            ? 'Appointment rescheduled successfully.'
            : 'Appointment booked successfully.',
        },
      })

    } catch (error) {
      setError(error)

      if (error.status === 409) {
        await availability.refetch()
      }

    } finally {
      setBusy(false)
    }
  }

  async function handleWaitlist(event) {
    event.preventDefault()

    if (busy || !serviceId) return

    setError(null)

    if (!anyStaff && !selectedStaff) {
      setError(new Error('Select a staff member or any staff'))
      return
    }

    if (earliest > latest) {
      setError(new Error('Choose a valid preferred time range'))
      return
    }

    setBusy(true)

    try {
      const earliestStartAt = toUTC(date, earliest)
      const latestStartAt = toUTC(date, latest)

      if (
        new Date(earliestStartAt).getTime() <= Date.now()
      ) {
        throw new Error('Choose a future start time')
      }

      await joinWaitlist(businessId, {
        serviceId,
        staffId: anyStaff ? null : staffId,
        earliestStartAt,
        latestStartAt,
      })

      await invalidateCustomerData()

      navigate('/waitlist', {
        state: {
          message: 'You have joined the waitlist.',
        },
      })

    } catch (error) {
      setError(error)

    } finally {
      setBusy(false)
    }
  }

  if (
    business.isPending ||
    services.isPending ||
    (isReschedule && original.isPending)
  ) {
    return <Loading message="Loading booking details..." />
  }

  const pageError =
    business.error ||
    services.error ||
    (isReschedule ? original.error : null)

  if (pageError) {
    return <ErrorBox error={pageError} />
  }

  if (
    isReschedule &&
    (
      original.data?.customerId !== user.id ||
      original.data?.status !== 'CONFIRMED'
    )
  ) {
    return (
      <ErrorBox
        error={new Error('This appointment cannot be rescheduled here')}
      />
    )
  }

  const maxDate = addDays(
    todayIST(),
    business.data?.settings?.bookingWindowDays ?? 30
  )

  return (
    <div>
      <Link
        to={isReschedule ? '/appointments' : '/explore'}
        className="back-link"
      >
        <ArrowLeft size={17} />
        {isReschedule ? 'My appointments' : 'Explore businesses'}
      </Link>

      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {isReschedule ? 'RESCHEDULE' : 'NEW APPOINTMENT'}
          </span>

          <h1>{business.data?.name}</h1>

          <p className="location-text">
            <MapPin size={15} />

            {[
              business.data?.address?.city,
              business.data?.address?.state,
            ].filter(Boolean).join(', ')}
          </p>
        </div>
      </div>

      {isReschedule && (
        <div className="info-box mb-5">
          Current appointment:{' '}
          {formatDateTime(original.data.startAt)}
        </div>
      )}

      {error && <ErrorBox error={error} />}

      <fieldset disabled={busy} className="booking-grid">
        <div className="booking-steps">

          {/* STEP 1: SERVICE */}

          <section className="panel">
            <div className="step-heading">
              <span className="step-number">1</span>

              <div>
                <h2>Select a service</h2>
                <p className="muted text-sm">
                  Choose what you need.
                </p>
              </div>
            </div>

            {isReschedule ? (
              <div className="choice-card choice-selected">
                <strong>{original.data.serviceName}</strong>

                <span className="muted text-sm">
                  {duration} min · {formatPrice(price)}
                </span>

                <small>
                  Original service price and duration preserved.
                </small>
              </div>

            ) : services.data?.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No services available"
                description="This business has not added services yet."
              />

            ) : (
              <div className="choice-grid">
                {services.data?.map(item => (
                  <button
                    type="button"
                    key={getId(item)}

                    className={`choice-card ${
                      serviceId === getId(item)
                        ? 'choice-selected'
                        : ''
                    }`}

                    aria-pressed={serviceId === getId(item)}

                    onClick={() => changeService(getId(item))}
                  >
                    <strong>{item.name}</strong>

                    <span className="muted text-sm">
                      {item.description || item.category}
                    </span>

                    <div className="flex justify-between gap-3 mt-2">
                      <span className="location-text">
                        <Clock3 size={14} />
                        {item.durationMinutes} min
                      </span>

                      <strong className="text-violet-300">
                        {formatPrice(item.priceMinor)}
                      </strong>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* STEP 2: STAFF */}

          {serviceId && (
            <section className="panel">
              <div className="step-heading">
                <span className="step-number">2</span>

                <div>
                  <h2>Select a professional</h2>
                  <p className="muted text-sm">
                    Choose an available staff member.
                  </p>
                </div>
              </div>

              {staff.isPending ? (
                <Loading />

              ) : staff.isError ? (
                <ErrorBox error={staff.error} />

              ) : staff.data?.length === 0 ? (
                <EmptyState
                  icon={UserRound}
                  title="No staff available"
                  description="No active staff members provide this service."
                />

              ) : (
                <div className="choice-grid">
                  {staff.data?.map(item => (
                    <button
                      type="button"
                      key={getId(item)}

                      className={`choice-card ${
                        staffId === getId(item)
                          ? 'choice-selected'
                          : ''
                      }`}

                      aria-pressed={staffId === getId(item)}

                      onClick={() => changeStaff(getId(item))}
                    >
                      <div className="flex items-center gap-3">
                        <span className="avatar">
                          <UserRound size={18} />
                        </span>

                        <div>
                          <strong>
                            {item.fullName ||
                              item.user?.fullName ||
                              item.name ||
                              item.designation ||
                              'Staff member'}
                          </strong>

                          <p className="muted text-xs">
                            {item.designation}
                          </p>
                        </div>

                        {staffId === getId(item) && (
                          <Check
                            size={18}
                            className="ml-auto text-violet-400"
                          />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* STEP 3: DATE AND TIME */}

          {serviceId && staffId && (
            <section className="panel">
              <div className="step-heading">
                <span className="step-number">3</span>

                <div>
                  <h2>Choose date and time</h2>
                  <p className="muted text-sm">
                    All times are shown in IST.
                  </p>
                </div>
              </div>

              <div className="field mb-5">
                <label htmlFor="booking-date">
                  Appointment date
                </label>

                <input
                  id="booking-date"
                  type="date"
                  min={todayIST()}
                  max={maxDate}
                  value={date}
                  onChange={e => changeDate(e.target.value)}
                />
              </div>

              {availability.isPending ? (
                <Loading message="Checking available slots..." />

              ) : availability.isError ? (
                <ErrorBox
                  error={availability.error}
                  onRetry={() => availability.refetch()}
                />

              ) : slots.length === 0 ? (
                <EmptyState
                  icon={Clock3}
                  title="No available slots"
                  description="Try another date or join the waitlist below."
                />

              ) : (
                <div className="slot-grid">
                  {slots.map(slot => (
                    <button
                      type="button"
                      key={slot.startAt}

                      className={`slot-btn ${
                        selectedSlot?.startAt === slot.startAt
                          ? 'slot-selected'
                          : ''
                      }`}

                      aria-pressed={
                        selectedSlot?.startAt === slot.startAt
                      }

                      onClick={() => {
                        setSelectedSlot(slot)
                        setError(null)
                      }}
                    >
                      {formatTime(slot.startAt)}
                    </button>
                  ))}
                </div>
              )}

              <p className="muted text-xs mt-4">
                Availability is confirmed again by the server when booking.
              </p>

              {isReschedule && (
                <p className="muted text-xs mt-2">
                  The availability list uses the current service duration.
                  The server validates your original booking duration.
                </p>
              )}
            </section>
          )}

          {/* WAITLIST FORM */}

          {!isReschedule && serviceId && (
            <section className="panel">
              <div className="step-heading">
                <span className="step-number">
                  <ListOrdered size={18} />
                </span>

                <div>
                  <h2>Can't find a suitable time?</h2>

                  <p className="muted text-sm">
                    Join the waitlist for a released appointment.
                  </p>
                </div>
              </div>

              <form
                className="form-stack !mt-0"
                onSubmit={handleWaitlist}
              >
                <div className="field">
                  <label htmlFor="waitlist-date">
                    Preferred date
                  </label>

                  <input
                    id="waitlist-date"
                    type="date"
                    min={todayIST()}
                    max={maxDate}
                    value={date}
                    required
                    onChange={e => changeDate(e.target.value)}
                  />
                </div>

                <div className="two-fields">
                  <div className="field">
                    <label htmlFor="earliest-time">
                      Earliest start
                    </label>

                    <input
                      id="earliest-time"
                      type="time"
                      step={900}
                      required
                      value={earliest}
                      onChange={e => setEarliest(e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="latest-time">
                      Latest start
                    </label>

                    <input
                      id="latest-time"
                      type="time"
                      step={900}
                      required
                      value={latest}
                      onChange={e => setLatest(e.target.value)}
                    />
                  </div>
                </div>

                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={anyStaff}
                    onChange={e => setAnyStaff(e.target.checked)}
                  />

                  Accept any eligible staff member
                </label>

                {!anyStaff && !staffId && (
                  <p className="muted text-sm">
                    Select a staff member above or enable any staff.
                  </p>
                )}

                <button
                  type="submit"
                  className="secondary-btn"
                  disabled={
                    busy ||
                    (!anyStaff && !staffId)
                  }
                >
                  <ListOrdered size={17} />
                  Join waitlist
                </button>
              </form>
            </section>
          )}
        </div>

        {/* BOOKING SUMMARY */}

        <aside className="panel booking-summary">
          <h2 className="font-semibold text-lg mb-5">
            Booking summary
          </h2>

          <div className="summary-line">
            <span>Business</span>
            <strong>{business.data?.name}</strong>
          </div>

          <div className="summary-line">
            <span>Service</span>

            <strong>
              {isReschedule
                ? original.data.serviceName
                : service?.name || 'Not selected'}
            </strong>
          </div>

          <div className="summary-line">
            <span>Professional</span>

            <strong>
              {selectedStaff?.fullName ||
                selectedStaff?.user?.fullName ||
                selectedStaff?.name ||
                selectedStaff?.designation ||
                'Not selected'}
            </strong>
          </div>

          <div className="summary-line">
            <span>Duration</span>

            <strong>
              {duration ? `${duration} min` : '—'}
            </strong>
          </div>

          <div className="summary-line">
            <span>Schedule</span>

            <strong>
              {currentSlot
                ? formatDateTime(currentSlot.startAt)
                : 'Not selected'}
            </strong>
          </div>

          <div className="summary-total">
            <span>Service price</span>

            <strong>
              {price != null ? formatPrice(price) : '—'}
            </strong>
          </div>

          <button
            type="button"
            className="primary-btn w-full mt-5"

            disabled={
              busy ||
              !currentSlot ||
              !selectedStaff ||
              availability.isFetching
            }

            onClick={handleBooking}
          >
            {busy ? (
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
            ) : (
              <>
                {isReschedule
                  ? 'Confirm reschedule'
                  : 'Confirm booking'}

                <ArrowRight size={17} />
              </>
            )}
          </button>

          <p className="muted text-xs leading-relaxed mt-4">
            This confirms your appointment. Online payment is not included.
          </p>
        </aside>
      </fieldset>
    </div>
  )
}
