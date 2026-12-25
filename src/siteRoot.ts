// Next.js embeds the project path at build time. The offline bundle lives
// beside its assets and has no server root.
export const siteRoot =
  typeof location !== 'undefined' && location.protocol === 'file:'
    ? ''
    : (process.env.NEXT_PUBLIC_BASE_PATH || '') + '/'
