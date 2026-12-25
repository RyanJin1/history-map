import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Icon, css, Dialog } from '../features/ui'
import { clamp } from '../domain/types'
import { toYear } from '../domain/calendar'
import { epochs, point, neighbors, relation } from './chronicle'
import { panorama } from './galaxy'
import { other, political, type Person } from './imperial'
import { termLabel } from './lineageData'
import { home, frame, layout, geometry, readingAngle, type View } from './stellarLayout'
import { spotlight, marks, describeRoute } from './starMeaning'
import { front, oblique, roll, type Angle } from './stellarCamera'
import { RelationKeys } from './RelationMap'
import { directRelations, type Hidden } from './relations'
import { StarField } from './StarField'
import styles from './Stellar.module.css'

// The navigator stays in overview coordinates even while zooming into a family.
const panoramaMarks = Array.from(panorama, ([star, { y }]) => (
  <line
    key={star.person.name}
    x1={star.x * 10}
    x2={star.x * 10}
    y1={(y * 0.24).toFixed(2)}
    y2={(y * 0.24 + 8).toFixed(2)}
    stroke={star.person.color}
    strokeWidth="1.7"
  />
))

type Props = {
  focus?: Person
  choose: (p?: Person) => void
  hidden: Hidden
  change: (next: Hidden) => void
  preview?: Person
}
export function Stellar({ focus, choose, hidden, change, preview }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [size, resize] = useState({ w: 0, h: 0 })
  const [view, update] = useState(home)
  const current = useRef(view)
  const anim = useRef(0)
  const [hover, highlight] = useState<Person>()
  const drag = useRef(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinned = useMemo(() => focus && spotlight(focus, hidden), [focus, hidden])
  const graph = useMemo(() => layout(size, view, focus, hidden), [size, view, focus, hidden])
  const [legend, showLegend] = useState(false)
  const active = preview ?? hover
  const target = active && active !== focus ? active : pinned?.example
  const path = target && pinned?.routes.get(target)
  const direct = useMemo(
    () => focus && active && directRelations(focus, hidden).get(active),
    [focus, active, hidden],
  )
  const route =
    focus && active && direct
      ? focus.name + ' → ' + direct.map((edge) => relation(edge, focus)).join(' · ') + ' ' + active.name
      : focus && path
        ? describeRoute(focus, path)
        : undefined
  const family = useMemo(() => {
    if (!active || active === focus) return pinned
    if (focus && (path || direct)) return spotlight(focus, hidden, active, !preview)
    return spotlight(active, hidden)
  }, [active, focus, pinned, path, direct, hidden, preview])
  const hovered = !preview && hover && graph.coords.get(hover)
  const succession =
    hover && !hidden.has('throne')
      ? neighbors
          .get(hover)!
          .filter(political)
          .map((e) => relation(e, hover) + ' ' + other(e, hover).name)
      : []
  // Prefer a side with fewer highlighted nodes so the tooltip leaves the
  // succession arrows and both endpoints in view.
  function tooltip(px: number, py: number) {
    const choices = [px + 154, px - 154].filter((x) => x >= 112 && x <= size.w - 112)
    if (choices.length) {
      const cost = (x: number) =>
        graph.visible.filter(
          (s) => family?.hops.has(s.person) && Math.abs(s.px - x) < 132 && Math.abs(s.py - py) < 105,
        ).length
      const left = choices.sort((a, b) => cost(a) - cost(b))[0]
      return { left, top: clamp(py - 64, 4, Math.max(4, size.h - 166)) }
    }
    return {
      left: clamp(px, 114, size.w - 114),
      ...(py < size.h / 2 ? { top: py + 28 } : { bottom: size.h - py + 28 }),
    }
  }
  const half = 50 / view.zoom
  const left = view.center - half,
    right = view.center + half
  const overview = view.zoom === 1
  const rotated = graph.space.angle > 0
  const gesture = useRef<'pan' | 'orbit'>('pan')
  const currentEpoch = epochs.find((e) => view.center >= e.left && view.center < e.right)!
  const bounds = epochs.filter((e) => e.right > left + 0.001 && e.left < right - 0.001)
  const ticks: { x: number; label: string }[] = []
  if (view.zoom >= 2.25 && !rotated) {
    for (const s of graph.visible.slice().sort((a, b) => a.px - b.px)) {
      const year = s.person.terms[0]?.start
      if (
        !year ||
        s.px < 30 ||
        s.px > size.w - 30 ||
        s.px - (ticks.at(-1)?.x ?? -100) < (size.w > 680 ? 124 : 87)
      )
        continue
      ticks.push({ x: s.px, label: toYear(year) + '年' })
    }
  }

  function move(next: View) {
    cancelAnimationFrame(anim.current)
    highlight(undefined)
    current.current = next
    update(next)
  }
  function fly(center: number, zoom: number, angle: Angle = current.current) {
    const from = current.current,
      to = frame(center, zoom, angle)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return move(to)
    const start = performance.now()
    const tick = (now: number) => {
      const t = 1 - (1 - clamp((now - start) / 420, 0, 1)) ** 3
      move(
        t === 1
          ? to
          : frame(from.center + (to.center - from.center) * t, from.zoom + (to.zoom - from.zoom) * t, {
              yaw: from.yaw + (to.yaw - from.yaw) * t,
              tilt: from.tilt + (to.tilt - from.tilt) * t,
            }),
      )
      if (t < 1) anim.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(anim.current)
    anim.current = requestAnimationFrame(tick)
  }
  function reset() {
    choose()
    fly(50, 1, front)
  }
  function jump(a: number, b: number) {
    choose()
    fly((a + b) / 2, 100 / (b - a))
  }
  useLayoutEffect(() => {
    const el = host.current!
    const obs = new ResizeObserver(() => resize({ w: el.clientWidth, h: el.clientHeight }))
    obs.observe(el)
    return () => {
      obs.disconnect()
      cancelAnimationFrame(anim.current)
    }
  }, [])
  useEffect(() => {
    if (!focus) return
    const start = current.current
    const target = frame(point.get(focus)!.x, Math.max(start.zoom, innerWidth < 620 ? 19 : 12), start)
    fly(target.center, target.zoom, readingAngle(size, target, focus, hidden))
  }, [focus])
  function projectedScale(v: View) {
    return geometry(size, v).scale * Math.cos(v.yaw) * Math.cos(roll(v, size))
  }
  // Horizontal trackpad motion follows time. A pinch or vertical wheel zooms at the cursor.
  useEffect(() => {
    const el = host.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const v = current.current
      const scale = projectedScale(v)
      if (!scale) return
      const dx = e.deltaMode ? e.deltaX * 16 : e.deltaX
      const dy = e.deltaMode ? e.deltaY * 16 : e.deltaY
      if (!e.ctrlKey && (Math.abs(dx) > Math.abs(dy) || e.shiftKey)) {
        move(frame(v.center + (dx || dy) / scale, v.zoom, v))
        return
      }
      const anchor = (e.clientX - el.getBoundingClientRect().left - size.w / 2) / scale
      const k = clamp(v.zoom * Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0035)), 1, 80)
      move(frame(v.center + anchor * (1 - v.zoom / k), k, v))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [size])
  function nearest(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    let r = e.pointerType === 'touch' ? 22 : 12,
      found: Person | undefined
    for (const { person, px, py, ruler } of graph.visible) {
      if (!ruler && graph.portrait < 0.22) continue
      const d = Math.hypot(e.clientX - rect.left - px, e.clientY - rect.top - py)
      if (d <= r) {
        r = d
        found = person
      }
    }
    return found
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    cancelAnimationFrame(anim.current)
    drag.current = pointers.current.size > 0
    if (!drag.current) gesture.current = !e.shiftKey && (overview || rotated) ? 'orbit' : 'pan'
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const target = (e.target as Element).closest('button') ?? e.currentTarget
    target.setPointerCapture(e.pointerId)
  }
  function pan(e: PointerEvent<HTMLDivElement>) {
    const last = pointers.current.get(e.pointerId)
    if (!last) {
      if (e.pointerType === 'mouse' && !graph.detail) {
        const rect = e.currentTarget.getBoundingClientRect()
        e.currentTarget.style.setProperty('--driftX', String((e.clientX - rect.left) / rect.width - 0.5))
        e.currentTarget.style.setProperty('--driftY', String((e.clientY - rect.top) / rect.height - 0.5))
      }
      if (e.pointerType === 'mouse' && !(e.target as Element).closest('button')) highlight(nearest(e))
      return
    }
    const dx = e.clientX - last.x,
      dy = e.clientY - last.y
    if (!drag.current && Math.hypot(dx, dy) < 4) return
    if (!drag.current) {
      if (!e.shiftKey && Math.abs(dy) > Math.abs(dx) * 1.4) gesture.current = 'orbit'
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    drag.current = true
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const peer = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1]
    const v = current.current,
      scale = projectedScale(v)
    if (!scale) return
    if (peer) {
      const distance = (x: number, y: number) => Math.max(1, Math.hypot(x - peer.x, y - peer.y))
      const k = clamp((v.zoom * distance(e.clientX, e.clientY)) / distance(last.x, last.y), 1, 80)
      const anchor = ((last.x + peer.x - size.w) / 2 - e.currentTarget.getBoundingClientRect().left) / scale
      move(frame(v.center + anchor * (1 - v.zoom / k) - (dx * v.zoom) / (2 * scale * k), k, v))
    } else if (gesture.current === 'orbit') {
      move(frame(v.center, v.zoom, { yaw: v.yaw - (dx * 3) / size.w, tilt: v.tilt + (dy * 2.25) / size.h }))
    } else move(frame(v.center - dx / scale, v.zoom, v))
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(e.pointerId) || drag.current || (e.target as Element).closest('button'))
      return
    const p = nearest(e)
    if (p) choose(p)
    else if (focus) choose()
    else if (!graph.detail) {
      const x =
        (e.clientX - e.currentTarget.getBoundingClientRect().left - size.w / 2) / projectedScale(view) +
        view.center
      fly(x, Math.max(view.zoom * 2, 48 / geometry(size, home).scale))
    }
  }
  function scrub(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    move(
      frame(
        ((e.clientX - rect.left) * 100) / rect.width,
        Math.max(current.current.zoom, overview ? 8 : 1),
        current.current,
      ),
    )
  }
  return (
    <>
      <div className={styles.meta}>
        <span>{overview ? '约前2070 — 1912' : bounds.map((b) => b.name).join(' · ')}</span>
        {!graph.detail && (
          <span className={styles.levelHint}>
            {rotated
              ? '远近分政权 · 正视看国势'
              : view.zoom < 2.25
                ? '高低看国势 · 远近分政权'
                : '国势示意 · 放大看本朝'}
          </span>
        )}
        <div className={styles.keys} hidden={!graph.detail}>
          <span className={styles.scaleKey}>
            {rotated ? '正视看国势' : '同朝越高，国势越强'}　·　星越大，在位越久
          </span>
          <RelationKeys hidden={hidden} change={change} />
        </div>
        <button className={styles.legendButton} onClick={() => showLegend(true)} aria-haspopup="dialog">
          <Icon name="help" size={15} />
          图例
          {hidden.size > 0 && (
            <span className={styles.count} aria-hidden>
              {hidden.size}
            </span>
          )}
        </button>
        {legend && (
          <Dialog title="星图图例" close={() => showLegend(false)}>
            <div className={styles.legend}>
              <RelationKeys hidden={hidden} change={change} dialog />
              <p>点按关系切换显示。金色箭头由前任指向后任，包含传位和夺位。</p>
              <p>
                拖动全景旋转。放大后上下拖动或点“3D”旋转，点“正视”回正。横滑触控板或按住 Shift
                拖动浏览年代，滚动或双指捏合缩放。键盘按 Shift 加方向键旋转，Home 回到全景。
              </p>
              <p>
                正视全景看星带。高处表示政权整合与繁盛，低处表示动荡或瓦解。前后景区分并立政权，远近不代表强弱。起伏仅作趋势示意。
              </p>
              <p>
                放大看星点。同朝越高，代表事件发生时国势越强。近景不能跨朝比较。本朝分危局、衰弱、中位、强盛、高峰五档，事件之间按世次过渡。亲属、夏代和仅收录一位君主的政权不分级。
              </p>
              <dl>
                <dt>
                  <i />
                  星点大小
                </dt>
                <dd>
                  按各段在位年数合计，长在位者的星点更大。缺少年份的君主用统一大小，其他亲属用空心小星点。
                </dd>
                <dt>
                  <i />
                  单环
                </dt>
                <dd>开国君主</dd>
                <dt>
                  <i />
                  双环
                </dt>
                <dd>曾复位，有多段在位记录</dd>
                <dt>
                  <i />
                  暗红星芒
                </dt>
                <dd>史料表中标记为夺位</dd>
              </dl>
              <p>
                悬停预览，点选保留。亮线连接直接亲属，跨朝关系最多延伸三步。帝位更替单独高亮，不参与亲缘追溯。
              </p>
            </div>
          </Dialog>
        )}
      </div>
      <div
        ref={host}
        className={styles.viewport}
        role="group"
        data-scale={graph.detail ? 'detail' : view.zoom < 2.25 ? 'overview' : 'courts'}
        aria-label="历代世系全图"
        data-view={rotated ? 'orbit' : 'front'}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Home') reset()
          else if (e.shiftKey && e.key.startsWith('Arrow')) {
            const dx = Number(e.key === 'ArrowLeft') - Number(e.key === 'ArrowRight')
            const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
            fly(view.center, view.zoom, { yaw: view.yaw + dx * 0.22, tilt: view.tilt + dy * 0.18 })
          } else if (e.key === '+' || e.key === '=') fly(view.center, view.zoom * 1.6)
          else if (e.key === '-') fly(view.center, view.zoom / 1.6)
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            fly(view.center + (e.key === 'ArrowLeft' ? -1 : 1) * half * 0.6, view.zoom)
          else return
          e.preventDefault()
        }}
        onClickCapture={(e) => {
          if (drag.current && e.detail) e.stopPropagation()
        }}
        onPointerDown={start}
        onPointerMove={pan}
        onPointerUp={end}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onLostPointerCapture={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) pointers.current.delete(e.pointerId)
        }}
        onPointerLeave={(e) => {
          highlight(undefined)
          e.currentTarget.style.removeProperty('--driftX')
          e.currentTarget.style.removeProperty('--driftY')
        }}
        style={{ cursor: hover ? 'pointer' : 'grab' }}
      >
        <StarField size={size} layout={graph} family={family} />
        {ticks.map((t) => (
          <span key={t.x} className={styles.tick} style={{ left: t.x }}>
            {t.label}
          </span>
        ))}
        {graph.labels.map(({ name, from, to, color, alpha, font, main, anchor, ...box }) => (
          <button
            key={name}
            className={styles.house}
            style={{
              ...box,
              fontSize: font,
              opacity: alpha,
              color: main ? '#fff0dc' : '#d9d2cd',
              ...css({ '--tint': color }),
            }}
            onPointerEnter={() => highlight(undefined)}
            onClick={() => jump(from, to)}
            aria-label={'展开' + name}
          >
            {name}
          </button>
        ))}
        {graph.names.map(({ s, event, ...box }) => (
          <button
            key={s.person.name}
            style={{ ...box, ...css({ '--tint': s.person.color, '--nameAlpha': String(graph.nameAlpha) }) }}
            className={styles.name}
            data-hop={family?.hops.get(s.person)}
            data-dim={!!family && !family.hops.has(s.person)}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse' && !pointers.current.size) highlight(s.person)
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) highlight(s.person)
            }}
            onBlur={() => highlight(undefined)}
            onPointerLeave={() => highlight(undefined)}
            onClick={() => choose(s.person)}
            aria-pressed={s.person === focus}
          >
            {s.person.name}
            {event && <small aria-hidden>{event}</small>}
          </button>
        ))}
        {hovered && hover !== focus && (
          <div className={styles.hint} style={tooltip(hovered.px, hovered.py)}>
            <b>{hovered.person.name}</b> · {hovered.person.title}
            <br />
            {hovered.person.house} {hovered.person.terms.map(termLabel).join('、')}
            <strong>{marks.get(hovered.person)!.description}</strong>
            {succession.length > 0 && <strong className={styles.succession}>{succession.join(' · ')}</strong>}
            {hovered.fortune ? (
              <span className={styles.hintTrend}>
                本朝{hovered.fortune.label} · {hovered.fortune.event}
              </span>
            ) : (
              hovered.ruler && <strong>国势未分级</strong>
            )}
          </div>
        )}
      </div>
      <div className={styles.tools}>
        <span className={route ? styles.route : undefined}>
          {route ||
            (rotated
              ? '拖动旋转 · 滚动缩放'
              : overview
                ? '拖动旋转 · 点朝代展开'
                : view.zoom < 2.25
                  ? '点朝代展开 · 滚动缩放'
                  : !graph.detail
                    ? '放大查看亲缘'
                    : '点星看人物 · 拖动浏览')}
        </span>
        <button
          className={styles.orbit}
          aria-label={rotated ? '恢复正视' : '3D 旋转'}
          aria-pressed={rotated}
          onClick={() => fly(view.center, view.zoom, rotated ? front : oblique)}
          title={rotated ? '恢复正视，保留当前年代' : '倾斜星系，拖动旋转'}
        >
          <Icon name="cube" size={16} />
          {rotated ? '正视' : '3D'}
        </button>
        <button aria-label="缩小星图" disabled={overview} onClick={() => fly(view.center, view.zoom / 1.7)}>
          <Icon name="minus" size={16} />
        </button>
        <button
          aria-label="放大星图"
          disabled={view.zoom >= 80}
          onClick={() => fly(view.center, view.zoom * 1.7)}
        >
          <Icon name="plus" size={16} />
        </button>
        <button onClick={reset} aria-pressed={overview && !rotated}>
          <Icon name="full" size={15} />
          全景
        </button>
      </div>
      <div className={styles.navigator}>
        <div
          className={styles.rail}
          role="slider"
          aria-label="浏览世系年代"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(view.center)}
          aria-valuetext={overview ? '全景' : currentEpoch.name}
          onKeyDown={(e) => {
            if (e.key === 'Home') fly(0, 8)
            else if (e.key === 'End') fly(100, 8)
            else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
              fly(view.center + (e.key === 'ArrowRight' ? 5 : -5), Math.max(8, view.zoom))
            else return
            e.preventDefault()
          }}
          onPointerDown={(e) => {
            if (e.button === 0) {
              e.currentTarget.setPointerCapture(e.pointerId)
              choose()
              scrub(e)
            }
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e)
          }}
        >
          <svg viewBox="0 0 1000 32" preserveAspectRatio="none" aria-hidden>
            {panoramaMarks}
          </svg>
          <div className={styles.lens} style={{ left: left + '%', width: half * 2 + '%' }} />
        </div>
        <nav aria-label="按时代定位">
          {epochs.map((e) => (
            <button
              key={e.name}
              aria-pressed={!overview && e === currentEpoch}
              onClick={() => jump(e.left, e.right)}
              style={{ flex: e.right - e.left }}
            >
              {e.name}
              <small>
                {e.year === -2070 ? '约' : ''}
                {toYear(e.year)}
              </small>
            </button>
          ))}
        </nav>
      </div>
    </>
  )
}
