import { useState, useLayoutEffect, useRef, type ReactNode, type ReactElement } from 'react'
import { ChevronDown } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from './ui/sheet'

export function Picker({
  trigger,
  title,
  description,
  children,
  id,
}: {
  trigger: ReactElement
  title: string
  description: string
  children: ReactNode
  id: string
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent onKeyDown={(event) => event.stopPropagation()}>
        <div className="shrink-0 px-5 pt-5 pr-16 pb-3">
          <SheetTitle className="text-[21px] font-bold tracking-tight">{title}</SheetTitle>
          <SheetDescription className="mt-1 text-[13px] text-muted-foreground">
            {description}
          </SheetDescription>
        </div>
        <ScrollArea id={id}>{children}</ScrollArea>
      </SheetContent>
    </Sheet>
  )
}

function ScrollArea({ children, id }: { children: ReactNode; id: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current!
    const check = () => setMore(el.scrollHeight - el.scrollTop > el.clientHeight + 2)
    const observer = new ResizeObserver(check)
    observer.observe(el)
    observer.observe(el.firstElementChild!)
    el.addEventListener('scroll', check)
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', check)
    }
  }, [])
  return (
    <div className="relative flex min-h-0 flex-col">
      <div
        ref={ref}
        id={id}
        className="overflow-y-auto overscroll-contain px-4 pb-[max(18px,env(safe-area-inset-bottom))]"
      >
        <div>{children}</div>
      </div>
      {more && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 flex h-9 items-end justify-center bg-linear-to-t from-white via-white/90 to-transparent text-primary"
        >
          <ChevronDown size={18} />
        </div>
      )}
    </div>
  )
}
