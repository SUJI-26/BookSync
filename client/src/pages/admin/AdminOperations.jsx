
import { useState, useRef } from 'react'

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  CalendarDays,
  ListOrdered,
  History,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import {
  getBusinessAppointments,
  finalizeAppointment,
  getBusinessWaitlist,
  getActivityLogs,
  updateBusiness,
} from '../../services/admin.js'

import { cancelBooking } from '../../services/customer.js'
import { getItems } from '../../services/api.js'

import {
  formatDateTime,
  formatPrice,
} from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

function Pagination({ page, setPage, hasNext }) {
  return (
    <div className="pagination">
      <button
        className="secondary-btn"
        disabled={page === 1}
        onClick={() => setPage(value => value - 1)}
      >
        <ChevronLeft size={16} />
        Previous
      </button>

      <span className="muted text-sm">Page {page}</span>

      <button
        className="secondary-btn"
        disabled={!hasNext}
        onClick={() => setPage(value => value + 1)}
      >
        Next
        <ChevronRight size={16} />
      </button>
    </div>
  )
}

function hasNextPage(payload, page) {
  const total =
    payload?.pagination?.total ??
    payload?.data?.pagination?.total

  return total != null
    ? page * 20 < total
    : getItems(payload).length === 20
}

// ==========================================
// APPOINTMENT MANAGEMENT
// ==========================================

