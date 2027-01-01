import { useEffect, useMemo, useState } from 'react'
import { Modal } from './Modal'
import { useApp } from '../state/store'
import { REGISTRY, TREE_GROUPS, treeSlotInfo, type RegistryOrnament } from '../data/registry'
import { featuredDisplay } from '../scene/ornamentModel'
import { treeViewPose } from '../lib/anchors'
import { loadCommunity, type CommunityOrnament, type TreeStats } from '../lib/community'
import { selectCommunityOrnament } from './focusOrnament'
import { connectX } from '../lib/auth'
import { xProfileUrl } from '../data/roster'
import { PinIcon, SearchIcon, SparkleIcon, TreeIcon, XLogoIcon } from './icons'

type Result = { kind: 'registry'; o: RegistryOrnament } | { kind: 'community'; o: CommunityOrnament }

const MAX_RESULTS = 60

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/^@/, '')
}

function flyToTree(index: number) {
  const g = TREE_GROUPS[index]
  if (!g) return
  const st = useApp.getState()
  st.closeModal()
  st.clearPanels()
  const aspect = window.innerWidth / Math.max(1, window.innerHeight)
  const bc = (window as unknown as { __bc?: { camera?: { position: { x: number } } } }).__bc
  const side = bc?.camera ? (bc.camera.position.x >= g.config.position[0] ? 0.4 : -0.4) : 0.4
  const pose = treeViewPose(g.config.position, g.config.scale, aspect, side)
  st.flyTo(pose.pos, pose.target)
}

/**
 * Find My Ornament · Find a Friend by X username · Tree navigation.
 * Reads the same data the 3D scene renders: the 48 featured community members
 * (fixed slots on The Base Tree) and every real community-member ornament stored
 * in the database. Statistics are calculated live from the database and the
 * validated slot registry.
 */
