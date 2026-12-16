// Composite the two rendered floors independently of the controls. The WebGL camera
// stays at its final pose, so dragging can take over at any point without a jump.
export function floorTransition(scene: HTMLCanvasElement, labels: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let outgoing: HTMLCanvasElement | null = null
  let animations: Animation[] = []
  let direction = 0

  function clear() {
    for (const animation of animations) animation.cancel()
    animations = []
    outgoing?.remove()
    outgoing = null
  }

  function prepare(nextDirection: number) {
    if (reduced.matches) return clear()
    const previous = document.createElement('canvas')
    previous.className = 'previous-floor'
    previous.setAttribute('aria-hidden', 'true')
    previous.width = scene.width
    previous.height = scene.height
    const ctx = previous.getContext('2d')
    if (!ctx) return clear()

    // When another level is selected mid-transition, start from the current blend.
    if (outgoing?.isConnected) {
      const progress = animations[0].effect?.getComputedTiming().progress ?? 0
      ctx.globalAlpha = 1 - progress
      ctx.drawImage(outgoing, 0, 0)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-over'
      clear()
    }
    ctx.drawImage(scene, 0, 0)
    outgoing = previous
    direction = nextDirection
  }

  // Wait for the destination frame, including its shadows, before starting the clock.
  function play() {
    if (!outgoing || animations.length) return
    scene.after(outgoing)
    const timing = { duration: direction ? 480 : 320, easing: 'cubic-bezier(.35,0,.2,1)' }
    const frames = { opacity: [1, 0] }
    const exit = outgoing.animate(frames, { ...timing, fill: 'forwards' })
    const tags = labels.animate(
      [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: 0.6 },
        { opacity: 1, offset: 1 },
      ],
      timing,
    )
    animations = [exit, tags]
    exit.onfinish = () => {
      if (animations[0] === exit) clear()
    }
  }

  reduced.addEventListener('change', clear)
  function dispose() {
    reduced.removeEventListener('change', clear)
    clear()
  }
  return { prepare, play, clear, dispose }
}
