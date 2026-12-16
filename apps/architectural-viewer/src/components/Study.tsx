import type { ComponentProps, ReactNode } from 'react'
import { RotateCcw, X, Minus, Plus, Scan, type LucideIcon } from 'lucide-react'
import { Control, NativeSelect, Panel, Readout, useControls } from './Controls'

// Buttons and projected markers invoke the same study actions, even when
// a pointer lands on a nested icon, label or path.
export function StudyButton({
  command,
  review,
  ...props
}: ComponentProps<'button'> & { command: string; review?: boolean }) {
  const { actions } = useControls()
  return (
    <Control
      {...props}
      data-cmd={review ? command : undefined}
      data-do={review ? undefined : command}
      onClick={() => actions.run?.(command)}
    />
  )
}

export function StudyMarker({ command, ...props }: ComponentProps<'g'> & { command?: string }) {
  const { actions } = useControls()
  if (!command) return <g {...props} />
  const activate = () => actions.run?.(command, true)
  return (
    <g
      {...props}
      className="sp-hit"
      onClick={activate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (!e.repeat) activate()
        }
      }}
    />
  )
}

export function StudySelect({ id, ...props }: ComponentProps<'select'> & { id: string }) {
  const { actions } = useControls()
  return (
    <NativeSelect
      id={id}
      data-key={id}
      {...props}
      onChange={(event) => actions.choose?.(id, event.currentTarget.value)}
    />
  )
}

type StudyBoardProps = {
  title: string
  icon: LucideIcon
  action: ReactNode
  tabs?: ReactNode
  children?: ReactNode
  footer: ReactNode
}

export function StudyBoard({ title, icon: Icon, action, tabs, children, footer }: StudyBoardProps) {
  return (
    <section
      className="sp-board min-w-0 overscroll-contain [&_button]:min-h-[44px] [&_select]:min-h-[44px] md:[&_button]:min-h-[36px] md:[&_select]:min-h-[36px]"
      aria-label={title}
    >
      <div className="sp-title flex items-center gap-2">
        <Icon />
        <h2>{title}</h2>
        {action}
      </div>
      <div className="sp-tabs flex items-center" role="group" aria-label={title + ' study'}>
        {tabs ?? <Readout name="studyTabs" />}
      </div>
      <div id="spPanel" className="min-w-0 overscroll-contain">
        {children ?? <Readout name="spPanel" />}
      </div>
      <div className="sp-footer flex items-center justify-between">{footer}</div>
    </section>
  )
}

type StageProps = {
  canvas: ReactNode
  label?: string
  camera?: ReactNode
  children?: ReactNode
  fit?: 'fit' | 'reset'
  review?: boolean
}

export function StudyStage({
  canvas,
  label = 'Interactive white model',
  camera,
  children,
  fit = 'fit',
  review,
}: StageProps) {
  function tool(command: string, title: string, Icon: LucideIcon) {
    return (
      <StudyButton
        command={command}
        review={review}
        className="size-[44px] md:size-[36px]"
        title={title}
        aria-label={title}
      >
        <Icon />
      </StudyButton>
    )
  }
  return (
    <section id="spStage" aria-label={label} className="relative min-h-0 min-w-0 overflow-hidden">
      {canvas}
      <Panel id="spHud">
        <svg
          width="100%"
          height="100%"
          role={review ? 'group' : undefined}
          aria-label={review ? 'Model labels' : undefined}
          aria-hidden={!review || undefined}
        >
          <Readout name="spHud" />
        </svg>
      </Panel>
      <div className="sp-caption max-md:max-w-[calc(100%-174px)] max-md:break-words">
        <div id="spCode" className="sp-eyebrow">
          <Readout name="spCode" />
        </div>
        <strong id="spName">
          <Readout name="spName" />
        </strong>
      </div>
      <div
        id="spCamera"
        className="sp-float [&_button]:min-h-[44px] [&_button]:min-w-[40px] md:[&_button]:min-h-[36px]"
        role="group"
        aria-label="View and overlays"
      >
        {camera ?? <Readout name="spCamera" />}
      </div>
      <div id="spTools" className="sp-float" role="group" aria-label="Zoom and fit">
        {tool('plus', 'Zoom in', Plus)}
        {tool('minus', 'Zoom out', Minus)}
        {tool(fit, fit === 'fit' ? 'Fit view' : 'Fit building', Scan)}
      </div>
      {children}
    </section>
  )
}

type HeaderProps = {
  prefix: string
  title: string
  className: string
  children: ReactNode
  reset?: string
  closeHint?: string
}
export function StudyHeader({ prefix, title, className, children, reset, closeHint }: HeaderProps) {
  return (
    <div className={className}>
      <Control
        className="min-w-0 flex-1"
        id={prefix + 'Fold'}
        aria-expanded
        aria-controls={prefix + 'Body'}
      >
        {children}
      </Control>
      {reset && (
        <Control
          className="size-[44px] shrink-0"
          id={prefix + 'Reset'}
          title={reset}
          aria-label={reset}
        >
          <RotateCcw />
        </Control>
      )}
      <Control
        className="size-[44px] shrink-0"
        id={prefix + 'Close'}
        title={closeHint ?? 'Close ' + title}
        aria-label={'Close ' + title}
      >
        <X />
      </Control>
    </div>
  )
}
