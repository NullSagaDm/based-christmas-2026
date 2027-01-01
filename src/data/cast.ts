import { PEOPLE_BY_ID } from './people'
import { ROSTER } from './roster'
import { SPRITE_CHARACTERS, type SpriteCharacterAsset } from './spriteCharacters'
import type { CharacterConfig } from '../lib/characterTypes'

/** Illustrated demo avatar path for a numeric photo id (p01.jpg … p49.jpg in /assets/people). */
const AV = (n: number) => `/assets/people/p${String(n).padStart(2, '0')}.jpg`
const ACCENTS = ['#7aa7ff', '#ffb53d', '#7ef0c8', '#ff8ad1', '#ffe066', '#9d8cff', '#6fd6ff', '#ff9b6b']

function extraMember(asset: SpriteCharacterAsset, i: number): CharacterConfig {
  const n = String(asset.photo).padStart(2, '0')
  const who = ROSTER[asset.photo] ?? { name: `Winter Guest ${n}`, handle: '' }
  return {
    id: asset.id,
    avatar: AV(asset.photo),
    name: who.name,
    handle: who.handle,
    accent: ACCENTS[i % ACCENTS.length],
    body: 'mannequin',
    skin: '#e9c9ad',
    outfit: { kind: 'none', main: '#7aa7ff', pants: '#23262f', shoes: '#141418' },
  }
}

/** The 16 additional community characters (p34…p49) in numeric order. */
export const EXTRA_MEMBER_ASSETS: SpriteCharacterAsset[] = SPRITE_CHARACTERS.filter((a) => !PEOPLE_BY_ID[a.id]).sort(
  (a, b) => a.photo - b.photo,
)
export const EXTRA_MEMBERS: CharacterConfig[] = EXTRA_MEMBER_ASSETS.map((a, i) => extraMember(a, i))
const EXTRA_BY_ID = new Map(EXTRA_MEMBERS.map((c) => [c.id, c]))

export interface CastMember {
  cfg: CharacterConfig
  asset: SpriteCharacterAsset
}

/** All 48 village characters — primary first, then the team, then the community. */
export const VILLAGE_CAST: CastMember[] = (() => {
  const order = { primary: 0, team: 1, community: 2 } as const
  const assets = [...SPRITE_CHARACTERS].sort((a, b) => order[a.role] - order[b.role] || a.photo - b.photo)
  return assets.map((asset) => ({
    cfg: PEOPLE_BY_ID[asset.id] ?? EXTRA_BY_ID.get(asset.id)!,
    asset,
  }))
})()

export const CAST_BY_ID = new Map(VILLAGE_CAST.map((m) => [m.cfg.id, m]))

/** Display name for a character id (falls back to the placeholder name for the 16 extra members). */
export function castName(id: string): string {
  const n = String(Number(id.replace(/^p/, ''))).padStart(2, '0')
  return CAST_BY_ID.get(id)?.cfg.name ?? `Winter Guest ${n}`
}
