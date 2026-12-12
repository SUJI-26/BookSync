
import { CalendarCheck, CheckCircle2 } from 'lucide-react'

export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="w-full max-w-md rounded-xl border border-border bg-surface p-8 text-center shadow-sm">

        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-white">
          <CalendarCheck size={28} />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-heading">
          BookSync
        </h1>

        <p className="mt-2 text-muted">
          Every Slot Matters.
        </p>

        <div className="my-6 border-t border-border" />

        <p className="text-sm leading-relaxed text-muted">
          Smart Appointment Scheduling and Automated
          Waitlist Management Platform.
        </p>

        <div className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-sm font-medium text-success">
          <CheckCircle2 size={18} />
          Frontend setup ready
        </div>

        <p className="mt-5 text-xs text-muted">
          BookSync · Development v0.1.0
        </p>

      </section>
    </main>
  )
}
