
import { useState } from 'react'
import { Link } from 'react-router'

import {
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  Building2,
  Plus,
  MapPin,
  ArrowRight,
} from 'lucide-react'

import {
  getMyBusinesses,
  createBusiness,
} from '../../services/admin.js'

import { getId } from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

const categories = [
  'SALON',
  'CLINIC',
  'CONSULTING',
  'SERVICE_CENTER',
  'OTHER',
]

export function normalizeBusiness(item) {
  const business = item.business ?? item

  return {
    ...business,
    id: getId(business),
    role: item.role ?? item.membership?.role ?? business.role,
  }
}

export default function Businesses({ user }) {
  const queryClient = useQueryClient()

  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [message, setMessage] = useState('')

  const query = useQuery({
    queryKey: ['my-businesses', user.id],
    queryFn: getMyBusinesses,
  })

  const businesses = (query.data ?? [])
    .map(normalizeBusiness)

  async function handleCreate(event) {
    event.preventDefault()

    if (busy) return

    const form = new FormData(event.currentTarget)

    setBusy(true)
    setError(null)
    setMessage('')

    try {
      const name = String(form.get('name')).trim()

      await createBusiness({
        name,
        slug: String(form.get('slug')).trim().toLowerCase(),
        category: form.get('category'),
        description: String(form.get('description')).trim(),

        address: {
          line1: String(form.get('line1')).trim(),
          city: String(form.get('city')).trim(),
          state: String(form.get('state')).trim(),
          postalCode: String(form.get('postalCode')).trim(),
        },
      })

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['my-businesses'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['businesses'],
        }),
      ])

      setMessage('Business created successfully.')
      setShowForm(false)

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
          <span className="eyebrow">BUSINESS WORKSPACE</span>
          <h1>My businesses</h1>
          <p className="muted">
            Create and manage your business workspaces.
          </p>
        </div>

        <button
          className="primary-btn"
          disabled={busy}
          onClick={() => {
            setShowForm(value => !value)
            setError(null)
          }}
        >
          <Plus size={18} />
          {showForm ? 'Close form' : 'Create business'}
        </button>
      </div>

      {message && (
        <div className="info-box mb-5" role="status">
          {message}
        </div>
      )}

      {error && <ErrorBox error={error} />}

      {showForm && (
        <section className="panel mb-6">
          <h2 className="font-semibold text-xl">
            Register a business
          </h2>

          <form
            className="form-stack"
            onSubmit={handleCreate}
          >
            <fieldset disabled={busy} className="form-stack !mt-0">
              <div className="two-fields">
                <div className="field">
                  <label>Business name</label>
                  <input name="name" required minLength={2} />
                </div>

                <div className="field">
                  <label>Unique business slug</label>
                  <input
                    name="slug"
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    placeholder="my-business"
                  />
                </div>
              </div>

              <div className="field">
                <label>Category</label>
                <select name="category" required>
                  {categories.map(category => (
                    <option key={category} value={category}>
                      {category.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Description</label>
                <textarea name="description" rows={3} />
              </div>

              <div className="field">
                <label>Street address</label>
                <input name="line1" required />
              </div>

              <div className="two-fields">
                <div className="field">
                  <label>City</label>
                  <input name="city" required />
                </div>

                <div className="field">
                  <label>State</label>
                  <input name="state" required />
                </div>
              </div>

              <div className="field">
                <label>Postal code</label>
                <input
                  name="postalCode"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                />
              </div>

              <button className="primary-btn" type="submit">
                {busy ? 'Creating...' : 'Register business'}
              </button>
            </fieldset>
          </form>
        </section>
      )}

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
            icon={Building2}
            title="No business workspaces"
            description="Register your first business to get started."
          />
        </div>

      ) : (
        <div className="business-grid">
          {businesses.map(business => (
            <article
              className="business-card"
              key={business.id}
            >
              <div className="business-cover">
                <Building2 size={42} strokeWidth={1.3} />

                <span className="category-tag">
                  {business.role?.replaceAll('_', ' ') ||
                    'MEMBER'}
                </span>
              </div>

              <div className="business-card-body">
                <h2>{business.name}</h2>

                <p className="location-text mb-5">
                  <MapPin size={15} />

                  {[
                    business.address?.city,
                    business.address?.state,
                  ].filter(Boolean).join(', ')}
                </p>

                {business.role === 'STAFF' ? (
<Link
  className="primary-btn"
  to={`/staff/${business.id}`}
>
  Open staff workspace
  <ArrowRight size={17} />
</Link>
                ) : (
                  <Link
                    className="primary-btn"
                    to={`/manage/${business.id}`}
                  >
                    Manage business
                    <ArrowRight size={17} />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
