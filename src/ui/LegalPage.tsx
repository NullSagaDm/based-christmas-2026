import { useEffect } from 'react'
import { siteUrl } from '../lib/site'

export type LegalKind = 'privacy' | 'terms'

/** `/privacy`, `/terms` (with or without trailing slash) → page kind, otherwise null. */
export function legalKindFromPath(pathname: string): LegalKind | null {
  const p = pathname.replace(/\/+$/, '').toLowerCase()
  if (p === '/privacy') return 'privacy'
  if (p === '/terms') return 'terms'
  return null
}

const UPDATED = 'December 22, 2026'

function Shell({ kind, title, children }: { kind: LegalKind; title: string; children: React.ReactNode }) {
  useEffect(() => {
    const prevTitle = document.title
    document.title = `${title} — Based Christmas 2026`
    document.documentElement.classList.add('legal-route')
    return () => {
      document.title = prevTitle
      document.documentElement.classList.remove('legal-route')
    }
  }, [title])

  return (
    <div className="legal-page">
      <div className="legal-card">
        <header className="legal-head">
          <a className="legal-brand" href="/" aria-label="Based Christmas 2026 — home">
            <img src="/assets/site-logo.png" alt="" draggable={false} />
            <span>
              Based Christmas <em>2026</em>
            </span>
          </a>
          <nav className="legal-nav" aria-label="Legal">
            <a href="/privacy" className={kind === 'privacy' ? 'is-active' : ''} aria-current={kind === 'privacy' ? 'page' : undefined}>
              Privacy Policy
            </a>
            <a href="/terms" className={kind === 'terms' ? 'is-active' : ''} aria-current={kind === 'terms' ? 'page' : undefined}>
              Terms of Service
            </a>
            <a href="/">← Back to the village</a>
          </nav>
        </header>
        <h1 className="legal-title">{title}</h1>
        <p className="legal-updated">Last updated: {UPDATED}</p>
        <div className="legal-body">{children}</div>
        <footer className="legal-foot">
          <span>Based Christmas 2026 · {siteUrl('/')}</span>
          <span>
            <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a>
          </span>
        </footer>
      </div>
    </div>
  )
}

function Privacy() {
  return (
    <Shell kind="privacy" title="Privacy Policy">
      <p>
        Based Christmas 2026 (the “site”, <a href={siteUrl('/')}>basedchristmas.fun</a>) is a community Christmas village built on Base. This policy explains
        what data the site stores when you choose to connect your X (Twitter) account, why we store it, how long we keep it and how you can have it deleted.
        The site is an independent community project and is not affiliated with, sponsored or endorsed by X Corp. or Base.
      </p>

      <h2>What we store when you connect X</h2>
      <p>Signing in is optional. If you press “Connect X”, X asks you to authorise the site with read-only permissions and returns the minimum profile information:</p>
      <ul>
        <li>
          <strong>X user ID</strong> — the immutable numeric ID X assigns to your account. It is the unique identifier of your record and never changes.
        </li>
        <li>
          <strong>Display name</strong> and <strong>username (@handle)</strong> — used on your Christmas Passport, to sign your wishes and to display your
          ornament on the tree.
        </li>
        <li>
          <strong>Profile image URL</strong> and a copy of that image cached on our server (served to your browser from the same domain) so it can be used
          safely in the downloadable passport artwork.
        </li>
        <li>
          <strong>Profile retrieval timestamp</strong> — when the stored profile was last read from X.
        </li>
        <li>
          <strong>Passport number</strong> — a unique, permanent number (for example BC26-100001) generated for your account the first time you sign in.
        </li>
        <li>
          <strong>Ornament and wishes</strong> — the village tree slot assigned to your ornament (one ornament per X account) and the wishes you seal, with
          their timestamps.
        </li>
        <li>
          <strong>Session data</strong> — a random session identifier stored in a secure, HTTP-only cookie plus its hashed form in our database, with an
          expiry date (180 days).
        </li>
      </ul>
      <p>
        We request only the read scopes <code>users.read</code> and <code>tweet.read</code>. We never request or receive your email address, password, posts,
        followers or direct messages, and we cannot post, follow or send messages on your behalf. The short-lived OAuth access token is used once, in memory,
        to read your profile during sign-in and is not stored.
      </p>

      <h2>Why we use it</h2>
      <ul>
        <li>to sign you in and keep you signed in across visits;</li>
        <li>to personalise your Christmas Passport with your name, username and profile picture;</li>
        <li>to show your name and picture in “Add your ornament” and to hang your ornament on the tree;</li>
        <li>to sign the wishes you write and keep them in the community mailbox.</li>
      </ul>
      <p>We do not sell your data, do not use it for advertising, and do not share it with third parties except where required by law.</p>

      <h2>Minimising X API usage</h2>
      <p>
        Your profile is read from X once when you first sign in. Returning visits use the stored profile and a persistent session — opening the site, the
        Christmas Passport, character profiles, wishes, ornaments or tree statistics never calls the X API. We never refresh your profile in the background.
        The only way your stored profile is updated is when you explicitly choose “Update profile from X” in the account menu (one profile request).
      </p>

      <h2>Cookies</h2>
      <ul>
        <li>
          <code>bc_session</code> — strictly necessary login cookie. It is HTTP-only, Secure and SameSite=Lax, and lasts up to 180 days.
        </li>
        <li>
          <code>bc_oauth_state</code> — used only during the X sign-in round trip to protect against CSRF; it expires after 10 minutes.
        </li>
      </ul>
      <p>We do not use analytics or advertising cookies.</p>

      <h2>Storage, retention and X policies</h2>
      <p>
        The data is stored in a database on our own server and is not shared with any other project. Your profile is kept while your account is active. You
        can delete it at any time from the account menu (“Delete my data”), which permanently removes your stored profile, the cached copy of your profile
        picture, your community ornament and your wishes, and all of your sessions. Expired sessions are removed automatically. We honour deletion and privacy requests made under the X Developer
        Agreement and X Developer Policy through the same option or by contacting us.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>
          <strong>Log out</strong> — ends the current session immediately.
        </li>
        <li>
          <strong>Update profile from X</strong> — re-reads and updates your stored profile.
        </li>
        <li>
          <strong>Delete my data</strong> — erases your X user ID, name, username, profile image URL, cached image, passport number, your community
          ornament (its slot is freed; a featured-member slot stays on the tree), your wishes and your sessions. You can always sign in again later, which
          creates a new record.
        </li>
      </ul>
      <p>
        You can also revoke the site’s access at any time in your X account’s “Security and account access → Apps and sessions”.
      </p>

      <h2>Children</h2>
      <p>The site is not directed to children under 13 and we do not knowingly collect personal information from them.</p>

      <h2>Contact</h2>
      <p>
        For any privacy question or deletion request, use “Delete my data” in the account menu or reach the project owner through the Based Christmas
        community channels on X.
      </p>
    </Shell>
  )
}

