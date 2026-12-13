import {
  expireDueOffers,
} from '../services/waitlist.service.js'

export function startWaitlistJob(
  intervalMs = 30000
) {
  let running = false
  let stopped = false

  async function execute() {
    if (running || stopped) return

    running = true

    try {
      const processed = await expireDueOffers()

      if (processed > 0) {
        console.log(
          `Waitlist worker expired ${processed} offer(s)`
        )
      }
    } catch (error) {
      console.error({
        event: 'WAITLIST_JOB_FAILED',
        error: error.name,
      })
    } finally {
      running = false
    }
  }

  const timer = setInterval(
    execute,
    intervalMs
  )

  timer.unref()

  // Recover expired offers immediately on startup.
  void execute()

  console.log('Waitlist expiry worker started')

  return function stopWaitlistJob() {
    stopped = true

    clearInterval(timer)

    console.log('Waitlist expiry worker stopped')
  }
}