// Client side of the X authentication: talks only to our own backend (/api/auth/*).
// No X API is ever called from the browser, and no token/secret ever reaches it.
//
// Requests are single-flight: at most one GET /api/auth/me per page load and at most
// one logout/delete request at a time, so re-renders or page navigation never spam the
// backend (which itself reads only the local session — zero X API calls).
import { useApp } from '../state/store'

export interface AuthUser {
  /** Immutable X user ID — the unique identifier of the account. */
  id: string
  name: string
  username: string
  /** Same-origin cached avatar (/api/avatar/:id) — safe for the passport canvas export. */
  avatarUrl: string
  /** Persistent, unique passport number assigned once per X account (e.g. BC26-100001). */
  number: string
  /** When the stored profile was last retrieved from X (ms epoch). */
  profileUpdatedAt: number
}

const ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'X sign-in was cancelled. You can connect again any time.',
  state_mismatch: 'The sign-in request could not be verified. Please try again.',
  state_expired: 'The sign-in request expired. Please try again.',
  rate_limited: 'X is limiting requests right now — please try again later.',
  x_unavailable: 'X could not complete the sign-in right now (it may be rate-limited or out of credits). Please try again later.',
  token_failed: 'X sign-in could not be completed. Please try again.',
  profile_invalid: 'Your X profile could not be read. Please try again.',
  oauth_error: 'X sign-in did not complete. Please try again.',
  server_error: 'Something went wrong on our side. Please try again.',
  not_configured: 'X sign-in is not configured yet.',
  unavailable: 'Sign-in is temporarily unavailable.',
}

let started = false
let inflight: Promise<AuthUser | null> | null = null
let leaving = false

function applyAuth(user: AuthUser | null, status: 'loading' | 'ready') {
  useApp.getState().setAuth(user, status)
}

/** Local session lookup (GET /api/auth/me). Single-flight; never calls the X API. */
export function loadAuth(force = false): Promise<AuthUser | null> {
  if (inflight) return inflight
  const st = useApp.getState()
  if (!force && st.authStatus === 'ready') return Promise.resolve(st.authUser)
  applyAuth(st.authUser, 'loading')
  inflight = fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
    .then(async (res) => {
      if (!res.ok) throw new Error(`http ${res.status}`)
      const data = (await res.json()) as { authenticated?: boolean; user?: AuthUser }
      const user = data && data.authenticated && data.user ? data.user : null
      applyAuth(user, 'ready')
      return user
    })
    .catch(() => {
      applyAuth(useApp.getState().authUser, 'ready')
      return useApp.getState().authUser
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

/** Called once when the app boots: reads the local session and shows the ?auth=ok|error notice. */
export function initAuth(): void {
  if (started) return
  started = true
  const params = new URLSearchParams(window.location.search)
  const auth = params.get('auth')
  const code = params.get('code') || ''
  if (auth) {
    // strip the callback parameters so a refresh never repeats the notice
    const url = new URL(window.location.href)
    url.searchParams.delete('auth')
    url.searchParams.delete('code')
    window.history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash)
    const showToast = useApp.getState().showToast
    if (auth === 'ok') showToast('Connected to X ✦ Your passport, wishes and ornament now use your X profile.', 4600)
    else if (auth === 'error') showToast(ERROR_MESSAGES[code] || ERROR_MESSAGES.oauth_error, 5600)
  }
  void loadAuth(true)
}

/** Start the OAuth 2.0 redirect (full-page navigation). `update` = explicitly refresh the stored profile (1 X API request). */
export function connectX(opts: { update?: boolean } = {}): void {
  if (leaving) return
  leaving = true
  window.location.assign(opts.update ? '/api/auth/x/login?update=1' : '/api/auth/x/login')
  // in case the navigation is blocked, allow trying again shortly after
  window.setTimeout(() => {
    leaving = false
  }, 4000)
}

/** Revokes the server session and clears the HttpOnly cookie. */
export async function logout(): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' } })
    if (!res.ok) return false
    applyAuth(null, 'ready')
    return true
  } catch {
    return false
  }
}

/** Erases the stored X profile, the cached avatar and every session of this account. */
export async function deleteMyData(): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/delete', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' } })
    if (!res.ok) return false
    applyAuth(null, 'ready')
    return true
  } catch {
    return false
  }
}

/** Utility for components that render before the first /me response resolves. */
export function useAuthUser() {
  return useApp((s) => s.authUser)
}
