import { createHash } from 'node:crypto'

const WINDOW_MS = 600_000
const LIMIT = 5
const STORE_WAIT_MS = 500
const MAX_KEYS = 1000
const recent = new Map<string, number[]>()
// Below 1 ms and exact in a double: keeps stamps from two instances apart.
const TAG = Math.floor(Math.random() * 1024) / 1024
let noticed = false

type RequestEvent = {
  node?: {
    req?: { headers?: Record<string, string | string[] | undefined> }
    res?: { setHeader(name: string, value: number): unknown }
  }
}

function header(event: RequestEvent, name: string) {
  const value = event.node?.req?.headers?.[name]
  return typeof value === 'string' ? value : ''
}

/** IPv4 as it is; IPv6 cut to its /64. */
function network(ip: string) {
  if (!ip.includes(':')) return ip
  if (ip.includes('.')) return ip.slice(ip.lastIndexOf(':') + 1)
  const [head = '', tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length)
  return [...left, ...Array<string>(zeros).fill('0'), ...right]
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, ''))
    .join(':')
}

function keyFor(event: RequestEvent) {
  const raw = header(event, 'x-vercel-forwarded-for') || header(event, 'x-real-ip')
  const ip = raw.split(',')[0]!.trim()
  return createHash('sha256').update(ip ? network(ip) : 'unknown').digest('hex')
}

function fresh(value: unknown, now: number): number[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((t): t is number => typeof t === 'number' && Math.floor(t) > now - WINDOW_MS && t <= now + 60_000)
    .sort((a, b) => a - b)
    .slice(-LIMIT)
}

function remember(key: string, hits: number[]) {
  recent.delete(key)
  recent.set(key, hits)
  if (recent.size > MAX_KEYS) recent.delete(recent.keys().next().value!)
}

async function fromStore<T>(work: () => Promise<T>): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), STORE_WAIT_MS) }),
    ])
  } catch {
    if (!noticed) {
      noticed = true
      console.warn('auth: shared sign-in store unavailable')
    }
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

function refuse(event: RequestEvent, hits: number[]): never {
  const wait = Math.max(1, Math.ceil((Math.floor(hits[0]!) + WINDOW_MS - Date.now()) / 1000))
  event.node?.res?.setHeader('Retry-After', wait)
  throw createError({
    statusCode: 429,
    statusMessage: 'Try again later',
    data: { error: 'Try again later', code: 'TRY_LATER' },
  })
}

/** Five failed 401 verifies per IP/network in 10 minutes; sync block after store read; signin storage. */
export async function checkSignIn<R extends { ok: boolean; status?: number }>(
  event: RequestEvent,
  verify: () => R,
): Promise<R> {
  const site = header(event, 'sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
  const key = keyFor(event)
  const known = fresh(recent.get(key), Date.now())
  if (known.length >= LIMIT) refuse(event, known)

  const stored = await fromStore(async () => useStorage('signin').getItem(key))
  // Keep everything from here to the last remember() synchronous.
  const now = Date.now()
  const mine = fresh(recent.get(key), now)
  const hits = [...new Set([...mine, ...fresh(stored, now)])].sort((a, b) => a - b).slice(-LIMIT)
  if (hits.length) remember(key, hits)
  if (hits.length >= LIMIT) refuse(event, hits)
  const result = verify()
  if (result.ok || result.status !== 401) return result
  const last = hits.at(-1) ?? 0
  hits.push(Math.max(now, Math.min(Math.floor(last), now + 59_000) + 1) + TAG)
  remember(key, hits)
  await fromStore(async () => useStorage('signin').setItem(key, hits, { ttl: WINDOW_MS / 1000 }))
  return result
}