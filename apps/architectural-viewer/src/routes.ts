import type { Mode } from '@aesircodeworks/eco-campus/core'

export const views: Record<string, Mode> = {
  campus: 'campus',
  interior: 'orbit',
  walk: 'walk',
  plan: 'plan',
  exploded: 'exploded',
  services: 'orbit',
  elevator: 'orbit',
  stairs: 'orbit',
  structure: 'orbit',
  climate: 'climate',
  energy: 'energy',
  water: 'water',
  lighting: 'envelope',
  envelope: 'envelope',
  tree: 'tree',
  landscape: 'landscape',
}

export const studies: Record<string, string> = {
  coordination: 'frame',
  occupancy: 'use',
  annual: 'year',
  'building-review': 'review',
  'campus-review': 'places',
  handoff: 'handoff',
}
// These routes open individual tabs within the two review destinations.
export function reviewPage(view: string) {
  return view === 'campus-review' || view === 'handoff' ? 'campus-review' : 'coordination'
}

export const isBuilding = (view: string) => Object.hasOwn(views, view)

export function viewPath(view: string) {
  return view === 'home' ? '/' : '/' + view
}
