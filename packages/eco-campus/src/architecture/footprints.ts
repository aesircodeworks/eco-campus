// Dimensions shared by the detailed drawings and EC-LOCAL address lookups.
export const domeGate = { halfWidth: 3.18, sillDepth: 0.46 } as const
export const forumStage = { x: 2.6, width: 3.8, depth: 6, height: 0.18 } as const
export const forumAisleHalfWidth = 1.3
export const homeTerraceEdge = -2.35

export const homePartition = { halfWidth: 1.38, washroom: 1.8 } as const
export const cropRows = {
  x: [-10, -4, 4, 10],
  halfWidth: 2.25,
  halfDepth: 24.5,
  aisle: 1.75,
} as const
export const focusBays = {
  x: [-5, 0, 5],
  y: 4.9 - 0.8,
  halfWidth: 1.84,
  halfDepth: 1.42,
  south: ['ECO-SUB-000040', 'ECO-SUB-000041', 'ECO-SUB-000042'],
  north: ['ECO-SUB-000043', 'ECO-SUB-000044', 'ECO-SUB-000045'],
} as const
export const gardenBeds = [
  'ECO-SUB-000053',
  'ECO-SUB-000054',
  'ECO-SUB-000055',
  'ECO-SUB-000056',
  'ECO-SUB-000057',
  'ECO-SUB-000058',
  'ECO-SUB-000059',
  'ECO-SUB-000060',
] as const
// Distinct UUIDs even though the homes use the same local drawing.
// Columns are shared entrance, west bedroom, east bedroom, washroom, shaded terrace.
export const homes: Record<string, readonly string[]> = {
  H01: ['ECO-SPC-000106', 'ECO-SPC-000107', 'ECO-SPC-000108', 'ECO-SPC-000109', 'ECO-SPC-000110'],
  H02: ['ECO-SPC-000111', 'ECO-SPC-000112', 'ECO-SPC-000113', 'ECO-SPC-000114', 'ECO-SPC-000115'],
  H03: ['ECO-SPC-000116', 'ECO-SPC-000117', 'ECO-SPC-000118', 'ECO-SPC-000119', 'ECO-SPC-000120'],
  H04: ['ECO-SPC-000121', 'ECO-SPC-000122', 'ECO-SPC-000123', 'ECO-SPC-000124', 'ECO-SPC-000125'],
  H05: ['ECO-SPC-000126', 'ECO-SPC-000127', 'ECO-SPC-000128', 'ECO-SPC-000129', 'ECO-SPC-000130'],
  H06: ['ECO-SPC-000131', 'ECO-SPC-000132', 'ECO-SPC-000133', 'ECO-SPC-000134', 'ECO-SPC-000135'],
  H07: ['ECO-SPC-000136', 'ECO-SPC-000137', 'ECO-SPC-000138', 'ECO-SPC-000139', 'ECO-SPC-000140'],
  H08: ['ECO-SPC-000141', 'ECO-SPC-000142', 'ECO-SPC-000143', 'ECO-SPC-000144', 'ECO-SPC-000145'],
  H09: ['ECO-SPC-000146', 'ECO-SPC-000147', 'ECO-SPC-000148', 'ECO-SPC-000149', 'ECO-SPC-000150'],
  H10: ['ECO-SPC-000151', 'ECO-SPC-000152', 'ECO-SPC-000153', 'ECO-SPC-000154', 'ECO-SPC-000155'],
  H11: ['ECO-SPC-000156', 'ECO-SPC-000157', 'ECO-SPC-000158', 'ECO-SPC-000159', 'ECO-SPC-000160'],
  H12: ['ECO-SPC-000161', 'ECO-SPC-000162', 'ECO-SPC-000163', 'ECO-SPC-000164', 'ECO-SPC-000165'],
  H13: ['ECO-SPC-000166', 'ECO-SPC-000167', 'ECO-SPC-000168', 'ECO-SPC-000169', 'ECO-SPC-000170'],
  H14: ['ECO-SPC-000171', 'ECO-SPC-000172', 'ECO-SPC-000173', 'ECO-SPC-000174', 'ECO-SPC-000175'],
  H15: ['ECO-SPC-000176', 'ECO-SPC-000177', 'ECO-SPC-000178', 'ECO-SPC-000179', 'ECO-SPC-000180'],
  H16: ['ECO-SPC-000181', 'ECO-SPC-000182', 'ECO-SPC-000183', 'ECO-SPC-000184', 'ECO-SPC-000185'],
  H17: ['ECO-SPC-000186', 'ECO-SPC-000187', 'ECO-SPC-000188', 'ECO-SPC-000189', 'ECO-SPC-000190'],
}
export const cropBeds = {
  F1: ['ECO-SUB-000067', 'ECO-SUB-000068', 'ECO-SUB-000069', 'ECO-SUB-000070'],
  F2: ['ECO-SUB-000072', 'ECO-SUB-000073', 'ECO-SUB-000074', 'ECO-SUB-000075'],
}
