// Sample visitor avatars for Phase 1 mock interactions (ornament studio preview,
// ceremonial sample passport). Drawn as inline SVG data URIs — no uploads, no
// external requests. A visitor may also pick a photo from their own device,
// which stays in the browser as a local object URL for preview only.

function uri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s{2,}/g, ' ').trim())}`
}

const SNOWMAN = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><radialGradient id="b" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#3b6bff"/><stop offset="1" stop-color="#0a1a48"/></radialGradient></defs>
<rect width="128" height="128" fill="url(#b)"/>
<circle cx="24" cy="28" r="2.5" fill="#fff" opacity=".8"/><circle cx="104" cy="24" r="2" fill="#fff" opacity=".7"/><circle cx="96" cy="102" r="2.5" fill="#fff" opacity=".7"/><circle cx="30" cy="98" r="2" fill="#fff" opacity=".6"/>
<ellipse cx="64" cy="118" rx="42" ry="8" fill="#e8f1ff" opacity=".25"/>
<circle cx="64" cy="96" r="26" fill="#f4f8ff"/><circle cx="64" cy="62" r="20" fill="#ffffff"/>
<rect x="46" y="74" width="36" height="10" rx="5" fill="#d62839"/><rect x="88" y="72" width="12" height="24" rx="4" fill="#d62839" transform="rotate(12 88 72)"/>
<path d="M42 44 L64 14 L86 44 Z" fill="#2f6bff"/><rect x="38" y="42" width="52" height="9" rx="4.5" fill="#173f9e"/>
<circle cx="56" cy="60" r="3.2" fill="#14161c"/><circle cx="72" cy="60" r="3.2" fill="#14161c"/><circle cx="57" cy="59" r="1" fill="#fff"/><circle cx="73" cy="59" r="1" fill="#fff"/>
<path d="M64 64 L69 74 L64 74 Z" fill="#ff8c1a"/>
<path d="M54 84 Q64 92 74 84" stroke="#14161c" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`

const REINDEER = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><radialGradient id="b" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#1f8a55"/><stop offset="1" stop-color="#082436"/></radialGradient></defs>
<rect width="128" height="128" fill="url(#b)"/>
<circle cx="20" cy="30" r="2.5" fill="#fff" opacity=".75"/><circle cx="106" cy="26" r="2" fill="#fff" opacity=".7"/><circle cx="100" cy="98" r="2.5" fill="#fff" opacity=".6"/>
<path d="M44 44 C34 34 30 20 36 14 M36 24 L26 20 M44 36 L34 34" stroke="#8a5a2e" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M84 44 C94 34 98 20 92 14 M92 24 L102 20 M84 36 L94 34" stroke="#8a5a2e" stroke-width="6" fill="none" stroke-linecap="round"/>
<ellipse cx="36" cy="62" rx="10" ry="16" fill="#a46a3a" transform="rotate(-24 36 62)"/><ellipse cx="92" cy="62" rx="10" ry="16" fill="#a46a3a" transform="rotate(24 92 62)"/>
<ellipse cx="64" cy="76" rx="34" ry="33" fill="#a46a3a"/>
<ellipse cx="64" cy="94" rx="21" ry="17" fill="#d9a273"/>
<circle cx="64" cy="86" r="7" fill="#e04444"/><circle cx="62" cy="84" r="2" fill="#ff9a9a"/>
<circle cx="49" cy="70" r="4" fill="#14161c"/><circle cx="79" cy="70" r="4" fill="#14161c"/><circle cx="50.5" cy="68.5" r="1.3" fill="#fff"/><circle cx="80.5" cy="68.5" r="1.3" fill="#fff"/>
<path d="M56 102 Q64 107 72 102" stroke="#4a2a18" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M28 38 Q64 10 100 38" stroke="#e8f1ff" stroke-width="0" fill="none"/>
</svg>`

const PENGUIN = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><radialGradient id="b" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#f2c14e"/><stop offset="1" stop-color="#b3402a"/></radialGradient></defs>
<rect width="128" height="128" fill="url(#b)"/>
<circle cx="22" cy="26" r="2.5" fill="#fff" opacity=".8"/><circle cx="104" cy="30" r="2" fill="#fff" opacity=".7"/><circle cx="98" cy="100" r="2.5" fill="#fff" opacity=".6"/>
<ellipse cx="64" cy="108" rx="36" ry="22" fill="#1b2238"/>
<ellipse cx="64" cy="86" rx="26" ry="32" fill="#f4f8ff"/>
<circle cx="64" cy="58" r="25" fill="#1b2238"/><ellipse cx="64" cy="64" rx="17" ry="15" fill="#f4f8ff"/>
<circle cx="55" cy="58" r="4" fill="#14161c"/><circle cx="73" cy="58" r="4" fill="#14161c"/><circle cx="56.5" cy="56.5" r="1.3" fill="#fff"/><circle cx="74.5" cy="56.5" r="1.3" fill="#fff"/>
<path d="M64 64 L76 70 L64 76 Z" fill="#ff8c1a"/>
<path d="M40 36 L64 8 L88 36 Z" fill="#2f6bff"/><circle cx="84" cy="36" r="6" fill="#f4f8ff"/>
<rect x="40" y="40" width="48" height="7" rx="3.5" fill="#f4f8ff"/>
</svg>`

