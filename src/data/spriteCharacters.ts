export interface SpriteCharacterAsset {
  /** person id used across the app, e.g. 'p16' */
  id: string
  /** numeric asset ID */
  photo: number
  file: string
  /** full image size in px */
  imageW: number
  imageH: number
  /** alpha bounding box (px) inside the full image — trims the transparent padding */
  trim: { x: number; y: number; w: number; h: number }
  /** world height of the trimmed silhouette (tree ≈ 20 units) */
  height: number
  /** colour multiply on the material (1,1,1 = untouched artwork) to sit in the warm scene light */
  tint: string
  /** village placement group */
  batch: 'team' | 'community'
  /** team (near the main tree), the primary featured character, or community */
  role: 'primary' | 'team' | 'community'
}

export const SPRITE_CHARACTERS: SpriteCharacterAsset[] = [
  { id: 'p01', photo: 1, file: '/assets/characters/photo_1.v2.webp', imageW: 438, imageH: 707, trim: { x: 8, y: 8, w: 422, h: 691 }, height: 2.23, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p02', photo: 2, file: '/assets/characters/photo_2.v2.webp', imageW: 352, imageH: 821, trim: { x: 8, y: 8, w: 336, h: 805 }, height: 2.6, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p03', photo: 3, file: '/assets/characters/photo_3.webp', imageW: 370, imageH: 829, trim: { x: 8, y: 8, w: 354, h: 813 }, height: 2.62, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p04', photo: 4, file: '/assets/characters/photo_4.webp', imageW: 396, imageH: 808, trim: { x: 8, y: 8, w: 380, h: 792 }, height: 2.55, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p05', photo: 5, file: '/assets/characters/photo_5.v2.webp', imageW: 373, imageH: 848, trim: { x: 8, y: 8, w: 357, h: 832 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p06', photo: 6, file: '/assets/characters/photo_6.v2.webp', imageW: 316, imageH: 812, trim: { x: 8, y: 8, w: 300, h: 796 }, height: 2.57, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p07', photo: 7, file: '/assets/characters/photo_7.v2.webp', imageW: 400, imageH: 759, trim: { x: 8, y: 8, w: 384, h: 743 }, height: 2.4, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p08', photo: 8, file: '/assets/characters/photo_8.v2.webp', imageW: 308, imageH: 788, trim: { x: 8, y: 8, w: 292, h: 772 }, height: 2.49, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p09', photo: 9, file: '/assets/characters/photo_9.webp', imageW: 359, imageH: 780, trim: { x: 8, y: 8, w: 343, h: 764 }, height: 2.46, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p10', photo: 10, file: '/assets/characters/photo_10.webp', imageW: 302, imageH: 809, trim: { x: 8, y: 8, w: 286, h: 793 }, height: 2.56, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p11', photo: 11, file: '/assets/characters/photo_11.v2.webp', imageW: 351, imageH: 842, trim: { x: 8, y: 8, w: 335, h: 826 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p12', photo: 12, file: '/assets/characters/photo_12.v2.webp', imageW: 318, imageH: 844, trim: { x: 8, y: 8, w: 302, h: 828 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p13', photo: 13, file: '/assets/characters/photo_13.webp', imageW: 312, imageH: 839, trim: { x: 8, y: 8, w: 296, h: 823 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p14', photo: 14, file: '/assets/characters/photo_14.webp', imageW: 426, imageH: 793, trim: { x: 8, y: 8, w: 410, h: 777 }, height: 2.5, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p15', photo: 15, file: '/assets/characters/photo_15.webp', imageW: 353, imageH: 838, trim: { x: 8, y: 8, w: 337, h: 822 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p16', photo: 16, file: '/assets/characters/photo_16.v2.webp', imageW: 356, imageH: 736, trim: { x: 8, y: 8, w: 340, h: 720 }, height: 2.32, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p17', photo: 17, file: '/assets/characters/photo_17.v2.webp', imageW: 416, imageH: 761, trim: { x: 8, y: 8, w: 400, h: 745 }, height: 2.4, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p18', photo: 18, file: '/assets/characters/photo_18.webp', imageW: 376, imageH: 750, trim: { x: 8, y: 8, w: 360, h: 734 }, height: 2.37, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p19', photo: 19, file: '/assets/characters/photo_19.webp', imageW: 307, imageH: 792, trim: { x: 8, y: 8, w: 291, h: 776 }, height: 2.5, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p20', photo: 20, file: '/assets/characters/photo_20.webp', imageW: 452, imageH: 827, trim: { x: 8, y: 8, w: 436, h: 811 }, height: 2.61, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p21', photo: 21, file: '/assets/characters/photo_21.v2.webp', imageW: 297, imageH: 725, trim: { x: 8, y: 8, w: 281, h: 709 }, height: 2.29, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p22', photo: 22, file: '/assets/characters/photo_22.v2.webp', imageW: 352, imageH: 787, trim: { x: 8, y: 8, w: 336, h: 771 }, height: 2.49, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p23', photo: 23, file: '/assets/characters/photo_23.webp', imageW: 409, imageH: 723, trim: { x: 8, y: 8, w: 393, h: 707 }, height: 2.28, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p24', photo: 24, file: '/assets/characters/photo_24.webp', imageW: 247, imageH: 682, trim: { x: 8, y: 8, w: 231, h: 666 }, height: 2.15, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p25', photo: 25, file: '/assets/characters/photo_25.webp', imageW: 331, imageH: 768, trim: { x: 8, y: 8, w: 315, h: 752 }, height: 2.42, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p26', photo: 26, file: '/assets/characters/photo_26.webp', imageW: 366, imageH: 768, trim: { x: 8, y: 8, w: 350, h: 752 }, height: 2.42, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p27', photo: 27, file: '/assets/characters/photo_27.webp', imageW: 367, imageH: 768, trim: { x: 8, y: 8, w: 351, h: 752 }, height: 2.42, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p28', photo: 28, file: '/assets/characters/photo_28.webp', imageW: 387, imageH: 769, trim: { x: 8, y: 8, w: 371, h: 753 }, height: 2.43, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p29', photo: 29, file: '/assets/characters/photo_29.webp', imageW: 355, imageH: 741, trim: { x: 8, y: 8, w: 339, h: 725 }, height: 2.5, tint: '#fff6ec', batch: 'team', role: 'primary' },
  { id: 'p30', photo: 30, file: '/assets/characters/photo_30.webp', imageW: 276, imageH: 685, trim: { x: 8, y: 8, w: 260, h: 669 }, height: 2.16, tint: '#fff6ec', batch: 'team', role: 'team' },
  { id: 'p31', photo: 31, file: '/assets/characters/photo_31.webp', imageW: 349, imageH: 803, trim: { x: 8, y: 8, w: 333, h: 787 }, height: 2.54, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p33', photo: 33, file: '/assets/characters/photo_33.webp', imageW: 453, imageH: 798, trim: { x: 8, y: 8, w: 437, h: 782 }, height: 2.52, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p34', photo: 34, file: '/assets/characters/photo_34.webp', imageW: 399, imageH: 675, trim: { x: 8, y: 8, w: 383, h: 659 }, height: 2.12, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p35', photo: 35, file: '/assets/characters/photo_35.webp', imageW: 340, imageH: 707, trim: { x: 8, y: 8, w: 324, h: 691 }, height: 2.23, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p36', photo: 36, file: '/assets/characters/photo_36.webp', imageW: 375, imageH: 759, trim: { x: 8, y: 8, w: 359, h: 743 }, height: 2.4, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p37', photo: 37, file: '/assets/characters/photo_37.webp', imageW: 331, imageH: 727, trim: { x: 8, y: 8, w: 315, h: 711 }, height: 2.29, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p38', photo: 38, file: '/assets/characters/photo_38.webp', imageW: 290, imageH: 750, trim: { x: 8, y: 8, w: 274, h: 734 }, height: 2.37, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p39', photo: 39, file: '/assets/characters/photo_39.webp', imageW: 464, imageH: 781, trim: { x: 8, y: 8, w: 448, h: 765 }, height: 2.47, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p40', photo: 40, file: '/assets/characters/photo_40.webp', imageW: 364, imageH: 843, trim: { x: 8, y: 8, w: 348, h: 827 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p41', photo: 41, file: '/assets/characters/photo_41.webp', imageW: 291, imageH: 741, trim: { x: 8, y: 8, w: 275, h: 725 }, height: 2.34, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p42', photo: 42, file: '/assets/characters/photo_42.webp', imageW: 288, imageH: 846, trim: { x: 8, y: 8, w: 272, h: 830 }, height: 2.65, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p43', photo: 43, file: '/assets/characters/photo_43.webp', imageW: 352, imageH: 786, trim: { x: 8, y: 8, w: 336, h: 770 }, height: 2.48, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p44', photo: 44, file: '/assets/characters/photo_44.webp', imageW: 301, imageH: 774, trim: { x: 8, y: 8, w: 285, h: 758 }, height: 2.44, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p45', photo: 45, file: '/assets/characters/photo_45.webp', imageW: 380, imageH: 793, trim: { x: 8, y: 8, w: 364, h: 777 }, height: 2.5, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p46', photo: 46, file: '/assets/characters/photo_46.webp', imageW: 536, imageH: 793, trim: { x: 8, y: 8, w: 520, h: 777 }, height: 2.5, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p47', photo: 47, file: '/assets/characters/photo_47.webp', imageW: 377, imageH: 787, trim: { x: 8, y: 8, w: 361, h: 771 }, height: 2.49, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p48', photo: 48, file: '/assets/characters/photo_48.webp', imageW: 378, imageH: 833, trim: { x: 8, y: 8, w: 362, h: 817 }, height: 2.63, tint: '#fff6ec', batch: 'community', role: 'community' },
  { id: 'p49', photo: 49, file: '/assets/characters/photo_49.webp', imageW: 258, imageH: 707, trim: { x: 8, y: 8, w: 242, h: 691 }, height: 2.23, tint: '#fff6ec', batch: 'community', role: 'community' },
]

const BY_ID = new Map(SPRITE_CHARACTERS.map((a) => [a.id, a]))

/** Sprite asset for a village character id (every character in the village is a 2.5D sprite). */
export function spriteFor(id: string): SpriteCharacterAsset | undefined {
  return BY_ID.get(id)
}

export function spriteAsset(id: string): SpriteCharacterAsset | undefined {
  return BY_ID.get(id)
}

/** The primary featured character of the team pack. */
export const PRIMARY_CHARACTER_ID = 'p29'
