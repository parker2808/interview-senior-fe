import { createHmac, randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EDIT_TOKEN_TTL_MS } from '../server/utils/editAuth'
import { INTERVIEW_TOKEN_TTL_MS } from '../server/utils/interviewAuth'

const AUTH_ENVS = [
  'INTERVIEW_PASSCODE',
  'EDIT_PASSCODE',
  'INTERVIEW_TOKEN_SECRET',
  'EDIT_TOKEN_SECRET',
  'PROGRESS_WRITE_TOKEN',
] as const

const PIN_INTERVIEW = '111111'
const PIN_EDIT = '222222'
const FICTIONAL_PROGRESS = 'fiction-progress-token-value'
const INTERVIEW_SECRET_32 = 'i'.repeat(32)
const EDIT_SECRET_32 = 'e'.repeat(32)
const SHORT_31 = 's'.repeat(31)

function b64url(buf: Buffer | string) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function signWithKey(scope: 'interview' | 'edit', key: string, now = Date.now()) {
  const ttl = scope === 'interview' ? INTERVIEW_TOKEN_TTL_MS : EDIT_TOKEN_TTL_MS
  const payload = {
    scope,
    iat: now,
    exp: now + ttl,
    nonce: randomBytes(8).toString('hex'),
  }
  const body = b64url(JSON.stringify(payload))
  const sig = b64url(createHmac('sha256', key).update(body).digest())
  return `${body}.${sig}`
}

function oldInterviewKey(interviewPin: string, editPin: string) {
  return createHmac('sha256', 'interview-qa-v1')
    .update(interviewPin || editPin)
    .digest('hex')
}

function oldEditKey(editPin: string, progressWrite: string) {
  return createHmac('sha256', 'study-plan-edit-v1')
    .update(`${editPin}:${progressWrite}`)
    .digest('hex')
}

function stubAuthEnvs(overrides: Partial<Record<(typeof AUTH_ENVS)[number], string>> = {}) {
  for (const name of AUTH_ENVS) {
    vi.stubEnv(name, overrides[name] ?? '')
  }
}

beforeEach(() => {
  stubAuthEnvs()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('auth session key', () => {
  it('K1 refuses outside tokens', async () => {
    vi.stubEnv('INTERVIEW_PASSCODE', PIN_INTERVIEW)
    vi.stubEnv('EDIT_PASSCODE', PIN_EDIT)

    const run = async (progressValue: string) => {
      vi.stubEnv('PROGRESS_WRITE_TOKEN', progressValue)
      const { verifyInterviewToken: verifyIv } = await import('../server/utils/interviewAuth')
      const { verifyEditToken: verifyEd } = await import('../server/utils/editAuth')
      const ivKey = oldInterviewKey(PIN_INTERVIEW, PIN_EDIT)
      const edKey = oldEditKey(PIN_EDIT, progressValue)
      const ivTok = signWithKey('interview', ivKey)
      const edTok = signWithKey('edit', edKey)
      expect(verifyIv(ivTok)).toBe(false)
      expect(verifyEd(edTok)).toBe(false)
    }

    await run('')
    await run(FICTIONAL_PROGRESS)
  })

  it('K2 round trip without settings', async () => {
    for (let i = 0; i < 2; i++) {
      const { issueInterviewToken: issueIv, verifyInterviewToken: verifyIv } = await import(
        '../server/utils/interviewAuth'
      )
      const { issueEditToken: issueEd, verifyEditToken: verifyEd } = await import(
        '../server/utils/editAuth'
      )
      const iv = issueIv()
      const ed = issueEd()
      expect(verifyIv(iv.token)).toBe(true)
      expect(verifyEd(ed.token)).toBe(true)
    }
  })

  it('K3 length boundary', async () => {
    const { verifyInterviewToken: verifyIv } = await import('../server/utils/interviewAuth')
    const { verifyEditToken: verifyEd } = await import('../server/utils/editAuth')

    vi.stubEnv('INTERVIEW_TOKEN_SECRET', SHORT_31)
    vi.stubEnv('EDIT_TOKEN_SECRET', SHORT_31)
    let tok31 = signWithKey('interview', SHORT_31)
    expect(verifyIv(tok31)).toBe(false)
    tok31 = signWithKey('edit', SHORT_31)
    expect(verifyEd(tok31)).toBe(false)

    vi.stubEnv('INTERVIEW_TOKEN_SECRET', INTERVIEW_SECRET_32)
    vi.stubEnv('EDIT_TOKEN_SECRET', EDIT_SECRET_32)
    const iv32 = signWithKey('interview', INTERVIEW_SECRET_32)
    const ed32 = signWithKey('edit', EDIT_SECRET_32)
    expect(verifyIv(iv32)).toBe(true)
    expect(verifyEd(ed32)).toBe(true)
  })

  it('K4 interview order', async () => {
    vi.stubEnv('INTERVIEW_TOKEN_SECRET', INTERVIEW_SECRET_32)
    vi.stubEnv('EDIT_TOKEN_SECRET', EDIT_SECRET_32)
    const { verifyInterviewToken: verifyIv } = await import('../server/utils/interviewAuth')

    const fromInterview = signWithKey('interview', INTERVIEW_SECRET_32)
    const fromEdit = signWithKey('interview', EDIT_SECRET_32)
    expect(verifyIv(fromInterview)).toBe(true)
    expect(verifyIv(fromEdit)).toBe(false)
  })

  it('K5 skips a short first value', async () => {
    vi.stubEnv('INTERVIEW_TOKEN_SECRET', SHORT_31)
    vi.stubEnv('EDIT_TOKEN_SECRET', EDIT_SECRET_32)
    const { verifyInterviewToken: verifyIv } = await import('../server/utils/interviewAuth')
    const tok = signWithKey('interview', EDIT_SECRET_32)
    expect(verifyIv(tok)).toBe(true)
  })

  it('K6 edit reads its own', async () => {
    vi.stubEnv('INTERVIEW_TOKEN_SECRET', INTERVIEW_SECRET_32)
    const { verifyEditToken: verifyEd } = await import('../server/utils/editAuth')
    const tok = signWithKey('edit', INTERVIEW_SECRET_32)
    expect(verifyEd(tok)).toBe(false)
  })

  it('K7 new process, new key', async () => {
    const first = await import('../server/utils/editAuth')
    const issued = first.issueEditToken()
    expect(first.verifyEditToken(issued.token)).toBe(true)
    vi.resetModules()
    const second = await import('../server/utils/editAuth')
    expect(second.verifyEditToken(issued.token)).toBe(false)
    const next = second.issueEditToken()
    expect(second.verifyEditToken(next.token)).toBe(true)
  })

  it('K8 notice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.resetModules()
    const { sessionKey: sk } = await import('../server/utils/editAuth')
    sk('interview', undefined, undefined)
    sk('interview', undefined, undefined)
    sk('edit', undefined)
    sk('edit', undefined)
    expect(warn.mock.calls.map((c) => c[0])).toEqual([
      'auth: temporary session key in use (interview)',
      'auth: temporary session key in use (edit)',
    ])

    warn.mockClear()
    vi.resetModules()
    const { sessionKey: sk2 } = await import('../server/utils/editAuth')
    sk2('interview', INTERVIEW_SECRET_32, EDIT_SECRET_32)
    sk2('edit', EDIT_SECRET_32)
    expect(warn.mock.calls).toEqual([])
  })
})