
import { useState } from 'react'

import {
  Link,
  useParams,
} from 'react-router'

import { useQuery } from '@tanstack/react-query'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

import {
  ArrowLeft,
  LayoutDashboard,
  Layers3,
  Users,
  CalendarDays,
  ListOrdered,
  History,
  Settings,
  IndianRupee,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react'

import { getBusiness } from '../../services/customer.js'

import {
  getAnalytics,
  getMyBusinesses,
} from '../../services/admin.js'

import {
  todayIST,
  addDays,
  formatPrice,
} from '../../utils/format.js'

import { normalizeBusiness } from './Businesses.jsx'

import {
  AdminServices,
  AdminStaff,
} from './AdminCatalog.jsx'

import {
  AdminAppointments,
  AdminWaitlist,
  AdminActivity,
  AdminSettings,
} from './AdminOperations.jsx'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

const tabs = [
  ['overview', 'Overview', LayoutDashboard],
  ['services', 'Services', Layers3],
  ['staff', 'Staff', Users],
  ['appointments', 'Appointments', CalendarDays],
  ['waitlist', 'Waitlist', ListOrdered],
  ['activity', 'Activity logs', History],
  ['settings', 'Settings', Settings],
]

const colors = [
  '#8b5cf6',
  '#22c55e',
  '#f59e0b',
  '#64748b',
]

const tooltipStyle = {
  backgroundColor: '#151926',
  border: '1px solid #303548',
  borderRadius: 8,
  color: '#e8eaf2',
  fontSize: 12,
}

function Metric({ title, value, detail, icon: Icon }) {
  return (
    <article className="stat-card">
      <div className="flex items-center justify-between gap-3">
        <span className="muted text-sm">{title}</span>

        <span className="stat-icon">
          <Icon size={20} />
        </span>
      </div>

      <strong className="stat-value">
        {value}
      </strong>

      <p className="muted text-xs">{detail}</p>
    </article>
  )
}

function Analytics({ id }) {
  const [range, setRange] = useState(() => ({
    from: addDays(todayIST(), -30),
    to: addDays(todayIST(), 30),
  }))

  const [draft, setDraft] = useState(range)

  const validRange =
    draft.from &&
    draft.to &&
    draft.from <= draft.to &&
    draft.to <= addDays(draft.from, 89)

  const query = useQuery({
    queryKey: [
      'admin',
      id,
      'analytics',
      range.from,
      range.to,
    ],

    queryFn: () =>
      getAnalytics(id, range.from, range.to),

    refetchInterval: 30000,
  })

  const data = query.data

  const summary = data?.appointments
  const waitlist = data?.waitlist

  const outcomes = waitlist
    ? [
        { name: 'Accepted', value: waitlist.accepted },
        { name: 'Declined', value: waitlist.declined },
        { name: 'Expired', value: waitlist.expired },
        { name: 'Pending', value: waitlist.pending },
      ].filter(item => item.value > 0)
    : []

  return (
    <div className="admin-stack">
      <section className="panel">
        <form
          className="inline-form"

          onSubmit={event => {
            event.preventDefault()

            if (validRange) setRange({ ...draft })
          }}
        >
          <div className="field">
            <label>From date</label>

            <input
              type="date"
              value={draft.from}

              onChange={event =>
                setDraft(value => ({
                  ...value,
                  from: event.target.value,
                }))
              }

              required
            />
          </div>

          <div className="field">
            <label>To date</label>

            <input
              type="date"
              value={draft.to}

              onChange={event =>
                setDraft(value => ({
                  ...value,
                  to: event.target.value,
                }))
              }

              required
            />
          </div>

          <button
            className="primary-btn"
            disabled={!validRange}
          >
            Apply date range
          </button>
        </form>

        <p className="muted text-xs mt-4">
          Maximum 90 days · Asia/Kolkata
        </p>
      </section>

      {query.isPending ? (
        <Loading message="Loading business analytics..." />

      ) : query.isError ? (
        <ErrorBox
          error={query.error}
          onRetry={() => query.refetch()}
        />

      ) : !summary || !waitlist ? (
        <ErrorBox
          error={new Error('Unexpected analytics response')}
        />

      ) : (
        <>
          <div className="admin-metrics">
            <Metric
              title="Appointment records"
              value={summary.total}
              detail="Includes historical rescheduled records"
              icon={CalendarDays}
            />

            <Metric
              title="Completed appointments"
              value={summary.completed}
              detail={`${summary.completionRate}% completion rate`}
              icon={CheckCircle2}
            />

            <Metric
              title="Completed service value"
              value={formatPrice(summary.completedValueMinor)}
              detail="Service value, not collected payments"
              icon={IndianRupee}
            />

            <Metric
              title="Offer acceptance rate"
              value={`${waitlist.acceptanceRate}%`}
              detail="Percentage of resolved offers accepted"
              icon={TrendingUp}
            />
          </div>

          <div className="admin-chart-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h3>Appointment activity</h3>

                  <p className="muted text-xs">
                    Daily scheduled appointments
                  </p>
                </div>
              </div>

              {data.daily?.length ? (
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.daily}>
                      <CartesianGrid
                        stroke="#242838"
                        vertical={false}
                        strokeDasharray="3 3"
                      />

                      <XAxis
                        dataKey="date"
                        tick={{ fill: '#9097aa', fontSize: 11 }}
                        tickFormatter={date => date.slice(5)}
                      />

                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#9097aa', fontSize: 11 }}
                      />

                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />

                      <Bar
                        dataKey="total"
                        name="Appointments"
                        fill="#8b5cf6"
                        radius={[4, 4, 0, 0]}
                      />

                      <Bar
                        dataKey="completed"
                        name="Completed"
                        fill="#22c55e"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

              ) : (
                <EmptyState
                  icon={CalendarDays}
                  title="No activity in this period"
                  description="Bookings will populate the chart."
                />
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h3>Waitlist outcomes</h3>
                  <p className="muted text-xs">
                    Offer conversion breakdown
                  </p>
                </div>
              </div>

              {outcomes.length ? (
                <div className="chart-area">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={outcomes}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="45%"
                        outerRadius="75%"
                        paddingAngle={3}
                      >
                        {outcomes.map(item => (
                          <Cell
                            key={item.name}
                            fill={colors[
                              ['Accepted', 'Declined', 'Expired', 'Pending']
                                .indexOf(item.name)
                            ]}
                            stroke="none"
                          />
                        ))}
                      </Pie>

                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

              ) : (
                <EmptyState
                  icon={ListOrdered}
                  title="No offers yet"
                  description="Waitlist outcomes will appear here."
                />
              )}
            </section>
          </div>

          <div className="two-fields">
            <section className="panel">
              <h3 className="font-semibold mb-4">
                Popular services
              </h3>

              {data.popularServices?.length ? (
                data.popularServices.map(item => (
                  <div
                    className="summary-line"
                    key={item.serviceId}
                  >
                    <span>{item.name}</span>
                    <strong>{item.bookings} bookings</strong>
                  </div>
                ))

              ) : (
                <p className="muted text-sm">
                  No service bookings in this period.
                </p>
              )}
            </section>

            <section className="panel">
              <h3 className="font-semibold mb-4">
                Current waitlist
              </h3>

              <div className="summary-line">
                <span>Waiting customers</span>
                <strong>{waitlist.waitingNow}</strong>
              </div>

              <div className="summary-line">
                <span>Customers with offers</span>
                <strong>{waitlist.offeredNow}</strong>
              </div>

              <p className="muted text-xs mt-4">
                Current queue counts are independent of the selected date range.
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

// ==========================================
// BUSINESS ADMIN WORKSPACE
// ==========================================

function Workspace({ id, user }) {
  const [tab, setTab] = useState('overview')

  const memberships = useQuery({
    queryKey: ['my-businesses', user.id],
    queryFn: getMyBusinesses,
  })

  const business = useQuery({
    queryKey: ['business', id],
    queryFn: () => getBusiness(id),
  })

  if (memberships.isPending || business.isPending) {
    return <Loading message="Opening business workspace..." />
  }

  if (memberships.error || business.error) {
    return (
      <ErrorBox error={memberships.error || business.error} />
    )
  }

  const membership = (memberships.data ?? [])
    .map(normalizeBusiness)
    .find(item => item.id === id)

  const ownsBusiness =
    String(business.data?.ownerId ?? '') === user.id

  if (
    !membership ||
    (
      membership.role !== 'BUSINESS_ADMIN' &&
      !ownsBusiness
    )
  ) {
    return (
      <div className="panel">
        <ErrorBox
          error={new Error('Business administrator access is required.')}
        />

        <Link to="/manage" className="secondary-btn w-fit">
          Back to my businesses
        </Link>
      </div>
    )
  }

  return (
    <div>
      <Link to="/manage" className="back-link">
        <ArrowLeft size={17} />
        My businesses
      </Link>

      <div className="page-heading">
        <div>
          <span className="eyebrow">BUSINESS ADMINISTRATION</span>

          <h1>{business.data?.name}</h1>

          <p className="muted">
            Manage your services, staff and scheduling operations.
          </p>
        </div>
      </div>

      <nav
        className="admin-tabs"
        aria-label="Business management"
      >
        {tabs.map(([value, label, Icon]) => (
          <button
            key={value}

            className={`admin-tab ${
              tab === value ? 'admin-tab-active' : ''
            }`}

            aria-pressed={tab === value}

            onClick={() => setTab(value)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && <Analytics id={id} />}
      {tab === 'services' && <AdminServices id={id} />}
      {tab === 'staff' && <AdminStaff id={id} />}
      {tab === 'appointments' && <AdminAppointments id={id} />}
      {tab === 'waitlist' && <AdminWaitlist id={id} />}
      {tab === 'activity' && <AdminActivity id={id} />}

      {tab === 'settings' && (
        <AdminSettings
          id={id}
          business={business.data}
        />
      )}
    </div>
  )
}

export default function BusinessAdmin({ user }) {
  const { businessId } = useParams()

  return (
    <Workspace
      key={businessId}
      id={businessId}
      user={user}
    />
  )
}
