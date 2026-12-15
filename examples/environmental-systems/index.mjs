import { defaultRun, simulate } from '@aesircodeworks/eco-campus/systems/climate'

for (const closed of [false, true]) {
  const { total } = simulate({ ...defaultRun(), closed, storm: 100 }, 48)
  console.log(closed ? 'Closed' : 'Vented', {
    excessCubicMetres: total.excess.toFixed(2),
    importedKWh: total.grid.toFixed(1),
  })
}
