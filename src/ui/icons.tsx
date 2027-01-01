import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

const base = (props: P) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...props,
})

export const TreeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3 6.6 10.2h2.9L5 15.4h3.3L5.4 20h13.2l-2.9-4.6H19l-4.5-5.2h2.9L12 3Z" />
    <path d="M12 20v2" />
  </svg>
)
export const UsersIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8" />
    <circle cx="16.6" cy="9.4" r="2.4" />
    <path d="M15.4 14.4c2.6-.3 4.6 1.2 5.1 4.1" />
  </svg>
)
export const SparkleIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3.5c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7Z" />
    <path d="M19 16.5c.2 1.4.9 2.1 2.3 2.3-1.4.2-2.1.9-2.3 2.3-.2-1.4-.9-2.1-2.3-2.3 1.4-.2 2.1-.9 2.3-2.3Z" />
  </svg>
)
export const MailIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="m4 7.5 8 6 8-6" />
  </svg>
)
export const PlusIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
export const PassportIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5.5 4.5h11.5a2 2 0 0 1 2 2v13.2a1.3 1.3 0 0 1-1.3 1.3H7a1.5 1.5 0 0 1-1.5-1.5V4.5Z" />
    <path d="M5.5 17.2h13.5" />
    <circle cx="12.4" cy="10.4" r="2.7" />
    <path d="M9.8 10.4h5.2M10.6 8.7h3.6M10.6 12.1h3.6" />
  </svg>
)
export const CameraIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 8.5h3l1.4-2h7.2l1.4 2h3a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z" />
    <circle cx="12" cy="14" r="3.4" />
  </svg>
)
export const SoundOnIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4v-5Z" />
    <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11" />
  </svg>
)
export const SoundOffIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4v-5Z" />
    <path d="m16 9.5 5 5m0-5-5 5" />
  </svg>
)
export const CloseIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
)
export const DownloadIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3.5v11m0 0 4-4m-4 4-4-4" />
    <path d="M4.5 17v2a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </svg>
)
export const SendIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M20.5 3.5 3.5 10.2l6.2 2.4 2.4 6.2 8.4-15.3Z" />
    <path d="m9.7 12.6 4.6-4.6" />
  </svg>
)
export const SnowflakeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8" />
    <path d="M9.5 4.6 12 7l2.5-2.4M9.5 19.4 12 17l2.5 2.4M4.6 10.6 7.7 11.7 6.9 8M19.4 13.4l-3.1-1.1.8 3.7M4.6 13.4l3.1-1.1-.8 3.7M19.4 10.6l-3.1 1.1.8-3.7" />
  </svg>
)
export const StarIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
  </svg>
)
export const XLogoIcon = (p: P) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}>
    <path d="M17.6 3h3.2l-7 8 8.2 10h-6.4l-5-6.2L4.8 21H1.6l7.5-8.6L1.2 3h6.6l4.5 5.7L17.6 3Zm-1.1 16h1.8L7.6 4.8H5.7L16.5 19Z" />
  </svg>
)
export const CheckIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)
export const ArrowLeftIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
  </svg>
)
export const HeartIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />
  </svg>
)
export const GlobeIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.5 2.4 3.8 5.2 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.2-3.8-8.5S9.5 5.9 12 3.5Z" />
  </svg>
)
export const SantaIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5.5 13.5c1.2-5 4.3-8 8-8 3 0 4.2 2 3.6 4.6-.5 2.2-2.6 3.6-5 3.4" />
    <path d="M3.5 13.8h17a2.2 2.2 0 0 1 0 4.4h-17a2.2 2.2 0 0 1 0-4.4Z" />
    <circle cx="17.4" cy="7.6" r="1.9" />
  </svg>
)
export const SearchIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m15.4 15.4 4.6 4.6" />
  </svg>
)
export const PinIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.4 12 21 12 21Z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
)
export const ZoomInIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m15.4 15.4 4.6 4.6M8.4 10.8h4.8M10.8 8.4v4.8" />
  </svg>
)
export const ZoomOutIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="10.8" cy="10.8" r="6.2" />
    <path d="m15.4 15.4 4.6 4.6M8.4 10.8h4.8" />
  </svg>
)
export const GalleryIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
  </svg>
)
