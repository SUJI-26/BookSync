
import { useState } from 'react'

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  Plus,
  Pencil,
  Trash2,
  Users,
  Layers3,
} from 'lucide-react'

import {
  getManagedServices,
  createService,
  updateService,
  deactivateService,
  getManagedStaff,
  getMemberships,
  addMembership,
  createStaff,
  updateStaff,
  deactivateStaff,
} from '../../services/admin.js'

import {
  formatPrice,
  getId,
} from '../../utils/format.js'

import {
  Loading,
  ErrorBox,
  EmptyState,
} from '../../components/Feedback.jsx'

function useCatalogMutation(id, mutationFn) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['admin', id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['services', id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff', id],
        }),
        queryClient.invalidateQueries({
          queryKey: ['availability', id],
        }),
      ])
    },
  })
}

function ActiveStatus({ active }) {
  return (
    <span className={`status-pill ${
      active ? 'status-completed' : 'status-cancelled'
    }`}>
      {active ? 'ACTIVE' : 'INACTIVE'}
    </span>
  )
}

// ==========================================
// SERVICE FORM
// ==========================================

function ServiceForm({ item, onSave, busy, onClose }) {
  function submit(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    onSave({
      name: String(form.get('name')).trim(),
      description: String(form.get('description')).trim(),
      category: String(form.get('category')).trim(),

      durationMinutes: Number(form.get('duration')),
      priceMinor: Math.round(Number(form.get('price')) * 100),
    })
  }

  return (
    <form
      className="form-stack admin-editor"
      onSubmit={submit}
    >
      <fieldset
        disabled={busy}
        className="form-stack !mt-0"
      >
        <h3 className="font-semibold">
          {item ? 'Edit service' : 'Create service'}
        </h3>

        <div className="two-fields">
          <div className="field">
            <label>Service name</label>
            <input
              name="name"
              defaultValue={item?.name ?? ''}
              required
            />
          </div>

          <div className="field">
            <label>Category</label>
            <input
              name="category"
              defaultValue={item?.category ?? 'General'}
              required
            />
          </div>
        </div>

        <div className="field">
          <label>Description</label>

          <textarea
            name="description"
            rows={3}
            defaultValue={item?.description ?? ''}
          />
        </div>

        <div className="two-fields">
          <div className="field">
            <label>Duration (minutes)</label>

            <select
              name="duration"
              defaultValue={item?.durationMinutes ?? 30}
            >
              {Array.from(
                { length: 12 },
                (_, index) => (index + 1) * 15
              ).map(minutes => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Price (₹)</label>

            <input
              name="price"
              type="number"
              min={0}
              max={1000000}
              step="0.01"
              defaultValue={(item?.priceMinor ?? 0) / 100}
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button className="primary-btn" type="submit">
            {busy ? 'Saving...' : 'Save service'}
          </button>

          <button
            className="secondary-btn"
            type="button"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  )
}

// ==========================================
// SERVICES MANAGEMENT
// ==========================================

export function AdminServices({ id }) {
  const [editor, setEditor] = useState(null)

  const query = useQuery({
    queryKey: ['admin', id, 'services'],
    queryFn: () => getManagedServices(id),
  })

  const mutation = useCatalogMutation(
    id,

    ({ action, item, input }) => {
      if (action === 'delete') {
        return deactivateService(id, getId(item))
      }

      return item
        ? updateService(id, getId(item), input)
        : createService(id, input)
    }
  )

  function openEditor(item = null) {
    mutation.reset()
    setEditor({ item })
  }

  function save(input) {
    mutation.mutate(
      {
        action: 'save',
        item: editor.item,
        input,
      },
      {
        onSuccess: () => setEditor(null),
      }
    )
  }

  function deactivate(item) {
    if (!window.confirm(`Deactivate ${item.name}?`)) return

    mutation.mutate({
      action: 'delete',
      item,
    })
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Service catalogue</h3>
          <p className="muted text-xs">
            Manage available services, durations and pricing.
          </p>
        </div>

        <button
          className="primary-btn"
          disabled={mutation.isPending}
          onClick={() => openEditor()}
        >
          <Plus size={17} />
          Add service
        </button>
      </div>

      {mutation.error && (
        <ErrorBox error={mutation.error} />
      )}

      {editor && (
        <ServiceForm
          key={getId(editor.item) || 'new'}
          item={editor.item}
          busy={mutation.isPending}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}

      {query.isPending ? (
        <Loading />

      ) : query.isError ? (
        <ErrorBox error={query.error} />

      ) : query.data?.length === 0 ? (
        <EmptyState
          icon={Layers3}
          title="No services configured"
          description="Add your first bookable service."
        />

      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Service</th>
                <th>Category</th>
                <th>Duration</th>
                <th>Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {query.data?.map(item => (
                <tr key={getId(item)}>
                  <td>
                    <strong>{item.name}</strong>
                  </td>

                  <td>{item.category}</td>
                  <td>{item.durationMinutes} min</td>
                  <td>{formatPrice(item.priceMinor)}</td>

                  <td>
                    <ActiveStatus active={item.isActive !== false} />
                  </td>

                  <td>
                    <div className="flex gap-2">
                      {item.isActive !== false && (
                        <>
                          <button
                            className="secondary-btn"
                            disabled={mutation.isPending}
                            onClick={() => openEditor(item)}
                          >
                            <Pencil size={14} /> Edit
                          </button>

                          <button
                            className="danger-btn"
                            disabled={mutation.isPending}
                            onClick={() => deactivate(item)}
                          >
                            <Trash2 size={14} /> Deactivate
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// ==========================================
// MEMBERSHIP HELPERS
// ==========================================

function memberUserId(member) {
  const value = member.userId ?? member.user

  return typeof value === 'object'
    ? getId(value)
    : String(value ?? '')
}

function memberName(member) {
  return (
    member.user?.fullName ||
    member.userId?.fullName ||
    member.fullName ||
    member.user?.email ||
    member.userId?.email ||
    member.email ||
    memberUserId(member)
  )
}

function staffUserId(item) {
  const value = item.userId ?? item.user

  return typeof value === 'object'
    ? getId(value)
    : String(value ?? '')
}

// ==========================================
// STAFF FORM
// ==========================================

function StaffForm({
  item,
  members,
  services,
  busy,
  onSave,
  onClose,
}) {
  function submit(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    const serviceIds = form.getAll('serviceIds')

    if (!serviceIds.length) {
      window.alert('Select at least one service.')
      return
    }

    onSave({
      designation: String(form.get('designation')).trim(),
      serviceIds,

      ...(!item
        ? { userId: String(form.get('userId')) }
        : {}),
    })
  }

  const assigned = (item?.serviceIds ?? []).map(value =>
    typeof value === 'object'
      ? getId(value)
      : String(value)
  )

  return (
    <form
      className="form-stack admin-editor"
      onSubmit={submit}
    >
      <fieldset
        disabled={busy}
        className="form-stack !mt-0"
      >
        <h3 className="font-semibold">
          {item ? 'Edit staff profile' : 'Create staff profile'}
        </h3>

        {!item && (
          <div className="field">
            <label>Staff member</label>

            <select name="userId" required>
              <option value="">Select member</option>

              {members.map(member => (
                <option
                  key={memberUserId(member)}
                  value={memberUserId(member)}
                >
                  {memberName(member)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label>Designation</label>

          <input
            name="designation"
            defaultValue={item?.designation ?? ''}
            placeholder="Senior stylist"
            required
          />
        </div>

        <div className="field">
          <label>Assigned services</label>

          <div className="choice-grid">
            {services.map(service => (
              <label
                key={getId(service)}
                className="admin-checkbox"
              >
                <input
                  type="checkbox"
                  name="serviceIds"
                  value={getId(service)}
                  defaultChecked={assigned.includes(getId(service))}
                />

                {service.name}
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            className="primary-btn"
            type="submit"
            disabled={
              busy ||
              services.length === 0 ||
              (!item && members.length === 0)
            }
          >
            {busy ? 'Saving...' : 'Save profile'}
          </button>

          <button
            className="secondary-btn"
            type="button"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  )
}

// ==========================================
// STAFF MANAGEMENT
// ==========================================

export function AdminStaff({ id }) {
  const [editor, setEditor] = useState(null)
  const [email, setEmail] = useState('')

  const members = useQuery({
    queryKey: ['admin', id, 'memberships'],
    queryFn: () => getMemberships(id),
  })

  const staff = useQuery({
    queryKey: ['admin', id, 'staff'],
    queryFn: () => getManagedStaff(id),
  })

  const services = useQuery({
    queryKey: ['admin', id, 'services'],
    queryFn: () => getManagedServices(id),
  })

  const membershipMutation = useCatalogMutation(
    id,
    email => addMembership(id, email)
  )

  const staffMutation = useCatalogMutation(
    id,

    ({ action, item, input }) => {
      if (action === 'delete') {
        return deactivateStaff(id, getId(item))
      }

      return item
        ? updateStaff(id, getId(item), input)
        : createStaff(id, input)
    }
  )

  const profiles = staff.data ?? []

  const eligibleMembers = (members.data ?? [])
    .filter(member =>
      member.role === 'STAFF' &&
      member.isActive !== false &&
      memberUserId(member) &&
      !profiles.some(
        profile =>
          staffUserId(profile) === memberUserId(member)
      )
    )

  const activeServices = (services.data ?? [])
    .filter(item => item.isActive !== false)

  const error =
    members.error ||
    staff.error ||
    services.error ||
    membershipMutation.error ||
    staffMutation.error

  function addMember(event) {
    event.preventDefault()

    membershipMutation.mutate(email.trim(), {
      onSuccess: () => setEmail(''),
    })
  }

  function openEditor(item = null) {
    staffMutation.reset()
    setEditor({ item })
  }

  return (
    <div className="admin-stack">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Add a team member</h3>

            <p className="muted text-xs">
              The staff member must already have a BookSync account.
            </p>
          </div>

          <Users size={21} />
        </div>

        <form className="inline-form" onSubmit={addMember}>
          <div className="field flex-1">
            <label>Registered email address</label>

            <input
              type="email"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="staff@example.com"
              disabled={membershipMutation.isPending}
            />
          </div>

          <button
            className="primary-btn"
            disabled={membershipMutation.isPending}
          >
            <Plus size={17} />
            Add member
          </button>
        </form>

        {membershipMutation.isSuccess && (
          <div className="info-box mt-4">
            Member added. Create their staff profile below.
          </div>
        )}
      </section>

      {error && <ErrorBox error={error} />}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Staff profiles</h3>
            <p className="muted text-xs">
              Assign bookable services to your team.
            </p>
          </div>

          <button
            className="primary-btn"
            disabled={
              staffMutation.isPending ||
              members.isPending ||
              services.isPending ||
              staff.isPending
            }
            onClick={() => openEditor()}
          >
            <Plus size={17} />
            Create profile
          </button>
        </div>

        {editor && (
          <StaffForm
            key={getId(editor.item) || 'new'}
            item={editor.item}
            members={eligibleMembers}
            services={activeServices}
            busy={staffMutation.isPending}

            onClose={() => setEditor(null)}

            onSave={input =>
              staffMutation.mutate(
                {
                  action: 'save',
                  item: editor.item,
                  input,
                },
                {
                  onSuccess: () => setEditor(null),
                }
              )
            }
          />
        )}

        {staff.isPending ? (
          <Loading />

        ) : staff.isError ? (
          <ErrorBox error={staff.error} />

        ) : profiles.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No staff profiles"
            description="Add a registered member and assign services."
          />

        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Staff member</th>
                  <th>Designation</th>
                  <th>Services</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {profiles.map(item => {
                  const member = (members.data ?? []).find(
                    value =>
                      memberUserId(value) === staffUserId(item)
                  )

                  return (
                    <tr key={getId(item)}>
                      <td>
                        {item.fullName ||
                          item.user?.fullName ||
                          (member && memberName(member)) ||
                          staffUserId(item)}
                      </td>

                      <td>{item.designation}</td>

                      <td>{item.serviceIds?.length ?? 0}</td>

                      <td>
                        <ActiveStatus
                          active={item.isActive !== false}
                        />
                      </td>

                      <td>
                        {item.isActive !== false && (
                          <div className="flex gap-2">
                            <button
                              className="secondary-btn"
                              disabled={staffMutation.isPending}
                              onClick={() => openEditor(item)}
                            >
                              <Pencil size={14} /> Edit
                            </button>

                            <button
                              className="danger-btn"
                              disabled={staffMutation.isPending}

                              onClick={() => {
                                if (window.confirm('Deactivate this staff profile?')) {
                                  staffMutation.mutate({
                                    action: 'delete',
                                    item,
                                  })
                                }
                              }}
                            >
                              Deactivate
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
