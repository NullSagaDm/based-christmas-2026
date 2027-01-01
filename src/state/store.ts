import { create } from 'zustand'
import type { Wish } from '../data/wishes'
import type { AuthUser } from '../lib/auth'
import type { CommunityOrnament, CommunityStats, CommunityTreeInfo } from '../lib/community'

export type ModalKind = 'mailbox' | 'ornament' | 'passport' | 'snapshot' | 'finder' | null
export type CameraPresetId = 'overview' | 'gathering' | 'santa' | 'village' | 'mailbox' | 'snapshot' | 'lineup'
export type Quality = 'high' | 'low'
export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface CameraGoal {
  pos: [number, number, number]
  target: [number, number, number]
  token: number
  /** Set for named presets; the rig turns it into numbers for the current viewport. */
  preset?: CameraPresetId
}

export interface PersonPanelData {
  avatar: string
  name: string
  handle: string
}

/** Hover highlight shared by the 3D pickers and the single DOM label. */
export interface HoverInfo {
  kind: 'ornament' | 'base' | 'char' | 'mailbox' | 'fireworks'
  id: string
  label: string
  pos: [number, number, number]
}

export interface SelectedOrnament {
  kind: 'ornament' | 'base'
  id: string
}

interface AppState {
  // overlays
  modal: ModalKind
  mailboxTab: 'write' | 'read'
  openModal: (m: ModalKind, tab?: 'write' | 'read') => void
  closeModal: () => void

  // selection panels
  personPanel: PersonPanelData | null
  selectPerson: (p: PersonPanelData | null) => void
  basePanelOpen: boolean
  setBasePanel: (open: boolean) => void
  selectedOrnament: SelectedOrnament | null
  setSelectedOrnament: (s: SelectedOrnament | null) => void
  clearPanels: () => void

  // hover
  hover: HoverInfo | null
  setHover: (h: HoverInfo | null) => void

  // camera
  cameraGoal: CameraGoal | null
  cameraPreset: CameraPresetId | null
  cameraToken: number
  requestPreset: (preset: CameraPresetId) => void
  flyTo: (pos: [number, number, number], target: [number, number, number]) => void
  clearCameraGoal: () => void

  // X authentication (single user identity for passport, wishes and ornament)
  authUser: AuthUser | null
  authStatus: 'idle' | 'loading' | 'ready'
  setAuth: (user: AuthUser | null, status: 'loading' | 'ready') => void

  // quality & sound
  quality: Quality
  qualityPinned: boolean
  setQuality: (q: Quality, pin?: boolean) => void
  soundOn: boolean
  setSoundOn: (on: boolean) => void

  // persistent community data (database is the source of truth; loaded once per page)
  communityOrnaments: CommunityOrnament[]
  communityTrees: CommunityTreeInfo[]
  communityStats: CommunityStats | null
  communityStatus: LoadStatus
  setCommunityStatus: (s: LoadStatus) => void
  setCommunity: (ornaments: CommunityOrnament[], stats: CommunityStats | null, trees: CommunityTreeInfo[]) => void
  /** Insert or replace one ornament (after a hang / featured association) and refresh stats. */
  applyCommunityOrnament: (o: CommunityOrnament, stats?: CommunityStats | null) => void

  // persistent community wishes (database-backed)
  wishes: Wish[]
  wishesStatus: LoadStatus
  setWishesStatus: (s: LoadStatus) => void
  setWishes: (wishes: Wish[], status: LoadStatus) => void
  prependWish: (wish: Wish) => void

  // snapshot
  snapshotRequest: number
  snapshotImage: string | null
  requestSnapshot: () => void
  setSnapshotImage: (url: string | null) => void

  // toast
  toast: { id: number; message: string } | null
  showToast: (message: string, ms?: number) => void
  dismissToast: (id: number) => void
}

let toastCounter = 0

