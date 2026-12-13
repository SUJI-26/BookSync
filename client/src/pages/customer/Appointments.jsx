
import { useRef, useState } from 'react'

import {
  Link,
  useLocation,
} from 'react-router'

import {
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  CalendarDays,
  CalendarClock,
  CalendarX,
  Plus,
  Clock3,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from 'lucide-react'

import {
  getMyAppointments,
  cancelBooking,
} from '../../services/customer.js'

import {
  getItems,
} from '../../services/api.js'

import {
  formatDateTime,
  formatPrice,
} from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

const filters = [
  { value: '', label: 'All appointments' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'RESCHEDULED', label: 'Rescheduled' },
  { value: 'NO_SHOW', label: 'No-show' },
]

export default function Appointments({ user }) {
  const location = useLocation()
  const queryClient = useQueryClient()

  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)

  const [cancelTarget, setCancelTarget] = useState(null)
  const [reason, setReason] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const [message, setMessage] = useState(
    location.state?.message || ''
  )

  const requestKey = useRef(null)

  const appointments = useQuery({
    queryKey: [
      'appointments',
      user.id,
      page,
      status,
    ],

    queryFn: () =>
      getMyAppointments(page, status),
  })

  const items = getItems(appointments.data)

  const total =
    appointments.data?.pagination?.total ??
    appointments.data?.data?.pagination?.total ??
    null

  const hasNext = total != null
    ? page * 10 < total
    : items.length === 10

  function openCancellation(item) {
    setCancelTarget(item)
    setReason('')
    setError(null)
    setMessage('')
  }

  function closeCancellation() {
    if (busy) return

    setCancelTarget(null)
    setError(null)
  }

  async function handleCancel(event) {
    event.preventDefault()

    if (!cancelTarget || busy) return

    setBusy(true)
    setError(null)

    try {
      const fingerprint = JSON.stringify([
        cancelTarget.id,
        reason.trim(),
      ])

      if (
        requestKey.current?.fingerprint !== fingerprint
      ) {
        requestKey.current = {
          fingerprint,
          key: crypto.randomUUID(),
        }
      }

      await cancelBooking(
        cancelTarget.businessId,
        cancelTarget.id,
        reason.trim(),
        requestKey.current.key
      )

      setCancelTarget(null)
      setMessage('Appointment cancelled successfully.')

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

    } catch (error) {
      setError(error)

    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR SCHEDULE</span>

          <h1>My appointments</h1>

          <p className="muted">
            View, reschedule and manage your bookings.
          </p>
        </div>

        <Link
          to="/explore"
          className="primary-btn"
        >
          <Plus size={18} />
          New appointment
        </Link>
      </div>

      {message && (
        <div role="status" className="info-box mb-5">
          {message}
        </div>
      )}

      <div className="filter-row">
        {filters.map(filter => (
          <button
            key={filter.value}

            className={`filter-chip ${
              status === filter.value
                ? 'filter-active'
                : ''
            }`}

            onClick={() => {
              setStatus(filter.value)
              setPage(1)
              setMessage('')
            }}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {cancelTarget && (
        <section className="panel cancellation-panel mb-5">
          <h2 className="font-semibold text-lg">
            Cancel appointment?
          </h2>

          <p className="muted text-sm mt-2">
            {cancelTarget.serviceName} ·{' '}
            {formatDateTime(cancelTarget.startAt)}
          </p>

          <p className="muted text-sm mt-2">
            Cancelling releases the reserved time.
            An eligible waitlisted customer may receive an offer.
          </p>

          {error && <ErrorBox error={error} />}

          <form
            className="form-stack"
            onSubmit={handleCancel}
          >
            <div className="field">
              <label htmlFor="cancel-reason">
                Cancellation reason (optional)
              </label>

              <textarea
                id="cancel-reason"
                rows={3}
                maxLength={250}
                value={reason}
                disabled={busy}
                onChange={e => setReason(e.target.value)}
                placeholder="Enter a reason..."
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="secondary-btn"
                disabled={busy}
                onClick={closeCancellation}
              >
                Keep appointment
              </button>

              <button
                type="submit"
                className="danger-btn"
                disabled={busy}
              >
                {busy ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <CalendarX size={17} />
                )}

                Confirm cancellation
              </button>
            </div>
          </form>
        </section>
      )}

      {appointments.isPending ? (
        <Loading message="Loading appointments..." />

      ) : appointments.isError ? (
        <ErrorBox
          error={appointments.error}
          onRetry={() => appointments.refetch()}
        />

      ) : (
        <>
          {items.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon={CalendarDays}
                title="No appointments found"
                description="Book an appointment or choose another filter."
              />

              <Link
                to="/explore"
                className="primary-btn mx-auto w-fit"
              >
                Explore businesses
              </Link>
            </div>

          ) : (
            <div className="appointment-list">
              {items.map(item => {
                const canModify =
                  item.status === 'CONFIRMED' &&
                  new Date(item.startAt).getTime() >
                    Date.now()

                return (
                  <article
                    key={item.id}
                    className="appointment-card"
                  >
                    <div className="appointment-main">
                      <span className="stat-icon">
                        <CalendarDays size={21} />
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className="font-semibold">
                            {item.serviceName}
                          </h2>

                          <span className={`status-pill status-${
                            item.status.toLowerCase()
                          }`}>
                            {item.status.replaceAll('_', ' ')}
                          </span>
                        </div>

                        <p className="muted text-xs mt-2">
                          {item.bookingReference}
                        </p>

                        <div className="appointment-meta">
                          <span>
                            <CalendarDays size={15} />

                            {formatDateTime(item.startAt)}
                          </span>

                          <span>
                            <Clock3 size={15} />
                            {item.durationMinutes} min
                          </span>

                          <strong>
                            {formatPrice(item.priceMinor)}
                          </strong>
                        </div>

                        <p className="muted text-xs mt-2">
                          {item.source === 'WAITLIST'
                            ? 'Booked through waitlist'
                            : 'Direct booking'}
                        </p>
                      </div>
                    </div>

                    {canModify && (
                      <div className="appointment-actions">
                        <Link
                          to={`/explore/${item.businessId}?reschedule=${item.id}`}
                          className="secondary-btn"
                        >
                          <CalendarClock size={16} />
                          Reschedule
                        </Link>

                        <button
                          className="danger-btn"
                          disabled={busy}

                          onClick={() => openCancellation(item)}
                        >
                          <CalendarX size={16} />
                          Cancel
                        </button>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}

          <div className="pagination">
            <button
              className="secondary-btn"
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <span className="muted text-sm">
              Page {page}
            </span>

            <button
              className="secondary-btn"
              disabled={!hasNext}
              onClick={() => setPage(p => p + 1)}
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
