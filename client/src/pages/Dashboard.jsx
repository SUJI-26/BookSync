
import { useQuery } from '@tanstack/react-query'

import {
  CalendarDays,
  ListOrdered,
  Bell,
  ArrowUpRight,
  CalendarCheck,
  RefreshCw,
} from 'lucide-react'

import {
  api,
  getItems,
} from '../services/api.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../components/Feedback.jsx'

function StatCard({
  title,
  value,
  icon: Icon,
  description,
}) {
  return (
    <article className="stat-card">
      <div className="flex justify-between items-start">
        <span className="muted text-sm">
          {title}
        </span>

        <span className="stat-icon">
          <Icon size={20} />
        </span>
      </div>

      <strong className="stat-value">
        {value}
      </strong>

      <p className="muted text-xs">
        {description}
      </p>
    </article>
  )
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(value / 100)
}

export default function Dashboard({ user }) {
  const appointments = useQuery({
    queryKey: ['appointments', 'overview', user.id],

    queryFn: ({ signal }) =>
      api('/me/appointments?limit=10', {
        signal,
      }),
  })

  const waitlist = useQuery({
    queryKey: ['waitlist', user.id],

    queryFn: ({ signal }) =>
      api('/me/waitlist', { signal }),
  })

  const notifications = useQuery({
    queryKey: ['notifications', user.id],

    queryFn: ({ signal }) =>
      api('/me/notifications?limit=5', {
        signal,
      }),

    refetchInterval: 30000,
  })

  const appointmentItems =
    getItems(appointments.data)

  const waitlistItems =
    getItems(waitlist.data)

  const activeWaitlist = waitlistItems.filter(
    item =>
      item.status === 'WAITING' ||
      item.status === 'OFFERED'
  )

  const notificationItems =
    getItems(notifications.data)

  const firstName =
    user.fullName?.split(' ')[0] || 'there'

  function refreshDashboard() {
    void Promise.allSettled([
      appointments.refetch(),
      waitlist.refetch(),
      notifications.refetch(),
    ])
  }

  const isFetching =
    appointments.isFetching ||
    waitlist.isFetching ||
    notifications.isFetching

  return (
    <div className="dashboard">

      {/* Page heading */}

      <div className="page-heading">
        <div>
          <span className="eyebrow">
            YOUR WORKSPACE
          </span>

          <h1>Welcome, {firstName}.</h1>

          <p className="muted">
            Here is your appointment overview.
          </p>
        </div>

        <button
          className="secondary-btn"
          onClick={refreshDashboard}
          disabled={isFetching}
        >
          <RefreshCw
            size={16}

            className={
              isFetching ? 'animate-spin' : ''
            }
          />

          Refresh
        </button>
      </div>

      {/* Summary banner */}

      <section className="welcome-banner">
        <div>
          <span className="eyebrow">
            BUILT AROUND YOUR TIME
          </span>

          <h2>Make every appointment count.</h2>

          <p>
            Track your bookings, manage your
            schedule, and stay updated with BookSync.
          </p>
        </div>

        <CalendarCheck
          className="banner-icon"
          strokeWidth={1}
        />
      </section>

      {/* Summary metrics */}

      <div className="stats-grid">

        <StatCard
          title="Appointments"

          value={
            appointments.isPending
              ? '…'
              : appointments.isError
                ? '—'
                : appointments.data?.pagination?.total ??
                  appointmentItems.length
          }

          icon={CalendarDays}

          description={
            appointments.data?.pagination?.total != null
              ? 'Total appointment records'
              : 'Appointment records loaded'
          }
        />

        <StatCard
          title="Active waitlist"

          value={
            waitlist.isPending
              ? '…'
              : waitlist.isError
                ? '—'
                : activeWaitlist.length
          }

          icon={ListOrdered}

          description="Active entries in loaded history"
        />

        <StatCard
          title="Unread notifications"

          value={
            notifications.isPending
              ? '…'
              : notifications.isError
                ? '—'
                : notifications.data?.data?.unreadCount ??
                  '—'
          }

          icon={Bell}

          description="Updates requiring your attention"
        />
      </div>

      {/* Recent appointment records */}

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Appointments</h3>

              <p className="muted text-xs">
                Your latest scheduled records
              </p>
            </div>

            <CalendarDays size={20} />
          </div>

          {appointments.isPending ? (
            <Loading />

          ) : appointments.isError ? (
            <ErrorBox
              error={appointments.error}
              onRetry={() => appointments.refetch()}
            />

          ) : appointmentItems.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No appointments yet"
              description="Your bookings will appear here."
            />

          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Schedule</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {appointmentItems.map(item => (
                    <tr key={item.id}>
                      <td>
                        <strong>
                          {item.serviceName}
                        </strong>

                        <small className="block muted">
                          {item.bookingReference}
                        </small>
                      </td>

                      <td>
                        {formatDate(item.startAt)}
                      </td>

                      <td>
                        {formatPrice(item.priceMinor)}
                      </td>

                      <td>
                        <span
                          className={
                            `status-pill status-${item.status.toLowerCase()}`
                          }
                        >
                          {item.status.replaceAll('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Notification preview */}

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Recent activity</h3>

              <p className="muted text-xs">
                Your notification history
              </p>
            </div>

            <Bell size={20} />
          </div>

          {notifications.isPending ? (
            <Loading />

          ) : notifications.isError ? (
            <ErrorBox
              error={notifications.error}
              onRetry={() => notifications.refetch()}
            />

          ) : notificationItems.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="You're all caught up"
              description="New updates will appear here."
            />

          ) : (
            notificationItems.map(item => (
              <div
                className="notification-row"
                key={item.id}
              >
                <div className="stat-icon">
                  <ArrowUpRight size={17} />
                </div>

                <div className="flex-1 min-w-0">
                  <strong className="text-sm">
                    {item.title}
                  </strong>

                  <p className="muted text-xs mt-1">
                    {item.message}
                  </p>

                  <small className="muted block mt-2">
                    {formatDate(item.createdAt)}
                  </small>
                </div>

                {!item.readAt && (
                  <span
                    className="unread-dot"
                    aria-label="Unread"
                  />
                )}
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  )
}
