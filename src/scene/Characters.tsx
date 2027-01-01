import { VILLAGE_CAST } from '../data/cast'
import { PLACEMENTS } from '../data/characterPlacements'
import { SpriteCharacter } from './SpriteCharacter'

/** Place the demo cast as upright, camera-facing billboards. */
export function Characters() {
  return (
    <group>
      {VILLAGE_CAST.map(({ cfg, asset }, i) => {
        const placement = PLACEMENTS[cfg.id]
        return placement ? <SpriteCharacter key={cfg.id} cfg={cfg} placement={placement} asset={asset} index={i} /> : null
      })}
    </group>
  )
}
