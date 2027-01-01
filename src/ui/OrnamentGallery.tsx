import { useMemo, useState } from 'react'
import { TREE_GROUPS, REGISTRY } from '../data/registry'
import { featuredDisplay } from '../scene/ornamentModel'
import { useApp } from '../state/store'
import { xProfileUrl } from '../data/roster'
import { ZoomInIcon, ZoomOutIcon } from './icons'

const MIN_TILE = 34
const MAX_TILE = 78

interface GalleryItem {
  id: string
  name: string
  handle: string
  avatar: string
  treeIndex: number
  treeName: string
  kind: 'featured' | 'community'
}

interface GalleryProps {
  /** Called when a tile is chosen (gallery closes and the camera focuses the ornament). */
  onPick: (ornamentId: string) => void
  /** Compact mode hides the title/filters (used when embedded inside the snapshot modal). */
  embedded?: boolean
}

/**
 * Zoomable ornament gallery — the complementary companion to the panoramic
 * snapshot: every real community ornament (the 48 featured members and every
 * community member persisted in the database) as a profile tile, filterable by
 * tree and searchable by name / X handle. Plain <img> elements, no WebGL.
 */
export function OrnamentGallery({ onPick, embedded = false }: GalleryProps) {
  const [tile, setTile] = useState(44)
  const [tree, setTree] = useState<number | 'all'>('all')
  const [query, setQuery] = useState('')
  const community = useApp((s) => s.communityOrnaments)

  const items = useMemo<GalleryItem[]>(() => {
    const featured: GalleryItem[] = REGISTRY.map((o) => {
      const d = featuredDisplay(o, community)
      return {
        id: o.id,
        name: d.name,
        handle: d.handle,
        avatar: o.avatar,
        treeIndex: o.treeIndex,
        treeName: o.treeName,
        kind: 'featured' as const,
      }
    })
    const users: GalleryItem[] = community
      .filter((o) => o.status === 'community')
      .map((o) => {
        const ti = Math.max(0, TREE_GROUPS.findIndex((g) => g.config.id === o.treeId))
        return {
          id: o.id,
          name: o.name,
          handle: o.handle,
          avatar: o.avatarUrl,
          treeIndex: ti,
          treeName: TREE_GROUPS[ti]?.config.name ?? o.treeId,
          kind: 'community' as const,
        }
      })
    return [...users, ...featured]
  }, [community])

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, '')
    return items.filter((o) => {
      if (tree !== 'all' && o.treeIndex !== tree) return false
      if (!q) return true
      return o.name.toLowerCase().includes(q) || o.handle.toLowerCase().replace(/^@/, '').includes(q)
    })
  }, [items, tree, query])

  const zoom = (d: number) => setTile((t) => Math.max(MIN_TILE, Math.min(MAX_TILE, t + d)))
  const countFor = (index: number | 'all') => (index === 'all' ? items.length : items.filter((o) => o.treeIndex === index).length)

  return (
    <section className={`gallery ${embedded ? 'gallery--embedded' : ''}`} aria-label="Ornament gallery">
      {!embedded && (
        <div className="gallery-head">
          <div>
            <h3 className="gallery-title">Ornament gallery</h3>
            <p className="gallery-sub">
              {items.length} community ornaments across {TREE_GROUPS.length} trees · zoom in to read every profile picture · click one to fly to it.
            </p>
          </div>
        </div>
      )}
      <div className="gallery-toolbar">
        <div className="gallery-chips" role="tablist" aria-label="Filter by tree">
          <button type="button" role="tab" aria-selected={tree === 'all'} className={`gallery-chip ${tree === 'all' ? 'is-active' : ''}`} onClick={() => setTree('all')}>
            All <span>{countFor('all')}</span>
          </button>
          {TREE_GROUPS.map((g) => (
            <button
              key={g.config.id}
              type="button"
              role="tab"
              aria-selected={tree === g.index}
              className={`gallery-chip ${tree === g.index ? 'is-active' : ''}`}
              onClick={() => setTree(g.index)}
            >
              {g.config.shortName} <span>{countFor(g.index)}</span>
            </button>
          ))}
        </div>
        <div className="gallery-tools">
          <input
            type="text"
            inputMode="search"
            className="gallery-search"
            placeholder="Search name or @handle…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search ornaments in the gallery"
            autoComplete="off"
            spellCheck={false}
          />
          <div className="gallery-zoom" role="group" aria-label="Gallery zoom">
            <button type="button" className="gallery-zoom-btn" onClick={() => zoom(-10)} aria-label="Zoom out" disabled={tile <= MIN_TILE}>
              <ZoomOutIcon className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={MIN_TILE}
              max={MAX_TILE}
              step={2}
              value={tile}
              onChange={(e) => setTile(Number(e.target.value))}
              aria-label="Tile size"
            />
            <button type="button" className="gallery-zoom-btn" onClick={() => zoom(10)} aria-label="Zoom in" disabled={tile >= MAX_TILE}>
              <ZoomInIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      <p className="gallery-count" aria-live="polite">
        Showing {list.length} of {items.length} ornaments
      </p>
      <div className="gallery-grid" style={{ ['--tile' as string]: `${tile}px` }} role="list">
        {list.map((o) => {
          const xUrl = xProfileUrl(o.handle)
          return (
            <div key={o.id} role="listitem" className="gallery-tile" title={`${o.name} · ${o.handle} · ${o.treeName}`}>
              <button
                type="button"
                className="gallery-tile-pick"
                aria-label={`${o.name}, ${o.handle}, on ${o.treeName}`}
                onClick={() => onPick(o.id)}
              >
                <img src={o.avatar} alt="" loading="lazy" draggable={false} />
                {o.kind === 'featured' && <span className="gallery-tile-dot" aria-hidden="true" />}
              </button>
              {tile >= 58 && (
                <span className="gallery-tile-name">
                  {o.name}
                  <small>
                    {xUrl ? (
                      <a className="handle-link" href={xUrl} target="_blank" rel="noopener noreferrer" title={`Open ${o.handle} on X`}>
                        {o.handle}
                      </a>
                    ) : (
                      o.handle
                    )}
                  </small>
                </span>
              )}
            </div>
          )
        })}
        {list.length === 0 && <p className="gallery-empty">No ornament matches “{query}”.</p>}
      </div>
      {!embedded && (
        <p className="phase-note">
          Every tile is a real community member: the 48 featured members use their original profile pictures, and the community members added through
          X use their same-origin cached X profile picture.
        </p>
      )}
    </section>
  )
}
