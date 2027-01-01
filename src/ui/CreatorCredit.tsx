/**
 * Creator attribution — a subtle credit to the creator's X profile (opens in a new tab).
 *
 * Placement is responsive and uses one element:
 *  • desktop (> 720px): fixed in the bottom-left corner of the site, exactly as before;
 *  • mobile (≤ 720px): in normal flow directly below the "Based Christmas 2026" title inside
 *    the header, at 10.5px — so it never floats over characters or the village scene and
 *    sits well clear of the header action buttons.
 */
export function CreatorCredit() {
  return (
    <a
      className="creator-credit"
      href="https://x.com/null_saga"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Built with love by SAGA — open @null_saga on X (new tab)"
    >
      <span>Built with</span>
      <span className="creator-heart" aria-hidden="true">
        ♥
      </span>
      <span>by</span>
      <span className="creator-credit-name">SAGA</span>
    </a>
  )
}