export function FinderModal() {
  const open = useApp((s) => s.modal === 'finder')
  const closeModal = useApp((s) => s.closeModal)
  const community = useApp((s) => s.communityOrnaments)
  const stats = useApp((s) => s.communityStats)
  const user = useApp((s) => s.authUser)
  const [tab, setTab] = useState<'search' | 'trees'>('search')
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (open) void loadCommunity(true)
  }, [open])

  const q = norm(query)
  const results = useMemo<Result[]>(() => {
    const out: Result[] = []
    const users = community.filter((o) => o.status === 'community')
    const featured = REGISTRY.map((o) => ({ o, d: featuredDisplay(o, community) }))
    if (!q) {
      // no query: the 48 featured community members first, then the newest community members
      out.push(...featured.map((f) => ({ kind: 'registry' as const, o: f.o })))
      out.push(...users.slice(-12).reverse().map((o) => ({ kind: 'community' as const, o })))
      return out
    }
    for (const f of featured) {
      if (norm(f.d.name).includes(q) || norm(f.d.handle).includes(q)) out.push({ kind: 'registry', o: f.o })
    }
    const matched = users.filter((o) => norm(o.name).includes(q) || norm(o.handle).includes(q))
    // exact / prefix handle matches first
    matched.sort((a, b) => {
      const sa = norm(a.handle).startsWith(q) ? 0 : 1
      const sb = norm(b.handle).startsWith(q) ? 0 : 1
      return sa - sb || a.name.localeCompare(b.name)
    })
    out.push(...matched.map((o) => ({ kind: 'community' as const, o })))
    return out
  }, [q, community])

  const totalMatches = results.length
  const shown = results.slice(0, MAX_RESULTS)

  const mine = user ? community.find((o) => o.userId === user.id) : undefined

  // live tree statistics (database) with a registry-derived fallback while loading
  const trees: TreeStats[] = useMemo(() => {
    if (stats?.trees?.length) return stats.trees
    return TREE_GROUPS.map((g) => {
      const info = treeSlotInfo(g.config)
      const featured = g.ornaments.length
      return {
        id: g.config.id,
        name: g.config.name,
        shortName: g.config.shortName,
        capacity: info.capacity,
        featuredSlots: info.featuredSlots,
        communitySlots: info.communitySlots,
        decorSlots: info.decorSlots,
        members: featured,
        featured,
        community: 0,
        communityInCapacity: 0,
        decorOccupied: 0,
        available: info.communitySlots,
        used: featured,
      }
    })
  }, [stats])
  const totalMembers = trees.reduce((n, t) => n + t.members, 0)
  const totalAvailable = trees.reduce((n, t) => n + t.available, 0)
  const totalCapacity = trees.reduce((n, t) => n + t.capacity, 0)

  const pick = (r: Result) => selectCommunityOrnament(r.kind === 'registry' ? r.o.id : r.o.id)

  const header = (
    <div className="modal-head">
      <div className="modal-eyebrow">
        <SearchIcon className="h-4 w-4" /> Find &amp; explore
      </div>
      <h2 className="modal-title">Find an ornament or a friend</h2>
      <p className="modal-sub">Search by X username or name, jump between the village trees, and fly the camera straight to any ornament.</p>
    </div>
  )

  return (
    <Modal open={open} onClose={closeModal} label="Find an ornament or a friend" size="lg" header={header}>
      <div className="finder">
        <div className="finder-tabs" role="tablist" aria-label="Finder sections">
          <button type="button" role="tab" aria-selected={tab === 'search'} className={`finder-tab ${tab === 'search' ? 'is-active' : ''}`} onClick={() => setTab('search')}>
            <SearchIcon className="h-4 w-4" /> X username or name
          </button>
          <button type="button" role="tab" aria-selected={tab === 'trees'} className={`finder-tab ${tab === 'trees' ? 'is-active' : ''}`} onClick={() => setTab('trees')}>
            <TreeIcon className="h-4 w-4" /> Trees ({trees.length})
          </button>
        </div>

        {tab === 'search' && (
          <>
            <label className="finder-search">
              <SearchIcon className="h-[18px] w-[18px]" />
              <input
                type="text"
                inputMode="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. @null_saga or a name"
                aria-label="Search by X username or name"
                autoComplete="off"
                spellCheck={false}
                autoFocus
              />
              {query && (
                <button type="button" className="finder-clear" onClick={() => setQuery('')} aria-label="Clear search">
                  ×
                </button>
              )}
            </label>

            <section className="finder-mine" aria-label="Find my ornament">
              <h3>
                <SparkleIcon className="h-4 w-4" /> Find my ornament
              </h3>
              {user ? (
                mine ? (
                  <>
                    <p>Your ornament — tap it to fly to it on {trees.find((t) => t.id === mine.treeId)?.name ?? 'the tree'}.</p>
                    <div className="finder-list">
                      <div className="finder-row is-preview">
                        <button
                          type="button"
                          className="finder-row-hit"
                          aria-label={`${mine.name}, ${mine.handle}, your ornament on ${trees.find((t) => t.id === mine.treeId)?.name ?? mine.treeId}`}
                          onClick={() => selectCommunityOrnament(mine.id)}
                        />
                        <img src={mine.avatarUrl} alt="" draggable={false} />
                        <span className="finder-row-main">
                          <strong>{mine.name}</strong>
                          <small>
                            {xProfileUrl(mine.handle) ? (
                              <a className="handle-link" href={xProfileUrl(mine.handle)!} target="_blank" rel="noopener noreferrer" title={`Open ${mine.handle} on X`}>
                                {mine.handle}
                              </a>
                            ) : (
                              mine.handle
                            )}{' '}
                            · Your ornament · {trees.find((t) => t.id === mine.treeId)?.name ?? mine.treeId}
                          </small>
                        </span>
                        <PinIcon className="h-4 w-4" />
                      </div>
                    </div>
                  </>
                ) : (
                  <p>You have not hung an ornament yet. Open “Add your ornament” to hang your X profile picture on the tree.</p>
                )
              ) : (
                <p>
                  Connect X to see your ornament on the tree.{' '}
                  <button type="button" className="ghost-link" onClick={() => connectX()}>
                    <XLogoIcon className="h-[13px] w-[13px]" /> Connect X
                  </button>
                </p>
              )}
            </section>

            <div className="finder-results-head">
              <h3>{q ? `Results for “${query.trim()}”` : 'Community members'}</h3>
              <span>
                {totalMatches} match{totalMatches === 1 ? '' : 'es'}
                {totalMatches > MAX_RESULTS ? ` · showing first ${MAX_RESULTS}` : ''}
              </span>
            </div>
            <div className="finder-list">
              {shown.map((r) =>
                r.kind === 'registry' ? (
                  (() => {
                    const d = featuredDisplay(r.o, community)
                    const xUrl = xProfileUrl(d.handle)
                    const tree = trees.find((t) => t.id === r.o.treeId)
                    return (
                      <div key={r.o.id} className="finder-row">
                        <button
                          type="button"
                          className="finder-row-hit"
                          aria-label={`${d.name}, ${d.handle}, on ${tree?.name ?? r.o.treeName}`}
                          onClick={() => pick(r)}
                        />
                        <img src={r.o.avatar} alt="" draggable={false} />
                        <span className="finder-row-main">
                          <strong>{d.name}</strong>
                          <small>
                            {xUrl ? (
                              <a className="handle-link" href={xUrl} target="_blank" rel="noopener noreferrer" title={`Open ${d.handle} on X`}>
                                {d.handle}
                              </a>
                            ) : (
                              d.handle
                            )}{' '}
                            · {tree?.name ?? r.o.treeName}
                          </small>
                        </span>
                        <PinIcon className="h-4 w-4" />
                      </div>
                    )
                  })()
                ) : (
                  (() => {
                    const xUrl = xProfileUrl(r.o.handle)
                    const tree = trees.find((t) => t.id === r.o.treeId)
                    return (
                      <div key={r.o.id} className="finder-row is-preview">
                        <button
                          type="button"
                          className="finder-row-hit"
                          aria-label={`${r.o.name}, ${r.o.handle}, on ${tree?.name ?? r.o.treeId}`}
                          onClick={() => pick(r)}
                        />
                        <img src={r.o.avatarUrl} alt="" draggable={false} />
                        <span className="finder-row-main">
                          <strong>{r.o.name}</strong>
                          <small>
                            {xUrl ? (
                              <a className="handle-link" href={xUrl} target="_blank" rel="noopener noreferrer" title={`Open ${r.o.handle} on X`}>
                                {r.o.handle}
                              </a>
                            ) : (
                              r.o.handle
                            )}{' '}
                            · {tree?.name ?? r.o.treeId}
                          </small>
                        </span>
                        <PinIcon className="h-4 w-4" />
                      </div>
                    )
                  })()
                ),
              )}
              {shown.length === 0 && (
                <p className="finder-empty">
                  <XLogoIcon className="h-4 w-4" /> No ornament found for “{query.trim()}”. Try another name or X username.
                </p>
              )}
            </div>
            <p className="phase-note">
              Search covers the 48 featured community members and every community member who hung an ornament with X — all read from the stored
              database. No X API lookups are made.
            </p>
          </>
        )}

        {tab === 'trees' && (
          <>
            <p className="finder-intro">
              The village has three trees: The Base Tree, Community Tree II and Community Tree III. New community members are allocated to free,
              validated slots across these three trees — decorative baubles mark the free spots, and no extra tree is created.
            </p>
            <div className="finder-trees">
              {trees.map((t, index) => {
                const cfg = TREE_GROUPS[index]?.config
                const pct = Math.min(100, Math.round((t.used / Math.max(1, t.capacity)) * 100))
                return (
                  <article key={t.id} className={`finder-tree ${cfg?.main ? 'is-main' : ''}`}>
                    <div className="finder-tree-icon" aria-hidden="true">
                      <TreeIcon className="h-5 w-5" />
                    </div>
                    <div className="finder-tree-main">
                      <h4>
                        {t.name} {cfg?.main && <span className="finder-badge finder-badge--main">Main tree</span>}
                      </h4>
                      <p>
                        {t.members} community member{t.members === 1 ? '' : 's'} · {t.available} available spot{t.available === 1 ? '' : 's'}
                      </p>
                      <div className="finder-bar" aria-hidden="true">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <small>
                        {t.used} / {t.capacity} capacity · {t.featuredSlots} featured slots + {t.communitySlots} community slots
                        {t.decorOccupied > 0 ? ` · ${t.decorOccupied} placeholder slot${t.decorOccupied === 1 ? '' : 's'} in use` : ''}
                      </small>
                    </div>
                    <button type="button" className="ghost-btn finder-tree-btn" onClick={() => flyToTree(index)}>
                      <PinIcon className="h-4 w-4" /> View tree
                    </button>
                  </article>
                )
              })}
            </div>
            <p className="phase-note">
              {totalMembers} community members across {trees.length} trees ({trees.map((t) => `${t.members}/${t.capacity}`).join(' · ')}) ·{' '}
              {totalAvailable} available spots · {totalCapacity} validated capacity. These numbers are calculated live from the database and the slot
              registry.
            </p>
          </>
        )}
      </div>
    </Modal>
  )
}
