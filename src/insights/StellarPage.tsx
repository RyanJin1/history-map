'use client'

import { useEffect, useRef, useState } from 'react'
import { Emblem, Icon } from '../features/ui'
import { matchesPerson, type Person } from './imperial'
import { houses, index, persons, point } from './chronicle'
import { termLabel } from './lineageData'
import { marks } from './starMeaning'
import { RelationMap } from './RelationMap'
import { allVisible, type Hidden } from './relations'
import { Stellar } from './Stellar'
import styles from './Stellar.module.css'

function Fortune({ person }: { person: Person }) {
  const star = point.get(person)!
  if (!star.ruler) return null
  const trend = star.fortune
  if (!trend) return <p>国势未分级 · {person.house === '夏' ? '传说世系' : '本支仅收录一位君主'}</p>
  const { members, first, last } = houses.find((h) => h.name === person.house)!
  const x = (s: typeof star) => 4 + (100 * (s.x - first.x)) / (last.x - first.x)
  const y = (s: typeof star) => 24 - 5 * (s.fortune!.level - 1)
  return (
    <div className={styles.fortune}>
      <svg viewBox="0 0 108 28" width="108" height="28" aria-hidden>
        <polyline
          fill="none"
          stroke={person.color}
          strokeWidth="1.5"
          points={members.map((s) => x(s) + ',' + y(s)).join(' ')}
        />
        <circle cx={x(star)} cy={y(star)} r="3" fill="#fff4df" stroke={person.color} />
      </svg>
      <b>本朝国势 · {trend.label}</b>
      <span>{trend.event}</span>
    </div>
  )
}

function Search({ select }: { select: (p: Person) => void }) {
  const [query, set] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const results = query.trim()
    ? persons.filter((p) => matchesPerson(p, query)).sort((a, b) => rank(b) - rank(a))
    : []
  function rank(p: Person) {
    return p.name === query ? 3 : p.title === query ? 2 : p.name.includes(query) ? 1 : 0
  }
  function choose(p: Person) {
    select(p)
    set('')
    field.current?.blur()
  }
  return (
    <div
      className={styles.search}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set('')
      }}
    >
      <Icon name="search" size={17} />
      <input
        ref={field}
        aria-label="定位人物"
        placeholder="姓名、称号或朝代"
        value={query}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            set('')
            e.stopPropagation()
          }
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && results.length) choose(results[0])
        }}
      />
      {query.trim() && (
        <div className={styles.results}>
          {results.map((p) => (
            <button key={p.name} onClick={() => choose(p)}>
              <Emblem name={p.crest} size={21} />
              {p.name}
              <span>
                {p.house} · {p.title}
              </span>
            </button>
          ))}
          {!results.length && <span>未收录该人物</span>}
        </div>
      )}
    </div>
  )
}
export default function StellarPage() {
  const [focus, setFocus] = useState<Person>()
  const [hidden, setHidden] = useState<Hidden>(allVisible)
  const [preview, showPreview] = useState<Person>()
  function change(next: Hidden) {
    showPreview(undefined)
    setHidden(next)
  }
  const [mapHref, setMapHref] = useState('/')
  useEffect(() => {
    setFocus(index.get(new URLSearchParams(location.search).get('person') ?? ''))
    const home = location.protocol === 'file:' ? './index.html' : '/'
    let saved = ''
    try {
      saved = sessionStorage.getItem('shanheji.map') ?? ''
    } catch {
      /* Storage is optional. */
    }
    setMapHref(saved.startsWith('?') ? home + saved : home)
  }, [])
  function choose(person?: Person) {
    showPreview(undefined)
    setFocus(person)
    if (location.protocol === 'file:') return
    const url = new URL(location.href)
    url.searchParams.delete('with')
    if (person) url.searchParams.set('person', person.name)
    else url.searchParams.delete('person')
    history.replaceState(history.state, '', url)
  }
  return (
    <main
      className={styles.page}
      aria-label="世系"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !(e.target as Element).closest('dialog')) choose()
      }}
    >
      <header className={styles.header}>
        <h1>
          <Icon name="stellar" size={26} />
          世系
        </h1>
        <span>
          {houses.length} 组世系 · {persons.length} 人
        </span>
        <Search select={choose} />
        <a className={styles.back} href={mapHref} aria-label="返回地图" title="返回地图">
          <Icon name="right" size={16} />
          <span>返回地图</span>
        </a>
      </header>
      <Stellar focus={focus} choose={choose} hidden={hidden} change={change} preview={preview} />
      {focus && (
        <aside className={styles.detail} aria-label="人物详情" key={focus.name}>
          <div className={styles.summary}>
            <div className={styles.person}>
              <Emblem name={focus.crest} size={36} />
              <div>
                <h2>{focus.name}</h2>
                <span>
                  {focus.house} · {focus.title}
                </span>
              </div>
              <time>
                {focus.terms.map(termLabel).join('、')}
                <strong>{marks.get(focus)!.description}</strong>
              </time>
              <button aria-label="关闭人物详情" onClick={() => choose()}>
                <Icon name="close" size={17} />
              </button>
            </div>
            <Fortune person={focus} />
            {focus.note && <p>{focus.note}</p>}
          </div>
          <RelationMap
            person={focus}
            hidden={hidden}
            change={change}
            preview={showPreview}
            active={preview}
            choose={choose}
          />
        </aside>
      )}
      <footer className={styles.footer}>
        <span>夏为传说世系 · 横向间距不代表年数</span>
        <a
          href={
            typeof location !== 'undefined' && location.protocol === 'file:' ? 'SOURCES.md' : '/SOURCES.md'
          }
          target="_blank"
          rel="noreferrer"
        >
          史料与口径 ↗
        </a>
      </footer>
    </main>
  )
}
