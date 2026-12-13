
import { useState } from 'react'

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  Clock3,
  Plus,
  Trash2,
  CalendarOff,
} from 'lucide-react'

import {
  saveAvailability,
  getAvailabilityBlocks,
  createAvailabilityBlock,
  deleteAvailabilityBlock,
} from '../../services/staff.js'

import {
  getId,
  todayIST,
  addDays,
  toUTC,
  formatDateTime,
} from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

const days = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

const timePattern =
  '([01][0-9]|2[0-3]):(00|15|30|45)'

const closePattern =
  `(${timePattern}|24:00)`

function validTime(value, allowMidnight = false) {
  return (
    /^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/.test(value) ||
    (allowMidnight && value === '24:00')
  )
}

async function invalidateSchedule(
  queryClient,
  businessId
) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: ['staff-portal', businessId],
    }),

    queryClient.invalidateQueries({
      queryKey: ['staff', businessId],
    }),

    queryClient.invalidateQueries({
      queryKey: ['availability', businessId],
    }),

    queryClient.invalidateQueries({
      queryKey: ['admin', businessId],
    }),
  ])
}

// ==========================================
// WEEKLY WORKING HOURS
// ==========================================

function WeeklySchedule({ businessId, profile }) {
  const queryClient = useQueryClient()

  const staffId = getId(profile)

  const [hours, setHours] = useState(() =>
    [...(profile.workingHours ?? [])]
      .sort((a, b) => a.day - b.day)
      .map(item => ({
        day: item.day,
        isOpen: item.isOpen,
        open: item.open ?? '09:00',
        close: item.close ?? '17:00',
      }))
  )

  const [breaks, setBreaks] = useState(() =>
    (profile.breakTimes ?? []).map(item => ({
      day: item.day,
      start: item.start,
      end: item.end,
      key: crypto.randomUUID(),
    }))
  )

  const [validationError, setValidationError] =
    useState(null)

  const mutation = useMutation({
    mutationFn: input =>
      saveAvailability(businessId, staffId, input),

    onSuccess: () =>
      invalidateSchedule(queryClient, businessId),
  })

  function changeHour(day, change) {
    setHours(items =>
      items.map(item =>
        item.day === day
          ? { ...item, ...change }
          : item
      )
    )
  }

  function changeBreak(key, change) {
    setBreaks(items =>
      items.map(item =>
        item.key === key
          ? { ...item, ...change }
          : item
      )
    )
  }

  function addBreak() {
    if (breaks.length >= 35) return

    const firstOpenDay =
      hours.find(item => item.isOpen)?.day ?? 1

    setBreaks(items => [
      ...items,
      {
        key: crypto.randomUUID(),
        day: firstOpenDay,
        start: '12:00',
        end: '12:30',
      },
    ])
  }

  function save(event) {
    event.preventDefault()

    setValidationError(null)
    mutation.reset()

    try {
      for (const item of hours) {
        if (
          !validTime(item.open) ||
          !validTime(item.close, true) ||
          (item.isOpen && item.open >= item.close)
        ) {
          throw new Error(
            `Invalid working hours for ${days[item.day]}`
          )
        }
      }

      const cleanBreaks = breaks.map(
        ({ day, start, end }) => ({
          day,
          start,
          end,
        })
      )

      for (let index = 0; index < cleanBreaks.length; index++) {
        const item = cleanBreaks[index]

        const workingDay = hours.find(
          value => value.day === item.day
        )

        if (
          !validTime(item.start) ||
          !validTime(item.end, true) ||
          item.start >= item.end
        ) {
          throw new Error(
            `Invalid break time for ${days[item.day]}`
          )
        }

        if (
          !workingDay?.isOpen ||
          item.start < workingDay.open ||
          item.end > workingDay.close
        ) {
          throw new Error(
            `Break must be within working hours on ${days[item.day]}`
          )
        }

        const overlaps = cleanBreaks.some(
          (other, otherIndex) =>
            index !== otherIndex &&
            item.day === other.day &&
            item.start < other.end &&
            item.end > other.start
        )

        if (overlaps) {
          throw new Error(
            `Overlapping breaks on ${days[item.day]}`
          )
        }
      }

      mutation.mutate({
        workingHours: hours,
        breakTimes: cleanBreaks,
      })

    } catch (error) {
      setValidationError(error)
    }
  }

  if (
    hours.length !== 7 ||
    new Set(hours.map(item => item.day)).size !== 7 ||
    !Array.isArray(profile.breakTimes)
  ) {
    return (
      <ErrorBox
        error={new Error(
          'Complete staff availability data was not returned by the API.'
        )}
      />
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Weekly working schedule</h3>

          <p className="muted text-xs">
            Configure working hours and regular breaks in IST.
          </p>
        </div>

        <Clock3 size={21} />
      </div>

      {(validationError || mutation.error) && (
        <ErrorBox
          error={validationError || mutation.error}
        />
      )}

      {mutation.isSuccess && (
        <div className="info-box mb-4">
          Working schedule saved successfully.
        </div>
      )}

      <form onSubmit={save}>
        <fieldset
          disabled={mutation.isPending}
          className="form-stack !mt-0"
        >
          {hours.map(item => (
            <div
              className="hours-row"
              key={item.day}
            >
              <strong>{days[item.day]}</strong>

              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={item.isOpen}

                  onChange={event =>
                    changeHour(item.day, {
                      isOpen: event.target.checked,
                    })
                  }
                />

                Working
              </label>

              <div className="field">
                <label>Start time</label>

                <input
                  type="text"
                  value={item.open}
                  pattern={timePattern}
                  disabled={!item.isOpen}
                  required={item.isOpen}
                  placeholder="09:00"

                  onChange={event =>
                    changeHour(item.day, {
                      open: event.target.value,
                    })
                  }
                />
              </div>

              <div className="field">
                <label>End time</label>

                <input
                  type="text"
                  value={item.close}
                  pattern={closePattern}
                  disabled={!item.isOpen}
                  required={item.isOpen}
                  placeholder="17:00"

                  onChange={event =>
                    changeHour(item.day, {
                      close: event.target.value,
                    })
                  }
                />
              </div>
            </div>
          ))}

          <div className="panel-heading mt-4">
            <div>
              <h3>Regular breaks</h3>

              <p className="muted text-xs">
                Lunch breaks and other recurring unavailable periods.
              </p>
            </div>

            <button
              type="button"
              className="secondary-btn"
              disabled={breaks.length >= 35}
              onClick={addBreak}
            >
              <Plus size={16} />
              Add break
            </button>
          </div>

          {!breaks.length && (
            <p className="muted text-sm">
              No regular breaks configured.
            </p>
          )}

          {breaks.map(item => (
            <div className="break-row" key={item.key}>
              <div className="field">
                <label>Day</label>

                <select
                  value={item.day}

                  onChange={event =>
                    changeBreak(item.key, {
                      day: Number(event.target.value),
                    })
                  }
                >
                  {days.map((day, index) => (
                    <option key={day} value={index}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>From</label>

                <input
                  type="text"
                  value={item.start}
                  pattern={timePattern}
                  required

                  onChange={event =>
                    changeBreak(item.key, {
                      start: event.target.value,
                    })
                  }
                />
              </div>

              <div className="field">
                <label>Until</label>

                <input
                  type="text"
                  value={item.end}
                  pattern={closePattern}
                  required

                  onChange={event =>
                    changeBreak(item.key, {
                      end: event.target.value,
                    })
                  }
                />
              </div>

              <button
                type="button"
                className="danger-btn"
                aria-label="Remove break"

                onClick={() =>
                  setBreaks(items =>
                    items.filter(
                      value => value.key !== item.key
                    )
                  )
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          <p className="muted text-xs">
            Use 24-hour time in 15-minute intervals,
            for example 09:00, 12:15 or 17:30.
          </p>

          <button
            className="primary-btn w-fit"
            type="submit"
          >
            {mutation.isPending
              ? 'Saving...'
              : 'Save weekly schedule'}
          </button>
        </fieldset>
      </form>
    </section>
  )
}

// ==========================================
// LEAVE AND AVAILABILITY BLOCKS
// ==========================================

function AvailabilityBlocks({ businessId, staffId }) {
  const queryClient = useQueryClient()

  const [error, setError] = useState(null)

  const query = useQuery({
    queryKey: [
      'staff-portal',
      businessId,
      'blocks',
      staffId,
    ],

    queryFn: () =>
      getAvailabilityBlocks(businessId, staffId),
  })

  const mutation = useMutation({
    mutationFn: ({ action, input, blockId }) =>
      action === 'delete'
        ? deleteAvailabilityBlock(
            businessId,
            staffId,
            blockId
          )
        : createAvailabilityBlock(
            businessId,
            staffId,
            input
          ),

    onSuccess: () =>
      invalidateSchedule(queryClient, businessId),
  })

  async function submit(event) {
    event.preventDefault()

    const element = event.currentTarget
    const form = new FormData(element)

    setError(null)

    try {
      const startAt = toUTC(
        form.get('startDate'),
        form.get('startTime')
      )

      const endAt = toUTC(
        form.get('endDate'),
        form.get('endTime')
      )

      if (
        new Date(startAt).getTime() <= Date.now() ||
        endAt <= startAt
      ) {
        throw new Error(
          'Select a valid future start and end time.'
        )
      }

      await mutation.mutateAsync({
        action: 'create',

        input: {
          startAt,
          endAt,
          type: form.get('type'),
          reason: String(form.get('reason')).trim(),
        },
      })

      element.reset()

    } catch (error) {
      setError(error)
    }
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Add unavailable period</h3>

            <p className="muted text-xs">
              Leave, one-time breaks or blocked appointment times.
            </p>
          </div>

          <CalendarOff size={21} />
        </div>

        {(error || mutation.error) && (
          <ErrorBox error={error || mutation.error} />
        )}

        {mutation.isSuccess && (
          <div className="info-box mb-4">
            Availability block updated.
          </div>
        )}

        <form className="form-stack" onSubmit={submit}>
          <fieldset
            disabled={mutation.isPending}
            className="form-stack !mt-0"
          >
            <div className="field">
              <label>Block type</label>

              <select name="type">
                <option value="LEAVE">Leave</option>
                <option value="BREAK">One-time break</option>
                <option value="BLOCK">Unavailable</option>
              </select>
            </div>

            <div className="two-fields">
              <div className="field">
                <label>Start date</label>

                <input
                  name="startDate"
                  type="date"
                  min={todayIST()}
                  defaultValue={addDays(todayIST(), 1)}
                  required
                />
              </div>

              <div className="field">
                <label>Start time</label>

                <input
                  name="startTime"
                  type="time"
                  step={900}
                  defaultValue="09:00"
                  required
                />
              </div>

              <div className="field">
                <label>End date</label>

                <input
                  name="endDate"
                  type="date"
                  min={todayIST()}
                  defaultValue={addDays(todayIST(), 1)}
                  required
                />
              </div>

              <div className="field">
                <label>End time</label>

                <input
                  name="endTime"
                  type="time"
                  step={900}
                  defaultValue="17:00"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label>Reason (optional)</label>

              <textarea
                name="reason"
                rows={3}
                maxLength={120}
                placeholder="Personal leave..."
              />
            </div>

            <button className="primary-btn w-fit">
              {mutation.isPending
                ? 'Saving...'
                : 'Create availability block'}
            </button>
          </fieldset>
        </form>
      </section>

      <section className="panel">
        <h3 className="font-semibold mb-5">
          Availability blocks
        </h3>

        {query.isPending ? (
          <Loading />

        ) : query.isError ? (
          <ErrorBox error={query.error} />

        ) : query.data?.length === 0 ? (
          <EmptyState
            icon={CalendarOff}
            title="No availability blocks"
            description="Upcoming leave and unavailable periods appear here."
          />

        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Reason</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {query.data?.map(item => (
                  <tr key={getId(item)}>
                    <td>{item.type}</td>
                    <td>{formatDateTime(item.startAt)}</td>
                    <td>{formatDateTime(item.endAt)}</td>
                    <td>{item.reason || '—'}</td>

                    <td>
                      {new Date(item.startAt).getTime() >
                        Date.now() ? (
                        <button
                          className="danger-btn"
                          disabled={mutation.isPending}

                          onClick={() => {
                            if (
                              window.confirm(
                                'Remove this unavailable period?'
                              )
                            ) {
                              setError(null)

                              mutation.mutate({
                                action: 'delete',
                                blockId: getId(item),
                              })
                            }
                          }}
                        >
                          <Trash2 size={15} />
                          Remove
                        </button>

                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default function StaffSchedule({
  businessId,
  profile,
}) {
  const staffId = getId(profile)

  return (
    <div className="admin-stack">
      <WeeklySchedule
        key={staffId}
        businessId={businessId}
        profile={profile}
      />

      <AvailabilityBlocks
        businessId={businessId}
        staffId={staffId}
      />
    </div>
  )
}
