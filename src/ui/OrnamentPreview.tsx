import { useId } from 'react'

interface OrnamentPreviewProps {
  avatar: string
  ribbon: string
  bow: string
  className?: string
}

/**
 * Attractive 2D preview of a personalised glass ornament — used in the
 * Ornament Studio before anything is hung on the 3D tree. The 3D ornament on
 * the tree shares the same recipe: round photo + golden ring + holly + bow.
 */
export function OrnamentPreview({ avatar, ribbon, bow, className }: OrnamentPreviewProps) {
  const uid = useId().replace(/:/g, '')
  const id = (n: string) => `${n}-${uid}`
  return (
    <svg viewBox="0 0 320 360" className={className} role="img" aria-label="Preview of your glass Christmas ornament">
      <defs>
        <radialGradient id={id('glow')} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#ffe3a3" stopOpacity="0.5" />
          <stop offset="55%" stopColor="#5a9bff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#5a9bff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('glass')} cx="34%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="38%" stopColor="#dcecff" stopOpacity="0.24" />
          <stop offset="78%" stopColor="#8fc0ff" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#2f5fd6" stopOpacity="0.36" />
        </radialGradient>
        <radialGradient id={id('inner')} cx="50%" cy="45%" r="62%">
          <stop offset="0%" stopColor="#fff6e3" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffd9a0" stopOpacity="0.15" />
        </radialGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="45%" stopColor="#e9b23a" />
          <stop offset="100%" stopColor="#a8751c" />
        </linearGradient>
        <linearGradient id={id('bow')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.12" />
        </linearGradient>
        <clipPath id={id('photo')}>
          <circle cx="160" cy="196" r="66" />
        </clipPath>
        <clipPath id={id('sphere')}>
          <circle cx="160" cy="196" r="112" />
        </clipPath>
        <radialGradient id={id('shine')} cx="33%" cy="24%" r="40%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* soft aura */}
      <circle cx="160" cy="196" r="158" fill={`url(#${id('glow')})`} />

      {/* string + hook */}
      <line x1="160" y1="0" x2="160" y2="46" stroke="#d9e4f7" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="160" cy="50" r="6" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="3.5" />

      {/* ribbon tails */}
      <path d="M150 78 L132 128 L146 126 L152 140 L164 82 Z" fill={ribbon} />
      <path d="M170 78 L188 128 L174 126 L168 140 L156 82 Z" fill={ribbon} />
      <path d="M150 78 L132 128 L146 126 L152 140 L164 82 Z" fill={`url(#${id('bow')})`} opacity="0.5" />
      <path d="M170 78 L188 128 L174 126 L168 140 L156 82 Z" fill={`url(#${id('bow')})`} opacity="0.5" />

      {/* bow */}
      <g>
        <ellipse cx="124" cy="76" rx="28" ry="17" fill={bow} transform="rotate(-28 124 76)" />
        <ellipse cx="196" cy="76" rx="28" ry="17" fill={bow} transform="rotate(28 196 76)" />
        <ellipse cx="126" cy="75" rx="17" ry="8" fill="#000" opacity="0.14" transform="rotate(-28 126 75)" />
        <ellipse cx="194" cy="75" rx="17" ry="8" fill="#000" opacity="0.14" transform="rotate(28 194 75)" />
        <circle cx="160" cy="79" r="9.5" fill={bow} />
        <circle cx="160" cy="79" r="9.5" fill={`url(#${id('bow')})`} opacity="0.6" />
      </g>

      {/* golden cap */}
      <rect x="143" y="86" width="34" height="22" rx="5" fill={`url(#${id('gold')})`} />
      <rect x="147" y="90" width="26" height="5" rx="2.5" fill="#fff" opacity="0.35" />

      {/* glass sphere */}
      <circle cx="160" cy="196" r="112" fill="#dbe9ff" fillOpacity="0.12" />
      <circle cx="160" cy="196" r="96" fill={`url(#${id('inner')})`} />
      <g clipPath={`url(#${id('photo')})`}>
        <circle cx="160" cy="196" r="66" fill="#eef4ff" />
        <image href={avatar} x="94" y="130" width="132" height="132" preserveAspectRatio="xMidYMid slice" />
      </g>
      {/* golden ring around the photo */}
      <circle cx="160" cy="196" r="71" fill="none" stroke={`url(#${id('gold')})`} strokeWidth="9" />
      <circle cx="160" cy="196" r="75" fill="none" stroke="#fff6d6" strokeWidth="1.4" strokeOpacity="0.6" />

      {/* holly sprig */}
      <g>
        <ellipse cx="142" cy="276" rx="14" ry="7" fill="#2f9a62" transform="rotate(-28 142 276)" />
        <ellipse cx="178" cy="276" rx="14" ry="7" fill="#2f9a62" transform="rotate(28 178 276)" />
        <ellipse cx="142" cy="276" rx="14" ry="7" fill="#48b97e" opacity="0.55" transform="rotate(-28 142 276)" />
        <circle cx="160" cy="282" r="6.5" fill="#d62839" />
        <circle cx="158" cy="280" r="2" fill="#ff9a9a" />
      </g>

      {/* glass shell sheen */}
      <circle cx="160" cy="196" r="112" fill={`url(#${id('glass')})`} />
      <g clipPath={`url(#${id('sphere')})`}>
        <ellipse cx="120" cy="142" rx="46" ry="24" fill={`url(#${id('shine')})`} transform="rotate(-32 120 142)" />
        <path d="M238 236 A92 92 0 0 1 214 288" fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
        <path d="M80 232 A96 96 0 0 0 104 280" fill="none" stroke="#7fb6ff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
      </g>
      <circle cx="160" cy="196" r="112" fill="none" stroke="#ffffff" strokeOpacity="0.38" strokeWidth="2" />

      {/* sparkles */}
      <g fill="#fff6d6">
        <path d="M84 122 l3.2 8 8 3.2 -8 3.2 -3.2 8 -3.2 -8 -8 -3.2 8 -3.2z" />
        <path d="M258 150 l2.2 5.6 5.6 2.2 -5.6 2.2 -2.2 5.6 -2.2 -5.6 -5.6 -2.2 5.6 -2.2z" opacity="0.85" />
        <circle cx="244" cy="116" r="2.6" opacity="0.9" />
        <circle cx="74" cy="276" r="2.4" opacity="0.8" />
      </g>
    </svg>
  )
}
