import { type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { StudyButton, StudySelect } from '@/components/Study'
export const icon = (Icon: LucideIcon) => <Icon />
export const button = (
  id: string,
  name: string,
  pressed?: boolean,
  label?: string,
  Icon?: LucideIcon,
) => (
  <StudyButton review id={id} command={id} aria-pressed={pressed} title={label} aria-label={label}>
    {Icon && <Icon />}
    {name}
  </StudyButton>
)
export const opts = (id: string, title: string, values: Record<string, string>, active: string) => (
  <div>
    <label htmlFor={id}>{title}</label>
    <StudySelect id={id} value={active}>
      {Object.entries(values).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </StudySelect>
  </div>
)
export const bar = (values: Record<string, string>, chosen: string, prefix = '') => (
  <div className="sp-gates">
    {Object.entries(values).map(([k, v]) => (
      <StudyButton review key={k} command={prefix + k} aria-pressed={k === chosen}>
        {v}
      </StudyButton>
    ))}
  </div>
)
export const pair = (a: string, x: string | number, b: string, y: string | number) => (
  <div className="sp-metrics">
    <div>
      <small>{a}</small>
      <strong>{x}</strong>
    </div>
    <div>
      <small>{b}</small>
      <strong>{y}</strong>
    </div>
  </div>
)
export const rows = (v: Record<string, string | number>) => (
  <dl>
    {Object.entries(v).map(([k, n]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{n}</dd>
      </div>
    ))}
  </dl>
)
export const note = (s: string, flag = false) => (
  <div className={flag ? 'sp-note' : 'sp-sub'}>{s}</div>
)
export const eyebrow = (s: string) => <div className="sp-eyebrow">{s}</div>
export const nextPair = (s: string) => (
  <div className="co-nav">
    {button('prev', '←', undefined, 'Previous item')}
    <strong>{s}</strong>
    {button('next', '→', undefined, 'Next item')}
  </div>
)
export const num = (x: number, n = 1) => x.toFixed(n)
export const m = (x: number) => x.toFixed(2) + ' m'
export const mwh = (x: number) => num(x / 1000) + ' MWh'
export const keys = (values: string[]) => Object.fromEntries(values.map((v) => [v, v]))
export type Screen = {
  title: string
  subtitle: string
  panel: ReactNode
  rail?: ReactNode
  download: () => string
  filename: string
}
