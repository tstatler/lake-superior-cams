import { useCallback, useEffect, useState } from 'react'
import { agent, isAuthenticated, login as atpLogin, logout as atpLogout, resumeSession } from '../lib/atp'

type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated'

/**
 * App-wide session state. Resumes a stored session on mount, then exposes
 * login/logout. Kept deliberately small — this is the only place components
 * learn whether the user is signed in.
 */
export function useSession() {
  const [status, setStatus] = useState<SessionStatus>('loading')
  const [handle, setHandle] = useState<string | undefined>(agent.session?.handle)

  useEffect(() => {
    let cancelled = false
    resumeSession().then((ok) => {
      if (cancelled) return
      setStatus(ok ? 'authenticated' : 'unauthenticated')
      setHandle(agent.session?.handle)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (identifier: string, password: string) => {
    await atpLogin(identifier, password)
    setStatus(isAuthenticated() ? 'authenticated' : 'unauthenticated')
    setHandle(agent.session?.handle)
  }, [])

  const logout = useCallback(async () => {
    await atpLogout()
    setStatus('unauthenticated')
    setHandle(undefined)
  }, [])

  return { status, handle, login, logout }
}
