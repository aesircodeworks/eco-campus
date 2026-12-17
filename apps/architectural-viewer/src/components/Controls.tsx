import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
  type ComponentProps,
  type CSSProperties,
} from 'react'
import { Button } from './ui/button'
import { Input as Field, NativeSelect as Select } from './ui/input'
import { cn } from '@/lib/utils'

type ControlState = {
  content?: ReactNode
  hidden?: boolean
  disabled?: boolean
  current?: boolean
  pressed?: boolean
  checked?: boolean
  expanded?: boolean
  title?: string
  label?: string
  style?: CSSProperties
  max?: number
  valueText?: string
  value?: string | number
  onClick?: () => void
  onChange?: (value: string, checked: boolean) => void
  onInput?: (value: string) => void
}
const empty: ControlState = {}
// The renderer updates readings independently of the UI. Subscribe per control
// so a moving clock or a camera change never re-renders the whole sidebar.
export function createControls() {
  const values = new Map<string, ControlState>()
  const listeners = new Map<string, Set<() => void>>()
  const get = (id: string) => values.get(id) ?? empty
  function set(id: string, patch: ControlState) {
    const previous = get(id)
    if (
      !(Object.keys(patch) as (keyof ControlState)[]).some((k) => !Object.is(previous[k], patch[k]))
    )
      return
    values.set(id, { ...previous, ...patch })
    listeners.get(id)?.forEach((notify) => notify())
  }
  function subscribe(id: string, notify: () => void) {
    const group = listeners.get(id) ?? new Set()
    group.add(notify)
    listeners.set(id, group)
    return () => {
      group.delete(notify)
      if (!group.size) listeners.delete(id)
    }
  }
  const actions: {
    run?: (command: string, marker?: boolean) => void
    choose?: (id: string, value: string) => void
  } = {}
  return {
    get,
    set,
    subscribe,
    actions,
    content: (id: string, content: ReactNode) => set(id, { content }),
    click: (id: string, onClick: () => void) => set(id, { onClick }),
    input: (id: string, onInput: (value: string) => void) => set(id, { onInput }),
    change: (id: string, onChange: (value: string, checked: boolean) => void) =>
      set(id, { onChange }),
    pressed: (id: string, pressed: boolean) => set(id, { pressed }),
    show: (id: string, visible: boolean) => set(id, { hidden: !visible }),
  }
}
export type Controls = ReturnType<typeof createControls>
export const ControlsContext = createContext<Controls | null>(null)
export function useControls() {
  const controls = useContext(ControlsContext)
  if (!controls) throw new Error('Viewer controls require a ControlsContext provider')
  return controls
}
export function useControl(id: string) {
  const controls = useControls()
  const subscribe = useCallback(
    (notify: () => void) => controls.subscribe(id, notify),
    [controls, id],
  )
  const snapshot = () => controls.get(id)
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
export function Readout({ name, children }: { name: string; children?: ReactNode }) {
  const { content } = useControl(name)
  return content === undefined ? children : content
}
export function Control({ id, children, className, ...props }: ComponentProps<'button'>) {
  const state = useControl(id ?? '')
  return (
    <Button
      variant="control"
      size="control"
      type="button"
      id={id}
      {...props}
      className={cn(state.current && 'current', className)}
      style={state.style ?? props.style}
      title={state.title ?? props.title}
      aria-label={state.label ?? props['aria-label']}
      aria-pressed={state.pressed ?? props['aria-pressed']}
      aria-checked={state.checked ?? props['aria-checked']}
      aria-expanded={state.expanded ?? props['aria-expanded']}
      disabled={state.disabled ?? props.disabled}
      hidden={state.hidden ?? props.hidden}
      onClick={state.onClick ?? props.onClick}
    >
      {state.content === undefined ? children : state.content}
    </Button>
  )
}

export function NativeSelect({
  className,
  defaultValue,
  onChange,
  ...props
}: ComponentProps<'select'>) {
  const state = useControl(props.id ?? '')
  return (
    <Select
      {...props}
      className={className}
      onChange={(event) => {
        state.onChange?.(event.currentTarget.value, false)
        onChange?.(event)
      }}
      value={state.value ?? props.value ?? defaultValue ?? ''}
      disabled={state.disabled ?? props.disabled}
    />
  )
}
export function Input({
  className,
  defaultValue,
  onInput,
  onChange,
  ...props
}: ComponentProps<'input'>) {
  const state = useControl(props.id ?? '')
  const checkbox = props.type === 'checkbox'
  return (
    <Field
      {...props}
      max={state.max ?? props.max}
      className={className}
      aria-valuetext={state.valueText ?? props['aria-valuetext']}
      onInput={(event) => {
        state.onInput?.(event.currentTarget.value)
        onInput?.(event)
      }}
      onChange={(event) => {
        state.onChange?.(event.currentTarget.value, event.currentTarget.checked)
        onChange?.(event)
      }}
      value={checkbox ? undefined : (state.value ?? props.value ?? defaultValue ?? 0)}
      checked={checkbox ? (state.checked ?? props.checked ?? false) : undefined}
      disabled={state.disabled ?? props.disabled}
    />
  )
}
export function Panel({
  as: Tag = 'div',
  id,
  ...props
}: ComponentProps<'div'> & { id: string; as?: 'div' | 'aside' | 'section' | 'span' | 'p' }) {
  const state = useControl(id)
  return <Tag id={id} {...props} hidden={state.hidden ?? props.hidden} />
}

export function LayerSwitch({
  icon: Icon,
  children,
  ...props
}: ComponentProps<'button'> & { icon: import('lucide-react').LucideIcon }) {
  return (
    <Control {...props} role="switch">
      <Icon />
      {children}
      <span className="switch" />
    </Control>
  )
}
