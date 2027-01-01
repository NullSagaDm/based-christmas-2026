/** Absolute URL for the original public project. */
export const SITE_URL = 'https://basedchristmas.fun'

/** Absolute URL on the canonical origin, e.g. siteUrl('/') -> 'https://basedchristmas.fun/'. */
export function siteUrl(path = '/'): string {
  return new URL(path, SITE_URL).toString()
}
