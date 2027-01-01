import type { FaceSpec, PixelFace } from './facePainter'

export type { FaceSpec, PixelFace }

export type BodyKind = 'human' | 'chibi' | 'goat' | 'duck' | 'dog' | 'penguin' | 'cat' | 'owl' | 'horse' | 'block' | 'mannequin'

export type HairKind = 'none' | 'spiky' | 'messy' | 'swept' | 'ponytail' | 'mohawk' | 'tuft' | 'short'

export interface HairSpec {
  kind: HairKind
  color: string
  color2?: string
  /** length multiplier */
  length?: number
}

export type HatKind =
  | 'none'
  | 'wizard'
  | 'wizardStars'
  | 'santa'
  | 'santaLowPoly'
  | 'hardHat'
  | 'captain'
  | 'primeCap'
  | 'headdress'
  | 'headband'
  | 'halo'

export interface HatSpec {
  kind: HatKind
  color?: string
  color2?: string
  band?: string
  starColor?: string
  brim?: string
  text?: string
}

export type GlassesKind = 'none' | 'round' | 'square' | 'shadesBlack' | 'rectBlack' | 'pixel' | 'visor' | 'vr'

export interface GlassesSpec {
  kind: GlassesKind
  color?: string
  lens?: string
  frame?: string
}

export type OutfitKind = 'hoodie' | 'jacket' | 'coat' | 'sweater' | 'shirt' | 'tshirt' | 'overalls' | 'leather' | 'toga' | 'robe' | 'polo' | 'blazer' | 'sweaterVest' | 'none'

export type PrintKind = 'puzzle' | 'curio' | 'baseGod' | 'plaid' | 'sweaterPattern' | 'bluePattern' | 'robeSwirl' | 'prime' | 'vrLens' | 'dragon' | 'stripeTie'

export interface OutfitSpec {
  kind: OutfitKind
  main: string
  secondary?: string
  pants: string
  shoes: string
  collar?: string
  /** colour of collar / lapel when different from main */
  trim?: string
  print?: PrintKind
  scarf?: { color: string; color2?: string; pattern?: boolean }
  chain?: 'gold' | 'crown'
  overalls?: string
  togaDrape?: string
  belt?: string
  hands?: string
  hood?: boolean
  zipper?: string
  openFront?: string
  pockets?: boolean
}

export type PropKind = 'none' | 'lantern' | 'giftBlue' | 'giftRed' | 'giftGold' | 'basket' | 'snowglobe' | 'hammer' | 'plate' | 'letter' | 'cane' | 'star' | 'mask'

export interface PropSpec {
  kind: PropKind
  /** which hand holds it */
  hand?: 'L' | 'R' | 'both'
}

export type ExtraKind = 'halo' | 'shoulderCat' | 'headPom' | 'catPin' | 'earring' | 'beardFluff' | 'faceGoldHalf' | 'earTuft' | 'bunnyEars' | 'tail' | 'collarBell'

export type PoseKind = 'idle' | 'waveR' | 'waveL' | 'hold' | 'hip' | 'salute' | 'chin' | 'raiseR' | 'cheer' | 'point'

export interface CharacterConfig {
  id: string
  avatar: string
  name: string
  handle: string
  accent: string
  body: BodyKind
  /** overall height multiplier (default 1) */
  scale?: number
  skin: string
  face?: FaceSpec
  hair?: HairSpec
  hat?: HatSpec
  glasses?: GlassesSpec
  outfit: OutfitSpec
  extras?: ExtraKind[]
  prop?: PropSpec | null
  pose?: PoseKind
  head?: { rx?: number; ry?: number; rz?: number; y?: number; block?: number; color?: string }
}

/** World placement of a village character: feet anchor on the terrain, facing (yaw) and optional scale. */
export interface CharacterPlacement {
  position: [number, number, number]
  yaw?: number
  /** override the character scale (sprites are height-normalised in the asset table) */
  scale?: number
}
