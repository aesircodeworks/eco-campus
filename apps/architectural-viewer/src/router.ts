import { replace, type RouteObject } from 'react-router'

// Keep Page Addresses separate from the legacy scene loader and its Level state.
export function viewerRoutes(scene: RouteObject): RouteObject[] {
  return [
    {
      path: '/e/*',
      lazy: () => import('./pages/route'),
      hydrateFallbackElement: scene.hydrateFallbackElement,
    },
    { ...scene, path: '/:view?' },
    { path: '*', loader: () => replace('/') },
  ]
}