export function AdminAppointments({
  id,
  staffOnly = false,
}) {
  const queryClient = useQueryClient()

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const keys = useRef(new Map())

  const query = useQuery({
    queryKey: ['admin', id, 'appointments', page, status],

    queryFn: () =>
      getBusinessAppointments(id, page, status),
  })

  const mutation = useMutation({
    mutationFn: ({ item, action, reason = '' }) => {
      const fingerprint = JSON.stringify([
        item.id,
        action,
        reason,
      ])

      if (!keys.current.has(fingerprint)) {
        keys.current.set(
          fingerprint,
          crypto.randomUUID()
        )
      }

      const key = keys.current.get(fingerprint)

      return action === 'CANCELLED'
        ? cancelBooking(id, item.id, reason, key)
        : finalizeAppointment(id, item.id, action, key)
    },

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['admin', id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['appointments'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['availability', id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['notifications'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['offers'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['waitlist'],
        }),
      ])
    },
  })

  function changeStatus(item, action) {
    if (mutation.isPending) return

    if (action === 'CANCELLED') {
      const reason = window.prompt(
        'Cancellation reason (optional):',
        ''
      )

      if (reason === null) return

      if (reason.length > 250) {
        window.alert('Use at most 250 characters.')
        return
      }

      mutation.mutate({
        item,
        action,
        reason: reason.trim(),
      })

      return
    }

    if (window.confirm(
      `Mark this appointment as ${action.replaceAll('_', ' ')}?`
    )) {
      mutation.mutate({ item, action })
    }
  }

  const items = getItems(query.data)

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
            <h3>
  {staffOnly
    ? 'Assigned appointments'
    : 'Business appointments'}
</h3>
          <p className="muted text-xs">
            View and manage customer bookings.
          </p>
        </div>

        <CalendarDays size={21} />
      </div>

      <div className="field mb-5 max-w-xs">
        <label>Appointment status</label>

        <select
          value={status}
          onChange={event => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          {[
            '',
            'CONFIRMED',
            'COMPLETED',
            'CANCELLED',
            'RESCHEDULED',
            'NO_SHOW',
          ].map(value => (
            <option key={value} value={value}>
              {value.replaceAll('_', ' ') || 'All statuses'}
            </option>
          ))}
        </select>
      </div>

      {mutation.error && (
        <ErrorBox error={mutation.error} />
      )}

      {mutation.isSuccess && (
        <div className="info-box mb-4">
          Appointment updated successfully.
        </div>
      )}

      {query.isPending ? (
        <Loading />

      ) : query.isError ? (
        <ErrorBox error={query.error} />

      ) : (
        <>
          {items.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No appointments"
              description="Matching customer bookings will appear here."
            />

          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Booking</th>
                    <th>Schedule</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {items.map(item => {
                    const confirmed =
                      item.status === 'CONFIRMED'

                    const canCancel =
  !staffOnly &&
  confirmed &&
  new Date(item.startAt).getTime() > Date.now()

                    const canFinalize =
                      confirmed &&
                      new Date(item.endAt).getTime() <= Date.now()

                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.serviceName}</strong>

                          <small className="muted block">
                            {item.bookingReference}
                          </small>
                        </td>

                        <td>{formatDateTime(item.startAt)}</td>
                        <td>{formatPrice(item.priceMinor)}</td>

                        <td>
                          <span className={`status-pill status-${
                            item.status.toLowerCase()
                          }`}>
                            {item.status}
                          </span>
                        </td>

                        <td>
                          <div className="flex gap-2">
                            {canCancel && (
                              <button
                                className="danger-btn"
                                disabled={mutation.isPending}

                                onClick={() =>
                                  changeStatus(item, 'CANCELLED')
                                }
                              >
                                Cancel
                              </button>
                            )}

                            {canFinalize && (
                              <>
                                <button
                                  className="secondary-btn"
                                  disabled={mutation.isPending}

                                  onClick={() =>
                                    changeStatus(item, 'COMPLETED')
                                  }
                                >
                                  Complete
                                </button>

                                <button
                                  className="danger-btn"
                                  disabled={mutation.isPending}

                                  onClick={() =>
                                    changeStatus(item, 'NO_SHOW')
                                  }
                                >
                                  No-show
                                </button>
                              </>
                            )}

                            {!canCancel && !canFinalize && '—'}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={page}
            setPage={setPage}
            hasNext={hasNextPage(query.data, page)}
          />
        </>
      )}
    </section>
  )
}

// ==========================================
// BUSINESS WAITLIST
// ==========================================

export function AdminWaitlist({ id }) {
  const query = useQuery({
    queryKey: ['admin', id, 'waitlist'],
    queryFn: () => getBusinessWaitlist(id),
    refetchInterval: 15000,
  })

  const entries = query.data ?? []

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Active waitlist</h3>

          <p className="muted text-xs">
            Queue ordered by registration time.
          </p>
        </div>

        <ListOrdered size={21} />
      </div>

      {query.isPending ? (
        <Loading />

      ) : query.isError ? (
        <ErrorBox error={query.error} />

      ) : entries.length === 0 ? (
        <EmptyState
          icon={ListOrdered}
          title="No active entries"
          description="Waiting customers will appear here."
        />

      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Queue order</th>
                <th>Preferred start</th>
                <th>Latest start</th>
                <th>Preference</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {entries.map((item, index) => (
                <tr key={item.id}>
                  <td>#{index + 1}</td>

                  <td>
                    {formatDateTime(item.earliestStartAt)}
                  </td>

                  <td>
                    {formatDateTime(item.latestStartAt)}
                  </td>

                  <td>
                    {item.staffId ? 'Specific staff' : 'Any staff'}
                  </td>

                  <td>
                    <span className={`status-pill status-${
                      item.status.toLowerCase()
                    }`}>
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="muted text-xs mt-4">
        Offers are allocated automatically to eligible customers.
        Queue order alone does not guarantee the next offer.
      </p>
    </section>
  )
}

// ==========================================
// ACTIVITY LOGS
// ==========================================

export function AdminActivity({ id }) {
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: ['admin', id, 'activity', page],
    queryFn: () => getActivityLogs(id, page),
  })

  const items = getItems(query.data)

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Activity history</h3>

          <p className="muted text-xs">
            Appointment and waitlist lifecycle events.
          </p>
        </div>

        <History size={21} />
      </div>

      {query.isPending ? (
        <Loading />

      ) : query.isError ? (
        <ErrorBox error={query.error} />

      ) : (
        <>
          {items.length === 0 ? (
            <EmptyState
              icon={History}
              title="No recorded activity"
              description="Business events will be recorded here."
            />

          ) : items.map(item => (
            <div key={item.id} className="notification-row">
              <span className="stat-icon">
                <History size={17} />
              </span>

              <div className="flex-1 min-w-0">
                <strong className="text-sm">
                  {item.action.replaceAll('_', ' ')}
                </strong>

                <p className="muted text-xs mt-2">
                  {item.entityType} · {item.entityId}
                </p>

                <p className="muted text-xs mt-1">
                  Actor: {item.actorId || 'Automated system'}
                </p>

                <p className="muted text-xs mt-1">
                  {formatDateTime(item.createdAt)}
                </p>
              </div>
            </div>
          ))}

          <Pagination
            page={page}
            setPage={setPage}
            hasNext={hasNextPage(query.data, page)}
          />
        </>
      )}
    </section>
  )
}

// ==========================================
// BUSINESS SETTINGS
// ==========================================

const policyFields = [
  {
    key: 'bookingWindowDays',
    label: 'Booking window (days)',
    min: 1,
    max: 90,
  },
  {
    key: 'minBookingNoticeMinutes',
    label: 'Minimum booking notice (minutes)',
    min: 0,
    max: 1440,
  },
  {
    key: 'cancellationNoticeMinutes',
    label: 'Cancellation notice (minutes)',
    min: 0,
    max: 10080,
  },
  {
    key: 'offerValidityMinutes',
    label: 'Offer validity (minutes)',
    min: 5,
    max: 60,
  },
  {
    key: 'waitlistMinNoticeMinutes',
    label: 'Waitlist minimum notice (minutes)',
    min: 0,
    max: 1440,
  },
]

const days = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

export function AdminSettings({ id, business }) {
  const queryClient = useQueryClient()

  const [hours, setHours] = useState(() =>
    [...(business.operatingHours ?? [])]
      .sort((a, b) => a.day - b.day)
      .map(({ day, isOpen, open, close }) => ({
        day,
        isOpen,
        open,
        close,
      }))
  )

  const mutation = useMutation({
    mutationFn: input => updateBusiness(id, input),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['business', id],
        }),

        queryClient.invalidateQueries({
          queryKey: ['my-businesses'],
        }),

        queryClient.invalidateQueries({
          queryKey: ['businesses'],
        }),

        queryClient.invalidateQueries({
          queryKey: ['availability', id],
        }),

        queryClient.invalidateQueries({
          queryKey: ['admin', id],
        }),
      ])
    },
  })

  function saveProfile(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    mutation.mutate({
      name: String(form.get('name')).trim(),
      description: String(form.get('description')).trim(),
    })
  }

  function savePolicies(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    const settings = Object.fromEntries(
      policyFields.map(field => [
        field.key,
        Number(form.get(field.key)),
      ])
    )

    mutation.mutate({ settings })
  }

  function changeHours(day, change) {
    setHours(items =>
      items.map(item =>
        item.day === day
          ? { ...item, ...change }
          : item
      )
    )
  }

  function saveHours(event) {
    event.preventDefault()

    if (hours.some(
      item => item.isOpen && item.open >= item.close
    )) {
      window.alert('Closing time must be after opening time.')
      return
    }

    mutation.mutate({
      operatingHours: hours,
    })
  }

  return (
    <div className="admin-stack">
      {mutation.error && (
        <ErrorBox error={mutation.error} />
      )}

      {mutation.isSuccess && (
        <div className="info-box">
          Business settings saved.
        </div>
      )}

      <section className="panel">
        <h3 className="font-semibold">Business profile</h3>

        <form className="form-stack" onSubmit={saveProfile}>
          <fieldset
            disabled={mutation.isPending}
            className="form-stack !mt-0"
          >
            <div className="field">
              <label>Business name</label>

              <input
                name="name"
                defaultValue={business.name}
                required
              />
            </div>

            <div className="field">
              <label>Description</label>

              <textarea
                name="description"
                defaultValue={business.description ?? ''}
                rows={4}
              />
            </div>

            <button className="primary-btn w-fit">
              Save profile
            </button>
          </fieldset>
        </form>
      </section>

      <section className="panel">
        <h3 className="font-semibold">Booking policies</h3>

        {!policyFields.every(
          field => business.settings?.[field.key] != null
        ) ? (
          <p className="muted text-sm mt-4">
            The business details API did not return all policy values.
            Existing settings have not been modified.
          </p>

        ) : (
          <form
            className="form-stack"
            onSubmit={savePolicies}
          >
            <fieldset
              className="form-stack !mt-0"
              disabled={mutation.isPending}
            >
              <div className="two-fields">
                {policyFields.map(field => (
                  <div className="field" key={field.key}>
                    <label>{field.label}</label>

                    <input
                      name={field.key}
                      type="number"
                      min={field.min}
                      max={field.max}
                      step={1}
                      defaultValue={business.settings[field.key]}
                      required
                    />
                  </div>
                ))}
              </div>

              <div className="info-box">
                Timezone: Asia/Kolkata · Currency: INR · Slot interval: 15 min
              </div>

              <button className="primary-btn w-fit">
                Save booking policies
              </button>
            </fieldset>
          </form>
        )}
      </section>

      <section className="panel">
        <h3 className="font-semibold">Operating hours</h3>

        {hours.length !== 7 ? (
          <p className="muted text-sm mt-4">
            Weekly operating hours are unavailable from the API.
          </p>

        ) : (
          <form className="form-stack" onSubmit={saveHours}>
            <fieldset
              disabled={mutation.isPending}
              className="form-stack !mt-0"
            >
              {hours.map(item => (
                <div className="hours-row" key={item.day}>
                  <strong>{days[item.day]}</strong>

                  <label className="admin-checkbox">
                    <input
                      type="checkbox"
                      checked={item.isOpen}

                      onChange={event =>
                        changeHours(item.day, {
                          isOpen: event.target.checked,
                        })
                      }
                    />

                    Open
                  </label>

                  <div className="field">
                    <label>Opening time</label>

                    <input
                      type="time"
                      step={900}
                      value={item.open}
                      disabled={!item.isOpen}
                      required={item.isOpen}

                      onChange={event =>
                        changeHours(item.day, {
                          open: event.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="field">
                    <label>Closing time</label>

                    <input
                      type="text"
                      value={item.close}
                      pattern="(([01][0-9]|2[0-3]):(00|15|30|45)|24:00)"
                      placeholder="17:00"
                      disabled={!item.isOpen}
                      required={item.isOpen}

                      onChange={event =>
                        changeHours(item.day, {
                          close: event.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              ))}

              <button className="primary-btn w-fit">
                Save operating hours
              </button>
            </fieldset>
          </form>
        )}
      </section>
    </div>
  )
}