export const useApp = create<AppState>((set, get) => ({
  modal: null,
  mailboxTab: 'write',
  openModal: (m, tab) =>
    set((s) => ({
      modal: m,
      mailboxTab: tab ?? s.mailboxTab,
      personPanel: null,
      basePanelOpen: false,
      hover: null,
      cameraPreset: null,
    })),
  closeModal: () => set({ modal: null }),

  personPanel: null,
  selectPerson: (p) => set({ personPanel: p, basePanelOpen: p ? false : get().basePanelOpen }),
  basePanelOpen: false,
  setBasePanel: (open) => set({ basePanelOpen: open, personPanel: open ? null : get().personPanel }),
  selectedOrnament: null,
  setSelectedOrnament: (s) => set({ selectedOrnament: s }),
  clearPanels: () => set({ personPanel: null, basePanelOpen: false, selectedOrnament: null }),

  hover: null,
  setHover: (h) => {
    const cur = get().hover
    if (!h && !cur) return
    if (h && cur && h.kind === cur.kind && h.id === cur.id && h.label === cur.label) {
      // avoid re-render storms while the pointer moves on the same object
      return
    }
    set({ hover: h })
  },

  cameraGoal: null,
  cameraPreset: 'overview',
  cameraToken: 0,
  requestPreset: (preset) =>
    set((s) => {
      const token = s.cameraToken + 1
      // The rig resolves the actual numbers (it knows the viewport aspect).
      return { cameraPreset: preset, cameraToken: token, cameraGoal: { pos: [NaN, NaN, NaN], target: [NaN, NaN, NaN], token, preset } }
    }),
  flyTo: (pos, target) =>
    set((s) => ({
      cameraToken: s.cameraToken + 1,
      cameraPreset: null,
      cameraGoal: { pos, target, token: s.cameraToken + 1 },
    })),
  clearCameraGoal: () => set({ cameraGoal: null }),

  authUser: null,
  authStatus: 'idle',
  setAuth: (authUser, authStatus) => set({ authUser, authStatus }),

  quality: 'high',
  qualityPinned: false,
  setQuality: (q, pin = false) => set((s) => ({ quality: q, qualityPinned: pin || s.qualityPinned })),
  soundOn: false,
  setSoundOn: (on) => set({ soundOn: on }),

  communityOrnaments: [],
  communityTrees: [],
  communityStats: null,
  communityStatus: 'idle',
  setCommunityStatus: (communityStatus) => set({ communityStatus }),
  setCommunity: (communityOrnaments, communityStats, communityTrees) => set({ communityOrnaments, communityStats, communityTrees, communityStatus: 'ready' }),
  applyCommunityOrnament: (o, stats) =>
    set((s) => {
      const exists = s.communityOrnaments.some((x) => x.id === o.id)
      const communityOrnaments = exists ? s.communityOrnaments.map((x) => (x.id === o.id ? o : x)) : [...s.communityOrnaments, o]
      return { communityOrnaments, communityStats: stats ?? s.communityStats, communityStatus: 'ready' }
    }),

  wishes: [],
  wishesStatus: 'idle',
  setWishesStatus: (wishesStatus) => set({ wishesStatus }),
  setWishes: (wishes, wishesStatus) => set({ wishes, wishesStatus }),
  prependWish: (wish) =>
    set((s) => (s.wishes.some((w) => w.id === wish.id) ? {} : { wishes: [wish, ...s.wishes] })),

  snapshotRequest: 0,
  snapshotImage: null,
  requestSnapshot: () => set((s) => ({ snapshotRequest: s.snapshotRequest + 1 })),
  setSnapshotImage: (url) => set({ snapshotImage: url }),

  toast: null,
  showToast: (message, ms = 3600) => {
    const id = ++toastCounter
    set({ toast: { id, message } })
    window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null })
    }, ms)
  },
  dismissToast: (id) => set((s) => (s.toast?.id === id ? { toast: null } : s)),
}))
