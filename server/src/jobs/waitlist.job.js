import {
  expireDueOffers,
} from '../services/waitlist.service.js'

export function startWaitlistJob(
  intervalMs = 30000
) {
  let stopped = false
  let activeRun = null

  function execute() {
    if (stopped || activeRun) return

    activeRun = expireDueOffers()
      .then(processed => {
        if (processed > 0) {
          console.log(
            `Waitlist worker expired ${processed} offer(s)`
          )
        }
      })
      .catch(error => {
        console.error({
          event: 'WAITLIST_JOB_FAILED',
          error: error.name,
        })
      })
      .finally(() => {
        activeRun = null
      })
  }

  const timer = setInterval(
    execute,
    intervalMs
  )

  timer.unref()

  execute()

  console.log('Waitlist expiry worker started')

  return async function stopWaitlistJob() {
    stopped = true

    clearInterval(timer)

    if (activeRun) {
      await activeRun
    }

    console.log('Waitlist expiry worker stopped')
  }
}