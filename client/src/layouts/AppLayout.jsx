
import { useState } from 'react'

import {
  Link,
  NavLink,
  Outlet,
  useNavigate,
  useLocation,
} from 'react-router'

import { useQuery } from '@tanstack/react-query'

import {
  CalendarDays,
  LayoutDashboard,
  Compass,
  ListOrdered,
  Building2,
  Users,
  Bell,
  UserRound,
  LogOut,
  Menu,
  X,
} from 'lucide-react'

import { useRealtime } from '../hooks/useRealtime.js'

import {
  getNotifications,
} from '../services/notifications.js'

import { ErrorBox } from '../components/Feedback.jsx'

const customerNavigation = [
  {
    label: 'Overview',
    path: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Explore businesses',
    path: '/explore',
    icon: Compass,
  },
  {
    label: 'My appointments',
    path: '/appointments',
    icon: CalendarDays,
  },
  {
    label: 'My waitlist',
    path: '/waitlist',
    icon: ListOrdered,
  },
]

const businessNavigation = [
  {
    label: 'My businesses',
    path: '/manage',
    icon: Building2,
  },
  {
    label: 'Staff workspace',
    path: '/staff',
    icon: Users,
  },
]

const accountNavigation = [
  {
    label: 'Notifications',
    path: '/notifications',
    icon: Bell,
  },
  {
    label: 'Profile settings',
    path: '/profile',
    icon: UserRound,
  },
]

const navigation = [
  ...customerNavigation,
  ...businessNavigation,
  ...accountNavigation,
]

function NotificationBadge({ count }) {
  if (!(count > 0)) return null

  return (
    <span className="notification-badge">
      {count > 99 ? '99+' : count}
    </span>
  )
}

function NavigationGroup({
  title,
  items,
  onNavigate,
  unreadCount,
}) {
  return (
    <div className="sidebar-group">
      <div className="workspace-label">
        {title}
      </div>

      <nav className="sidebar-nav">
        {items.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            onClick={onNavigate}

            className={({ isActive }) =>
              `nav-item ${
                isActive ? 'nav-active' : ''
              }`
            }
          >
            <Icon size={19} />

            <span className="flex-1">
              {label}
            </span>

            {path === '/notifications' && (
              <NotificationBadge count={unreadCount} />
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

export default function AppLayout({ auth }) {
  const navigate = useNavigate()
  const location = useLocation()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [error, setError] = useState(null)

  const user = auth.user

  const realtimeStatus = useRealtime(user.id)

  const notifications = useQuery({
    queryKey: [
      'notifications',
      user.id,
      'badge',
    ],

    queryFn: () =>
      getNotifications(1, 1),

    refetchInterval: 30000,
  })

  const unreadCount =
    notifications.data?.unreadCount

  const initials = (
    user.fullName || user.email || 'User'
  )
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const currentPage = navigation.find(
    item =>
      location.pathname === item.path ||
      location.pathname.startsWith(`${item.path}/`)
  )

  function closeMenu() {
    setMobileOpen(false)
  }

  async function handleLogout() {
    setError(null)

    try {
      await auth.logout()

      navigate('/login', {
        replace: true,
      })

    } catch (error) {
      setError(error)
    }
  }

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={closeMenu}
        />
      )}

      <aside className={`sidebar ${
        mobileOpen ? 'sidebar-open' : ''
      }`}>
        <div className="sidebar-brand">
          <span className="logo-icon">
            <CalendarDays size={21} />
          </span>

          <div>
            <strong>BookSync</strong>
            <small>Workspace</small>
          </div>

          <button
            className="mobile-close"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            <X size={21} />
          </button>
        </div>

        <NavigationGroup
          title="CUSTOMER PORTAL"
          items={customerNavigation}
          onNavigate={closeMenu}
        />

        <NavigationGroup
          title="BUSINESS WORKSPACE"
          items={businessNavigation}
          onNavigate={closeMenu}
        />

        <NavigationGroup
          title="ACCOUNT"
          items={accountNavigation}
          onNavigate={closeMenu}
          unreadCount={unreadCount}
        />

        <div className="sidebar-bottom">
          {error && <ErrorBox error={error} />}

          <Link
            to="/profile"
            className="user-card"
            onClick={closeMenu}
          >
            <div className="avatar">
              {initials}
            </div>

            <div className="min-w-0">
              <p className="truncate font-medium">
                {user.fullName || 'BookSync user'}
              </p>

              <p className="truncate muted text-xs">
                {user.email}
              </p>
            </div>
          </Link>

          <button
            className="nav-item logout-btn"
            onClick={handleLogout}
            disabled={auth.isLoggingOut}
          >
            <LogOut size={18} />

            {auth.isLoggingOut
              ? 'Signing out...'
              : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <button
              className="menu-toggle"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={22} />
            </button>

            <span>
              {currentPage?.label || 'Workspace'}
            </span>
          </div>

          <div className="topbar-actions">
            <span
              className="connection-status"
              role="status"
            >
              <span className={`connection-dot ${
                realtimeStatus === 'connected'
                  ? 'connection-live'
                  : ''
              }`} />

              <span className="connection-label">
                {realtimeStatus === 'connected'
                  ? 'Live updates'
                  : realtimeStatus === 'connecting'
                    ? 'Connecting'
                    : 'Polling mode'}
              </span>
            </span>

            <Link
              className="notification-trigger"
              to="/notifications"
              aria-label="Open notifications"
            >
              <Bell size={21} />

              <NotificationBadge count={unreadCount} />
            </Link>

            <Link
              to="/profile"
              className="avatar avatar-small"
              aria-label="Open profile"
            >
              {initials}
            </Link>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
