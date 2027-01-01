// Character placements in the Christmas village (48-character sprite cast, Dec 2026).
//
// Every character in the village renders as a 2.5D billboard sprite (src/scene/SpriteCharacter.tsx)
// using the 48 supplied PNG artworks (9 team + 39 community):
//   • p29 (photo_29, the primary blond character) stands front-centre in front of the main tree;
//   • the other eight team members form an arc at the foot of the main tree (photos 1, 23–28, 30);
//   • the 39 community characters gather in small clusters (3–4 people, ~0.6-unit spacing):
//       – Santa's corner: p12 and Jack699 (p22) beside Santa, p36 at the reindeer;
//       – the wishing mailbox: GOJO (p13), p38 to its right, p39 at the end of the branch path;
//       – the gifts at the foot of the main tree (left/right gift flanks, Tree II and Tree III sides);
//       – the snowman, the Base flag / left cottage, the Fireworks crate, and the front approach
//         (trio/pair groups flanking the main path).
//
// Every position is validated by scripts/layout-audit.ts against the village layout catalog
// (src/lib/villageLayout.ts): no character inside a tree, gift, bush, lamp, fence, cottage, the
// sleigh, the flag pole or the firework pack, none standing on the paths, every pair keeps
// breathing room, and the default overview camera keeps every character readable (the team and
// the primary are fully unoccluded; nobody is stacked directly behind another character).

import type { CharacterPlacement } from '../lib/characterTypes'

export const PLACEMENTS: Record<string, CharacterPlacement> = {
  // ── primary featured character (photo_29 — the blond character) — front and centre ───────

  p29: { position: [1.0, 0, 9.9], yaw: 0 },
  // ── team — arc around the foot of the main tree (photos 1, 23–28, 30) ────────────────────
  p01: { position: [-3.25, 0, 8.0], yaw: 0 },
  p23: { position: [4.9, 0, 7.1], yaw: 0 },
  p24: { position: [-0.75, 0, 9.75], yaw: 0 },
  p25: { position: [-5.0, 0, 8.0], yaw: 0 },
  p26: { position: [3.75, 0, 8.5], yaw: 0 },
  p27: { position: [6.0, 0, 9.0], yaw: 0 },
  p28: { position: [-6.9, 0, 8.1], yaw: 0 },
  p30: { position: [0.1, 0, 8.6], yaw: 0 },
  // ── community (39 characters) — clusters around Santa, the mailbox, the gifts, the snowman,
  //    the flag/lamp crowd, and along the front approach; every pair keeps >= 0.5 units of air ──
  p02: { position: [-11.15, 0, 4.55], yaw: 0 },
  p03: { position: [-4.5, 0, 15.4], yaw: 0 },
  p04: { position: [-13.4, 0, 3.55], yaw: 0 },
  p05: { position: [-7.0, 0, 14.5], yaw: 0 },
  p06: { position: [7.3, 0, 19.3], yaw: 0 },
  p07: { position: [-9.4, 0, 5.4], yaw: 0 },
  p08: { position: [-6.2, 0, 6.45], yaw: 0 },
  p09: { position: [4.05, 0, 19.75], yaw: 0 },
  p10: { position: [-14.4, 0, 12.3], yaw: 0 },
  p11: { position: [-15.2, 0, 2.7], yaw: 0 },
  p12: { position: [2.2, 0, 14.0], yaw: 0 },
  p13: { position: [16.8, 0, 11.0], yaw: 0 },
  p14: { position: [12.7, 0, 4.3], yaw: 0 },
  p15: { position: [-3.0, 0, 16.4], yaw: 0 },
  p16: { position: [-12.9, 0, 13.5], yaw: 0 },
  p17: { position: [-11.9, 0, 20.3], yaw: 0 },
  p18: { position: [8.6, 0, 21.0], yaw: 0 },
  p19: { position: [8.3, 0, 3.0], yaw: 0 },
  p20: { position: [11.2, 0, 5.5], yaw: 0 },
  p21: { position: [8.5, 0, 5.7], yaw: 0 },
  p22: { position: [8.6, 0, 11.2], yaw: 0 },
  p31: { position: [12.1, 0, 23.4], yaw: 0 },
  p33: { position: [-10.1, 0, 20.8], yaw: 0 },
  p34: { position: [9.7, 0, 4.3], yaw: 0 },
  p35: { position: [-13.3, 0, 11.0], yaw: 0 },
  p36: { position: [9.3, 0, 13.2], yaw: 0 },
  p37: { position: [-1.3, 0, 22.6], yaw: 0 },
  p38: { position: [18.6, 0, 11.15], yaw: 0 },
  p39: { position: [13.4, 0, 13.9], yaw: 0 },
  p40: { position: [-8.6, 0, 17.3], yaw: 0 },
  p41: { position: [-7.4, 0, 19.6], yaw: 0 },
  p42: { position: [-9.9, 0, 19.0], yaw: 0 },
  p43: { position: [-6.9, 0, 18.0], yaw: 0 },
  p44: { position: [-4.34, 0, 23.39], yaw: 0 },
  p45: { position: [11.4, 0, 21.9], yaw: 0 },
  p46: { position: [6.52, 0, 21.31], yaw: 0 },
  p47: { position: [4.4, 0, 22.96], yaw: 0 },
  p48: { position: [9.4, 0, 22.6], yaw: 0 },
  p49: { position: [-3.13, 0, 22.15], yaw: 0 },
}
