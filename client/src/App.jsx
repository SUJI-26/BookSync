
import {
  CalendarCheck,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  RefreshCw,
  Database,
  Server,
  Monitor,
} from 'lucide-react'

import { useSystemStatus } from './hooks/useSystemStatus'

export default function App() {
  const {
    data,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useSystemStatus()

  const isReady =
    !isError &&
    data?.status === 'ready' &&
    data?.database === 'connected'

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="w-full max-w-lg rounded-xl border border-border bg-surface p-8 shadow-sm">

        <div className="text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-white">
            <CalendarCheck size={28} />
          </div>

          <h1 className="text-3xl font-bold text-heading">
            BookSync
          </h1>

          <p className="mt-2 text-muted">
            Every Slot Matters.
          </p>

          <p className="mt-4 text-sm leading-relaxed text-muted">
            Smart Appointment Scheduling and
            Automated Waitlist Management Platform.
          </p>
        </div>

        <div className="my-6 border-t border-border" />

        <h2 className="mb-4 text-sm font-semibold text-heading">
          System Status
        </h2>

        <div className="space-y-3">

          <StatusRow
            icon={Monitor}
            label="React Frontend"
            status="Online"
            healthy
          />

          <StatusRow
            icon={Server}
            label="Express Backend"
            status={
              isPending
                ? 'Checking'
                : isReady
                  ? 'Ready'
                  : 'Unavailable'
            }
            healthy={isReady}
            loading={isPending}
          />

          <StatusRow
            icon={Database}
            label="MongoDB Atlas"
            status={
              isPending
                ? 'Checking'
                : isReady
                  ? 'Connected'
                  : 'Not verified'
            }
            healthy={isReady}
            loading={isPending}
          />

        </div>

        <div
          aria-live="polite"
          className={`mt-6 flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium ${
            isPending
              ? 'bg-slate-50 text-muted'
              : isReady
                ? 'bg-green-50 text-success'
                : 'bg-red-50 text-danger'
          }`}
        >
          {isPending ? (
            <>
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
              Checking system status...
            </>
          ) : isReady ? (
            <>
              <CheckCircle2 size={18} />
              All systems operational
            </>
          ) : (
            <>
              <AlertCircle size={18} />
              System currently unavailable
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={isFetching ? 'animate-spin' : ''}
          />
          {isFetching ? 'Checking...' : 'Refresh Status'}
        </button>

        <p className="mt-5 text-center text-xs text-muted">
          BookSync · Development v0.1.0
        </p>

      </section>
    </main>
  )
}

function StatusRow({
  icon: Icon,
  label,
  status,
  healthy,
  loading = false,
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div className="flex items-center gap-3">
        <Icon size={18} className="text-muted" />

        <span className="text-sm font-medium">
          {label}
        </span>
      </div>

      <span
        className={`text-xs font-semibold ${
          loading
            ? 'text-muted'
            : healthy
              ? 'text-success'
              : 'text-danger'
        }`}
      >
        {status}
      </span>
    </div>
  )
}
