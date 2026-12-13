
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import {
  Search,
  Building2,
  MapPin,
  ArrowRight,
  Scissors,
  Stethoscope,
  BriefcaseBusiness,
  Wrench,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import { listBusinesses } from '../../services/customer.js'
import { getId } from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

const categories = [
  { value: 'ALL', label: 'All businesses' },
  { value: 'SALON', label: 'Salons' },
  { value: 'CLINIC', label: 'Clinics' },
  { value: 'CONSULTING', label: 'Consulting' },
  { value: 'SERVICE_CENTER', label: 'Service centers' },
  { value: 'OTHER', label: 'Other' },
]

const categoryIcons = {
  SALON: Scissors,
  CLINIC: Stethoscope,
  CONSULTING: BriefcaseBusiness,
  SERVICE_CENTER: Wrench,
  OTHER: Building2,
}

export default function Explore() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('ALL')
  const [page, setPage] = useState(1)

  const businesses = useQuery({
    queryKey: ['businesses', 'public', page],
    queryFn: () => listBusinesses(page),
  })

  const allItems = businesses.data?.items ?? []

  const filtered = allItems.filter(item => {
    const matchesCategory =
      category === 'ALL' ||
      item.category === category

    const keyword = search.trim().toLowerCase()

    const matchesSearch = [
      item.name,
      item.description,
      item.address?.city,
      item.category,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(keyword)

    return matchesCategory && matchesSearch
  })

  const hasNext =
    businesses.data?.total != null
      ? page * 12 < businesses.data.total
      : allItems.length === 12

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">DISCOVER</span>
          <h1>Explore businesses</h1>

          <p className="muted">
            Find services and book your next appointment.
          </p>
        </div>
      </div>

      <div className="search-box">
        <Search size={20} />

        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by business, service category or city"
          aria-label="Search businesses"
        />
      </div>

      <div className="filter-row">
        {categories.map(item => (
          <button
            key={item.value}

            className={
              `filter-chip ${
                category === item.value
                  ? 'filter-active'
                  : ''
              }`
            }

            onClick={() => setCategory(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="muted text-xs mb-4">
        Search and category filters apply to the current page.
      </p>

      {businesses.isPending ? (
        <Loading message="Loading businesses..." />

      ) : businesses.isError ? (
        <ErrorBox
          error={businesses.error}
          onRetry={() => businesses.refetch()}
        />

      ) : (
        <>
          {filtered.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon={Building2}
                title="No matching businesses"
                description="Try another search, category or page."
              />
            </div>

          ) : (
            <div className="business-grid">
              {filtered.map(item => {
                const Icon =
                  categoryIcons[item.category] ||
                  Building2

                return (
                  <article
                    key={getId(item)}
                    className="business-card"
                  >
                    <div className="business-cover">
                      <Icon size={43} strokeWidth={1.3} />

                      <span className="category-tag">
                        {item.category?.replaceAll('_', ' ')}
                      </span>
                    </div>

                    <div className="business-card-body">
                      <h2>{item.name}</h2>

                      <div className="location-text">
                        <MapPin size={15} />

                        {[
                          item.address?.city,
                          item.address?.state,
                        ].filter(Boolean).join(', ') ||
                          'Location not specified'}
                      </div>

                      <p className="business-description">
                        {item.description ||
                          'View available services and appointment times.'}
                      </p>

                      <Link
                        to={`/explore/${getId(item)}`}
                        className="primary-btn"
                      >
                        View services
                        <ArrowRight size={17} />
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <div className="pagination">
            <button
              className="secondary-btn"
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <span className="muted text-sm">
              Page {page}
            </span>

            <button
              className="secondary-btn"
              disabled={!hasNext}
              onClick={() => setPage(p => p + 1)}
            >
              Next
              <ChevronRight size={17} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
