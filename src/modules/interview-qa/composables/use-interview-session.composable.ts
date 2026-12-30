import { useAuthSession } from '@/modules/core/composables/use-auth-session.composable'
import { localizeAuthError } from '@/modules/core/utils/api-error.util'
import {
  lockInterviewSession,
  unlockInterview,
} from '@/modules/interview-qa/services/interview-auth.service'

/**
 * PIN unlock and lock for a PIN-gated screen. `scope` keeps each screen's state apart.
 * It fetches no content and adds no lifecycle hook.
 */
export function useInterviewSession(scope: string) {
  const { t } = useI18n()
  const { refresh } = useAuthSession()

  const unlocked = useState(`${scope}-unlocked`, () => false)
  const unlocking = useState(`${scope}-unlocking`, () => false)
  const unlockError = useState(`${scope}-unlock-error`, () => '')

  /** `load` fetches the screen's content and throws if it cannot. */
  async function submitPasscode(passcode: string, load: () => Promise<unknown>) {
    unlockError.value = ''
    const trimmed = String(passcode || '').trim()
    if (!/^\d{6}$/.test(trimmed)) {
      unlockError.value = t('auth.mustBeSixDigits')
      return false
    }
    unlocking.value = true
    try {
      await unlockInterview(trimmed)
      await refresh()
      await load()
      unlocked.value = true
      return true
    } catch (err: unknown) {
      unlocked.value = false
      unlockError.value = localizeAuthError(t, err)
      return false
    } finally {
      unlocking.value = false
    }
  }

  /** `clear` drops the screen's content. Do not bind this function to a DOM event. */
  async function lock(clear: () => void) {
    await lockInterviewSession()
    await refresh()
    unlocked.value = false
    clear()
    unlockError.value = ''
  }

  return { unlocked, unlocking, unlockError, submitPasscode, lock }
}
