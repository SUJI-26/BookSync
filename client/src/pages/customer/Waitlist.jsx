
import {
  useEffect,
  useState,
} from 'react'

import {
  Link,
  useLocation,
} from 'react-router'

import {
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  ListOrdered,
  Timer,
  CalendarDays,
  CheckCircle2,
  XCircle,
  RefreshCw,
  LoaderCircle,
} from 'lucide-react'

import {
  getMyWaitlist,
  getMyOffers,
  withdrawWaitlist,
  respondToOffer,
} from '../../services/customer.js'

import {
  countdown,
  formatPrice,
  formatDateTime,
} from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

export default function Waitlist({ user }) {
  const location = useLocation()
  const queryClient = useQueryClient()

  const [now, setNow] = useState(Date.now)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)

  const [message, setMessage] = useState(
    location.state?.message || ''
  )

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      1000
    )

    return () => clearInterval(timer)
  }, [])

  const waitlist = useQuery({
    queryKey: ['waitlist', user.id, 'entries'],
    queryFn: getMyWaitlist,
    refetchInterval: 15000,
  })

  const offers = useQuery({
    queryKey: ['offers', user.id],
    queryFn: getMyOffers,
    refetchInterval: 15000,
  })

  const activeOffers = (offers.data ?? []).filter(
    item =>
      item.status === 'PENDING' &&
      new Date(item.expiresAt).getTime() > now
  )

  const offerHistory = (offers.data ?? []).filter(
    item =>
      item.status !== 'PENDING' ||
      new Date(item.expiresAt).getTime() <= now
  )

  const entries = waitlist.data ?? []

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['waitlist'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['offers'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['appointments'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['notifications'],
      }),

      queryClient.invalidateQueries({
        queryKey: ['availability'],
      }),
    ])
  }

  async function handleOffer(item, action) {
    if (busy) return

    const confirmed = window.confirm(
      action === 'accept'
        ? 'Accept this offer and confirm your appointment?'
        : 'Decline this offer and release the reserved time?'
    )

    if (!confirmed) return

    setBusy(`${item.id}:${action}`)
    setError(null)
    setMessage('')

    try {
      await respondToOffer(
        item.businessId,
        item.id,
        action
      )

      setMessage(
        action === 'accept'
          ? 'Offer accepted. Your appointment is confirmed.'
          : 'Offer declined.'
      )

    } catch (error) {
      setError(error)

    } finally {
      await refresh().catch(() => {})
      setBusy(null)
    }
  }

  async function handleWithdraw(item) {
    if (busy) return

    if (!window.confirm('Withdraw this waitlist entry?')) {
      return
    }

    setBusy(`${item.id}:withdraw`)
    setError(null)
    setMessage('')

    try {
      await withdrawWaitlist(
        item.businessId,
        item.id
      )

      setMessage('Waitlist entry withdrawn.')

    } catch (error) {
      setError(error)

    } finally {
      await refresh().catch(() => {})
      setBusy(null)
    }
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            SMART SCHEDULING
          </span>

          <h1>My waitlist</h1>

          <p className="muted">
            Track your queue entries and appointment offers.
          </p>
        </div>

        <button
          className="secondary-btn"

          onClick={() => {
            void refresh()
          }}

          disabled={
            waitlist.isFetching ||
            offers.isFetching
          }
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {message && (
        <div role="status" className="info-box mb-5">
          {message}

          <Link
            to="/appointments"
            className="text-violet-300 underline ml-3"
          >
            My appointments
          </Link>
        </div>
      )}

      {error && <ErrorBox error={error} />}

      {/* ACTIVE OFFERS */}

      <section className="panel mb-5">
        <div className="panel-heading">
          <div>
            <h3>Available appointment offers</h3>

            <p className="muted text-xs">
              Accept before the reservation expires.
            </p>
          </div>

          <Timer size={22} />
        </div>

        {offers.isPending ? (
          <Loading />

        ) : offers.isError ? (
          <ErrorBox
            error={offers.error}
            onRetry={() => offers.refetch()}
          />

        ) : activeOffers.length === 0 ? (
          <EmptyState
            icon={Timer}
            title="No active offers"
            description="Eligible released appointments will appear here."
          />

        ) : (
          <div className="offer-grid">
            {activeOffers.map(item => (
              <article className="offer-card" key={item.id}>
                <div className="flex justify-between items-center gap-3">
                  <span className="status-pill status-offered">
                    SLOT RESERVED
                  </span>

                  <span className="offer-timer">
                    <Timer size={17} />
                    {countdown(item.expiresAt, now)}
                  </span>
                </div>

                <h2 className="font-semibold text-xl mt-5">
                  {item.serviceName}
                </h2>

                <p className="location-text mt-3">
                  <CalendarDays size={16} />
                  {formatDateTime(item.startAt)}
                </p>

                <div className="summary-line mt-3">
                  <span>Duration</span>
                  <strong>{item.durationMinutes} min</strong>
                </div>

                <div className="summary-line">
                  <span>Price</span>
                  <strong>{formatPrice(item.priceMinor)}</strong>
                </div>

                <div className="flex flex-wrap gap-3 mt-5">
                  <button
                    className="primary-btn flex-1"
                    disabled={Boolean(busy)}
                    onClick={() => handleOffer(item, 'accept')}
                  >
                    {busy === `${item.id}:accept`
                      ? <LoaderCircle size={17} className="animate-spin" />
                      : <CheckCircle2 size={17} />}

                    Accept
                  </button>

                  <button
                    className="secondary-btn"
                    disabled={Boolean(busy)}
                    onClick={() => handleOffer(item, 'decline')}
                  >
                    <XCircle size={17} />
                    Decline
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* WAITLIST ENTRIES */}

      <section className="panel mb-5">
        <div className="panel-heading">
          <div>
            <h3>Waitlist entries</h3>

            <p className="muted text-xs">
              Your current and previous queue registrations.
            </p>
          </div>

          <ListOrdered size={22} />
        </div>

        {waitlist.isPending ? (
          <Loading />

        ) : waitlist.isError ? (
          <ErrorBox
            error={waitlist.error}
            onRetry={() => waitlist.refetch()}
          />

        ) : entries.length === 0 ? (
          <EmptyState
            icon={ListOrdered}
            title="No waitlist entries"
            description="Join a waitlist from a business booking page."
          />

        ) : (
          entries.map(item => (
            <article
              key={item.id}
              className="waitlist-row"
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-3 items-center">
                  <strong>Preferred appointment</strong>

                  <span className={`status-pill status-${
                    item.status.toLowerCase()
                  }`}>
                    {item.status}
                  </span>
                </div>

                <p className="muted text-sm mt-2">
                  From {formatDateTime(item.earliestStartAt)}
                </p>

                <p className="muted text-sm mt-1">
                  Until {formatDateTime(item.latestStartAt)}
                </p>

                <p className="muted text-xs mt-2">
                  {item.staffId
                    ? 'Specific staff preference'
                    : 'Any eligible staff member'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/explore/${item.businessId}`}
                  className="secondary-btn"
                >
                  Business
                </Link>

                {item.status === 'WAITING' && (
                  <button
                    className="danger-btn"
                    disabled={Boolean(busy)}
                    onClick={() => handleWithdraw(item)}
                  >
                    Withdraw
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </section>

      {/* OFFER HISTORY */}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Offer history</h3>

            <p className="muted text-xs">
              Accepted, declined and expired offers.
            </p>
          </div>
        </div>

        {offers.isPending ? (
          <Loading />

        ) : offers.isError ? (
          <ErrorBox error={offers.error} />

        ) : offerHistory.length === 0 ? (
          <EmptyState
            icon={Timer}
            title="No previous offers"
            description="Resolved appointment offers will appear here."
          />

        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Appointment</th>
                  <th>Price</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {offerHistory.map(item => (
                  <tr key={item.id}>
                    <td>{item.serviceName}</td>

                    <td>
                      {formatDateTime(item.startAt)}
                    </td>

                    <td>
                      {formatPrice(item.priceMinor)}
                    </td>

                    <td>
                      <span className="status-pill">
                        {item.status === 'PENDING'
                          ? 'EXPIRY PROCESSING'
                          : item.status}
                      </span>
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
