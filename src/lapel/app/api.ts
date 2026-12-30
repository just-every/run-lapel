import { useEffect, useEffectEvent, useState } from 'react'
import type { Card } from '../queue/types'

export interface Queue {
  me: { name: string, kind: 'owner' | 'reviewer' }
  company: string
  cards: Card[]
}

export class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export const failure = (error: unknown) => error instanceof RequestError
  ? error.message : 'Couldn’t reach Lapel. Check your connection and try again.'

export function client(endSession: (status: number) => void) {
  return async function api<T>(path: string, method: 'GET' | 'DELETE' | 'POST' = 'GET', data?: unknown): Promise<T> {
    const response = await fetch(path, {
      cache: 'no-store', method,
      ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
    })
    if (response.status === 401 || response.status === 403) endSession(response.status)
    if (response.status === 204) return undefined as T
    if (!response.ok) {
      const { error } = await response.json() as { error: string }
      throw new RequestError(response.status, error || 'This request failed. Please try again.')
    }
    return await response.json() as T
  }
}

export type Api = ReturnType<typeof client>

export type Checking = '' | 'quick' | 'slow'

export function useOnRefocus(refresh: () => void, leave?: () => void) {
  const recheck = useEffectEvent(refresh)
  const left = useEffectEvent(() => leave?.())
  useEffect(() => {
    function visible() {
      if (document.visibilityState === 'visible') recheck()
      else left()
    }
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('focus', visible)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
}

/** `checking` is set until the newest read lands, and turns `slow` once that is worth
 * saying. After `patience` milliseconds a read counts as failed, though its answer can
 * still arrive. `leave` marks the value unchecked until the next `refresh`, so nobody
 * comes back to a frame of the old one. */
export function useRead<T>(api: Api, path: string | null, patience = 0) {
  const [value, setValue] = useState<T>()
  const [error, setError] = useState('')
  const [{ version, away }, setRequest] = useState({ version: 0, away: false })
  const [landed, setLanded] = useState('')
  const [slow, setSlow] = useState('')
  const read = path ? version + path : ''
  useEffect(() => {
    let active = true
    setError('')
    if (!path) {
      setValue(undefined)
      setLanded('')
      return
    }
    if (away) return
    function settle(data: T | undefined, problem: string) {
      if (!active) return
      setValue(data)
      setError(problem)
      setLanded(read)
    }
    const failed = (err: unknown) => settle(undefined, failure(err))
    // Most reads land before anyone could read that one is running.
    const notice = window.setTimeout(() => setSlow(read), 300)
    const limit = patience ? window.setTimeout(failed, patience) : undefined
    api<T>(path).then(data => settle(data, ''), failed).finally(() => window.clearTimeout(limit))
    return () => {
      active = false
      window.clearTimeout(notice)
      window.clearTimeout(limit)
    }
  }, [api, path, read, away, patience])
  const checking: Checking = !read || landed === read ? '' : slow === read ? 'slow' : 'quick'
  const next = (away: boolean) => setRequest(({ version }) => ({ version: version + 1, away }))
  return { value, error, checking, refresh: () => next(false), leave: () => next(true) }
}

export function dateTime(at: number) {
  return new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
