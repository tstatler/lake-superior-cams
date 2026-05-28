import { AtpAgent, type AtpSessionData, type AtpSessionEvent } from '@atproto/api'

// The single, centralized AT Protocol agent for the whole app.
// Do NOT instantiate AtpAgent ad-hoc in components — sessions, refresh
// tokens, and PDS resolution are all managed here.
//
// NOTE: app-password auth (per the project's auth decision). For now every
// session lives on the Bluesky-hosted PDS at bsky.social. Supporting
// third-party PDSes means resolving the user's PDS from their handle/DID
// before login and pointing `service` at it — a later step.

const SERVICE_URL = 'https://bsky.social'
const SESSION_STORAGE_KEY = 'bsky-app.session'

function loadStoredSession(): AtpSessionData | undefined {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY)
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as AtpSessionData
  } catch {
    // Corrupt entry — drop it so we don't loop on a bad value.
    localStorage.removeItem(SESSION_STORAGE_KEY)
    return undefined
  }
}

function persistSession(evt: AtpSessionEvent, session?: AtpSessionData): void {
  // The SDK fires this on login, token refresh, and expiry. Keeping
  // localStorage in sync here means refreshed tokens survive reloads.
  if ((evt === 'create' || evt === 'update') && session) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  } else if (evt === 'expired' || evt === 'create-failed') {
    localStorage.removeItem(SESSION_STORAGE_KEY)
  }
}

export const agent = new AtpAgent({
  service: SERVICE_URL,
  persistSession,
})

/**
 * Resume a persisted session on app boot. Call this once before any data
 * fetch. Returns true if a valid session was restored.
 */
export async function resumeSession(): Promise<boolean> {
  const stored = loadStoredSession()
  if (!stored) return false
  try {
    await agent.resumeSession(stored)
    return true
  } catch {
    // Tokens were rejected (revoked / too old). Clear and force re-login.
    localStorage.removeItem(SESSION_STORAGE_KEY)
    return false
  }
}

/**
 * Log in with a handle (or email) and an app password.
 * The persistSession handler writes the resulting session to storage.
 */
export async function login(identifier: string, password: string): Promise<void> {
  await agent.login({ identifier: identifier.trim(), password: password.trim() })
}

/** Clear the local session and forget stored tokens. */
export async function logout(): Promise<void> {
  try {
    await agent.logout()
  } finally {
    localStorage.removeItem(SESSION_STORAGE_KEY)
  }
}

/** Whether the agent currently holds an authenticated session. */
export function isAuthenticated(): boolean {
  return Boolean(agent.session)
}
