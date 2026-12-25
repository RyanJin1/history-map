import type { ReactNode } from 'react'
import { siteRoot } from '../siteRoot'

export const metadata = { title: '山河纪 · 中国历代疆域图', icons: { icon: siteRoot + 'seal.svg' } }
export const viewport = { themeColor: '#09090b', viewportFit: 'cover' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="stylesheet" href={siteRoot + 'style.css'} />
        <link
          rel="preload"
          href={siteRoot + 'assets/brush.woff2'}
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
