// Client side of the persistent community data API (same-origin /api/*).
//
//   GET  /api/community      — every ornament in the database + live tree statistics
//   POST /api/ornament/hang  — associate / allocate the signed-in account's ornament
//   GET  /api/wishes         — persisted community wishes
//   POST /api/wishes         — seal a wish as the signed-in X account
//
// None of these routes ever contact the X API: profiles come from the stored
// users table and pictures from the same-origin avatar cache. Requests are
// single-flight per page load so re-renders never spam the backend.

import { useApp } from '../state/store'
import { wishColors, type Wish } from '../data/wishes'

export interface CommunityOrnament {
  id: string
  ornamentKey: string
  status: 'featured' | 'community'
  userId: string | null
  claimed: boolean
  treeId: string
  slotId: string
  memberSlot: number | null
  name: string
  username: string
  handle: string
  avatarUrl: string
  ribbon: string
  bow: string
  x: number
  y: number
  z: number
  rotY: number
  size: number
  attachDy: number
  attachDr: number
  layer: number
  createdAt: number
  associatedAt: number | null
}

export interface TreeStats {
  id: string
  name: string
  shortName: string
  capacity: number
  featuredSlots: number
  communitySlots: number
  decorSlots: number
  members: number
  featured: number
  community: number
  communityInCapacity: number
  decorOccupied: number
  available: number
  used: number
}

export interface CommunityStats {
  trees: TreeStats[]
  totalCapacity: number
  totalMembers: number
  totalAvailable: number
  totalSlots: number
  featuredMembers: number
  featuredClaimed: number
  communityMembers: number
  occupiesDecorPlaceholder: number
  computedAt: number
}

export interface CommunityTreeInfo {
  id: string
  name: string
  shortName: string
  capacity: number
  featuredSlots: number
  communitySlots: number
  decorSlots: number
}

export interface PublicWish {
  id: string
  text: string
  authorName: string
  authorHandle: string
  authorId: string
  avatarUrl: string
  date: string
  createdAt: number
}

export interface HangResult {
  ok: true
  outcome: 'new' | 'featured' | 'existing'
  already: boolean
  message: string
  ornament: CommunityOrnament
  stats: CommunityStats
}

export function publicWishToWish(p: PublicWish): Wish {
  const { seal, stamp } = wishColors(p.id)
  return {
    id: p.id,
    text: p.text,
    authorName: p.authorName,
    authorHandle: p.authorHandle,
    ...(p.avatarUrl ? { avatar: p.avatarUrl } : {}),
    date: p.date,
    seal,
    stamp,
    createdAt: p.createdAt,
  }
}

let communityInflight: Promise<void> | null = null
let wishesInflight: Promise<void> | null = null

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`http ${res.status}`)
  return (await res.json()) as T
}

/** Load every persisted ornament + live tree statistics (single-flight). */
export function loadCommunity(force = false): Promise<void> {
  if (communityInflight) return communityInflight
  const st = useApp.getState()
  if (!force && st.communityStatus === 'ready') return Promise.resolve()
  useApp.getState().setCommunityStatus(st.communityStatus === 'ready' ? 'ready' : 'loading')
  communityInflight = getJson<{ ornaments: CommunityOrnament[]; stats: CommunityStats; trees: CommunityTreeInfo[] }>('/api/community')
    .then((data) => {
      useApp.getState().setCommunity(data.ornaments || [], data.stats, data.trees || [])
    })
    .catch(() => {
      useApp.getState().setCommunityStatus('error')
    })
    .finally(() => {
      communityInflight = null
    })
  return communityInflight
}

/** Load the persisted community wishes (single-flight). */
export function loadWishes(force = false): Promise<void> {
  if (wishesInflight) return wishesInflight
  const st = useApp.getState()
  if (!force && st.wishesStatus === 'ready') return Promise.resolve()
  useApp.getState().setWishesStatus(st.wishesStatus === 'ready' ? 'ready' : 'loading')
  wishesInflight = getJson<{ wishes: PublicWish[] }>('/api/wishes')
    .then((data) => {
      useApp.getState().setWishes((data.wishes || []).map(publicWishToWish), 'ready')
    })
    .catch(() => {
      useApp.getState().setWishesStatus('error')
    })
    .finally(() => {
      wishesInflight = null
    })
  return wishesInflight
}

export interface HangResponse {
  status: number
  data?: HangResult
  error?: string
}

/** Associate (curated featured member) or allocate (new member) this account's ornament. */
export async function hangOrnament(): Promise<HangResponse> {
  let res: Response
  try {
    res = await fetch('/api/ornament/hang', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
  } catch {
    return { status: 0, error: 'network' }
  }
  if (res.status === 401) return { status: 401, error: 'unauthorized' }
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok) {
    const err = body && typeof body === 'object' && 'error' in body ? String((body as { error?: string }).error || 'error') : 'error'
    return { status: res.status, error: err }
  }
  const data = body as HangResult
  if (!data || !data.ok || !data.ornament) return { status: res.status, error: 'bad_response' }
  useApp.getState().applyCommunityOrnament(data.ornament, data.stats)
  return { status: res.status, data }
}

export interface WishResponse {
  status: number
  wish?: Wish
  error?: string
}

/** Seal a wish as the signed-in X account (server validates the session). */
export async function sealWish(text: string): Promise<WishResponse> {
  let res: Response
  try {
    res = await fetch('/api/wishes', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ text }),
    })
  } catch {
    return { status: 0, error: 'network' }
  }
  if (res.status === 401) return { status: 401, error: 'unauthorized' }
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    body = null
  }
  if (!res.ok) {
    const err = body && typeof body === 'object' && 'error' in body ? String((body as { error?: string }).error || 'error') : 'error'
    return { status: res.status, error: err }
  }
  const pub = body && typeof body === 'object' && 'wish' in body ? (body as { wish: PublicWish }).wish : null
  if (!pub) return { status: res.status, error: 'bad_response' }
  const wish = publicWishToWish(pub)
  useApp.getState().prependWish(wish)
  return { status: res.status, wish }
}
