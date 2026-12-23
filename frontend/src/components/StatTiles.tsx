import type { ReactNode } from 'react'
import CountUp from './CountUp'
import { Stagger, StaggerItem } from './motion'

export interface StatTile {
  key: string
  icon: ReactNode
  label: string
  /** counts up when it appears; undefined (still loading) shows a dash */
  value?: number
  /** shown as it is, instead of a value */
  text?: string
  suffix?: ReactNode
  /** the small grey line under the label */
  sub?: ReactNode
  /** background and colour of the icon */
  tint: string[]
}

/** The row of figures at the top of a section's home screen. */
export default function StatTiles({ tiles }: { tiles: StatTile[] }) {
  return (
    <Stagger className="stat-grid">
      {tiles.map((tile) => (
        <StaggerItem key={tile.key}>
          <div className="stat-card">
            <span className="stat-icon" style={{ background: tile.tint[0], color: tile.tint[1] }}>{tile.icon}</span>
            <span style={{ minWidth: 0 }}>
              <div className="stat-value">
                {tile.text ?? (tile.value === undefined ? '–' : <CountUp value={tile.value} />)}
                {tile.suffix}
              </div>
              <div className="stat-label">{tile.label}</div>
              {tile.sub && <div className="cell-sub">{tile.sub}</div>}
            </span>
          </div>
        </StaggerItem>
      ))}
    </Stagger>
  )
}
