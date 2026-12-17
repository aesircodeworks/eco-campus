import type { ComponentProps } from 'react'
import { Link, useParams } from 'react-router'
import { isBuilding, viewPath } from '../routes'

export function canTransition() {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// Switching cameras or building studies reuses the same Three.js scene.
export function ViewLink({
  view,
  ...props
}: Omit<ComponentProps<typeof Link>, 'to'> & { view: string }) {
  const { view: current = 'home' } = useParams()
  return (
    <Link
      {...props}
      to={viewPath(view)}
      viewTransition={
        current !== view && !(isBuilding(current) && isBuilding(view)) && canTransition()
      }
    />
  )
}
