
import { useState } from 'react'

import {
  Link,
  useNavigate,
} from 'react-router'

import { useForm } from 'react-hook-form'

import {
  CalendarDays,
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
  Clock3,
  Layers3,
} from 'lucide-react'

import { register as createAccount } from '../../services/auth.js'

import { ErrorBox } from '../../components/Feedback.jsx'

export default function AuthPage({
  mode,
  auth,
}) {
  const isRegister = mode === 'register'

  const navigate = useNavigate()

  const [showPassword, setShowPassword] =
    useState(false)

  const [error, setError] = useState(null)

  const [success, setSuccess] = useState('')

  const {
    register,
    handleSubmit,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm()

  async function onSubmit(values) {
    setError(null)
    setSuccess('')

    try {
      if (isRegister) {
        await createAccount({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          password: values.password,
        })

        setSuccess(
          'Account created. You can now sign in.'
        )

        return
      }

      await auth.login({
        email: values.email.trim(),
        password: values.password,
      })

      navigate('/dashboard', {
        replace: true,
      })

    } catch (error) {
      setError(error)
    }
  }

  return (
    <main className="auth-shell">

      {/* Brand section */}

      <section className="auth-brand">
        <Link to="/" className="brand-logo">
          <span className="logo-icon">
            <CalendarDays size={23} />
          </span>

          BookSync
        </Link>

        <div className="auth-brand-content">

          <span className="eyebrow">
            Intelligent scheduling
          </span>

          <h1>
            Your time.
            <br />
            Better organized.
          </h1>

          <p>
            Manage appointments, reduce missed
            opportunities, and keep your schedule
            moving with automated waitlists.
          </p>

          <div className="feature-list">
            {[
              {
                icon: Clock3,
                text: 'Intelligent appointment scheduling',
              },
              {
                icon: Layers3,
                text: 'Automated waitlist recovery',
              },
              {
                icon: ShieldCheck,
                text: 'Secure, role-based workspaces',
              },
            ].map(({ icon: Icon, text }) => (
              <div key={text}>
                <Icon size={19} />
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <small>
          BookSync · Appointment management
        </small>
      </section>

      {/* Authentication form */}

      <section className="auth-form-side">

        <div className="auth-form">

          <span className="eyebrow">
            Get started
          </span>

          <h2>
            {isRegister
              ? 'Create your account'
              : 'Welcome back'}
          </h2>

          <p className="muted">
            {isRegister
              ? 'Start organizing your appointments.'
              : 'Sign in to your BookSync workspace.'}
          </p>

          {error && <ErrorBox error={error} />}

          {success ? (
            <div className="success-box">
              <p>{success}</p>

              <Link
                to="/login"
                className="primary-btn mt-4"
              >
                Continue to sign in
                <ArrowRight size={17} />
              </Link>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="form-stack"
            >
              {isRegister && (
                <div className="field">
                  <label htmlFor="fullName">
                    Full name
                  </label>

                  <input
                    id="fullName"
                    placeholder="Your full name"
                    autoComplete="name"

                    {...register('fullName', {
                      required: 'Full name is required',

                      validate: value =>
                        value.trim().length >= 2 ||
                        'Enter at least 2 characters',
                    })}
                  />

                  {errors.fullName && (
                    <small className="field-error">
                      {errors.fullName.message}
                    </small>
                  )}
                </div>
              )}

              <div className="field">
                <label htmlFor="email">
                  Email address
                </label>

                <input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"

                  {...register('email', {
                    required: 'Email is required',

                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Enter a valid email',
                    },
                  })}
                />

                {errors.email && (
                  <small className="field-error">
                    {errors.email.message}
                  </small>
                )}
              </div>

              <div className="field">
                <label htmlFor="password">
                  Password
                </label>

                <div className="password-field">
                  <input
                    id="password"

                    type={
                      showPassword
                        ? 'text'
                        : 'password'
                    }

                    placeholder="Enter your password"

                    autoComplete={
                      isRegister
                        ? 'new-password'
                        : 'current-password'
                    }

                    {...register('password', {
                      required: 'Password is required',

                      validate: value => {
                        if (!isRegister) return true

                        if (value.length < 12) {
                          return 'Use at least 12 characters'
                        }

                        if (
                          new TextEncoder()
                            .encode(value).length > 72
                        ) {
                          return 'Password exceeds 72 bytes'
                        }

                        return true
                      },
                    })}
                  />

                  <button
                    type="button"

                    aria-label={
                      showPassword
                        ? 'Hide password'
                        : 'Show password'
                    }

                    onClick={() =>
                      setShowPassword(value => !value)
                    }
                  >
                    {showPassword
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}
                  </button>
                </div>

                {errors.password && (
                  <small className="field-error">
                    {errors.password.message}
                  </small>
                )}
              </div>

              <button
                type="submit"

                className="primary-btn"

                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                    />

                    Please wait...
                  </>
                ) : (
                  <>
                    {isRegister
                      ? 'Create account'
                      : 'Sign in'}

                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          )}

          <p className="auth-switch">
            {isRegister
              ? 'Already have an account?'
              : 'New to BookSync?'}

            {' '}

            <Link
              to={isRegister ? '/login' : '/register'}
            >
              {isRegister
                ? 'Sign in'
                : 'Create an account'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
