
import {
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  UserRound,
  ShieldCheck,
  Mail,
} from 'lucide-react'

import { api } from '../services/api.js'

import { ErrorBox } from '../components/Feedback.jsx'

export default function Profile({ user }) {
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: input =>
      api('/users/me', {
        method: 'PATCH',
        body: input,
      }),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['auth', 'me'],
      })
    },
  })

  function save(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    mutation.mutate({
      fullName: String(form.get('fullName')).trim(),
    })
  }

  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR ACCOUNT</span>

          <h1>Profile settings</h1>

          <p className="muted">
            Manage your personal account information.
          </p>
        </div>
      </div>

      <div className="profile-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Personal information</h3>

              <p className="muted text-xs">
                Your BookSync account details.
              </p>
            </div>

            <UserRound size={21} />
          </div>

          {mutation.error && (
            <ErrorBox error={mutation.error} />
          )}

          {mutation.isSuccess && (
            <div className="info-box mb-5">
              Profile updated successfully.
            </div>
          )}

          <form
            key={user.fullName}
            className="form-stack"
            onSubmit={save}
          >
            <div className="field">
              <label htmlFor="profile-name">
                Full name
              </label>

              <input
                id="profile-name"
                name="fullName"
                defaultValue={user.fullName ?? ''}
                required
                minLength={2}
                maxLength={100}
                disabled={mutation.isPending}
              />
            </div>

            <div className="field">
              <label htmlFor="profile-email">
                Email address
              </label>

              <input
                id="profile-email"
                type="email"
                value={user.email ?? ''}
                readOnly
              />

              <small className="muted text-xs">
                Email changes are not supported in this version.
              </small>
            </div>

            <button
              className="primary-btn w-fit"
              disabled={mutation.isPending}
            >
              {mutation.isPending
                ? 'Saving...'
                : 'Save profile'}
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Account security</h3>

              <p className="muted text-xs">
                Session and workspace access.
              </p>
            </div>

            <ShieldCheck size={21} />
          </div>

          <div className="notification-row">
            <span className="stat-icon">
              <Mail size={19} />
            </span>

            <div>
              <strong className="text-sm">
                Registered email
              </strong>

              <p className="muted text-sm mt-1">
                {user.email}
              </p>
            </div>
          </div>

          <div className="notification-row">
            <span className="stat-icon">
              <ShieldCheck size={19} />
            </span>

            <div>
              <strong className="text-sm">
                Cookie-based authentication
              </strong>

              <p className="muted text-sm mt-1">
                Your workspace permissions are determined
                by your business memberships.
              </p>
            </div>
          </div>

          <p className="muted text-xs leading-relaxed mt-4">
            Password recovery, email verification and
            account deletion are not available in this MVP.
          </p>
        </section>
      </div>
    </div>
  )
}
