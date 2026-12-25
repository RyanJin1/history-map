import { writeLocation, type AtlasStore } from '../state/atlas'
import { Icon } from './ui'
import { siteRoot } from '../siteRoot'

export function StellarLink({ store }: { store: AtlasStore }) {
  function rememberMap() {
    store.setState({ playing: false })
    // A timeline scrub may still be waiting for its debounced URL write.
    const current = writeLocation(new URL(location.href), store.getState())
    try {
      sessionStorage.setItem('shanheji.map', current.search + current.hash)
    } catch {
      // Navigation also works with storage disabled.
    }
  }

  return (
    <a
      href={location.protocol === 'file:' ? '?view=stars' : siteRoot + 'stars/'}
      title="世系"
      aria-label="世系"
      onClick={rememberMap}
    >
      <Icon name="stellar" />
      <span>世系</span>
    </a>
  )
}
