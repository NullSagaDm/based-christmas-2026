import { SAMPLE_AVATARS } from './sampleAvatars'

// Christmas Passport — sample identity for Phase 1.
// ⚠ Placeholder data: real passports will be generated from the visitor's
// connected X profile in Phase 2. A passport NEVER contains a wallet address.

export interface PassportIdentity {
  name: string
  handle: string
  number: string
  edition: string
  avatar: string
}

export const PASSPORT_EDITION = 'Christmas 2026 Edition'

export function formatPassportNumber(n: number): string {
  return `BC26-${String(Math.max(1, n)).padStart(6, '0')}`
}

export function makeSamplePassport(n = 1, avatarIndex = 0): PassportIdentity {
  return {
    name: 'Based Visitor',
    handle: '@based_visitor',
    number: formatPassportNumber(n),
    edition: PASSPORT_EDITION,
    avatar: SAMPLE_AVATARS[avatarIndex % SAMPLE_AVATARS.length].src,
  }
}

export const SAMPLE_PASSPORT: PassportIdentity = makeSamplePassport(1, 0)
