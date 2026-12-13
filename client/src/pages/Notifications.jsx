
import { useState } from 'react'

import { Link } from 'react-router'

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  Bell,
  CheckCheck,
  Check,
  CalendarDays,
  Clock3,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import {
  getNotifications,
  markAsRead,
  markAllAsRead,
} from '../services/notifications.js'

import {
  formatDateTime,
} from '../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../components/Feedback.jsx'

function NotificationIcon({ type }) {
  if (type.startsWith('OFFER_')) {
    return <Clock3 size={20} />
  }

  if (type.startsWith('APPOINTMENT_')) {
    return <CalendarDays size={20} />
  }

  return <Bell size={20} />
}

function notificationPath(item) {
  if (
    item.entityType === 'OFFER' ||
    item.entityType === 'WAITLIST'
  ) {
    return '/waitlist'
  }

  if (item.entityType === 'APPOINTMENT') {
    return '/appointments'
  }

  return null
}

export default function Notifications({ user }) {
  const queryClient = useQueryClient()

  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)

  const query = useQuery({
    queryKey: [
      'notifications',
      user.id,
      'inbox',
      page,
      unreadOnly,
    ],

    queryFn: () =>
      getNotifications(page, 20, unreadOnly),

    refetchInterval: 30000,
  })

  const mutation = useMutation({
    mutationFn: ({ action, id }) =>
      action === 'all'
        ? markAllAsRead()
        : markAsRead(id),

    onSuccess: async (_, variables) => {
      if (variables.action === 'all') {
        setPage(1)
      }

      await queryClient.invalidateQueries({
        queryKey: ['notifications'],
      })
    },
  })

  const items = query.data?.items ?? []
  const unreadCount = query.data?.unreadCount
  const total = query.data?.total ?? 0

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">STAY UPDATED</span>

          <h1>Notifications</h1>

          <p className="muted">
            {unreadCount == null
              ? 'Your appointment and waitlist updates.'
              : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
          </p>
        </div>

        <button
          className="secondary-btn"

          disabled={
            mutation.isPending ||
            unreadCount == null ||
            unreadCount === 0
          }

          onClick={() =>
            mutation.mutate({ action: 'all' })
          }
        >
          <CheckCheck size={18} />
          Mark all as read
        </button>
      </div>

      <div className="filter-row">
        <button
          className={`filter-chip ${
            !unreadOnly ? 'filter-active' : ''
          }`}

          onClick={() => {
            setUnreadOnly(false)
            setPage(1)
          }}
        >
          All notifications
        </button>

        <button
          className={`filter-chip ${
            unreadOnly ? 'filter-active' : ''
          }`}

          onClick={() => {
            setUnreadOnly(true)
            setPage(1)
          }}
        >
          Unread only
        </button>
      </div>

      {mutation.error && (
        <ErrorBox error={mutation.error} />
      )}

      {query.isPending ? (
        <Loading message="Loading notifications..." />

      ) : query.isError ? (
        <ErrorBox
          error={query.error}
          onRetry={() => query.refetch()}
        />

      ) : (
        <>
          <div className="panel">
            {items.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="You're all caught up"
                description="New appointment and waitlist updates will appear here."
              />

            ) : items.map(item => {
              const path = notificationPath(item)

              return (
                <article
                  className={`inbox-row ${
                    item.readAt ? '' : 'inbox-unread'
                  }`}
                  key={item.id}
                >
                  <span className="stat-icon">
                    <NotificationIcon type={item.type} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <strong>{item.title}</strong>

                      {!item.readAt && (
                        <span
                          className="unread-dot"
                          aria-label="Unread"
                        />
                      )}
                    </div>

                    <p className="muted text-sm mt-2">
                      {item.message}
                    </p>

                    <small className="muted block mt-3">
                      {formatDateTime(item.createdAt)}
                    </small>

                    {path && (
                      <Link
                        to={path}
                        className="notification-link"
                      >
                        View details
                        <ArrowUpRight size={14} />
                      </Link>
                    )}
                  </div>

                  {!item.readAt && (
                    <button
                      className="secondary-btn"

                      disabled={mutation.isPending}

                      onClick={() =>
                        mutation.mutate({
                          action: 'read',
                          id: item.id,
                        })
                      }
                    >
                      <Check size={16} />
                      Mark read
                    </button>
                  )}
                </article>
              )
            })}
          </div>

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
              disabled={page * 20 >= total}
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
