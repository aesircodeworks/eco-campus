export const treeViews = {
  whole: { title: 'Whole tree', z: 17.4, height: 44.8, width: 36, phi: 79, theta: 29 },
  crown: { title: 'Crown', z: 26.8, height: 25, width: 35, phi: 75, theta: 63 },
  garden: { title: 'Atrium garden', z: 0.72, height: 17.3, width: 18, phi: 38, theta: 26 },
  roots: { title: 'Exposed roots', z: 1.64, height: 10.6, width: 16.8, phi: 65, theta: -35 },
}
export type TreeView = keyof typeof treeViews
