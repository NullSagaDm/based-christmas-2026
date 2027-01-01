import { TopBar } from './TopBar'
import { BottomDock, IntroHint } from './BottomDock'
import { PersonPanel, BaseOrnamentPanel, Toast } from './InfoPanels'
import { HoverTag } from './HoverTag'
import { FinderModal } from './FinderModal'
import { MailboxModal } from './MailboxModal'
import { AddOrnamentModal } from './AddOrnamentModal'
import { PassportModal } from './PassportModal'

/**
 * DOM overlay. With `fallback` set (WebGL unavailable — static village view) only the
 * navigation bar and the non-3D modals are shown; the dock, hover tags and ornament
 * panels belong to the interactive 3D scene and are hidden.
 *
 * NOTE: the Snapshot modal is temporarily removed from the public UI (it is kept in the
 * codebase for later; only its entry points are hidden).
 */
export function HUD({ fallback = false }: { fallback?: boolean }) {
  return (
    <>
      <div className={fallback ? 'hud-vignette is-fallback' : 'hud-vignette'} aria-hidden="true" />
      <TopBar />
      {!fallback && (
        <>
          <IntroHint />
          <BottomDock />
          <PersonPanel />
          <BaseOrnamentPanel />
          <HoverTag />
        </>
      )}
      <FinderModal />
      <MailboxModal />
      {!fallback && <AddOrnamentModal />}
      <PassportModal />
      <Toast />
    </>
  )
}
