import { css } from '../features/ui'
import { neighbors, relation } from './chronicle'
import { political, type Person } from './imperial'
import { categories, category, relationSides, type Hidden, type Category } from './relations'
import styles from './Stellar.module.css'

type Settings = { hidden: Hidden; change: (next: Hidden) => void }

export function RelationKeys({ hidden, change, dialog = false }: Settings & { dialog?: boolean }) {
  return (
    <div role="group" aria-label="关系显示" className={dialog ? styles.filters : styles.switches}>
      {(Object.keys(categories) as Category[]).map((key) => {
        const { name, color, dash } = categories[key]
        const on = !hidden.has(key)
        return (
          <button
            key={key}
            aria-pressed={on}
            title={(on ? '隐藏' : '显示') + name}
            onClick={() => {
              const next = new Set(hidden)
              if (on) next.add(key)
              else next.delete(key)
              change(next)
            }}
          >
            <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden>
              <path
                d="M0 6H22"
                stroke={color}
                strokeDasharray={dash.join(' ') || undefined}
                strokeWidth="2"
              />
              {key === 'throne' && <path d="m15 2 7 4-7 4Z" fill={color} />}
            </svg>
            {name}
          </button>
        )
      })}
      {dialog && (
        <button disabled={!hidden.size} onClick={() => change(new Set())}>
          全部显示
        </button>
      )}
    </div>
  )
}

type Props = Settings & {
  person: Person
  choose: (person: Person) => void
  preview: (person?: Person) => void
  active?: Person
}

export function RelationMap({ person, choose, hidden, change, preview, active }: Props) {
  const { left, right, groups } = relationSides(person, hidden)
  if (!groups.size)
    return neighbors.get(person)!.length ? (
      <button className={styles.restore} onClick={() => change(new Set())}>
        关系已隐藏 · 全部显示
      </button>
    ) : (
      <p>暂无关系记录</p>
    )
  const rows = Math.max(left.length, right.length, 2)
  const center = rows * 20
  return (
    <div
      role="group"
      aria-label={person.name + '的直接关系'}
      className={styles.network}
      style={css({ '--rows': String(rows), '--core': person.color })}
    >
      {[left, right].map((side, index) => (
        <div className={styles.branch} key={index} data-side={index ? 'right' : 'left'}>
          {side.map((p, i) => {
            const edges = groups.get(p)!
            const y = center + 40 * (i - (side.length - 1) / 2)
            const labels = edges.map((edge) => relation(edge, person))
            const title = labels.join(' · ') + ' ' + p.name
            return (
              <div key={p.name} className={styles.branchNode} data-dim={!!active && active !== p}>
                <svg aria-hidden viewBox={'0 0 100 ' + center * 2} preserveAspectRatio="none">
                  {edges.map((edge, j) => {
                    const { color, dash } = categories[category(edge)]
                    const offset = (j - (edges.length - 1) / 2) * 12
                    const mid = (center + y) / 2 + offset
                    const crown = political(edge)
                    // Keep both edges legible when a child also succeeds the ruler.
                    return (
                      <g key={labels[j]}>
                        <path
                          d={`M0 ${center} C25 ${center + offset} 27 ${mid} 50 ${mid} S75 ${y + offset} 100 ${y}`}
                          stroke={color}
                          strokeWidth={crown ? 1.7 : 1.25}
                          vectorEffect="non-scaling-stroke"
                          strokeDasharray={dash.join(' ') || undefined}
                          fill="none"
                          opacity={crown ? 1 : 0.83}
                        />
                        {crown && (
                          <path
                            transform={`translate(50 ${mid}) scale(${edge.from === person ? 1 : -1} 1)`}
                            d="M-5 -5 6 0 -5 5 -3 0Z"
                            fill={color}
                          />
                        )}
                      </g>
                    )
                  })}
                </svg>
                <button
                  aria-label={title}
                  title={title}
                  onClick={() => choose(p)}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') preview(p)
                  }}
                  onPointerLeave={() => preview()}
                  onFocus={() => preview(p)}
                  onBlur={() => preview()}
                  style={{ top: (y / (center * 2)) * 100 + '%', ...css({ '--node': p.color }) }}
                >
                  <b>{p.name}</b>
                  <span>
                    {edges.map((edge, j) => (
                      <span key={labels[j]} style={{ color: categories[category(edge)].color }}>
                        {labels[j]}
                      </span>
                    ))}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      ))}
      <div className={styles.core}>
        <b>{person.name}</b>
      </div>
    </div>
  )
}
