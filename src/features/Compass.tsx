import styles from './AtlasClient.module.css'
export function Compass() {
  return (
    <div className={styles.compass} aria-hidden="true">
      <svg viewBox="-40 -56 80 96" width="82" height="96">
        <text y="-38" textAnchor="middle" fontFamily="Georgia,serif" fontSize="15" fill="#e1d5d7">
          N
        </text>
        <g fill="none" stroke="#9f8589" strokeWidth=".7">
          <circle r="29" />
          <circle r="26" strokeDasharray=".8 2.6" />
          <circle r="22" />
          <path d="M-36 0H36 M0 -35V35 M-19 -19L19 19 M-19 19L19 -19" />
        </g>
        <path d="M-32 0L0 -4 32 0 0 4Z" fill="#a59196" />
        <path d="M0 34L-6 0H6Z" fill="#69585c" />
        <path d="M0 34L0 0H6Z" fill="#ded4d6" />
        <path d="M0 -34L-6 0H6Z" fill="#8d414d" />
        <path d="M0 -34V0H6Z" fill="#cc8088" />
        <circle r="3" fill="#22161a" stroke="#eca7b1" />
      </svg>
    </div>
  )
}