function Terms() {
  return (
    <Shell kind="terms" title="Terms of Service">
      <p>
        Welcome to Based Christmas 2026 (the “site”, <a href={siteUrl('/')}>basedchristmas.fun</a>), a free, community-run Christmas village built on Base.
        By using the site you agree to these terms. The site is an independent community project and is not affiliated with, sponsored or endorsed by X Corp.
        or Base.
      </p>

      <h2>1. What the site is</h2>
      <p>
        The site is an interactive 3D Christmas village with community trees, a Christmas Passport, a wishing mailbox and community ornaments.
        Everything is a festive preview: nothing is minted, registered onchain or stored on a blockchain, and the site never asks for a wallet, a
        seed phrase or a payment.
      </p>

      <h2>2. Connecting X is optional</h2>
      <p>
        You can browse the village without connecting any account. If you connect X, you authorise us to read your public profile (X user ID, display name,
        username and profile picture) as described in our <a href="/privacy">Privacy Policy</a>. Never share your X password or any other credential with
        the site — sign-in happens only on X’s own page. You can log out or delete your stored data at any time.
      </p>

      <h2>3. Acceptable use</h2>
      <ul>
        <li>Do not attempt to disrupt, overload, scrape or attack the site or its APIs.</li>
        <li>Do not use the wishes or any text field to post unlawful, abusive, hateful or misleading content.</li>
        <li>Do not impersonate other people or suggest an official endorsement by X, Base or any other organisation.</li>
      </ul>

      <h2>4. Community content</h2>
      <p>
        The trees, ornaments, characters, wishes and passport are decorative community features. Wishes and ornaments you create are stored in the site’s
        database and shown publicly in the community mailbox and on the village trees (profile picture, display name and X username) until you delete your
        data. Profile pictures remain the property of their owners.
      </p>

      <h2>5. Intellectual property</h2>
      <p>
        The site’s artwork, code and design belong to the project. Names and logos of third parties (including X and Base) remain the property of their
        respective owners and are used only for identification.
      </p>

      <h2>6. Availability and disclaimers</h2>
      <p>
        The site is provided “as is” and “as available”, without warranties of any kind. Features may change, be suspended or be discontinued at any time.
        We are not liable for any indirect or consequential loss arising from your use of the site.
      </p>

      <h2>7. Changes</h2>
      <p>We may update these terms and the Privacy Policy; the “last updated” date above shows the current version. Continued use of the site means you accept the updated terms.</p>

      <h2>8. Contact</h2>
      <p>Questions about these terms can be sent through the Based Christmas community channels on X.</p>
    </Shell>
  )
}

export function LegalPage({ kind }: { kind: LegalKind }) {
  return kind === 'privacy' ? <Privacy /> : <Terms />
}
