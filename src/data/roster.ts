export interface RosterEntry {
  name: string
  handle: string
}

export const ROSTER: Partial<Record<number, RosterEntry>> = {}

export const ROSTER_PENDING: Array<RosterEntry & { note: string }> = []

/** Public X profile URL for a handle ("@name" → https://x.com/name), or null when there is none. */
export function xProfileUrl(handle: string | undefined | null): string | null {
  if (!handle) return null
  const clean = handle.trim().replace(/^@/, '')
  if (!/^[A-Za-z0-9_]{1,15}$/.test(clean)) return null
  return `https://x.com/${clean}`
}
