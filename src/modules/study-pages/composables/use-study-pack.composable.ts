import { sessionFetcher } from '@/modules/core/services/auth-session.service'
import {
  interviewAuthHeaders,
  isInterviewTokenStorageKey,
  readInterviewToken,
} from '@/modules/core/utils/interview-token.util'
import { useInterviewSession } from '@/modules/interview-qa/composables/use-interview-session.composable'
import type { StudyPack } from '@/modules/study-pages/types/entities/study-pack.type'

export type StudyPackState = 'ready' | 'locked' | 'expired' | 'missing' | 'unconfigured' | 'error'
export type StudyPackResult = { state: StudyPackState; pack: StudyPack | null }

const STATE_BY_STATUS: Record<number, StudyPackState> = {
  401: 'locked',
  404: 'missing',
  503: 'unconfigured',
}

const empty = (state: StudyPackState): StudyPackResult => ({ state, pack: null })

/**
 * One study pack and its lock state. The pack request itself is the session check;
 * the unlocked flag of the PIN session is not read.
 */
export async function useStudyPack(slug: string) {
  const request = sessionFetcher(useRequestFetch())
  // The scope is per pack, so one pack's PIN error or busy flag never shows on another.
  const session = useInterviewSession(`study-pack-${slug}`)
  session.unlockError.value = ''
  // Any other shape is asked for as `_`, so the API still decides between 401 and 404.
  const url = `/api/study-pages/${/^[a-z0-9-]+$/.test(slug) ? slug : '_'}`
  let result: Ref<StudyPackResult>
  // Raised by each later event, so an older answer still on its way is dropped.
  let latest = 0

  /** Resolves to a lock state for 401, 404 and 503. Throws for anything else. */
  async function load(): Promise<StudyPackResult> {
    try {
      const pack = await request(url, {
        credentials: 'include',
        cache: 'no-store',
        headers: interviewAuthHeaders(),
      })
      return { state: 'ready', pack: pack as StudyPack }
    } catch (err: unknown) {
      const state = STATE_BY_STATUS[Number((err as { statusCode?: number }).statusCode)]
      if (!state) throw err
      return empty(state)
    }
  }

  /** Asks again. A failed request keeps what is shown; only the newest answer counts. */
  async function recheck() {
    const turn = ++latest
    const next = await load().catch(() => null)
    if (!next || turn !== latest) return
    // While no token is stored, an ended pack is not reopened.
    if (next.state === 'ready' && result.value.state === 'expired' && !readInterviewToken()) return
    // A locked answer for a pack that was open means its session ended.
    const wasOpen = result.value.state === 'ready' || result.value.state === 'expired'
    result.value = wasOpen && next.state === 'locked' ? empty('expired') : next
  }

  async function submitPasscode(passcode: string) {
    return session.submitPasscode(passcode, async () => {
      const next = await load()
      if (next.state === 'locked') throw Object.assign(new Error('locked'), { statusCode: 401 })
      latest++
      result.value = next
    })
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') void recheck()
  }
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) void recheck()
  }
  // A lock elsewhere removes the stored token first,
  // so hide the pack at once instead of asking.
  const onStorage = (event: StorageEvent) => {
    if (!isInterviewTokenStorageKey(event.key) || event.newValue) return
    latest++
    if (result.value.state === 'ready') result.value = empty('expired')
  }

  // Both hooks are registered before the data is awaited.
  onMounted(() => {
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('storage', onStorage)
    // The server cannot read the Bearer backup, so a locked answer is asked once more here.
    if (result.value.state === 'locked') void recheck()
  })
  onUnmounted(() => {
    latest++
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('pageshow', onPageShow)
    window.removeEventListener('storage', onStorage)
  })

  const asked = await useAsyncData(`study-pack:${slug}`, () => load().catch(() => empty('error')), {
    default: () => empty('locked'),
  })
  result = asked.data as Ref<StudyPackResult>

  return {
    state: computed(() => result.value.state),
    pack: computed(() => result.value.pack),
    unlocking: session.unlocking,
    unlockError: session.unlockError,
    submitPasscode,
    /** From the session-ended screen back to the PIN gate. */
    askPin: () => {
      session.unlockError.value = ''
      result.value = empty('locked')
    },
  }
}
