import { issueEditToken, verifyPasscode, EDIT_TOKEN_TTL_MS } from '../../utils/editAuth'
import { checkSignIn } from '../../utils/signInCheck'
import {
  EDIT_SESSION_COOKIE,
  setSessionCookie,
} from '../../utils/sessionCookie'

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, {
    'Cache-Control': 'no-store',
  })

  if (event.method === 'OPTIONS') {
    setResponseStatus(event, 204)
    return null
  }

  if (event.method !== 'POST') {
    throw createError({
      statusCode: 405,
      statusMessage: `Method ${event.method} not allowed`,
    })
  }

  let body: { passcode?: string } | null
  try {
    body = await readBody(event)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Body must be JSON' })
  }

  const passcode =
    body && typeof body.passcode === 'string' ? body.passcode.trim() : ''

  const auth = await checkSignIn(event, () => verifyPasscode(passcode))
  if (!auth.ok) {
    throw createError({
      statusCode: auth.status,
      statusMessage: auth.error,
      data: { error: auth.error, code: auth.code },
    })
  }

  const issued = issueEditToken()
  setSessionCookie(event, EDIT_SESSION_COOKIE, issued.token, EDIT_TOKEN_TTL_MS)
  return {
    ok: true,
    token: issued.token,
    expiresAt: issued.expiresAt,
  }
})
