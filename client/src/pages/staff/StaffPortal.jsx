
import { useState } from 'react'

import {
  Link,
  useParams,
} from 'react-router'

import { useQuery } from '@tanstack/react-query'

import {
  Building2,
  CalendarDays,
  Clock3,
  ArrowLeft,
  ArrowRight,
  Users,
} from 'lucide-react'

import {
  getMyBusinesses,
} from '../../services/admin.js'

import {
  getOwnStaffProfile,
} from '../../services/staff.js'

import {
  normalizeBusiness,
} from '../admin/Businesses.jsx'

import {
  AdminAppointments,
} from '../admin/AdminOperations.jsx'

import StaffSchedule from './StaffSchedule.jsx'

import { getId } from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

// ==========================================
// STAFF WORKSPACE DIRECTORY
// ==========================================

export function StaffBusinesses({ user }) {
  const query = useQuery({
    queryKey: ['my-businesses', user.id],
    queryFn: getMyBusinesses,
  })

  const businesses = (query.data ?? [])
    .map(normalizeBusiness)
    .filter(item => item.role === 'STAFF')

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">STAFF PORTAL</span>

          <h1>My staff workspaces</h1>

          <p className="muted">
            Manage your assigned appointments and availability.
          </p>
        </div>
      </div>

      {query.isPending ? (
        <Loading />

      ) : query.isError ? (
        <ErrorBox
          error={query.error}
          onRetry={() => query.refetch()}
        />

      ) : businesses.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={Users}
            title="No staff memberships"
            description="A business administrator must add your registered account to their team."
          />
        </div>

      ) : (
        <div className="business-grid">
          {businesses.map(item => (
            <article
              className="business-card"
              key={item.id}
            >
              <div className="business-cover">
                <Building2 size={40} />

                <span className="category-tag">
                  STAFF
                </span>
              </div>

              <div className="business-card-body">
                <h2>{item.name}</h2>

                <p className="muted text-sm mb-5">
                  {item.address?.city || 'Business workspace'}
                </p>

                <Link
                  to={`/staff/${item.id}`}
                  className="primary-btn"
                >
                  Open workspace
                  <ArrowRight size={16} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

// ==========================================
// INDIVIDUAL STAFF WORKSPACE
// ==========================================

function Workspace({ businessId, user }) {
  const [tab, setTab] = useState('appointments')

  const memberships = useQuery({
    queryKey: ['my-businesses', user.id],
    queryFn: getMyBusinesses,
  })

  const membership = (memberships.data ?? [])
    .map(normalizeBusiness)
    .find(item =>
      item.id === businessId &&
      item.role === 'STAFF'
    )

  const staff = useQuery({
    queryKey: [
      'staff-portal',
      businessId,
      'profile',
      user.id,
    ],

    queryFn: () =>
      getOwnStaffProfile(businessId),

    enabled: Boolean(membership),
  })

  if (memberships.isPending) {
    return <Loading message="Opening staff workspace..." />
  }

  if (memberships.isError) {
    return <ErrorBox error={memberships.error} />
  }

  if (!membership) {
    return (
      <div className="panel">
        <ErrorBox
          error={new Error(
            'Staff membership is required.'
          )}
        />

        <Link to="/staff" className="secondary-btn w-fit">
          Back to staff workspaces
        </Link>
      </div>
    )
  }

  if (staff.isPending) {
    return <Loading message="Loading staff profile..." />
  }

  if (staff.isError) {
    return (
      <div className="panel">
        <ErrorBox
          error={staff.error}
          onRetry={() => staff.refetch()}
        />

        <p className="muted text-sm mb-5">
          Ask the business administrator to create an active
          staff profile and assign services to your account.
        </p>

        <Link to="/staff" className="secondary-btn w-fit">
          Back to staff workspaces
        </Link>
      </div>
    )
  }

  if (!getId(staff.data) || staff.data.isActive === false) {
    return (
      <ErrorBox
        error={new Error('An active staff profile is required.')}
      />
    )
  }

  return (
    <div>
      <Link to="/staff" className="back-link">
        <ArrowLeft size={17} />
        Staff workspaces
      </Link>

      <div className="page-heading">
        <div>
          <span className="eyebrow">STAFF WORKSPACE</span>

          <h1>{membership.name}</h1>

          <p className="muted">
            {staff.data.designation || 'Staff member'}
          </p>
        </div>

        <span className="status-pill status-completed">
          ACTIVE STAFF
        </span>
      </div>

      <nav className="admin-tabs">
        <button
          className={`admin-tab ${
            tab === 'appointments'
              ? 'admin-tab-active'
              : ''
          }`}

          onClick={() => setTab('appointments')}
          aria-pressed={tab === 'appointments'}
        >
          <CalendarDays size={17} />
          Assigned appointments
        </button>

        <button
          className={`admin-tab ${
            tab === 'schedule'
              ? 'admin-tab-active'
              : ''
          }`}

          onClick={() => setTab('schedule')}
          aria-pressed={tab === 'schedule'}
        >
          <Clock3 size={17} />
          My availability
        </button>
      </nav>

      {tab === 'appointments' && (
        <AdminAppointments
          id={businessId}
          staffOnly
        />
      )}

      {tab === 'schedule' && (
        <StaffSchedule
          businessId={businessId}
          profile={staff.data}
        />
      )}
    </div>
  )
}

export default function StaffPortal({ user }) {
  const { businessId } = useParams()

  return (
    <Workspace
      key={businessId}
      businessId={businessId}
      user={user}
    />
  )
}
