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

export function useOnRefocus(refresh: () => void) {
  const recheck = useEffectEvent(refresh)
  useEffect(() => {
    function visible() {
      if (document.visibilityState === 'visible') recheck()
    }
    window.addEventListener('focus', visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('focus', visible)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
}

export function useRead<T>(api: Api, path: string | null) {
  const [value, setValue] = useState<T>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let active = true
    setError('')
    if (!path) {
      setValue(undefined)
      return
    }
    api<T>(path).then(data => {
      if (active) setValue(data)
    }).catch(err => {
      if (active) {
        setValue(undefined)
        setError(failure(err))
      }
    })
    return () => { active = false }
  }, [api, path, version])
  return { value, error, refresh: () => setVersion(i => i + 1) }
}

export function dateTime(at: number) {
  return new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
