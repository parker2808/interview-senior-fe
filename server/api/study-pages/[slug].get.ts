import { readInterviewSessionToken } from '../../utils/sessionCookie'
import { verifyInterviewToken } from '../../utils/interviewAuth'
import {
  readPublishedStudyPack,
  studyPinConfigured,
} from '../../utils/studyPacks'
import { resolveStudyRefs } from '../../utils/studyRefs'

function apiError(event: Parameters<typeof setResponseStatus>[0], statusCode: number, statusMessage: string, code?: string) {
  setResponseStatus(event, statusCode, statusMessage)
  return code ? { statusCode, statusMessage, data: { code } } : { statusCode, statusMessage }
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  if (!studyPinConfigured()) {
    return apiError(
      event,
      503,
      'Passcode is not configured',
      'PASSCODE_NOT_CONFIGURED',
    )
  }
  if (!verifyInterviewToken(readInterviewSessionToken(event))) {
    return apiError(event, 401, 'Unauthorized', 'SESSION_EXPIRED')
  }
  try {
    const slug = getRouterParam(event, 'slug') || ''
    const pack = await readPublishedStudyPack(slug)
    if (!pack) {
      return apiError(event, 404, 'Study page not found')
    }
    return await resolveStudyRefs(pack)
  } catch {
    return apiError(event, 500, 'Study page unavailable')
  }
})
