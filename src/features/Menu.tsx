import styles from './Menu.module.css'
import { useLayoutEffect, useRef } from 'react'
import { useStore } from 'zustand'
import { clamp } from '../domain/types'
import type { AtlasStore, Layer } from '../state/atlas'
import { Icon } from './ui'

export type MenuName = 'layers' | 'speed'
const names: Partial<Record<Layer, string>> = {
  政权疆域: '疆域',
  河流湖泊: '水系',
  周边标注: '周边',
  地形晕渲: '地形',
}
export function Menu({ name, store, close }: { name: MenuName; store: AtlasStore; close: () => void }) {
  const { speed, layers, comparing } = useStore(store)
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const menu = ref.current!,
      anchor = document.getElementById(name)!
    const rect = (name === 'layers' ? anchor.closest('#tools')! : anchor).getBoundingClientRect()
    const left = (name === 'layers' ? rect.left - 10 : rect.right) - menu.offsetWidth
    const legend = name === 'layers' ? document.getElementById('overlapKey') : null
    const bottom =
      legend && !legend.hidden ? Math.min(rect.bottom, legend.getBoundingClientRect().top - 8) : rect.bottom
    const top = (name === 'layers' ? bottom : rect.top - 10) - menu.offsetHeight
    menu.style.left = clamp(left, 10, innerWidth - menu.offsetWidth - 10) + 'px'
    menu.style.top = clamp(top, 8, innerHeight - menu.offsetHeight - 8) + 'px'
    ;(menu.querySelector<HTMLElement>('[aria-pressed=true]') ?? menu.querySelector('button'))?.focus({
      preventScroll: true,
    })
  }, [name, comparing])
  const items: [string, boolean, () => void][] =
    name === 'speed'
      ? [0.5, 1, 2, 5, 10].map((n) => [
          n + '×',
          n === speed,
          () => {
            store.setState({ speed: n })
            close()
            document.getElementById('speed')?.focus()
          },
        ])
      : (Object.keys(layers) as Layer[])
          .filter((k) => !comparing || k !== '政权疆域')
          .map((k) => [names[k] || k, layers[k], () => store.toggleLayer(k)])
  return (
    <section
      ref={ref}
      className={'paper ' + styles.menu}
      id="menu"
      aria-label="选项"
      data-owner={name}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget.id !== name)
          close()
      }}
      onKeyDown={(e) => {
        if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
        e.preventDefault()
        const buttons = Array.from(e.currentTarget.querySelectorAll('button'))
        buttons[
          (buttons.indexOf(e.target as HTMLButtonElement) +
            (e.key === 'ArrowDown' ? 1 : -1) +
            buttons.length) %
            buttons.length
        ].focus()
      }}
    >
      {items.map(([label, on, run]) => (
        <button key={label} className={on ? styles.checked : ''} aria-pressed={on} onClick={run}>
          {label}
          {name === 'speed' ? on && <Icon name="check" size={16} /> : <span />}
        </button>
      ))}
    </section>
  )
}
