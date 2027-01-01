// Community wishes for the Wishing Mailbox.
//
// Wishes are stored persistently in the site's database (server/community.mjs:
// table `wishes` — unique wish id, author X user id, text, created_at) and read
// back through GET /api/wishes. A wish is signed with the author's stored X
// profile (name, @username, same-origin cached profile picture); viewing or
// writing wishes never calls the X API. Nothing here is an NFT or an onchain
// transaction.

export interface Wish {
  id: string
  text: string
  authorName: string
  authorHandle: string
  /**
   * Same-origin URL of the author's cached X profile picture (/api/avatar/:id).
   * Showing a wish never calls the X API.
   */
  avatar?: string
  /** ISO date string (YYYY-MM-DD) */
  date: string
  /** wax-seal colour */
  seal: string
  /** postage-stamp colour */
  stamp: string
  /** creation timestamp (ms epoch) */
  createdAt?: number
}

export const WISH_MAX_LENGTH = 200
export const WISH_MIN_LENGTH = 4

const WISH_SEALS = ['#2f6fff', '#d62839', '#2f9a62', '#9d7bff', '#ffd166']
const WISH_STAMPS = ['#5aa8ff', '#f2c14e', '#35d06a', '#ff8ad1']

/** Deterministic colours for a wish (same id → same wax seal and stamp on every device). */
export function wishColors(id: string): { seal: string; stamp: string } {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return { seal: WISH_SEALS[h % WISH_SEALS.length], stamp: WISH_STAMPS[(h >>> 4) % WISH_STAMPS.length] }
}