const SNOWSTAR = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><radialGradient id="b" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#5a3fd6"/><stop offset="1" stop-color="#160f46"/></radialGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe89a"/><stop offset="1" stop-color="#f2b632"/></linearGradient></defs>
<rect width="128" height="128" fill="url(#b)"/>
<g stroke="#bfe0ff" stroke-width="3" stroke-linecap="round" opacity=".8">
<g transform="translate(22 30)"><path d="M0 -8 V8 M-7 -4 L7 4 M-7 4 L7 -4"/></g>
<g transform="translate(104 28)"><path d="M0 -8 V8 M-7 -4 L7 4 M-7 4 L7 -4"/></g>
<g transform="translate(100 100)"><path d="M0 -5 V5 M-4 -2.5 L4 2.5 M-4 2.5 L4 -2.5"/></g>
</g>
<circle cx="64" cy="66" r="36" fill="#ffffff" opacity=".08"/>
<path d="M64 22 L75 51 L106 52 L82 71 L90 101 L64 83 L38 101 L46 71 L22 52 L53 51 Z" fill="url(#s)" stroke="#fff3c4" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="56" cy="66" r="3.2" fill="#2b1e10"/><circle cx="72" cy="66" r="3.2" fill="#2b1e10"/>
<path d="M56 77 Q64 84 72 77" stroke="#2b1e10" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`

export interface SampleAvatar {
  id: string
  label: string
  src: string
}

export const SAMPLE_AVATARS: SampleAvatar[] = [
  { id: 'snowman', label: 'Snowman', src: uri(SNOWMAN) },
  { id: 'reindeer', label: 'Reindeer', src: uri(REINDEER) },
  { id: 'penguin', label: 'Penguin', src: uri(PENGUIN) },
  { id: 'snowstar', label: 'Snow Star', src: uri(SNOWSTAR) },
]

export const RIBBON_COLORS: Array<{ id: string; label: string; ribbon: string; bow: string }> = [
  { id: 'classic', label: 'Classic', ribbon: '#e04444', bow: '#ffd166' },
  { id: 'base', label: 'Base Blue', ribbon: '#3f7bff', bow: '#bfe0ff' },
  { id: 'emerald', label: 'Emerald', ribbon: '#2f9a62', bow: '#ffd166' },
  { id: 'gold', label: 'Gold', ribbon: '#f2c14e', bow: '#d62839' },
  { id: 'sugar', label: 'Sugar Pink', ribbon: '#f0a6c2', bow: '#ffd166' },
]
