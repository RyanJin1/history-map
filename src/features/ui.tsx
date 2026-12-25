import styles from './Panels.module.css'
import type { CSSProperties, ReactNode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import { icons } from './icons'
import { emblemSrc } from '../domain/emblems'

export const css = (vars: Record<string, string | number>) => vars as CSSProperties
export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: icons[name] }}
    />
  )
}
export function Emblem({ name, size }: { name: string; size: number }) {
  const base = typeof location !== 'undefined' && location.protocol === 'file:' ? '' : '/'
  return <img src={base + emblemSrc(name)} width={size} height={size} alt="" />
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    node.querySelector<HTMLElement>('input:not([type=range]),select')?.focus()
    node.querySelector('.' + styles.active + ',[aria-pressed=true]')?.scrollIntoView({ block: 'center' })
    return () => node.close()
  }, [])
  return (
    <dialog
      className={styles.dialog}
      style={{ pointerEvents: 'auto' }}
      ref={dialog}
      aria-labelledby="panel-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={styles.dialogTitle}>
        <strong id="panel-title">{title}</strong>
        <button title="关闭" aria-label="关闭" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      <div id="content" className={styles.content}>
        {children}
      </div>
    </dialog>
  )
}
