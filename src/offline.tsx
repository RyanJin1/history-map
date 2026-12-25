import { createRoot } from 'react-dom/client'
import AtlasClient from './features/AtlasClient'
import StellarPage from './insights/StellarPage'

const stars = new URLSearchParams(location.search).get('view') === 'stars'
if (stars) document.title = '世系 · 山河纪'
createRoot(document.getElementById('atlas')!).render(stars ? <StellarPage /> : <AtlasClient />)
