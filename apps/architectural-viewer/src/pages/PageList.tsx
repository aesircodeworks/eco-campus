import { useLayoutEffect, useRef, type ReactNode } from 'react'

// Keep native scrolling, including momentum and keyboard navigation. Overlay
// scrollbars on touch devices disappear, so mirror the scroll range in a rail.
export function PageList({
  label,
  children,
  reveal,
  onVisible,
}: {
  label: string
  children: ReactNode
  reveal?: string
  onVisible?: (ids: string[]) => void
}) {
  const port = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const list = port.current!
    const track = rail.current!
    const handle = thumb.current!
    const content = list.firstElementChild as HTMLElement
    function sync() {
      const height = list.clientHeight
      if (!height) return
      const range = list.scrollHeight - height
      track.hidden = range <= 0
      if (range > 0) {
        const size = Math.max(28, (height * height) / list.scrollHeight)
        handle.style.height = size + 'px'
        handle.style.top = ((height - size) * list.scrollTop) / range + 'px'
      }
      if (onVisible) {
        const top = list.scrollTop
        const ids = Array.from(content.querySelectorAll<HTMLElement>('[data-child]'))
          .filter((entry) => entry.offsetTop < top + height && entry.offsetTop + entry.offsetHeight > top)
          .map((entry) => entry.dataset.child!)
        onVisible(ids)
      }
    }
    // Showing the rail changes the available text width, which can reflow
    // both observed boxes. Never resize them during observer delivery.
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(sync)
    })
    observer.observe(list)
    observer.observe(content)
    list.addEventListener('scroll', sync)
    sync()
    return () => {
      list.removeEventListener('scroll', sync)
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [onVisible])

  useLayoutEffect(() => {
    if (!reveal) return
    const item = port.current!.querySelector<HTMLElement>('[data-child="' + reveal + '"]')
    item?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [reveal])

  const grab = useRef(0)
  function move(clientY: number) {
    const list = port.current!
    const distance = list.clientHeight - thumb.current!.offsetHeight
    const offset = clientY - rail.current!.getBoundingClientRect().top - grab.current
    if (distance > 0) list.scrollTop = ((list.scrollHeight - list.clientHeight) * offset) / distance
  }

  return (
    <div className="page-list">
      <div className="page-port" ref={port} role="region" aria-label={label}>
        <div className="page-rows">{children}</div>
      </div>
      <div
        ref={rail}
        hidden
        aria-hidden="true"
        className="page-rail"
        onPointerDown={(event) => {
          const bounds = thumb.current!.getBoundingClientRect()
          const y = event.clientY - bounds.top
          grab.current = y >= 0 && y <= bounds.height ? y : bounds.height / 2
          event.currentTarget.setPointerCapture(event.pointerId)
          move(event.clientY)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event.clientY)
        }}
      >
        <div ref={thumb} />
      </div>
    </div>
  )
}
