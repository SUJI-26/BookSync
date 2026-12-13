
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router'

import { useAuth } from './hooks/useAuth.js'

import AuthPage from './pages/auth/AuthPage.jsx'
import Dashboard from './pages/Dashboard.jsx'
import AppLayout from './layouts/AppLayout.jsx'

import Explore from './pages/customer/Explore.jsx'
import Booking from './pages/customer/Booking.jsx'
import Appointments from './pages/customer/Appointments.jsx'
import Waitlist from './pages/customer/Waitlist.jsx'

import Businesses from './pages/admin/Businesses.jsx'
import BusinessAdmin from './pages/admin/BusinessAdmin.jsx'

import StaffPortal, {
  StaffBusinesses,
} from './pages/staff/StaffPortal.jsx'

import Notifications from './pages/Notifications.jsx'
import Profile from './pages/Profile.jsx'

import {
  Loading,
  ErrorBox,
} from './components/Feedback.jsx'

function BookingRoute({ user }) {
  const location = useLocation()

  return (
    <Booking
      key={`${location.pathname}${location.search}`}
      user={user}
    />
  )
}

export default function App() {
  const auth = useAuth()

  if (auth.isLoading) {
    return (
      <div className="full-screen-center">
        <Loading message="Connecting to BookSync..." />
      </div>
    )
  }

  if (auth.error) {
    return (
      <div className="full-screen-center">
        <ErrorBox
          error={auth.error}
          onRetry={() => auth.retry()}
        />
      </div>
    )
  }

  const user = auth.user

  return (
    <Routes>
      {/* PUBLIC ROUTES */}

      <Route
        path="/"
        element={
          <Navigate
            to={user ? '/dashboard' : '/login'}
            replace
          />
        }
      />

      <Route
        path="/login"
        element={
          user
            ? <Navigate to="/dashboard" replace />
            : <AuthPage
                key="login"
                mode="login"
                auth={auth}
              />
        }
      />

      <Route
        path="/register"
        element={
          user
            ? <Navigate to="/dashboard" replace />
            : <AuthPage
                key="register"
                mode="register"
                auth={auth}
              />
        }
      />

      {/* AUTHENTICATED APPLICATION */}

      <Route
        element={
          user
            ? <AppLayout key={user.id} auth={auth} />
            : <Navigate to="/login" replace />
        }
      >
        <Route
          path="/dashboard"
          element={
            user ? <Dashboard user={user} /> : null
          }
        />

        <Route
          path="/explore"
          element={<Explore />}
        />

        <Route
          path="/explore/:businessId"
          element={
            user ? <BookingRoute user={user} /> : null
          }
        />

        <Route
          path="/appointments"
          element={
            user ? <Appointments user={user} /> : null
          }
        />

        <Route
          path="/waitlist"
          element={
            user ? <Waitlist user={user} /> : null
          }
        />

        {/* BUSINESS ADMIN PORTAL */}

        <Route
          path="/manage"
          element={
            user ? <Businesses user={user} /> : null
          }
        />

        <Route
          path="/manage/:businessId"
          element={
            user ? <BusinessAdmin user={user} /> : null
          }
        />

        {/* STAFF PORTAL */}

        <Route
          path="/staff"
          element={
            user ? <StaffBusinesses user={user} /> : null
          }
        />

        <Route
          path="/staff/:businessId"
          element={
            user ? <StaffPortal user={user} /> : null
          }
        />

        {/* NOTIFICATIONS AND ACCOUNT */}

        <Route
          path="/notifications"
          element={
            user ? <Notifications user={user} /> : null
          }
        />

        <Route
          path="/profile"
          element={
            user ? <Profile user={user} /> : null
          }
        />
      </Route>

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  )
}
